import { describe, expect, it } from 'vitest'
import { PageSoundLog, soundSrcForMeta } from '../pageSound'
import type { MediaNote } from '../pageSound'
import { TakeClock } from '../takeClock'
import {
  holdPageSoundToItsFootage,
  pageSoundMedia,
  withPageSound,
} from '../plan'
import type { ProjectDoc } from '@vosjs/studio-core'

/**
 * The page's media notes in the recorder's clock: a stretch heard across
 * an off-camera wait is two stretches, a navigation ends what the old page
 * played, and the plan places one clip per stretch at its output time.
 */
const note = (over: Partial<MediaNote>): MediaNote => ({
  id: 1,
  tag: 'audio',
  src: 'https://app.test/voice.mp3?sig=1',
  kind: 'playing',
  wall: 0,
  t: 0,
  rate: 1,
  paused: false,
  audible: true,
  volume: 0.8,
  duration: 10,
  ab: null,
  ...over,
})

describe('PageSoundLog', () => {
  it('splits a stretch at an off-camera wait and keeps the media time running', () => {
    const clock = new TakeClock(1000)
    const log = new PageSoundLog()
    log.add({ now: 2000, doc: 'a', notes: [note({ wall: 2000 })] }, 2000, 0)
    clock.pause(3000)
    clock.resume(5000)
    log.add(
      {
        now: 6000,
        doc: 'a',
        notes: [note({ kind: 'pause', wall: 6000, t: 4, paused: true })],
      },
      6000,
      1,
    )
    const [h] = log.heard(clock, 7000, 10_000)
    expect(h.src).toBe('https://app.test/voice.mp3?sig=1')
    expect(h.meta).toMatchObject({
      step: 0,
      src: 'https://app.test/voice.mp3',
      volume: 0.8,
      intervals: [
        { at: 1, from: 0, to: 1 },
        { at: 2, from: 3, to: 4 },
      ],
    })
  })

  it('ends what a page played when the page is gone, and reads the page clock through its skew', () => {
    const clock = new TakeClock(0)
    const log = new PageSoundLog()
    // The page's clock runs 500 ms behind the recorder's.
    log.add({ now: 500, doc: 'a', notes: [note({ wall: 500 })] }, 1000)
    log.add({ now: 2500, doc: 'a', notes: [] }, 3000)
    log.add({ now: 9000, doc: 'b', notes: [] }, 9500)
    const [h] = log.heard(clock, 10_000, 20_000)
    expect(h.meta.intervals).toEqual([{ at: 1, from: 0, to: 2 }])
  })

  it('says a muted play is not heard, and a video that decoded no sound is not either', () => {
    const clock = new TakeClock(0)
    const log = new PageSoundLog()
    log.add(
      {
        now: 0,
        doc: 'a',
        notes: [
          note({ id: 1, tag: 'video', audible: false, src: '/bg.webm' }),
          note({ id: 2, tag: 'video', ab: 0, src: '/silent.webm' }),
        ],
      },
      0,
    )
    const heard = log.heard(clock, 3000, 5000)
    expect(heard.map((h) => h.meta.muted)).toEqual([true, true])
    expect(heard.every((h) => h.meta.intervals.length === 0)).toBe(true)
  })

  it('keeps no query, and a blob or data address by its scheme', () => {
    expect(soundSrcForMeta('https://a.test/x.mp3?token=1#t')).toBe(
      'https://a.test/x.mp3',
    )
    expect(soundSrcForMeta('blob:https://a.test/123')).toBe('blob:')
    expect(soundSrcForMeta('data:audio/wav;base64,AAAA')).toBe(
      'data:audio/wav;',
    )
  })
})

describe('withPageSound', () => {
  const doc = (): ProjectDoc =>
    ({
      source: { meta: { durationMs: 10_000 } },
      segments: [{ in: 0, out: 10 }],
      speed: [
        { id: 's1', in: 0, out: 2, rate: 2, source: 'auto' },
        { id: 's2', in: 4, out: 6, rate: 2, source: 'auto' },
      ],
      audio: [
        {
          id: 'bed',
          key: 'music/bed.mp3',
          name: 'bed',
          start: 0,
          in: 0,
          out: 9,
          duration: 9,
          gain: 0.4,
          fadeIn: 0,
          fadeOut: 0,
        },
        {
          id: 'old',
          key: 'page-sound/old.mp3',
          name: 'old',
          start: 1,
          in: 0,
          out: 1,
          duration: 1,
          gain: 1,
          fadeIn: 0,
          fadeOut: 0,
          source: 'page',
        },
      ],
    }) as unknown as ProjectDoc

  it('places one clip per stretch at its output time and replaces only page clips', () => {
    const d = withPageSound(doc(), [
      {
        src: 'https://app.test/voice.mp3',
        file: 'page-sound/voice.mp3',
        duration: 3,
        volume: 0.5,
        intervals: [{ at: 4.5, from: 0, to: 1.5 }],
      },
      { src: 'https://app.test/bg.webm', intervals: [], muted: true },
    ])
    // The auto speed over the heard stretch went; the one before it stayed,
    // so the clip sits at 1 s (0..2 at 2x) + 2.5 s.
    expect(d.speed?.map((s) => s.id)).toEqual(['s1'])
    expect(d.audio.map((a) => a.id)).toEqual(['bed', 'page-1-1'])
    expect(d.audio[1]).toMatchObject({
      key: 'page-sound/voice.mp3',
      name: 'voice.mp3',
      start: 3.5,
      in: 0,
      out: 1.5,
      duration: 3,
      gain: 0.5,
      source: 'page',
    })
  })

  it('places nothing for a stretch with no file, and still clears the old page clips', () => {
    const d = withPageSound(doc(), [
      {
        src: 'https://app.test/voice.mp3',
        intervals: [{ at: 1, from: 0, to: 1 }],
      },
    ])
    expect(d.audio.map((a) => a.id)).toEqual(['bed'])
    expect(d.speed).toHaveLength(2)
  })
})

/**
 * A film of several takes: every take's page played its own sound, and each
 * is placed over that take's footage. Before, only the first take's was
 * known, and a re-plan deleted any other's.
 */
describe('withPageSound in a film of several takes', () => {
  const voice = (file: string, at: number, to: number) => ({
    src: `https://app.test/${file}`,
    file,
    duration: to,
    intervals: [{ at, from: 0, to }],
  })
  /** The primary plays 0..10, then m1's 2..8, then m2's 0..5. */
  const film = (): ProjectDoc =>
    ({
      source: { meta: { durationMs: 10_000 } },
      segments: [
        { in: 0, out: 10 },
        { in: 2, out: 8, media: 'm1' },
        { in: 0, out: 5, media: 'm2' },
      ],
      media: [
        {
          id: 'm1',
          meta: {
            durationMs: 9000,
            media: [voice('m1/page-sound/demo.mp3', 3, 2)],
          },
        },
        {
          id: 'm2',
          meta: {
            durationMs: 5000,
            media: [voice('m2/page-sound/outro.mp3', 1, 3)],
          },
        },
      ],
      audio: [],
    }) as unknown as ProjectDoc

  it("places each take's sound over its own footage, under ids of its own", () => {
    const d = withPageSound(film(), [voice('page-sound/intro.mp3', 4, 2)])
    expect(
      d.audio.map((a) => [a.id, a.key, a.start, a.in, a.out, a.source]),
    ).toEqual([
      ['page-1-1', 'page-sound/intro.mp3', 4, 0, 2, 'page'],
      // m1 starts at 10 s and its 3 s is 1 s into its clip
      ['m1-page-1-1', 'm1/page-sound/demo.mp3', 11, 0, 2, 'page'],
      // m2 starts at 16 s
      ['m2-page-1-1', 'm2/page-sound/outro.mp3', 17, 0, 3, 'page'],
    ])
  })

  it('a second plan places them again and deletes none', () => {
    const primary = [voice('page-sound/intro.mp3', 4, 2)]
    const once = withPageSound(film(), primary)
    const first = structuredClone(once.audio)
    const twice = withPageSound(once, primary)
    expect(twice.audio).toEqual(first)
  })

  it('a take with no page sound of its own places none, and the others stand', () => {
    const d = film()
    delete (d.media as unknown as { meta: { media?: unknown } }[])[0].meta.media
    withPageSound(d, undefined)
    expect(d.audio.map((a) => a.id)).toEqual(['m2-page-1-1'])
  })

  it('places nothing for a stretch heard over footage the cut no longer holds', () => {
    const d = film()
    // heard at 8.5 s of m1, whose kept footage ends at 8 s
    ;(d.media as unknown as { meta: { media: unknown[] } }[])[0].meta.media = [
      voice('m1/page-sound/demo.mp3', 8.5, 0.4),
    ]
    withPageSound(d, undefined)
    expect(d.audio.map((a) => a.id)).toEqual(['m2-page-1-1'])
  })

  it("snaps a stretch heard in cut footage to the take's next kept piece", () => {
    const d = film()
    // heard at 1 s of m1, before its kept footage starts at 2 s
    ;(d.media as unknown as { meta: { media: unknown[] } }[])[0].meta.media = [
      voice('m1/page-sound/demo.mp3', 1, 1.5),
    ]
    withPageSound(d, undefined)
    expect(d.audio[0]).toMatchObject({ id: 'm1-page-1-1', start: 10 })
  })

  it("drops a take's auto speed span over its own heard stretch, and nobody else's", () => {
    const d = film()
    d.speed = [
      { id: 'p', in: 3, out: 4, rate: 2, source: 'auto' },
      { id: 'a', in: 3, out: 4, rate: 2, source: 'auto', media: 'm1' },
      { id: 'kept', in: 6, out: 7, rate: 2, source: 'auto', media: 'm1' },
      { id: 'mine', in: 3.5, out: 4.5, rate: 2, source: 'manual', media: 'm1' },
    ] as unknown as ProjectDoc['speed']
    withPageSound(d, undefined)
    // m1 heard 3..5 s: its auto span there goes; the primary's span at the
    // same seconds, m1's elsewhere, and a hand-made one all stay.
    expect(d.speed?.map((sp) => sp.id)).toEqual(['p', 'kept', 'mine'])
  })

  it('stops a sound where its take gives way to the next, with a short fade', () => {
    const d = film()
    // heard from 7 s of m1 for 4 s; m1's kept footage ends 1 s later
    ;(d.media as unknown as { meta: { media: unknown[] } }[])[0].meta.media = [
      voice('m1/page-sound/demo.mp3', 7, 4),
    ]
    withPageSound(d, [voice('page-sound/intro.mp3', 9, 5)])
    const by = Object.fromEntries(d.audio.map((a) => [a.id, a]))
    // the primary's ends with the primary's footage at 10 s
    expect(by['page-1-1']).toMatchObject({ start: 9, in: 0, out: 1 })
    expect(by['page-1-1'].fadeOut).toBe(0.15)
    // m1's 7 s plays at 15 s; m1 ends at 16 s
    expect(by['m1-page-1-1']).toMatchObject({ start: 15, in: 0, out: 1 })
    // the LAST take's rings past the footage, as a take of one recording does
    expect(by['m2-page-1-1']).toMatchObject({ start: 17, out: 3, fadeOut: 0 })
  })
})

describe('holdPageSoundToItsFootage', () => {
  const clip = (id: string, start: number, len: number, over = {}) => ({
    id,
    key: `${id}.mp3`,
    name: id,
    start,
    in: 0,
    out: len,
    duration: len,
    gain: 1,
    fadeIn: 0,
    fadeOut: 0,
    source: 'page',
    ...over,
  })
  const film = (audio: unknown[], segments?: unknown[]): ProjectDoc =>
    ({
      source: { meta: { durationMs: 10_000 } },
      segments: segments ?? [
        { in: 0, out: 10 },
        { in: 0, out: 6, media: 'm1' },
      ],
      media: [{ id: 'm1', meta: { durationMs: 6000 } }],
      audio,
    }) as unknown as ProjectDoc

  it('never touches a take of one recording', () => {
    const d = {
      source: { meta: { durationMs: 10_000 } },
      segments: [{ in: 0, out: 4 }],
      audio: [clip('page-1-1', 3, 5)],
    } as unknown as ProjectDoc
    expect(holdPageSoundToItsFootage(d)).toEqual({ cut: [], dropped: [] })
    expect(d.audio[0].out).toBe(5)
  })

  it('cuts only page sound, and only where another recording follows', () => {
    const d = film([
      clip('page-1-1', 8, 5),
      clip('score', 8, 30, { source: undefined }),
      clip('m1-page-1-1', 14, 9),
      clip('page-2-1', 2, 3),
    ])
    expect(holdPageSoundToItsFootage(d)).toEqual({
      cut: ['page-1-1'],
      dropped: [],
    })
    expect(d.audio.map((a) => [a.id, a.out])).toEqual([
      ['page-1-1', 2],
      ['score', 30],
      ['m1-page-1-1', 9],
      ['page-2-1', 3],
    ])
  })

  it('keeps a longer fade someone set, and drops a clip with nothing left to hear', () => {
    const d = film([
      clip('page-1-1', 8, 5, { fadeOut: 0.6 }),
      clip('page-2-1', 9.98, 5),
    ])
    expect(holdPageSoundToItsFootage(d)).toEqual({
      cut: ['page-1-1'],
      dropped: ['page-2-1'],
    })
    expect(d.audio).toHaveLength(1)
    expect(d.audio[0].fadeOut).toBe(0.6)
  })

  it('a short remainder fades over a quarter of it', () => {
    const d = film([clip('page-1-1', 9.6, 5)])
    holdPageSoundToItsFootage(d)
    expect(d.audio[0]).toMatchObject({ out: 0.4, fadeOut: 0.1 })
  })

  it('leaves a clip someone moved off its own footage', () => {
    // the primary's page sound, dragged over m1's scene
    const d = film([clip('page-1-1', 12, 9)])
    expect(holdPageSoundToItsFootage(d).cut).toEqual([])
    expect(d.audio[0].out).toBe(9)
  })

  it("runs through a take's consecutive pieces, and stops at the first of another's", () => {
    // primary 0..4, primary 6..10 (a cut), m1, then the primary again
    const d = film(
      [clip('page-1-1', 3, 20), clip('page-2-1', 15, 20)],
      [
        { in: 0, out: 4 },
        { in: 6, out: 10 },
        { in: 0, out: 6, media: 'm1' },
        { in: 10, out: 12 },
      ],
    )
    holdPageSoundToItsFootage(d)
    // the first: through both pieces, to 8 s; the second is over the film's
    // last footage and rings on
    expect(d.audio.map((a) => a.out)).toEqual([5, 20])
  })

  it('reads whose page a clip was heard on from its id', () => {
    const doc = {
      media: [{ id: 'm1' }, { id: 'm10' }],
    } as unknown as ProjectDoc
    const of = (id: string, source?: 'page') =>
      pageSoundMedia({ id, source }, doc)
    const page = (id: string) => of(id, 'page')
    expect(page('page-1-1')).toBe('')
    expect(page('m1-page-1-1')).toBe('m1')
    expect(page('m10-page-2-1')).toBe('m10')
    // an id no media of the film holds is the primary's
    expect(page('m7-page-1-1')).toBe('')
    expect(of('m1-page-1-1')).toBeNull()
    expect(of('m1-sound')).toBeNull()
  })
})
