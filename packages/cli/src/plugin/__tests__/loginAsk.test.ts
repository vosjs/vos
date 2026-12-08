/**
 * Which account `vos login` asks the approval page to select, and that the
 * ask reaches the platform: a real in-process server reads the request.
 */
import { createServer } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import { browserLogin, loginAsk } from '../login'
import type { Server } from 'node:http'
import type { Reporter } from '../output'

const origin = 'https://vos.so'

describe('loginAsk', () => {
  it('asks for nothing when nothing names an account', () => {
    expect(loginAsk({ origin })).toBeUndefined()
    expect(loginAsk({ origin, directory: null })).toBeUndefined()
  })

  it('takes --account first, then VOS_ACCOUNT, without the @', () => {
    expect(loginAsk({ origin, flag: '@acme', env: 'other' })).toBe('acme')
    expect(loginAsk({ origin, env: 'beta' })).toBe('beta')
  })

  it('takes the account the directory remembers for this origin', () => {
    expect(
      loginAsk({
        origin,
        directory: {
          origin: 'https://vos.so/',
          account: { id: 'org1', handle: 'acme' },
        },
      }),
    ).toBe('acme')
    expect(
      loginAsk({
        origin,
        directory: { account: { id: 'org1', handle: null } },
      }),
    ).toBe('org1')
  })

  it('ignores a directory pushed to another origin', () => {
    expect(
      loginAsk({
        origin,
        directory: {
          origin: 'http://localhost:6060',
          account: { id: 'org1', handle: 'acme' },
        },
      }),
    ).toBeUndefined()
  })

  it('never sends something that is not shaped like a handle or an id', () => {
    expect(loginAsk({ origin, flag: 'not a handle' })).toBeUndefined()
    expect(loginAsk({ origin, flag: 'x'.repeat(65) })).toBeUndefined()
    expect(loginAsk({ origin, flag: '  ', env: 'acme' })).toBe('acme')
  })
})

let server: Server | undefined

afterEach(async () => {
  await new Promise<void>((resolve) => {
    if (!server) return resolve()
    server.close(() => resolve())
  })
  server = undefined
})

function serveAndRead(): Promise<{
  base: string
  bodies: Record<string, unknown>[]
}> {
  const bodies: Record<string, unknown>[] = []
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()))
    req.on('end', () => {
      if (req.url === '/api/cli/login') {
        bodies.push(JSON.parse(raw || '{}') as Record<string, unknown>)
        res.writeHead(201, { 'content-type': 'application/json' })
        res.end(
          JSON.stringify({
            code: 'ABCD-EFGH',
            secret: 'vos_dc_' + '1'.repeat(40),
            verifyUrl: 'http://x.test/cli/auth?code=ABCD-EFGH&account=acme',
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
            interval: 0,
          }),
        )
        return
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify({
          status: 'ok',
          key: 'vos_sk_' + '2'.repeat(40),
          user: { id: 'org1', username: 'acme', name: 'Acme', kind: 'org' },
        }),
      )
    })
  })
  return new Promise((resolve) => {
    server?.listen(0, '127.0.0.1', () => {
      const addr = server?.address()
      resolve({
        base: `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`,
        bodies,
      })
    })
  })
}

const reporter = (logs: string[]): Reporter => ({
  json: true,
  log: (m) => logs.push(m),
  warn: () => {},
  event: () => {},
  done: () => {},
})

describe('browserLogin sends the ask', () => {
  it('puts the account on the login request, and says so', async () => {
    const { base, bodies } = await serveAndRead()
    const logs: string[] = []
    await browserLogin(base, reporter(logs), {
      openBrowser: false,
      sleep: () => Promise.resolve(),
      store: () => '/tmp/test-credentials',
      pending: { read: () => null, write: () => {}, clear: () => {} },
      account: 'acme',
    })
    expect(bodies[0].account).toBe('acme')
    expect(logs).toContain('This terminal asks for @acme.')
  })

  it('sends no account when none was asked', async () => {
    const { base, bodies } = await serveAndRead()
    await browserLogin(base, reporter([]), {
      openBrowser: false,
      sleep: () => Promise.resolve(),
      store: () => '/tmp/test-credentials',
      pending: { read: () => null, write: () => {}, clear: () => {} },
    })
    expect('account' in bodies[0]).toBe(false)
  })
})
