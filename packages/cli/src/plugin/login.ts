/**
 * `vos login` browser flow — the RFC-8628-shaped device flow behind
 * the AgentDoor promise ("run `vos login` and let me finish the browser
 * sign-in"). The CLI asks the platform for a short user code + a vos_dc_
 * poll secret, shows the approval URL (the printed URL is the contract;
 * the browser launch is best-effort), and polls until a signed-in human
 * approves at /cli/auth. The key arrives exactly once and goes STRAIGHT to
 * ~/.config/vos/credentials — never into stdout, NDJSON, or logs (the
 * attribution doctrine: never print a credential).
 *
 * The code says how long it lasts, and the sign-in is kept while it is
 * pending (loginPending.ts), so a `vos login` that was stopped is run again
 * and goes on with the same code.
 */
import { hostname } from 'node:os'
import { apiError, apiJson, mintAt, writeCredential } from './platform'
import type { ApiResult } from './platform'
import { accountFrom, originOf } from './accounts'
import type { StoredAccount } from './accounts'
import { filePendingStore } from './loginPending'
import type { PendingLogin, PendingStore } from './loginPending'
import type { Reporter } from './output'

/**
 * Where a landed key goes: the store, with the account the answer named
 * (MA1), so the credential is stored by name and `vos switch` can find it.
 */
export type StoreKey = (
  key: string,
  origin: string,
  account: StoredAccount | null,
) => string

const storeWith = (store?: StoreKey): StoreKey =>
  store ??
  ((key, origin, account) => writeCredential(key, origin, undefined, account))

/** The origin has no device-flow endpoints (older server) — caller falls
    back to the paste-a-key ladder. */
export class LoginUnsupportedError extends Error {
  constructor() {
    super('this origin does not support browser login')
  }
}

/** Consecutive failures to reach the platform tolerated before the loop gives up. */
const MAX_TRANSIENT_FAILURES = 5
/** Backoff ceiling when the server answers 429. */
const MAX_INTERVAL_MS = 30_000
/**
 * The least a kept sign-in must have left to be worth going on with: under
 * it a person could not read the code and approve in time, so a new one is
 * asked for.
 */
const RESUME_MIN_LEFT_MS = 30_000
/**
 * How far past the code's end the wait goes on asking. The platform is the
 * one that says a code has run out, and this lets its own answer be what
 * ends the wait instead of this machine's reading of the clock.
 */
const EXPIRY_GRACE_MS = 15_000
/** A difference between the two clocks smaller than this is the network, not the clocks. */
const CLOCK_NOISE_MS = 2000

/**
 * Another `vos login` on this machine finished this sign-in: one poll wins
 * the key, and this was not the one. The key is in the credentials store
 * all the same, so the caller says who is signed in.
 */
export class LoginFinishedElsewhereError extends Error {
  constructor() {
    super(
      'this sign-in was finished by another `vos login` on this machine, which stored its key — check with `vos whoami`',
    )
  }
}

export interface BrowserLoginOptions {
  /** Optional requester label shown on the approval page (--label). */
  label?: string
  /**
   * The account this terminal asks to sign in as (`loginAsk`). The
   * approval page SELECTS it when the person may work as it; the person
   * still chooses and approves. Without one, the page selects the person.
   */
  account?: string
  /** Attempt the OS browser launch (TTY, local, not --json/--no-browser). */
  openBrowser: boolean
  /** Injected for tests. */
  sleep?: (ms: number) => Promise<void>
  /** Injected for tests — defaults to the real credentials store. */
  store?: StoreKey
  /** Injected for tests — defaults to the file beside the credentials. */
  pending?: PendingStore
  /** Injected for tests — this machine's clock, ms. */
  now?: () => number
}

/**
 * Best-effort OS launch — the printed URL stays the contract (vos open).
 * The URL is an ARGUMENT, never part of a shell line: a server answer is
 * not a thing to hand a shell.
 */
export async function launchDefaultBrowser(url: string): Promise<void> {
  const { spawn } = await import('node:child_process')
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
    child.on('error', () => {})
    child.unref()
  } catch {
    // The printed URL is the contract.
  }
}

/** What an account handle or id may look like on the wire. */
const ACCOUNT_REF = /^@?[A-Za-z0-9_-]{1,64}$/

/**
 * Which account `vos login` asks for, pure: `--account`, else
 * `VOS_ACCOUNT`, else the account the current directory's `vos.json`
 * remembers (when it was pushed to or fetched from this same origin). A
 * reference that is not shaped like a handle or an id is not sent. The
 * answer only selects an account on the approval page; it grants nothing.
 */
export function loginAsk(input: {
  flag?: string
  env?: string
  directory?: {
    origin?: string
    account?: { id: string; handle: string | null }
  } | null
  origin: string
}): string | undefined {
  const pick = (value: string | undefined) => {
    const v = value?.trim()
    return v && ACCOUNT_REF.test(v) ? v.replace(/^@/, '') : undefined
  }
  const named = pick(input.flag) ?? pick(input.env)
  if (named) return named
  const dir = input.directory
  if (!dir?.account) return undefined
  if (dir.origin && originOf(dir.origin) !== originOf(input.origin)) {
    return undefined
  }
  return pick(dir.account.handle ?? dir.account.id)
}

/** The address a sign-in may open: a page on the origin the CLI asked. */
export function verifyUrlOk(verifyUrl: string, origin: string): boolean {
  try {
    return new URL(verifyUrl).origin === new URL(origin).origin
  } catch {
    return false
  }
}

/**
 * A length of time as a person says it. Minutes are all a code's life needs.
 */
export function minutesWords(ms: number): string {
  const m = Math.round(ms / 60_000)
  if (m <= 0) return 'under a minute'
  return m === 1 ? '1 minute' : `${m} minutes`
}

/**
 * May this `vos login` go on with a sign-in that was started earlier? Pure.
 * Yes when it is this origin's, asked for the same account (the account
 * rides the approval page's address, so another ask needs another code),
 * still has time on it, and names an approval page on the origin itself (the
 * file is not trusted to say where a person should sign in).
 */
export function resumable(
  kept: PendingLogin | null,
  ask: { origin: string; account?: string; now: number },
): PendingLogin | null {
  if (!kept) return null
  if (kept.origin !== originOf(ask.origin)) return null
  const same = (a?: string) => (a ?? '').replace(/^@/, '').toLowerCase()
  if (same(kept.account) !== same(ask.account)) return null
  if (kept.deadline - ask.now < RESUME_MIN_LEFT_MS) return null
  if (!verifyUrlOk(kept.verifyUrl, ask.origin)) return null
  return kept
}

/** What one poll said, read once for the resume and for the wait. */
export type PollOutcome =
  | { kind: 'pending' }
  | { kind: 'ok'; body: Record<string, unknown> }
  /** asked to slow down; `note` is a fix in words to say once (the key cap) */
  | { kind: 'wait'; note?: string }
  | { kind: 'denied' }
  /** the key was already delivered, to another poll */
  | { kind: 'claimed' }
  /** the code ran out, or the platform no longer knows it */
  | { kind: 'gone'; said: string }
  /** the platform did not answer as itself: ask again */
  | { kind: 'transient'; said: string }
  | { kind: 'error'; said: string }

export function readPoll(res: ApiResult): PollOutcome {
  const status = res.body.status as string | undefined
  const said =
    typeof res.body.error === 'string'
      ? res.body.error
      : apiError('poll login', res)
  if (res.status === 200 && status === 'pending') return { kind: 'pending' }
  if (res.status === 200 && status === 'ok')
    return { kind: 'ok', body: res.body }
  if (res.status === 429)
    return {
      kind: 'wait',
      ...(status === 'key_limit'
        ? { note: `${res.body.error as string} — ${res.body.hint as string}` }
        : {}),
    }
  if (res.status === 403 && status === 'denied') return { kind: 'denied' }
  if (res.status === 410 && status === 'claimed') return { kind: 'claimed' }
  if (res.status === 410 || res.status === 404) return { kind: 'gone', said }
  // A platform mid-deploy, a gateway in front of it: not an answer about
  // this sign-in.
  if (res.status >= 500) return { kind: 'transient', said }
  return { kind: 'error', said }
}

/** Ask the platform for a code. */
async function startLogin(
  origin: string,
  opts: BrowserLoginOptions,
  now: () => number,
): Promise<PendingLogin> {
  const asked = now()
  const create = await apiJson(origin, '/api/cli/login', {
    method: 'POST',
    body: {
      hostname: hostname().slice(0, 64),
      ...(opts.label ? { label: opts.label.slice(0, 64) } : {}),
      ...(opts.account ? { account: opts.account } : {}),
    },
  })
  if (create.status === 404) throw new LoginUnsupportedError()
  if (create.status !== 201) throw new Error(apiError('start login', create))
  const code = create.body.code as string
  const secret = create.body.secret as string
  const verifyUrl = create.body.verifyUrl as string
  const expiresAt = Date.parse(String(create.body.expiresAt ?? ''))
  const intervalMs =
    (typeof create.body.interval === 'number' ? create.body.interval : 3) * 1000
  if (!code || !secret || !verifyUrl || Number.isNaN(expiresAt)) {
    throw new Error('start login → malformed response from the platform')
  }
  // The code's end is a time on the PLATFORM's clock. Where this machine's
  // clock stands apart from it, the end is moved onto this one, so a fast
  // clock here does not give up on a code that still has minutes on it.
  const apart = create.serverNow !== undefined ? create.serverNow - asked : 0
  const deadline =
    Math.abs(apart) > CLOCK_NOISE_MS ? expiresAt - apart : expiresAt
  return {
    origin: originOf(origin),
    secret,
    code,
    verifyUrl,
    startedAt: asked,
    deadline,
    intervalMs,
    ...(opts.account ? { account: opts.account } : {}),
  }
}

/**
 * Run the device flow to completion. Returns the credential path and the
 * signed-in display name; throws on deny/expiry/timeout with the next step
 * in words.
 *
 * A sign-in outlives the command that started it (loginPending.ts): this
 * one goes on with a code an earlier `vos login` showed and never saw
 * answered, so a command a shell stopped is simply run again, and an
 * approval given while nothing was waiting lands on the first ask.
 */
export async function browserLogin(
  origin: string,
  r: Reporter,
  opts: BrowserLoginOptions,
): Promise<{ path: string; user: string; account: StoredAccount | null }> {
  const pending = opts.pending ?? filePendingStore()
  const now = opts.now ?? Date.now
  const sleep =
    opts.sleep ?? ((ms: number) => new Promise((res) => setTimeout(res, ms)))
  const poll = (secret: string): Promise<PollOutcome> =>
    apiJson(origin, '/api/cli/login/poll', {
      method: 'POST',
      body: { secret },
    }).then(readPoll, (e: unknown) => ({
      kind: 'transient' as const,
      said: e instanceof Error ? e.message : String(e),
    }))
  // The one delivery — straight to disk, never through any output path.
  const land = (body: Record<string, unknown>) => {
    const account = accountFrom(body.user)
    const path = storeWith(opts.store)(body.key as string, origin, account)
    pending.clear(origin)
    const user =
      typeof body.user === 'object' && body.user !== null
        ? ((body.user as { name?: string }).name ?? '')
        : ''
    return { path, user, account }
  }

  let flow = resumable(pending.read(origin), {
    origin,
    account: opts.account,
    now: now(),
  })
  if (flow) {
    // Asked once before anything is said: it may have been answered while
    // no command was waiting.
    const first = await poll(flow.secret)
    if (first.kind === 'ok') return land(first.body)
    if (first.kind === 'claimed') {
      pending.clear(origin)
      throw new LoginFinishedElsewhereError()
    }
    if (
      first.kind === 'denied' ||
      first.kind === 'gone' ||
      first.kind === 'error'
    ) {
      // That one is over. A person who runs `vos login` again wants a code.
      pending.clear(origin)
      flow = null
    }
  }
  const fresh = flow === null
  if (!flow) {
    flow = await startLogin(origin, opts, now)
    pending.write(flow)
  }
  const { secret, code, verifyUrl, deadline } = flow

  // The agent relay: everything the human needs, nothing secret.
  r.event({
    event: 'login_await',
    url: verifyUrl,
    code,
    expiresAt: deadline,
    resumed: !fresh,
  })
  if (!fresh)
    r.log(
      `Going on with the sign-in started ${minutesWords(now() - flow.startedAt)} ago: the same code, ${minutesWords(deadline - now())} left.`,
    )
  r.log(`Confirm this code in the browser: ${code}`)
  if (opts.account) {
    r.log(`This terminal asks for @${opts.account.replace(/^@/, '')}.`)
  }
  r.log(`Sign in at ${verifyUrl}`)
  if (fresh)
    r.log(
      `The code lasts ${minutesWords(deadline - now())}. If this command stops before you approve, run \`vos login\` again: it goes on with the same code.`,
    )
  if (opts.openBrowser && verifyUrlOk(verifyUrl, origin))
    void launchDefaultBrowser(verifyUrl)
  r.log('Waiting for approval… (Ctrl-C to cancel)')

  let intervalMs = flow.intervalMs
  let failures = 0
  let capNoted = false
  while (now() < deadline + EXPIRY_GRACE_MS) {
    await sleep(intervalMs)
    const out = await poll(secret)
    if (out.kind === 'transient') {
      // The sign-in is kept: the next `vos login` goes on with it.
      if (++failures >= MAX_TRANSIENT_FAILURES) {
        throw new Error(
          `lost the connection while waiting (${out.said}) — run \`vos login\` again: it goes on with the same code`,
        )
      }
      continue
    }
    failures = 0
    if (out.kind === 'pending') {
      intervalMs = flow.intervalMs
      continue
    }
    if (out.kind === 'ok') return land(out.body)
    if (out.kind === 'wait') {
      // key_limit carries the fix in words and keeps the approval alive —
      // say it once, keep polling so a revoke over on /app/api resumes us.
      if (out.note && !capNoted) {
        capNoted = true
        r.log(out.note)
      }
      intervalMs = Math.min(intervalMs * 2, MAX_INTERVAL_MS)
      continue
    }
    pending.clear(origin)
    if (out.kind === 'denied')
      throw new Error('the sign-in was denied in the browser')
    if (out.kind === 'claimed') throw new LoginFinishedElsewhereError()
    throw new Error(out.said)
  }
  pending.clear(origin)
  throw new Error(
    `no approval before the code ran out (it lasted ${minutesWords(deadline - flow.startedAt)}) — run \`vos login\` again for a new code, or mint a key at ${mintAt(origin)} and pass --key`,
  )
}

/** The handoff URL's shape: the platform origin, `/h/`, a vos_ho_ token. */
const HANDOFF_URL = /^(https?:\/\/[^/]+)\/h\/(vos_ho_[A-Za-z0-9_-]+)$/

/**
 * Parse `vos login --handoff <url>`'s argument: the origin is the link's
 * own (the platform that minted it), the token its last segment. Pure.
 */
export function parseHandoffUrl(
  url: string,
): { origin: string; token: string } | null {
  const m = HANDOFF_URL.exec(url.trim())
  return m ? { origin: m[1], token: m[2] } : null
}

/**
 * `vos login --handoff <url>` (AN2): a signed-in person's line carries a
 * SETUP GRANT, and this exchanges it, once, for a content key named for
 * this machine, with no click from the person. The token is the link's
 * last segment; it goes to the exchange route and nowhere else, and the
 * key it answers goes straight to disk. A spent, expired or unknown link
 * fails in words with the next step, which is the ordinary `vos login`.
 */
export async function handoffLogin(
  url: string,
  r: Reporter,
  opts: { store?: StoreKey } = {},
): Promise<{
  path: string
  user: string
  keyName: string
  origin: string
  account: StoredAccount | null
}> {
  const parsed = parseHandoffUrl(url)
  if (!parsed)
    throw new Error(
      '--handoff wants the link a person copied from vos.so, https://vos.so/h/vos_ho_…',
    )
  r.log(`exchanging the setup link at ${parsed.origin}…`)
  const res = await apiJson(parsed.origin, '/api/cli/login/exchange', {
    method: 'POST',
    body: { token: parsed.token, hostname: hostname().slice(0, 64) },
  })
  if (res.status === 200 && res.body.status === 'ok') {
    const account = accountFrom(res.body.user)
    const path = storeWith(opts.store)(
      res.body.key as string,
      parsed.origin,
      account,
    )
    const user =
      typeof res.body.user === 'object' && res.body.user !== null
        ? ((res.body.user as { name?: string }).name ?? '')
        : ''
    return {
      path,
      user,
      keyName: String(res.body.keyName ?? ''),
      origin: parsed.origin,
      account,
    }
  }
  if (res.status === 404 && !res.body.status) {
    // An origin from before the route.
    throw new Error(
      `${parsed.origin} does not support setup links yet — run \`vos login\` instead`,
    )
  }
  const said =
    typeof res.body.error === 'string'
      ? res.body.error
      : apiError('exchange', res)
  const hint = typeof res.body.hint === 'string' ? ` ${res.body.hint}` : ''
  throw new Error(`${said}${hint}`)
}
