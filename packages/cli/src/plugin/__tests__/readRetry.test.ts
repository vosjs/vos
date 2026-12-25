import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiJson, fetchRead, readPlatform } from '../platform'
import { fetchMusicCatalog } from '../music'
import { fetchBackdropSet } from '../backdrops'

/**
 * A read that got no answer is asked once more, and one that still gets
 * none is said with where it went and why. `vos music pick` used to fail on
 * one dropped connection with Node's bare "fetch failed": its catalog read
 * was the one platform request with neither the second try nor the words.
 */
const dropped = (code: string): TypeError =>
  Object.assign(new TypeError('fetch failed'), { cause: { code } })
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

/** A network that answers each call with the next thing in `script`. */
const network = (...script: (Response | Error)[]) => {
  const calls: { url: string; method: string }[] = []
  const stub = vi.fn((url: string, init?: RequestInit) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET' })
    const next = script.shift()
    if (!next) return Promise.reject(new Error('the test asked too often'))
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next)
  })
  vi.stubGlobal('fetch', stub)
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('a read that got no answer is asked once more', () => {
  it('answers from the second try when the first was dropped', async () => {
    const calls = network(dropped('ECONNRESET'), json({ ok: 1 }))
    const res = await fetchRead('https://vos.example/api/music', {}, 1)
    expect(await res.json()).toEqual({ ok: 1 })
    expect(calls).toHaveLength(2)
  })

  it('throws the second failure as it came, and asks no third time', async () => {
    const calls = network(dropped('ECONNRESET'), dropped('ETIMEDOUT'))
    await expect(fetchRead('https://vos.example/x', {}, 1)).rejects.toThrow(
      'fetch failed',
    )
    expect(calls).toHaveLength(2)
  })

  it("asks again past a gateway's answer, and hands back the second one", async () => {
    for (const status of [502, 503, 504]) {
      const calls = network(json({}, status), json({ ok: 1 }))
      const res = await fetchRead('https://vos.example/x', {}, 1)
      expect(res.status, String(status)).toBe(200)
      expect(calls).toHaveLength(2)
    }
    const calls = network(json({}, 503), json({}, 503))
    expect((await fetchRead('https://vos.example/x', {}, 1)).status).toBe(503)
    expect(calls).toHaveLength(2)
  })

  it('never asks again once the platform itself answered', async () => {
    for (const status of [200, 401, 404, 429, 500]) {
      const calls = network(json({}, status))
      const res = await fetchRead('https://vos.example/x', {}, 1)
      expect(res.status).toBe(status)
      expect(calls, String(status)).toHaveLength(1)
    }
  })

  it('never repeats a write, dropped or not', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'post']) {
      const calls = network(dropped('ECONNRESET'), json({ ok: 1 }))
      await expect(
        fetchRead('https://vos.example/x', { method, body: '{}' }, 1),
      ).rejects.toThrow('fetch failed')
      expect(calls, method).toHaveLength(1)
    }
    const calls = network(json({}, 503), json({ ok: 1 }))
    const res = await fetchRead('https://vos.example/x', { method: 'POST' }, 1)
    expect(res.status).toBe(503)
    expect(calls).toHaveLength(1)
  })
})

describe('the platform request wrapper', () => {
  it('reads through one dropped connection', async () => {
    const calls = network(dropped('ECONNRESET'), json({ id: 'v1' }))
    vi.useFakeTimers()
    try {
      const reading = apiJson('https://vos.example', '/api/vos/v1')
      await vi.runAllTimersAsync()
      const res = await reading
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ id: 'v1' })
    } finally {
      vi.useRealTimers()
    }
    expect(calls.map((c) => c.method)).toEqual(['GET', 'GET'])
  })

  it('sends a write once, and says where it could not reach', async () => {
    const calls = network(dropped('ECONNRESET'), json({ id: 'v1' }))
    await expect(
      apiJson('https://vos.example', '/api/vos', {
        method: 'POST',
        body: { title: 't' },
      }),
    ).rejects.toThrow(
      'could not reach https://vos.example (fetch failed: ECONNRESET)',
    )
    expect(calls).toHaveLength(1)
  })
})

describe('a public read of the platform', () => {
  it('names the origin and the reason when it never answers', async () => {
    network(dropped('ECONNRESET'), dropped('ECONNREFUSED'))
    await expect(
      readPlatform('https://vos.example/', '/api/music', 1),
    ).rejects.toThrow(
      'could not reach https://vos.example (fetch failed: ECONNREFUSED); is it the origin you meant? (--origin, or VOS_ORIGIN)',
    )
  })

  it('names the address and the status when the answer is no success', async () => {
    network(json({}, 500))
    await expect(
      readPlatform('https://vos.example', '/api/music', 1),
    ).rejects.toThrow('GET https://vos.example/api/music answered 500')
  })

  it('reads the music catalog through one dropped connection', async () => {
    const calls = network(
      dropped('UND_ERR_SOCKET'),
      json({ tracks: [{ slug: 'a' }], sfx: 'not a list' }),
    )
    vi.useFakeTimers()
    try {
      const reading = fetchMusicCatalog('https://vos.example')
      await vi.runAllTimersAsync()
      expect(await reading).toEqual({ tracks: [{ slug: 'a' }], sfx: [] })
    } finally {
      vi.useRealTimers()
    }
    expect(calls.map((c) => c.url)).toEqual([
      'https://vos.example/api/music',
      'https://vos.example/api/music',
    ])
  })

  it('never says a bare "fetch failed" for the catalog or the backdrops', async () => {
    for (const read of [fetchMusicCatalog, fetchBackdropSet]) {
      network(dropped('ENOTFOUND'), dropped('ENOTFOUND'))
      vi.useFakeTimers()
      try {
        const reading = read('https://vos.example').then(
          () => 'answered',
          (e: Error) => e.message,
        )
        await vi.runAllTimersAsync()
        const said = await reading
        expect(said).toContain('could not reach https://vos.example')
        expect(said).toContain('ENOTFOUND')
        expect(said).not.toBe('fetch failed')
      } finally {
        vi.useRealTimers()
      }
    }
  })
})
