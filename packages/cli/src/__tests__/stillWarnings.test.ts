import { describe, expect, it } from 'vitest'
import {
  renderTimeoutMs,
  STILL_TIMEOUT_MS,
  stillWarnings,
  timedOutMessage,
} from '../render'

describe('a still is checked before anyone looks at it', () => {
  it('says a fully transparent frame, naming alpha as the likely cause', () => {
    const w = stillWarnings({ transparent: true, flat: true }, [])
    expect(w).toHaveLength(1)
    expect(w[0]).toMatch(/fully transparent/)
    expect(w[0]).toMatch(/blend/)
  })

  it('says a flat frame that is not transparent', () => {
    const w = stillWarnings({ transparent: false, flat: true }, [])
    expect(w).toEqual([expect.stringMatching(/single flat colour/)])
  })

  it('passes a picture, and says what the page threw', () => {
    expect(stillWarnings({ transparent: false, flat: false }, [])).toEqual([])
    const w = stillWarnings({ transparent: false, flat: false }, [
      'a',
      'b',
      'c',
      'd',
      'e',
    ])
    expect(w).toEqual([
      'the page threw: a',
      'the page threw: b',
      'the page threw: c',
      'the page threw 2 more errors',
    ])
  })

  it("says the engine's own notes, without the tag, once each", () => {
    const note =
      '[vos] createContent returned 1 object that no scene holds, so it draws nothing: add it with ctx.scene.add() (content.objects only lists what the program added, for cleanup).'
    const w = stillWarnings(
      { transparent: false, flat: true },
      [],
      [note, note],
    )
    expect(w).toEqual([
      expect.stringMatching(/single flat colour/),
      expect.stringMatching(
        /^createContent returned 1 object that no scene holds/,
      ),
    ])
  })
})

describe('a page that ran out of time', () => {
  it('says how long it had and how to give it longer', () => {
    const m = timedOutMessage(STILL_TIMEOUT_MS, [])
    expect(m).toMatch(/timed out after 120s/)
    expect(m).toMatch(/--timeout <seconds>/)
  })

  it('carries what the page threw, three at most', () => {
    const m = timedOutMessage(5000, ['a', 'b', 'c', 'd'])
    expect(m).toContain('page errors: a | b | c)')
    expect(m).not.toContain('| d')
  })

  it('gives a video longer the more frames it draws', () => {
    expect(renderTimeoutMs(10, 30)).toBeGreaterThan(renderTimeoutMs(5, 30))
    expect(renderTimeoutMs(5, 30)).toBe(90_000 + 5 * 30 * 400)
  })
})
