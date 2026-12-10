/**
 * A page's sound is placed in output seconds when the take is planned. An
 * edit to the cut afterwards (a speed span, a trim) moves the footage
 * moment it was heard at and leaves the clip behind: `stalePageSound` is
 * the read that says which clips, and where they belong now.
 */
import { describe, expect, it } from 'vitest'
import { stalePageSound, withPageSound } from '../plan'
import type { ProjectDoc } from '@vosjs/studio-core'

const voice = (file: string, at: number, to: number) => ({
  src: `https://app.test/${file}`,
  file,
  duration: to,
  intervals: [{ at, from: 0, to }],
})

/** One recording of 20 s whose page spoke at 12 s. */
const take = (): ProjectDoc =>
  ({
    source: { meta: { durationMs: 20_000 } },
    segments: [{ in: 0, out: 20 }],
    audio: [],
  }) as unknown as ProjectDoc
const played = [voice('page-sound/voice.mp3', 12, 3)]

/** The primary plays 0..10, then m1's 0..8 with its page speaking at 4 s. */
const film = (): ProjectDoc =>
  ({
    source: { meta: { durationMs: 10_000 } },
    segments: [
      { in: 0, out: 10 },
      { in: 0, out: 8, media: 'm1' },
    ],
    media: [
      {
        id: 'm1',
        meta: {
          durationMs: 8000,
          media: [voice('m1/page-sound/demo.mp3', 4, 2)],
        },
      },
    ],
    audio: [],
  }) as unknown as ProjectDoc

describe('stalePageSound', () => {
  it('says nothing of a take just planned', () => {
    const d = withPageSound(take(), played)
    expect(d.audio.map((a) => [a.id, a.start])).toEqual([['page-1-1', 12]])
    expect(stalePageSound(d, played)).toEqual([])
  })

  it('names a clip a speed span left behind, with where its moment plays now', () => {
    const d = withPageSound(take(), played)
    // A person speeds up 2..9 (7 s of footage) to 2×: everything after it
    // plays 3.5 s sooner, and the clip is still at 12 s.
    d.speed = [{ id: 'fast', in: 2, out: 9, rate: 2, source: 'manual' }]
    expect(stalePageSound(d, played)).toEqual([
      { id: 'page-1-1', start: 12, want: 8.5 },
    ])
    // Placing again is the fix, and it is then in place.
    const again = withPageSound(d, played)
    expect(again.audio.map((a) => [a.id, a.start])).toEqual([['page-1-1', 8.5]])
    expect(stalePageSound(again, played)).toEqual([])
  })

  it('names a clip a trim left behind', () => {
    const d = withPageSound(take(), played)
    d.segments = [{ in: 5, out: 20 }]
    expect(stalePageSound(d, played)).toEqual([
      { id: 'page-1-1', start: 12, want: 7 },
    ])
  })

  it('names a clip whose moment the cut no longer holds', () => {
    const d = withPageSound(film(), undefined)
    // m1 is trimmed to its first 3 s: the 4 s its page spoke at is gone,
    // and the placer would place nothing for it.
    d.segments = [
      { in: 0, out: 10 },
      { in: 0, out: 3, media: 'm1' },
    ]
    expect(stalePageSound(d, undefined)).toEqual([
      { id: 'm1-page-1-1', start: 14, want: null },
    ])
    expect(withPageSound(d, undefined).audio).toEqual([])
  })

  it('allows a twentieth of a second, and no more', () => {
    const d = withPageSound(take(), played)
    d.audio[0].start = 12.04
    expect(stalePageSound(d, played)).toEqual([])
    d.audio[0].start = 12.2
    expect(stalePageSound(d, played)).toEqual([
      { id: 'page-1-1', start: 12.2, want: 12 },
    ])
  })

  it('reads only page sound: a score that sits anywhere is not its business', () => {
    const d = withPageSound(take(), played)
    d.speed = [{ id: 'fast', in: 2, out: 9, rate: 2, source: 'manual' }]
    d.audio.push({
      id: 'score',
      key: 'music/bed.mp3',
      name: 'bed',
      start: 0,
      in: 0,
      out: 9,
      duration: 9,
      gain: 0.4,
      fadeIn: 0,
      fadeOut: 0,
    })
    expect(stalePageSound(d, played).map((s) => s.id)).toEqual(['page-1-1'])
  })

  it('does not name a clip that was never placed (left out, or deleted)', () => {
    const d = withPageSound(take(), played)
    d.audio = []
    d.speed = [{ id: 'fast', in: 2, out: 9, rate: 2, source: 'manual' }]
    expect(stalePageSound(d, played)).toEqual([])
  })

  it('holds a later input of a joined film to ITS footage', () => {
    const d = withPageSound(film(), undefined)
    // m1 starts at 10 s and its page spoke 4 s in.
    expect(d.audio.map((a) => [a.id, a.start])).toEqual([['m1-page-1-1', 14]])
    expect(stalePageSound(d, undefined)).toEqual([])
    // The first input is trimmed by 4 s: m1 starts at 6 s now.
    d.segments = [
      { in: 0, out: 6 },
      { in: 0, out: 8, media: 'm1' },
    ]
    expect(stalePageSound(d, undefined)).toEqual([
      { id: 'm1-page-1-1', start: 14, want: 10 },
    ])
  })

  it('says nothing of a media whose sound was never fetched', () => {
    // No file: there is no placement to hold a clip to, so no verdict.
    const d = film()
    d.media![0].meta!.media = [
      { ...voice('x', 4, 2), file: undefined } as never,
    ]
    d.audio = [
      {
        id: 'm1-page-1-1',
        key: 'm1/page-sound/demo.mp3',
        name: 'demo',
        start: 3,
        in: 0,
        out: 2,
        duration: 2,
        gain: 1,
        fadeIn: 0,
        fadeOut: 0,
        source: 'page',
      },
    ]
    expect(stalePageSound(d, undefined)).toEqual([])
  })
})

describe('withPageSound, placing again', () => {
  it('keeps what someone said a page clip is', () => {
    const d = withPageSound(take(), played)
    expect(d.audio[0].kind).toBeUndefined()
    // A person names the page's sound a voice, then changes the cut.
    d.audio[0].kind = 'voice'
    d.speed = [{ id: 'fast', in: 2, out: 9, rate: 2, source: 'manual' }]
    const again = withPageSound(d, played)
    expect(again.audio.map((a) => [a.id, a.start, a.kind])).toEqual([
      ['page-1-1', 8.5, 'voice'],
    ])
  })

  it('does not carry a kind to another file placed under the same id', () => {
    const d = withPageSound(take(), played)
    d.audio[0].kind = 'music'
    const other = [voice('page-sound/other.mp3', 12, 3)]
    expect(withPageSound(d, other).audio[0].kind).toBeUndefined()
  })
})
