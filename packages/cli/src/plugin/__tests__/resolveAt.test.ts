/**
 * `--at` on a joined take: a later input's step is named `m1:<step>`, a join
 * names everything else of that input `m1-…`, so `m1-<step>` is read the
 * same way, and a name that matches nothing is answered with the names
 * that do.
 */
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '@vosjs/studio-core'
import { atStepNames, resolveAt } from '../score'
import type { ProjectDoc } from '@vosjs/studio-core'

const meta = (steps: { step: number; id?: string; tStart: number }[]) => ({
  dpr: 1,
  zoom: 1,
  t0: 0,
  durationMs: 6000,
  width: 1280,
  height: 720,
  fps: 30,
  steps: steps.map((s) => ({ ...s, do: 'click', tEnd: s.tStart + 0.5 })),
})

/** Two inputs of 6 s each: the first's steps, then m1's. */
function joined(
  first: { step: number; id?: string; tStart: number }[],
  second: { step: number; id?: string; tStart: number }[],
): ProjectDoc {
  return {
    source: { videoKey: 'recording.webm', cursor: [], meta: meta(first) },
    media: [
      {
        id: 'm1',
        videoKey: 'm1/recording.webm',
        cursor: [],
        meta: meta(second),
      },
    ],
    segments: [
      { in: 0, out: 6 },
      { in: 0, out: 6, media: 'm1' },
    ],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
  } as ProjectDoc
}

const film = joined(
  [
    { step: 0, id: 'open', tStart: 1 },
    { step: 1, id: 'ready', tStart: 3 },
  ],
  [
    { step: 0, id: 'ready', tStart: 2 },
    { step: 1, id: 'share', tStart: 4 },
  ],
)

describe('--at on a joined take', () => {
  it('reads a step only one input has by its bare id', () => {
    expect(resolveAt(film, 'open')).toEqual({ at: 1, via: 'step open (1.00s)' })
    expect(resolveAt(film, 'share')).toEqual({
      at: 10,
      via: 'step m1:share (10.00s)',
    })
  })

  it('reads m1:<step>, and m1-<step> as the same step', () => {
    const colon = resolveAt(film, 'm1:ready')
    expect(colon).toEqual({ at: 8, via: 'step m1:ready (8.00s)' })
    expect(resolveAt(film, 'm1-ready')).toEqual(colon)
    expect(resolveAt(film, 'm1-share').at).toBe(10)
    // By index too.
    expect(resolveAt(film, 'm1:1').at).toBe(10)
    expect(resolveAt(film, 'm1-1').at).toBe(10)
  })

  it('keeps a step whose own id starts like a media id', () => {
    const odd = joined(
      [{ step: 0, id: 'm1-ready', tStart: 1 }],
      [{ step: 0, id: 'ready', tStart: 2 }],
    )
    // The whole name is a step: it wins over the reading as m1:ready.
    expect(resolveAt(odd, 'm1-ready').at).toBe(1)
    expect(resolveAt(odd, 'm1:ready').at).toBe(8)
  })

  it('names the first input as primary when two inputs share an id', () => {
    expect(() => resolveAt(film, 'ready')).toThrow(
      /several inputs carry it; say which: primary:ready, m1:ready/,
    )
    expect(resolveAt(film, 'primary:ready')).toEqual({
      at: 3,
      via: 'step ready (3.00s)',
    })
  })

  it('answers a name that matches nothing with the names that do', () => {
    expect(atStepNames(film)).toBe('open, ready, m1:ready, m1:share')
    expect(() => resolveAt(film, 'm1-missing')).toThrow(
      /no step by that id or index.*Steps here: open, ready, m1:ready, m1:share/,
    )
    expect(() => resolveAt(film, 'm1:missing')).toThrow(
      /m1 has no step missing\. Steps here: open, ready, m1:ready, m1:share/,
    )
    expect(() => resolveAt(film, 'm9:ready')).toThrow(
      /no media m9 in this take\. Steps here:/,
    )
  })

  it('says so when a take records no steps, and cuts a long list short', () => {
    expect(atStepNames(joined([], []))).toBe(
      'this take records no steps; give output seconds',
    )
    const many = joined(
      Array.from({ length: 15 }, (_, i) => ({ step: i, tStart: i * 0.3 })),
      [],
    )
    expect(atStepNames(many)).toBe(
      '0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 and 3 more (vos info lists them)',
    )
  })

  it('still reads plain seconds', () => {
    expect(resolveAt(film, '4.5')).toEqual({ at: 4.5, via: '4.5s' })
  })
})
