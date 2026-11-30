/**
 * `vos login` browser flow — the RFC-8628-shaped device flow behind
 * the AgentDoor promise ("run `vos login` and let me finish the browser
 * sign-in"). The CLI asks the platform for a short user code + a vos_dc_
 * poll secret, shows the approval URL (the printed URL is the contract;
 * the browser launch is best-effort), and polls until a signed-in human
 * approves at /cli/auth. The key arrives exactly once and goes STRAIGHT to
 * ~/.config/vos/credentials — never into stdout, NDJSON, or logs (the
 * attribution doctrine: never print a credential).
 */
import { hostname } from 'node:os'
import { apiError, apiJson, mintAt, writeCredential } from './platform'
import { accountFrom, originOf } from './accounts'
import type { StoredAccount } from './accounts'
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

/** Consecutive network failures tolerated before the loop gives up. */
const MAX_TRANSIENT_FAILURES = 5
/** Backoff ceiling when the server answers 429. */
const MAX_INTERVAL_MS = 30_000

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
 * Run the device flow to completion. Returns the credential path and the
 * signed-in display name; throws on deny/expiry/timeout with the next step
 * in words.
 */
export async function browserLogin(
  origin: string,
  r: Reporter,
  opts: BrowserLoginOptions,
): Promise<{ path: string; user: string; account: StoredAccount | null }> {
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
  const baseIntervalMs =
    (typeof create.body.interval === 'number' ? create.body.interval : 3) * 1000
  if (!code || !secret || !verifyUrl || Number.isNaN(expiresAt)) {
    throw new Error('start login → malformed response from the platform')
  }

  // The agent relay: everything the human needs, nothing secret.
  r.event({ event: 'login_await', url: verifyUrl, code, expiresAt })
  r.log(`Confirm this code in the browser: ${code}`)
  if (opts.account) {
    r.log(`This terminal asks for @${opts.account.replace(/^@/, '')}.`)
  }
  r.log(`Sign in at ${verifyUrl}`)
  if (opts.openBrowser && verifyUrlOk(verifyUrl, origin))
    void launchDefaultBrowser(verifyUrl)
  r.log('Waiting for approval… (Ctrl-C to cancel)')

  const sleep =
    opts.sleep ?? ((ms: number) => new Promise((res) => setTimeout(res, ms)))
  let intervalMs = baseIntervalMs
  let failures = 0
  let capNoted = false
  while (Date.now() < expiresAt) {
    await sleep(intervalMs)
    let res
    try {
      res = await apiJson(origin, '/api/cli/login/poll', {
        method: 'POST',
        body: { secret },
      })
      failures = 0
    } catch (e) {
      if (++failures >= MAX_TRANSIENT_FAILURES) {
        throw new Error(
          `lost the connection while waiting (${e instanceof Error ? e.message : String(e)}) — run \`vos login\` again`,
        )
      }
      continue
    }
    const status = res.body.status as string | undefined
    if (res.status === 200 && status === 'pending') {
      intervalMs = baseIntervalMs
      continue
    }
    if (res.status === 200 && status === 'ok') {
      // The one delivery — straight to disk, never through any output path.
      const account = accountFrom(res.body.user)
      const path = storeWith(opts.store)(
        res.body.key as string,
        origin,
        account,
      )
      const user =
        typeof res.body.user === 'object' && res.body.user !== null
          ? ((res.body.user as { name?: string }).name ?? '')
          : ''
      return { path, user, account }
    }
    if (res.status === 429) {
      // key_limit carries the fix in words and keeps the approval alive —
      // say it once, keep polling so a revoke over on /app/api resumes us.
      if (status === 'key_limit' && !capNoted) {
        capNoted = true
        r.log(`${res.body.error as string} — ${res.body.hint as string}`)
      }
      intervalMs = Math.min(intervalMs * 2, MAX_INTERVAL_MS)
      continue
    }
    if (res.status === 403 && status === 'denied') {
      throw new Error('the sign-in was denied in the browser')
    }
    throw new Error(
      typeof res.body.error === 'string'
        ? res.body.error
        : apiError('poll login', res),
    )
  }
  throw new Error(
    `no approval within 15 minutes — run \`vos login\` again, or mint a key at ${mintAt(origin)} and pass --key`,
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
