import { describe, expect, it } from 'vitest'
import { buildEncodePage } from '../encodePage'

const opts = {
  framesIndexUrl: 'http://127.0.0.1:1/t/x/frames.json',
  metaUrl: 'http://127.0.0.1:1/t/x/meta.json',
  framesBaseUrl: 'http://127.0.0.1:1/t/x/frames/',
  save: { method: 'POST' as const, url: 'http://127.0.0.1:1/t/x/save' },
}

describe('buildEncodePage', () => {
  it('imports mediabunny from esm.sh at the pinned version by default', () => {
    const html = buildEncodePage(opts)
    expect(html).toMatch(
      /import\("https:\/\/esm\.sh\/mediabunny@\d+\.\d+\.\d+\?target=es2022"\)/,
    )
  })

  it("imports mediabunny from the host's mirror when told", () => {
    const url =
      'https://assets.example/esm/mediabunny@1.55.7/dist/bundles/mediabunny.mjs'
    const html = buildEncodePage({ ...opts, mediabunnyUrl: url })
    expect(html).toContain(`import(${JSON.stringify(url)})`)
    expect(html).not.toContain('esm.sh')
  })

  it('tries a second address when the first cannot be loaded', () => {
    const first =
      'https://assets.example/esm/mediabunny@1.55.7/dist/bundles/mediabunny.mjs'
    const second = 'https://esm.sh/mediabunny@1.55.7?target=es2022'
    const html = buildEncodePage({
      ...opts,
      mediabunnyUrl: first,
      mediabunnyFallbackUrl: second,
    })
    expect(html).toContain(
      `await import(${JSON.stringify(first)}).catch(() => import(${JSON.stringify(second)}))`,
    )
    // Naming the same address twice is one import.
    expect(
      buildEncodePage({
        ...opts,
        mediabunnyUrl: first,
        mediabunnyFallbackUrl: first,
      }),
    ).not.toContain('.catch(() => import(')
  })
})

/**
 * A browser driven over the debugging protocol reports a request body made
 * of bytes to its driver whole, in one message, and a driver cannot hold
 * one past about 95 MiB: the recording of a long take killed the process
 * that was waiting for it. A Blob body is not reported.
 */
describe('the encode page hands its recording over as a Blob', () => {
  it('never puts the encoded bytes themselves in the request', () => {
    const html = buildEncodePage(opts)
    expect(html).toContain("body: new Blob([buf], { type: 'video/webm' })")
    expect(html).not.toMatch(/body:\s*buf\b/)
    expect(html).not.toMatch(/body:\s*output\.target\.buffer/)
  })

  it('still fails in words when the save is refused', () => {
    expect(buildEncodePage(opts)).toContain("'save failed: '")
  })
})
