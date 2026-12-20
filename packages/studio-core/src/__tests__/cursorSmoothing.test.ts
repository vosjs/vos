import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { lerpArray, mapTime, sample } from '@vosjs/timeline'
import { lowerToComposition } from '../lower/lowerToComposition'
import {
  CURSOR_IDLE_FADE_IN,
  CURSOR_IDLE_HOLD,
  cursorIdleFade,
} from '../lower/cursorIdle'
import {
  CURSOR_OMEGA,
  CURSOR_SMOOTHING,
  smoothCursor,
  smoothingLead,
} from '../planner/smoothing'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '../types'
import type { CursorTrack, ProjectDoc } from '../types'

// The drawn pointer. Its path is the raw track through a critically damped
// response (the camera's constant at the default number), read ahead by the
// response's own delay so a move is centred on the real one and the tip is
// on a press when the press lands. It is drawn on the line between its baked
// samples, and a click's ring grows with it.

const at = (pts: { t: number; x: number; y: number }[], t: number) => {
  if (t <= pts[0].t) return pts[0]
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].t >= t) {
      const a = pts[i - 1]
      const b = pts[i]
      const u = (t - a.t) / (b.t - a.t || 1)
      return { t, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
    }
  }
  return pts[pts.length - 1]
}

/** A pointer that stands, jumps `px` at `at` seconds, and stands. */
const jump = (px: number, when: number, until: number): CursorTrack => {
  const track: CursorTrack = [{ t: 0, x: 0, y: 300, type: 'move' }]
  for (let ms = 16; ms <= until * 1000; ms += 16)
    track.push({ t: ms, x: ms >= when * 1000 ? px : 0, y: 300, type: 'move' })
  return track
}

/**
 * A scripted pointer's trip, as the recorder paces one: a straight line on
 * ease-in-out cubic, then the press 80 ms after it arrives, held 70 ms.
 */
const trip = (
  from: [number, number],
  to: [number, number],
  t0: number,
  ms: number,
): CursorTrack => {
  const out: CursorTrack = []
  for (let e = 16; e < ms; e += 16) {
    const u = e / ms
    const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
    out.push({
      t: Math.round(t0 * 1000 + e),
      x: from[0] + (to[0] - from[0]) * k,
      y: from[1] + (to[1] - from[1]) * k,
      type: 'move',
    })
  }
  const end = Math.round(t0 * 1000 + ms)
  out.push({ t: end, x: to[0], y: to[1], type: 'move' })
  out.push({ t: end + 80, x: to[0], y: to[1], type: 'down' })
  out.push({ t: end + 150, x: to[0], y: to[1], type: 'up' })
  return out
}

/** Seconds from the first sample past `a` of the way to the first past `b`. */
const between = (
  pts: { t: number; x: number }[],
  px: number,
  a: number,
  b: number,
) => {
  const cross = (share: number) => {
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].x >= px * share) {
        const p = pts[i - 1]
        const q = pts[i]
        return p.t + ((px * share - p.x) / (q.x - p.x || 1)) * (q.t - p.t)
      }
    }
    return Number.NaN
  }
  return cross(b) - cross(a)
}

describe('the cursor’s response', () => {
  it('is a critically damped spring at the camera’s constant, for the default number', () => {
    const pts = smoothCursor(jump(600, 1, 3))
    // 1 - (1 + wt) e^(-wt): a tenth at wt 0.532, half at 1.678, nine tenths
    // at 3.890
    const w = CURSOR_OMEGA
    expect(between(pts, 600, 0.1, 0.5)).toBeCloseTo((1.678 - 0.532) / w, 2)
    expect(between(pts, 600, 0.5, 0.9)).toBeCloseTo((3.89 - 1.678) / w, 2)
    // and the whole curve, sample for sample. The jump is the track's step
    // from its sample at 992 ms to the one at 1008; the response starts its
    // read-ahead before that, and half a step sooner (a pole closes its share
    // of the gap within the step, where the spring has only begun).
    const start = 0.992 - smoothingLead() - 1 / 120
    let worst = 0
    for (const p of pts) {
      const wt = Math.max(0, p.t - start) * w
      const ideal = 600 * (1 - (1 + wt) * Math.exp(-wt))
      worst = Math.max(worst, Math.abs(p.x - ideal))
    }
    // within half a percent of the move
    expect(worst).toBeLessThan(600 * 0.005)
  })

  it('eases out of rest and into it, and never passes where the pointer stopped', () => {
    const pts = smoothCursor(jump(600, 1, 3))
    const i = pts.findIndex((p) => p.x > 0.01)
    const first = pts[i].x - pts[i - 1].x
    const second = pts[i + 1].x - pts[i].x
    const third = pts[i + 2].x - pts[i + 1].x
    // one pole alone leaves at its fastest; two leave from a standstill
    expect(second).toBeGreaterThan(first * 1.5)
    expect(third).toBeGreaterThan(second)
    expect(Math.max(...pts.map((p) => p.x))).toBeLessThanOrEqual(600)
    for (let k = 1; k < pts.length; k++)
      expect(pts[k].x).toBeGreaterThanOrEqual(pts[k - 1].x - 1e-9)
  })

  it('reads ahead by its own delay, so a move is centred on the real one', () => {
    // two time constants, less the step the pass itself is ahead by
    expect(smoothingLead()).toBeCloseTo(2 / CURSOR_OMEGA - 1 / 60, 2)
    expect(smoothingLead(CURSOR_SMOOTHING)).toBe(smoothingLead())
    // a steady travel: mid-way the drawn point is on the pointer, where a
    // response that only trails is two time constants of travel behind
    // (77 px at this speed)
    const track: CursorTrack = []
    for (let ms = 0; ms <= 2000; ms += 16)
      track.push({ t: ms, x: ms * 0.5, y: 300, type: 'move' })
    const pts = smoothCursor(track)
    for (const t of [0.8, 1, 1.2])
      expect(Math.abs(at(pts, t).x - t * 500)).toBeLessThan(0.5)
    // the jump: half the move is drawn before the pointer made it
    const j = smoothCursor(jump(600, 1, 3))
    expect(at(j, 1).x).toBeGreaterThan(300)
    expect(at(j, 1).x).toBeLessThan(600 * 0.62)
  })

  it('keeps every stored number its place: higher follows more closely, 1 is the raw track', () => {
    const track: CursorTrack = [
      { t: 0, x: 0, y: 0, type: 'move' },
      ...trip([0, 0], [900, 400], 0.5, 600).filter((e) => e.type === 'move'),
      ...trip([900, 400], [200, 700], 1.6, 500).filter(
        (e) => e.type === 'move',
      ),
    ]
    const raw = track.map((e) => ({ t: e.t / 1000, x: e.x, y: e.y }))
    const off = (factor: number) => {
      const pts = smoothCursor(track, { factor })
      let sum = 0
      for (const p of pts) {
        const r = at(raw, p.t)
        sum += Math.hypot(p.x - r.x, p.y - r.y)
      }
      return sum / pts.length
    }
    const steps = [0.03, 0.08, 0.15, 0.3, 0.6, 1].map(off)
    for (let i = 1; i < steps.length; i++)
      expect(steps[i]).toBeLessThan(steps[i - 1])
    expect(steps[steps.length - 1]).toBeLessThan(1e-6)
    expect(smoothingLead(1)).toBe(0)
    // a calmer number reads further ahead: its response is longer
    expect(smoothingLead(0.05)).toBeGreaterThan(smoothingLead(0.15))
    expect(smoothingLead(0.15)).toBeGreaterThan(smoothingLead(0.5))
  })

  it('has the tip within 2 px of every press, whatever the trip', () => {
    const P: [number, number][] = [
      [200, 200],
      [1400, 300],
      [1380, 340],
      [300, 800],
      [960, 540],
      [980, 560],
    ]
    // the recorder's pace: 0.7 ms a pixel, never under 250 ms nor over 800;
    // and a hand's, half as long again
    for (const pace of [0.7, 1.05]) {
      const track: CursorTrack = [
        { t: 0, x: P[0][0], y: P[0][1], type: 'move' },
      ]
      let t = 0.4
      for (let i = 1; i < P.length; i++) {
        const far = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])
        const ms = Math.round(Math.min(800, Math.max(250, far * pace)))
        track.push(...trip(P[i - 1], P[i], t, ms))
        // the next trip sets off 150 ms after the release, or 900
        t += ms / 1000 + 0.15 + (i % 2 ? 0.15 : 0.9)
      }
      const pts = smoothCursor(track, { clickSnap: true })
      const off = track
        .filter((e) => e.type === 'down')
        .map((e) => {
          const p = at(pts, e.t / 1000)
          return Math.hypot(p.x - e.x, p.y - e.y)
        })
      expect(off).toHaveLength(P.length - 1)
      expect(Math.max(...off)).toBeLessThan(2)
    }
  })

  it('leaves a press from rest, as it leaves any rest', () => {
    const track: CursorTrack = [
      { t: 0, x: 100, y: 300, type: 'move' },
      ...trip([100, 300], [800, 300], 0.3, 400),
      ...trip([800, 300], [1500, 300], 1.4, 400),
    ]
    const pts = smoothCursor(track, { clickSnap: true })
    // from the release to the next trip the point stands on the press
    for (const p of pts)
      if (p.t > 0.9 && p.t < 1.2) expect(Math.abs(p.x - 800)).toBeLessThan(0.5)
    const i = pts.findIndex((p) => p.t > 1.1 && p.x > 800.5)
    expect(pts[i + 1].x - pts[i].x).toBeGreaterThan(pts[i].x - pts[i - 1].x)
  })

  it('keeps to the pointer through a drag, where a knob in the footage follows the real one', () => {
    const track: CursorTrack = [
      { t: 0, x: 300, y: 500, type: 'move' },
      { t: 500, x: 300, y: 500, type: 'down' },
    ]
    // a hand's drag: 600 px in 0.9 s, eased
    for (let ms = 16; ms <= 900; ms += 16) {
      const u = ms / 900
      track.push({
        t: 500 + ms,
        x: 300 + 600 * (u * u * (3 - 2 * u)),
        y: 500,
        type: 'move',
      })
    }
    track.push({ t: 1450, x: 900, y: 500, type: 'up' })
    const raw = track.map((e) => ({ t: e.t / 1000, x: e.x, y: e.y }))
    const pts = smoothCursor(track, { clickSnap: true })
    // on the press at the press, and from then on with the knob: 600 px at
    // up to 1000 px a second, where a response that only trails is 150 px
    // behind at its fastest, and a dot held on the press for its whole hold
    // lets the knob get 60 px away first
    expect(Math.abs(at(pts, 0.5).x - 300)).toBeLessThan(2)
    let worst = 0
    for (const p of pts)
      if (p.t >= 0.5 && p.t <= 1.45)
        worst = Math.max(worst, Math.abs(p.x - at(raw, p.t).x))
    expect(worst).toBeLessThan(25)
  })
})

describe('the idle fade and the read-ahead', () => {
  const space = { w: 1600, h: 900 }
  const track: CursorTrack = [
    { t: 0, x: 100, y: 100, type: 'move' },
    // a dwell of four seconds, then a move, then a dwell to the end
    { t: 4000, x: 100, y: 100, type: 'move' },
    { t: 4016, x: 140, y: 100, type: 'move' },
    { t: 4400, x: 700, y: 400, type: 'move' },
  ]

  it('wakes the dot as the drawn path sets off, not when the raw pointer has', () => {
    const plain = cursorIdleFade(track, { space, sourceDuration: 9 })
    const lead = smoothingLead()
    const led = cursorIdleFade(track, { space, sourceDuration: 9, lead })
    // the first dwell: hold, out, back at the move
    expect(plain.slice(0, 4).map((k) => k.t)).toEqual([
      CURSOR_IDLE_HOLD,
      1.35,
      4.016,
      4.016 + CURSOR_IDLE_FADE_IN,
    ])
    expect(led[2].t).toBeCloseTo(4.016 - lead, 3)
    expect(led[3].t).toBeCloseTo(4.016 - lead + CURSOR_IDLE_FADE_IN, 3)
    // when it fades is the raw pointer's rest, lead or none
    expect(led.slice(0, 2)).toEqual(plain.slice(0, 2))
    // and the trailing dwell ends where the source does: nothing comes back
    // early at the end of a take
    expect(led.slice(4)).toEqual(plain.slice(4))
    expect(led[led.length - 2]).toEqual({ t: 9, a: 0 })
  })

  it('is back for a press that comes just before the move', () => {
    const pressed: CursorTrack = [
      { t: 0, x: 100, y: 100, type: 'move' },
      { t: 4000, x: 100, y: 100, type: 'down' },
      { t: 4070, x: 100, y: 100, type: 'up' },
      { t: 4100, x: 300, y: 100, type: 'move' },
    ]
    const keys = cursorIdleFade(pressed, {
      space,
      sourceDuration: 5,
      lead: smoothingLead(),
    })
    const alpha = (t: number) => {
      for (let i = 1; i < keys.length; i++)
        if (keys[i].t >= t) {
          const a = keys[i - 1]
          const b = keys[i]
          return a.a + (b.a - a.a) * ((t - a.t) / (b.t - a.t))
        }
      return keys[keys.length - 1].a
    }
    expect(alpha(4)).toBe(1)
  })
})

describe('what reads the raw track', () => {
  // Dwell, typing and click detection, the camera's follow and the idle fade
  // are about what the person did: none of them may read the drawn path.
  const here = dirname(fileURLToPath(import.meta.url))
  it.each([
    'planner/autoZoom.ts',
    'lower/cursorFollow.ts',
    'lower/cursorIdle.ts',
    'lower/cursorTrip.ts',
    'lower/extractClicks.ts',
  ])('%s does not read the smoothed path', (rel) => {
    const src = readFileSync(join(here, '..', rel), 'utf8')
    expect(src).not.toMatch(/smoothCursor\s*\(/)
    expect(src).not.toMatch(/from '\.\.?\/(planner\/)?smoothing'/)
  })
})

describe('the dot as drawn', () => {
  const SPACE = { w: 1600, h: 900 }
  const doc: ProjectDoc = {
    source: {
      videoKey: 'blob:video',
      cursor: [
        { t: 0, x: 100, y: 100, type: 'move' },
        ...trip([100, 100], [1300, 700], 1, 600),
      ],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 6000,
        width: SPACE.w,
        height: SPACE.h,
        fps: 30,
      },
    },
    segments: [{ in: 0, out: 6 }],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 60, format: 'mp4' },
  }

  it('keeps a raw grip distinct from a filter tick within the same millisecond', () => {
    const cursor: CursorTrack = [
      { t: 0, x: 100, y: 100, type: 'move' },
      { t: 216, x: 130, y: 100, type: 'down' },
      { t: 233, x: 150, y: 100, type: 'move' },
      { t: 250, x: 200, y: 100, type: 'up' },
    ]
    const { data } = lowerToComposition({
      ...doc,
      source: { ...doc.source, cursor },
      cursor: { ...doc.cursor, contact: true },
    })
    const pts = data.cursor as ReturnType<typeof smoothCursor>
    expect(pts.every((p, i) => !i || pts[i - 1].t < p.t)).toBe(true)
    expect(at(pts, 0.233).x).toBeCloseTo(150)
    expect(at(pts, 0.2333).x).toBeGreaterThan(150)
  })

  const g = globalThis as Record<string, unknown>
  afterEach(() => {
    delete g.window
    delete g.document
    delete g.__vosTimeline
  })

  /** Every circle the frame program draws on the card: [x, y, r]. */
  function arcs(of: ProjectDoc, time: number): number[][] {
    const { config, data } = lowerToComposition(of)
    const onFrame = new Function(
      `"use strict"; return (${config.onFrame as string})`,
    )() as (ctx: unknown, content: unknown, dt: number) => void
    const out: number[][] = []
    const context = (name: string) =>
      new Proxy(
        {},
        {
          get: (_t, key: string) => {
            if (key === 'measureText') return () => ({ width: 42 })
            if (
              key === 'createLinearGradient' ||
              key === 'createRadialGradient'
            )
              return () => ({ addColorStop: () => {} })
            if (key === 'getTransform')
              return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })
            return (...args: number[]) => {
              if (name === 'card' && key === 'arc')
                out.push([args[0], args[1], args[2]])
            }
          },
          set: () => true,
        },
      )
    const layer = (name: string) => ({
      c2d: context(name),
      canvas: { width: 1920, height: 1080 },
      texture: { needsUpdate: false, dispose: () => undefined },
    })
    g.window = { __vos__: { isPaused: true } }
    g.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: (kind: string) =>
          kind === '2d' ? context('scratch') : null,
      }),
    }
    g.__vosTimeline = { mapTime, sample, lerpArray }
    onFrame(
      {
        time,
        data,
        renderer: undefined,
        resolution: {
          width: 1920,
          height: 1080,
          drawingBufferWidth: 1920,
          drawingBufferHeight: 1080,
        },
      },
      {
        refs: {
          bg: layer('bg'),
          card: layer('card'),
          ov: layer('ov'),
          video: {
            videoWidth: SPACE.w,
            videoHeight: SPACE.h,
            readyState: 2,
            paused: true,
            currentTime: time,
            duration: 6,
            play: () => undefined,
            pause: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          },
          cam: null,
        },
      },
      1 / 60,
    )
    return out
  }

  it('stands on the line between its two samples, not on the one before', () => {
    const { data } = lowerToComposition(doc)
    const path = data.cursor as { t: number; x: number; y: number }[]
    // two samples in the middle of the trip, far enough apart to tell
    const i = path.findIndex((p) => p.t > 1.25)
    const a = path[i]
    const b = path[i + 1]
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(8)
    const dot = (t: number) => {
      const all = arcs(doc, t)
      return all[all.length - 1]
    }
    const onA = dot(a.t)
    const onB = dot(b.t)
    const mid = dot((a.t + b.t) / 2)
    expect(mid[0]).toBeCloseTo((onA[0] + onB[0]) / 2, 1)
    expect(mid[1]).toBeCloseTo((onA[1] + onB[1]) / 2, 1)
    const third = dot(a.t + (b.t - a.t) / 3)
    expect(third[0]).toBeCloseTo(onA[0] + (onB[0] - onA[0]) / 3, 1)
    // before the first sample and after the last it is the sample itself
    const last = path[path.length - 1]
    const place = (t: number) => dot(t).slice(0, 2)
    expect(place(path[0].t / 2)).toEqual(place(path[0].t))
    expect(place(last.t + 0.3)).toEqual(place(last.t))
  })

  it('draws a click’s ring for the pointer it blooms under: it grows with its size', () => {
    const press =
      (doc.source.cursor.find((e) => e.type === 'down')?.t ?? 0) / 1000
    const ring = (size: number) => {
      const of = { ...doc, cursor: { ...doc.cursor, size } }
      // 0.3 s on: the press dip is over, the ring is still growing
      const all = arcs(of, press + 0.3)
      // the ring is drawn under the dot: the first circle is its dark rim
      return { ring: all[0][2], dot: all[all.length - 1][2] }
    }
    const at24 = ring(24)
    const at48 = ring(48)
    expect(at48.dot).toBeCloseTo(at24.dot * 2, 6)
    // what the ring has grown by, past the dot it started round
    expect(at48.ring - at48.dot * 0.8).toBeCloseTo(
      (at24.ring - at24.dot * 0.8) * 2,
      6,
    )
  })
})

describe('contact-aware smoothing', () => {
  const trace: CursorTrack = [
    { type: 'move', t: 0, x: 0, y: 10 },
    { type: 'move', t: 320, x: 200, y: 0 },
    { type: 'down', t: 403, x: 210, y: 0 },
    { type: 'move', t: 421, x: 290, y: 0 },
    { type: 'move', t: 428, x: 300, y: 20 },
    { type: 'up', t: 532, x: 308, y: 87 },
    { type: 'move', t: 640, x: 308, y: 87 },
    { type: 'move', t: 950, x: 600, y: 20 },
  ]
  it('pins both ends and retains subframe turns with or without effects', () => {
    const pts = smoothCursor(trace, { contact: true, clickSnap: false })
    expect(pts).toEqual(smoothCursor(trace, { contact: true, clickSnap: true }))
    for (const e of trace.slice(2, 6))
      expect(at(pts, e.t / 1000)).toMatchObject({ x: e.x, y: e.y })
    expect(pts.every((p, i) => !i || pts[i - 1].t < p.t)).toBe(true)
    expect(pts).not.toEqual(smoothCursor(trace, { clickSnap: true }))
  })
  it('preserves an authored menu turn without changing distant samples or the input', () => {
    const turns = trace.map((e) => ({ ...e, type: 'move' as const }))
    const before = structuredClone(turns)
    const spans = Object.freeze([
      Object.freeze({ in: 0.4, out: 0.45 }),
      Object.freeze({ in: 0.415, out: 0.5 }),
    ])
    const pts = smoothCursor(turns, { precision: spans })
    expect(at(pts, 0.428)).toMatchObject({ x: 300, y: 20 })
    expect(at(pts, 0.8)).toEqual(at(smoothCursor(turns), 0.8))
    expect(turns).toEqual(before)
  })
  it('handles a fast click and an unpaired press without freezing later motion', () => {
    const events: CursorTrack = [
      { type: 'move', x: 0, y: 0, t: 0 },
      { type: 'down', x: 100, y: 0, t: 51 },
      { type: 'up', x: 100, y: 0, t: 54 },
      { type: 'down', x: 120, y: 0, t: 114 },
      { type: 'move', x: 200, y: 100, t: 420 },
    ]
    const pts = smoothCursor(events, { contact: true })
    expect(at(pts, 0.052).x).toBe(100)
    expect(at(pts, 0.114).x).toBe(120)
    expect(pts.at(-1)!.x).toBeGreaterThan(199)
  })
})

it('compensates a measured paint delay only inside the grip without shifting down or up', () => {
  const track: CursorTrack = [
    { t: 0, x: 1, y: 2, type: 'move' },
    { t: 401, x: 1, y: 2, type: 'down' },
    { t: 413, x: 2, y: 2, type: 'move' },
    { t: 620, x: 80, y: 3, type: 'move' },
    { t: 790, x: 90, y: 3, type: 'move' },
    { t: 799, x: 91, y: 3, type: 'up' },
    { t: 1000, x: 100, y: 120, type: 'move' },
  ]
  const opts = { contact: true, precision: [{ in: 0.1, out: 0.65 }] }
  const base = smoothCursor(track, opts)
  const late = smoothCursor(track, { ...opts, dragDelayMs: 44 })
  expect(late.every((p, i) => !i || late[i - 1].t < p.t)).toBe(true)
  expect(at(late, 0.401).x).toBeCloseTo(1)
  expect(at(late, 0.664).x).toBeCloseTo(80)
  expect(at(late, 0.799).x).toBeCloseTo(91)
  expect(late.filter((p) => p.t <= 0.401 || p.t >= 0.799)).toEqual(
    base.filter((p) => p.t <= 0.401 || p.t >= 0.799),
  )
  expect(smoothCursor(track, { ...opts, dragDelayMs: 0 })).toEqual(base)
})

it('ignores invalid input times before merging contacts', () => {
  const p: CursorTrack = [
    { t: 0, x: 100, y: 0, type: 'move' },
    { t: 20, x: 105, y: 0, type: 'down' },
    { t: 50, x: 123, y: 0, type: 'up' },
  ]
  const broken: CursorTrack = [
    ...p,
    { t: NaN, x: 0, y: 0, type: 'move' },
    { t: Infinity, x: 0, y: 0, type: 'down' },
  ]
  expect(smoothCursor(broken, { contact: true })).toEqual(
    smoothCursor(p, { contact: true }),
  )
})

describe('preserving recorded acceleration between contacts', () => {
  const options = { contact: true, preserveTiming: true }
  it('retains distinct speed peaks and damps alternating pixel noise', () => {
    function sweep(late: boolean) {
      const events: CursorTrack = []
      for (let i = 0; i <= 84; i++) {
        const u = Math.max(0, Math.min(1, (i - 18) / 36))
        const v = late ? 1 - u : u
        const p = 1 - (1 - v) ** 5 * (1 + 5 * v)
        events.push({
          type: 'move',
          t: (i * 1000) / 60,
          x: 420 * (late ? 1 - p : p),
          y: i % 2 ? 2 : -2,
        })
      }
      events.push(
        { type: 'down', t: 1455, x: 420, y: 0 },
        { type: 'up', t: 1501, x: 420, y: 0 },
      )
      return events
    }
    function peak(track: ReturnType<typeof smoothCursor>) {
      const speeds = track.slice(1).map((p, i) => p.x - track[i].x)
      return track[speeds.indexOf(Math.max(...speeds))].t
    }
    const first = smoothCursor(sweep(false), options)
    const last = smoothCursor(sweep(true), options)
    expect(peak(first)).toBeCloseTo(0.42, 1)
    expect(peak(last)).toBeCloseTo(0.78, 1)
    expect(peak(last) - peak(first)).toBeGreaterThan(0.3)
    expect(
      Math.max(...first.slice(10, 70).map((p) => Math.abs(p.y))),
    ).toBeLessThan(0.1)
    expect(at(first, 1.455)).toMatchObject({ x: 420, y: 0 })
    expect(
      smoothCursor(sweep(true), { contact: true, preserveTiming: false }),
    ).toEqual(smoothCursor(sweep(true), { contact: true }))
  })
  it('clamps the filter on each side of a grip, including a subframe release', () => {
    const events: CursorTrack = [
      { type: 'move', t: 0, x: 0, y: 0 },
      { type: 'move', t: 200, x: 100, y: 0 },
      { type: 'down', t: 213, x: 100, y: 0 },
      { type: 'move', t: 230, x: 100, y: 350 },
      { type: 'up', t: 296, x: 100, y: 400 },
      { type: 'move', t: 316, x: 100, y: 400 },
      { type: 'move', t: 502, x: 150, y: 400 },
    ]
    const path = smoothCursor(events, { ...options, dragDelayMs: 44 })
    expect(path.every((p, i) => !i || path[i - 1].t < p.t)).toBe(true)
    expect(path.filter((p) => p.t < 0.213).every((p) => p.y === 0)).toBe(true)
    expect(
      path.filter((p) => p.t > 0.296).every((p) => Math.abs(p.y - 400) < 1e-6),
    ).toBe(true)
    expect(at(path, 0.213).x).toBe(100)
    expect(at(path, 0.2385).y).toBeCloseTo(350)
    expect(at(path, 0.296).y).toBe(400)
    expect(path.at(-1)).toMatchObject({ x: 150, y: 400 })
  })
  it('retains source precision knots and accepts duplicate timestamps and single events', () => {
    const a: CursorTrack = [{ type: 'move', x: 10, y: 20, t: 10 }]
    expect(smoothCursor(a, options)).toEqual([{ t: 0.01, x: 10, y: 20 }])
    a.push(
      { ...a[0] },
      { type: 'move', t: 53, x: 10, y: 40 },
      { type: 'move', t: 81, x: 50, y: 40 },
    )
    const path = smoothCursor(a, {
      ...options,
      precision: [{ in: 0.05, out: 0.06 }],
    })
    expect(
      path.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    ).toBe(true)
    expect(at(path, 0.053)).toMatchObject({ x: 10, y: 40 })
  })
})
