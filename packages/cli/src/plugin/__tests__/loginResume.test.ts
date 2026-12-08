/**
 * A sign-in outlives the command that started it. A coding agent's shell
 * stops a command that blocks for long, so `vos login` used to die with the
 * only copy of its poll secret while the person was still reading the code;
 * run again it made a new code, and the approval of the first was lost.
 *
 * Held here, against a real in-process HTTP server: a stopped login run
 * again goes on with the SAME code and asks for no new one; an approval
 * given while nothing waited lands on the first ask; a kept sign-in that is
 * over, or was for another account, gives way to a new code; the code says
 * how long it lasts, on this machine's clock even when that clock is wrong;
 * and the secret is on disk under the credentials' own permissions and in
 * no output.
 */
import { createServer } from 'node:http'
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { originOf } from '../accounts'
import {
  LoginFinishedElsewhereError,
  browserLogin,
  minutesWords,
  readPoll,
  resumable,
} from '../login'
import { filePendingStore, parsePending } from '../loginPending'
import type { PendingLogin, PendingStore } from '../loginPending'
import type { Server } from 'node:http'
import type { Reporter } from '../output'

type Answer = { status: number; body: Record<string, unknown> }
const PENDING: Answer = { status: 200, body: { status: 'pending' } }
const OK: Answer = {
  status: 200,
  body: {
    status: 'ok',
    key: 'vos_sk_' + 'k'.repeat(40),
    user: { name: 'Ada' },
  },
}

let server: Server | undefined
afterEach(() => {
  server?.close()
  server = undefined
})

/**
 * A platform that issues code after code (`CODE-1`, `CODE-2`, …), each with
 * its own secret, and answers a poll from the script of the secret it is
 * asked about (the last answer repeats).
 */
function platform(
  scripts: Answer[][],
  lifetimeMs = 15 * 60_000,
): Promise<{
  origin: string
  creates: () => number
  polls: (code: number) => number
}> {
  let made = 0
  const polled: number[] = []
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c: Buffer) => (raw += c.toString()))
    req.on('end', () => {
      const send = (a: Answer) => {
        res.writeHead(a.status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(a.body))
      }
      const addr = server?.address()
      const origin = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`
      if (req.url === '/api/cli/login') {
        made++
        return send({
          status: 201,
          body: {
            code: `CODE-${made}`,
            secret: `vos_dc_secret${made}`,
            verifyUrl: `${origin}/cli/auth?code=CODE-${made}`,
            expiresAt: new Date(Date.now() + lifetimeMs).toISOString(),
            interval: 0,
          },
        })
      }
      if (req.url === '/api/cli/login/poll') {
        const secret = (JSON.parse(raw || '{}') as { secret?: string }).secret
        const n = Number(/^vos_dc_secret(\d+)$/.exec(secret ?? '')?.[1] ?? 0)
        const script = scripts[n - 1]
        if (!script)
          return send({
            status: 404,
            body: { error: 'Login request not found' },
          })
        const at = polled[n] ?? 0
        polled[n] = at + 1
        return send(script[Math.min(at, script.length - 1)])
      }
      send({ status: 404, body: { error: 'not found' } })
    })
  })
  return new Promise((resolve) => {
    server?.listen(0, '127.0.0.1', () => {
      const addr = server?.address()
      resolve({
        origin: `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`,
        creates: () => made,
        polls: (code) => polled[code] ?? 0,
      })
    })
  })
}

function capture() {
  const logs: string[] = []
  const events: Record<string, unknown>[] = []
  const r: Reporter = {
    json: true,
    log: (m) => logs.push(m),
    warn: (m) => events.push({ event: 'warning', message: m }),
    event: (o) => events.push(o),
    done: (o) => events.push({ event: 'done', ...o }),
  }
  return { r, logs, events, said: () => JSON.stringify([logs, events]) }
}

/** The store in memory, kept between two runs the way the file is. */
function memory(): PendingStore & { kept: Map<string, PendingLogin> } {
  const kept = new Map<string, PendingLogin>()
  return {
    kept,
    read: (origin) => kept.get(originOf(origin)) ?? null,
    write: (login) => void kept.set(login.origin, login),
    clear: (origin) => void kept.delete(originOf(origin)),
  }
}

/** A shell that stops the command at its `n`th wait. */
const stoppedAt = (n: number) => {
  let waits = 0
  return () =>
    ++waits >= n ? Promise.reject(new Error('stopped')) : Promise.resolve()
}

const base = (over: Record<string, unknown> = {}) => ({
  openBrowser: false,
  sleep: () => Promise.resolve(),
  store: () => '/tmp/test-credentials',
  ...over,
})

describe('a sign-in says how long its code lasts', () => {
  it('in minutes, with what to do when the command stops', async () => {
    const p = await platform([[OK]])
    const out = capture()
    await browserLogin(p.origin, out.r, base({ pending: memory() }))
    expect(out.logs).toContain(
      'The code lasts 15 minutes. If this command stops before you approve, run `vos login` again: it goes on with the same code.',
    )
    const relay = out.events.find((e) => e.event === 'login_await')
    expect(relay).toMatchObject({ code: 'CODE-1', resumed: false })
  })

  it('reads minutes the way a person says them', () => {
    expect(minutesWords(15 * 60_000)).toBe('15 minutes')
    expect(minutesWords(14.6 * 60_000)).toBe('15 minutes')
    expect(minutesWords(60_000)).toBe('1 minute')
    expect(minutesWords(20_000)).toBe('under a minute')
    expect(minutesWords(-5)).toBe('under a minute')
  })

  it('says so when the code ran out, and forgets it', async () => {
    const p = await platform([[PENDING]])
    const pending = memory()
    // each wait takes ten minutes of this machine's clock
    const start = Date.now()
    let waits = 0
    await expect(
      browserLogin(
        p.origin,
        capture().r,
        base({
          pending,
          now: () => start + waits * 10 * 60_000,
          sleep: () => {
            waits++
            return Promise.resolve()
          },
        }),
      ),
    ).rejects.toThrow(
      /no approval before the code ran out \(it lasted 15 minutes\) — run `vos login` again for a new code/,
    )
    expect(pending.kept.size).toBe(0)
  })
})

describe('a login that was stopped is run again', () => {
  it('and goes on with the same code, asking the platform for no new one', async () => {
    const p = await platform([[PENDING, PENDING, PENDING, OK]])
    const pending = memory()
    const first = capture()
    await expect(
      browserLogin(p.origin, first.r, base({ pending, sleep: stoppedAt(2) })),
    ).rejects.toThrow('stopped')
    expect(first.logs).toContain('Confirm this code in the browser: CODE-1')
    // kept: this is what the next run goes on with
    expect(pending.kept.get(p.origin)?.code).toBe('CODE-1')

    let stored = ''
    const second = capture()
    const result = await browserLogin(
      p.origin,
      second.r,
      base({
        pending,
        store: (key: string) => {
          stored = key
          return '/tmp/test-credentials'
        },
      }),
    )
    expect(p.creates()).toBe(1)
    expect(second.logs).toContain('Confirm this code in the browser: CODE-1')
    expect(second.logs[0]).toMatch(
      /^Going on with the sign-in started under a minute ago: the same code, 15 minutes left\.$/,
    )
    expect(second.events.find((e) => e.event === 'login_await')).toMatchObject({
      code: 'CODE-1',
      resumed: true,
    })
    expect(result.user).toBe('Ada')
    expect(stored).toBe(OK.body.key)
    // over: nothing is kept
    expect(pending.kept.size).toBe(0)
    // the secret and the key reached no output, either run
    for (const out of [first, second]) {
      expect(out.said()).not.toContain('vos_dc_')
      expect(out.said()).not.toContain('vos_sk_')
    }
  })

  it('lands at once when the person approved while nothing was waiting', async () => {
    const p = await platform([[PENDING, OK]])
    const pending = memory()
    await expect(
      browserLogin(
        p.origin,
        capture().r,
        base({ pending, sleep: stoppedAt(2) }),
      ),
    ).rejects.toThrow('stopped')

    const out = capture()
    let waited = 0
    const result = await browserLogin(
      p.origin,
      out.r,
      base({
        pending,
        sleep: () => {
          waited++
          return Promise.resolve()
        },
      }),
    )
    expect(result.user).toBe('Ada')
    expect(waited).toBe(0)
    // no code to relay: it was already answered
    expect(out.events.find((e) => e.event === 'login_await')).toBeUndefined()
    expect(p.creates()).toBe(1)
    expect(pending.kept.size).toBe(0)
  })

  it('still goes on when the platform cannot be reached at that first ask', async () => {
    const p = await platform([
      [PENDING, { status: 503, body: {} }, PENDING, OK],
    ])
    const pending = memory()
    await expect(
      browserLogin(
        p.origin,
        capture().r,
        base({ pending, sleep: stoppedAt(2) }),
      ),
    ).rejects.toThrow('stopped')
    const out = capture()
    const result = await browserLogin(p.origin, out.r, base({ pending }))
    expect(result.user).toBe('Ada')
    expect(p.creates()).toBe(1)
    expect(out.logs).toContain('Confirm this code in the browser: CODE-1')
  })
})

describe('a kept sign-in that cannot be gone on with gives way to a new code', () => {
  const keep = (origin: string, over: Partial<PendingLogin> = {}) => {
    const pending = memory()
    pending.write({
      origin,
      secret: 'vos_dc_secret1',
      code: 'CODE-1',
      verifyUrl: `${origin}/cli/auth?code=CODE-1`,
      startedAt: Date.now() - 60_000,
      deadline: Date.now() + 14 * 60_000,
      intervalMs: 0,
      ...over,
    })
    return pending
  }
  const gone: Record<string, Answer> = {
    'ran out on the platform': {
      status: 410,
      body: { status: 'expired', error: 'This login request expired' },
    },
    'is not known to the platform': {
      status: 404,
      body: { error: 'Login request not found' },
    },
    'was denied': {
      status: 403,
      body: { status: 'denied', error: 'The sign-in was denied' },
    },
  }
  for (const [why, answer] of Object.entries(gone))
    it(`when it ${why}`, async () => {
      // the platform has issued code 1 before this test's first create
      const p = await platform([[answer], [OK]])
      await fetch(`${p.origin}/api/cli/login`, { method: 'POST' })
      const pending = keep(p.origin)
      const out = capture()
      const result = await browserLogin(p.origin, out.r, base({ pending }))
      expect(result.user).toBe('Ada')
      expect(p.creates()).toBe(2)
      expect(out.logs).toContain('Confirm this code in the browser: CODE-2')
      expect(out.logs.join('\n')).not.toContain('Going on with')
      expect(out.events.find((e) => e.event === 'login_await')).toMatchObject({
        code: 'CODE-2',
        resumed: false,
      })
    })

  it('when it was asked for another account, without a word to the old one', async () => {
    const p = await platform([[OK]])
    const pending = keep(p.origin, {
      secret: 'vos_dc_secret9',
      account: 'acme',
    })
    const out = capture()
    await browserLogin(p.origin, out.r, base({ pending, account: 'studio' }))
    expect(p.creates()).toBe(1)
    expect(p.polls(9)).toBe(0)
    expect(out.logs).toContain('This terminal asks for @studio.')
  })

  it('when it has too little time left to be approved in', async () => {
    const p = await platform([[OK]])
    const pending = keep(p.origin, {
      secret: 'vos_dc_secret9',
      deadline: Date.now() + 20_000,
    })
    await browserLogin(p.origin, capture().r, base({ pending }))
    expect(p.creates()).toBe(1)
    expect(p.polls(9)).toBe(0)
  })
})

describe('resumable is the rule, pure', () => {
  const kept: PendingLogin = {
    origin: 'https://vos.so',
    secret: 'vos_dc_x',
    code: 'ABCD-EFGH',
    verifyUrl: 'https://vos.so/cli/auth?code=ABCD-EFGH',
    startedAt: 1_000_000,
    deadline: 1_900_000,
    intervalMs: 3000,
  }
  const ask = { origin: 'https://vos.so', now: 1_100_000 }

  it('goes on with this origin, this account, time left', () => {
    expect(resumable(kept, ask)).toBe(kept)
    expect(resumable(null, ask)).toBeNull()
    expect(
      resumable({ ...kept, account: 'Acme' }, { ...ask, account: '@acme' }),
    ).not.toBeNull()
  })

  it('never across origins, accounts, or the last half minute', () => {
    expect(
      resumable(kept, { ...ask, origin: 'http://localhost:6060' }),
    ).toBeNull()
    expect(resumable(kept, { ...ask, account: 'acme' })).toBeNull()
    expect(resumable({ ...kept, account: 'acme' }, ask)).toBeNull()
    expect(resumable(kept, { ...ask, now: 1_880_000 })).toBeNull()
    expect(resumable(kept, { ...ask, now: 2_000_000 })).toBeNull()
  })

  it('never to an approval page somewhere else', () => {
    expect(
      resumable(
        { ...kept, verifyUrl: 'https://vos.so.example.com/cli/auth?code=X' },
        ask,
      ),
    ).toBeNull()
    expect(resumable({ ...kept, verifyUrl: 'not a url' }, ask)).toBeNull()
  })
})

describe('one poll wins the key', () => {
  it('and the one that lost says another vos login finished it', async () => {
    const p = await platform([
      [PENDING, { status: 410, body: { status: 'claimed', error: 'done' } }],
    ])
    const pending = memory()
    await expect(
      browserLogin(p.origin, capture().r, base({ pending })),
    ).rejects.toBeInstanceOf(LoginFinishedElsewhereError)
    expect(pending.kept.size).toBe(0)
  })

  it('at the first ask of a login gone on with, too', async () => {
    const p = await platform([
      [PENDING, { status: 410, body: { status: 'claimed', error: 'done' } }],
    ])
    const pending = memory()
    await expect(
      browserLogin(
        p.origin,
        capture().r,
        base({ pending, sleep: stoppedAt(2) }),
      ),
    ).rejects.toThrow('stopped')
    await expect(
      browserLogin(p.origin, capture().r, base({ pending })),
    ).rejects.toBeInstanceOf(LoginFinishedElsewhereError)
    expect(p.creates()).toBe(1)
    expect(pending.kept.size).toBe(0)
  })
})

describe('a platform that does not answer as itself', () => {
  const down: Answer = { status: 502, body: {} }

  it('is asked again, and the sign-in lands', async () => {
    const p = await platform([[down, down, PENDING, down, OK]])
    const result = await browserLogin(
      p.origin,
      capture().r,
      base({ pending: memory() }),
    )
    expect(result.user).toBe('Ada')
  })

  it('five times running ends the wait and KEEPS the sign-in for the next run', async () => {
    const p = await platform([[down]])
    const pending = memory()
    await expect(
      browserLogin(p.origin, capture().r, base({ pending })),
    ).rejects.toThrow(
      /lost the connection while waiting .* run `vos login` again: it goes on with the same code/,
    )
    expect(p.polls(1)).toBe(5)
    expect(pending.kept.get(p.origin)?.code).toBe('CODE-1')
  })

  it('reads every answer one way', () => {
    const at = (status: number, body: Record<string, unknown> = {}) =>
      readPoll({ status, body }).kind
    expect(at(200, { status: 'pending' })).toBe('pending')
    expect(at(200, { status: 'ok' })).toBe('ok')
    expect(at(429, { status: 'key_limit', error: 'e', hint: 'h' })).toBe('wait')
    expect(at(429)).toBe('wait')
    expect(at(403, { status: 'denied' })).toBe('denied')
    expect(at(410, { status: 'claimed' })).toBe('claimed')
    expect(at(410, { status: 'expired' })).toBe('gone')
    expect(at(404)).toBe('gone')
    expect(at(500)).toBe('transient')
    expect(at(503)).toBe('transient')
    expect(at(400, { error: 'Invalid poll secret' })).toBe('error')
    expect(
      readPoll({
        status: 429,
        body: { status: 'key_limit', error: 'e', hint: 'h' },
      }),
    ).toEqual({ kind: 'wait', note: 'e — h' })
  })
})

describe("the code's end is on the platform's clock", () => {
  it('a machine twenty minutes fast still waits out a fifteen-minute code', async () => {
    const p = await platform([[PENDING, PENDING, OK]])
    const out = capture()
    const fast = 20 * 60_000
    const result = await browserLogin(
      p.origin,
      out.r,
      base({ pending: memory(), now: () => Date.now() + fast }),
    )
    // Read against the platform's clock it has fifteen minutes; against its
    // own, uncorrected, the code ran out five minutes ago and no poll is made.
    expect(result.user).toBe('Ada')
    expect(out.logs.join('\n')).toContain('The code lasts 15 minutes.')
  })

  it('and one twenty minutes slow is told fifteen, not thirty-five', async () => {
    const p = await platform([[OK]])
    const out = capture()
    await browserLogin(
      p.origin,
      out.r,
      base({ pending: memory(), now: () => Date.now() - 20 * 60_000 }),
    )
    expect(out.logs.join('\n')).toContain('The code lasts 15 minutes.')
  })
})

describe('the file beside the credentials', () => {
  const dir = () => mkdtempSync(join(tmpdir(), 'vos-pending-'))
  const login = (origin: string, code: string): PendingLogin => ({
    origin,
    secret: `vos_dc_${code}`,
    code,
    verifyUrl: `${origin}/cli/auth?code=${code}`,
    startedAt: 1_000,
    deadline: 901_000,
    intervalMs: 3000,
  })

  it('keeps one sign-in an origin, private to the person, and is gone when empty', () => {
    const d = dir()
    try {
      const path = join(d, 'vos', 'login-pending')
      const store = filePendingStore(path)
      expect(store.read('https://vos.so')).toBeNull()
      store.write(login('https://vos.so', 'AAAA'))
      store.write(login('http://localhost:6060', 'BBBB'))
      store.write(login('https://vos.so', 'CCCC'))
      expect(store.read('https://vos.so/')?.code).toBe('CCCC')
      expect(store.read('http://localhost:6060')?.code).toBe('BBBB')
      if (process.platform !== 'win32') {
        expect(statSync(path).mode & 0o777).toBe(0o600)
        expect(statSync(join(d, 'vos')).mode & 0o777).toBe(0o700)
      }
      store.clear('https://vos.so')
      expect(store.read('https://vos.so')).toBeNull()
      expect(store.read('http://localhost:6060')?.code).toBe('BBBB')
      store.clear('http://localhost:6060')
      expect(() => statSync(path)).toThrow()
      // clearing what is not there is nothing
      store.clear('https://vos.so')
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })

  it('is never trusted: what is not a sign-in is not read as one', () => {
    const d = dir()
    try {
      const path = join(d, 'login-pending')
      const store = filePendingStore(path)
      writeFileSync(path, 'not json')
      expect(store.read('https://vos.so')).toBeNull()
      writeFileSync(
        path,
        JSON.stringify({
          version: 1,
          logins: {
            // filed under an origin it does not name
            'https://vos.so': login('https://elsewhere.test', 'AAAA'),
            'http://localhost:6060': {
              ...login('http://localhost:6060', 'B'),
              secret: 7,
            },
          },
        }),
      )
      expect(store.read('https://vos.so')).toBeNull()
      expect(store.read('http://localhost:6060')).toBeNull()
      expect(parsePending(null)).toBeNull()
      expect(
        parsePending({ ...login('https://vos.so', 'A'), deadline: 'soon' }),
      ).toBeNull()
      expect(
        parsePending({ ...login('https://vos.so', 'A'), account: 'acme' }),
      ).toMatchObject({ account: 'acme' })
      // a write over a bad file starts it over
      store.write(login('https://vos.so', 'DDDD'))
      expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({
        version: 1,
        logins: { 'https://vos.so': { code: 'DDDD' } },
      })
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })

  it('never fails a sign-in when it cannot be written', () => {
    const d = dir()
    try {
      // a FILE where the directory should be
      writeFileSync(join(d, 'blocked'), 'x')
      const store = filePendingStore(join(d, 'blocked', 'login-pending'))
      expect(() => store.write(login('https://vos.so', 'AAAA'))).not.toThrow()
      expect(store.read('https://vos.so')).toBeNull()
      expect(() => store.clear('https://vos.so')).not.toThrow()
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  })
})
