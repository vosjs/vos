import { describe, expect, it } from 'vitest'
import { lerpArray, sample } from '@vosjs/timeline'
import { cursorTrip } from '../lower/cursorTrip'
import {
  RAMP_FLOOR,
  connectedWindow,
  lowerToComposition,
} from '../lower/lowerToComposition'
import { ZOOM_STYLES } from '../zoomStyle'
import {
  DEFAULT_BROWSER_BAR,
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '../types'
import type { KeyframeTrack } from '@vosjs/timeline'
import type { CursorTrack, ProjectDoc, ZoomSpan } from '../types'

// The cursor leaves first and the camera follows it. A pan between two
// spans was timed from the spans alone: it left when the first span ended,
// up to a chain gap before the next press, slid the frame to an empty part
// of the page and waited there for the cursor to walk in.

const SPACE = { w: 1600, h: 900 }

/** A straight trip from a to b over [t0, t1] seconds, a sample a frame. */
function travel(
  a: [number, number],
  b: [number, number],
  t0: number,
  t1: number,
): CursorTrack {
  const out: CursorTrack = []
  const n = Math.round((t1 - t0) * 60)
  for (let i = 1; i <= n; i++) {
    const u = i / n
    out.push({
      t: Math.round((t0 + (t1 - t0) * u) * 1000),
      x: a[0] + (b[0] - a[0]) * u,
      y: a[1] + (b[1] - a[1]) * u,
      type: 'move',
    })
  }
  return out
}

const A: [number, number] = [400, 300]
const B: [number, number] = [1200, 600]

describe('cursorTrip', () => {
  const track: CursorTrack = [
    { t: 0, x: 100, y: 100, type: 'move' },
    ...travel([100, 100], A, 1, 1.5),
    { t: 2000, x: A[0], y: A[1], type: 'down' },
    { t: 2080, x: A[0], y: A[1], type: 'up' },
    ...travel(A, B, 5, 5.6),
    { t: 5700, x: B[0], y: B[1], type: 'down' },
  ]

  it('finds when the cursor set off for a press, and when it got there', () => {
    const trip = cursorTrip(track, SPACE, 5.7)
    expect(trip).not.toBeNull()
    // It rested on A from 1.5 s; the first sample off A is a frame after 5.
    expect(trip!.left).toBeGreaterThan(4.95)
    expect(trip!.left).toBeLessThan(5.05)
    expect(trip!.arrived).toBeCloseTo(5.6, 2)
  })

  it('reads the trip under way at a moment inside it', () => {
    const trip = cursorTrip(track, SPACE, 5.3)
    expect(trip!.left).toBeGreaterThan(4.95)
    expect(trip!.left).toBeLessThan(5.05)
  })

  it('reads the earlier trip for the earlier press', () => {
    const trip = cursorTrip(track, SPACE, 2)
    expect(trip!.left).toBeGreaterThan(0.95)
    expect(trip!.left).toBeLessThan(1.05)
    expect(trip!.arrived).toBeCloseTo(1.5, 2)
  })

  it('says nothing for a cursor that never travelled', () => {
    expect(cursorTrip([], SPACE, 1)).toBeNull()
    expect(
      cursorTrip([{ t: 0, x: 5, y: 5, type: 'move' }], SPACE, 3),
    ).toBeNull()
    expect(cursorTrip(track, SPACE, 0.5)).toBeNull()
  })

  it('does not take a tremor on the spot for a departure', () => {
    const shaky: CursorTrack = [
      ...track.slice(0, -1),
      { t: 5650, x: B[0] + 1, y: B[1], type: 'move' },
      { t: 5700, x: B[0], y: B[1], type: 'down' },
    ]
    expect(cursorTrip(shaky, SPACE, 5.7)!.left).toBeLessThan(5.05)
  })

  it('reads the travel, never the nudge, when told where it came from', () => {
    // To B, a hover, a nudge of 30 px, then the press.
    const near: [number, number] = [B[0] - 30, B[1]]
    const nudged: CursorTrack = [
      ...track.slice(0, 3 + 30),
      ...travel(A, near, 5, 5.6),
      ...travel(near, B, 6.4, 6.45),
      { t: 6500, x: B[0], y: B[1], type: 'down' },
    ]
    // On its own the last trip to the spot is the nudge.
    expect(cursorTrip(nudged, SPACE, 6.5)!.left).toBeGreaterThan(6.3)
    // From A, it is the travel.
    const trip = cursorTrip(nudged, SPACE, 6.5, { x: A[0], y: A[1] })
    expect(trip!.left).toBeGreaterThan(4.95)
    expect(trip!.left).toBeLessThan(5.05)
  })

  it('sets off when the hand travels, not when it creeps', () => {
    // Six pixels of creep over 0.3 s, then the travel.
    const crept: [number, number] = [A[0] + 6, A[1]]
    const slow: CursorTrack = [
      ...track.slice(0, 3 + 30),
      ...travel(A, crept, 4.7, 5),
      ...travel(crept, B, 5, 5.6),
      { t: 5700, x: B[0], y: B[1], type: 'down' },
    ]
    const trip = cursorTrip(slow, SPACE, 5.7, { x: A[0], y: A[1] })
    expect(trip!.left).toBeGreaterThan(4.95)
    expect(trip!.left).toBeLessThan(5.05)
  })

  it('reads no trip between two presses on one spot', () => {
    expect(cursorTrip(track, SPACE, 2.08, { x: A[0], y: A[1] })).toBeNull()
  })
})

describe('connectedWindow, waiting for the cursor', () => {
  // A pan of 0.55 s out of a span that ended at 5, into a span whose press
  // is at 8.35 (so it opens at 8 and would be reached by 8.2).
  const base = {
    arrived: 2,
    tOut: 5,
    landBy: 8.2,
    latest: 9,
    dur: 0.55,
    floor: RAMP_FLOOR,
  }

  it('is the window it always was when nothing says where the cursor is', () => {
    expect(connectedWindow(base)).toEqual({ start: 5, land: 5.55 })
  })

  it('leaves after the cursor on a long trip, at its full length', () => {
    const w = connectedWindow({ ...base, left: 7.4, wait: 0.1, by: 8.35 })
    expect(w.start).toBeCloseTo(7.5, 9)
    expect(w.land).toBeCloseTo(8.05, 9)
  })

  it('keeps its wait on a short trip, squeezed to land by the press', () => {
    const w = connectedWindow({ ...base, left: 8.0, wait: 0.1, by: 8.35 })
    expect(w.start).toBeCloseTo(8.1, 9)
    expect(w.land).toBeCloseTo(8.35, 9)
  })

  it('keeps the floor when the trip is a flick', () => {
    const w = connectedWindow({ ...base, left: 8.3, wait: 0.1, by: 8.35 })
    expect(w.land - w.start).toBeCloseTo(RAMP_FLOOR, 9)
    expect(w.land).toBeCloseTo(8.35, 9)
  })

  it('is squeezed to its least and no further, leaving before a short trip', () => {
    const w = connectedWindow({
      ...base,
      left: 8.2,
      wait: 0.1,
      by: 8.35,
      min: 0.275,
    })
    expect(w.start).toBeCloseTo(8.075, 9)
    expect(w.land).toBeCloseTo(8.35, 9)
  })

  it('spills past the press when the outgoing state only just landed', () => {
    const w = connectedWindow({
      ...base,
      arrived: 8.3,
      left: 8.0,
      wait: 0.1,
      by: 8.35,
      min: 0.275,
    })
    expect(w.start).toBe(8.3)
    expect(w.land).toBeCloseTo(8.575, 9)
  })

  it('never leaves earlier than it used to for a cursor long gone', () => {
    const w = connectedWindow({ ...base, left: 3, wait: 0.1, by: 8.35 })
    expect(w.start).toBe(5)
    expect(w.land).toBeCloseTo(5.55, 9)
  })

  it('waits for a cursor with no press, to the mark it always had', () => {
    const w = connectedWindow({ ...base, left: 7.9, wait: 0.1 })
    expect(w.start).toBeCloseTo(8.0, 9)
    expect(w.land).toBeCloseTo(8.55, 9)
  })

  it('follows a cursor that set off late into a span it only rests in', () => {
    // No press, and the usual spill (8.3) is sooner than the cursor allows a
    // squeezed transition to land: with the span's end to go by it waits and
    // lands late; without, it lands by the spill and leaves first.
    const late = { ...base, latest: 8.3, left: 8.2, wait: 0.2, min: 0.44 }
    const held = connectedWindow({ ...late, end: 10 })
    expect(held.start).toBeCloseTo(8.4, 9)
    expect(held.land).toBeCloseTo(8.84, 9)
    const bound = connectedWindow(late)
    expect(bound.start).toBeCloseTo(7.86, 9)
    expect(bound.land).toBeCloseTo(8.3, 9)
    // And never past the end it is given.
    const tight = connectedWindow({ ...late, end: 8.6 })
    expect(tight.land).toBeCloseTo(8.6, 9)
    expect(tight.start).toBeCloseTo(8.16, 9)
  })
})

describe('the zoom pan between two click spans', () => {
  const glide = ZOOM_STYLES.glide
  const span = (
    id: string,
    press: number,
    cx: number,
    cy: number,
  ): ZoomSpan => ({
    id,
    in: press - glide.lead,
    out: press + glide.hold,
    level: 1.8,
    cx,
    cy,
    source: 'auto',
  })
  const doc = (cursor: CursorTrack): ProjectDoc => ({
    source: {
      videoKey: 'blob:video',
      cursor,
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 12000,
        width: SPACE.w,
        height: SPACE.h,
        fps: 30,
      },
    },
    segments: [{ in: 0, out: 12 }],
    zoom: [span('z0', 2, 0.25, 0.33), span('z1', 5.7, 0.75, 0.67)],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: { ...DEFAULT_FRAME_STYLE, browserBar: DEFAULT_BROWSER_BAR },
    export: { resolution: '1080p', fps: 60, format: 'mp4' },
  })
  const track: CursorTrack = [
    { t: 0, x: 100, y: 100, type: 'move' },
    ...travel([100, 100], A, 1, 1.5),
    { t: 2000, x: A[0], y: A[1], type: 'down' },
    { t: 2080, x: A[0], y: A[1], type: 'up' },
    ...travel(A, B, 5, 5.6),
    { t: 5700, x: B[0], y: B[1], type: 'down' },
    { t: 5780, x: B[0], y: B[1], type: 'up' },
  ]
  /** The pan: the first move of the focus while the level stays up. */
  const panOf = (tr: KeyframeTrack<number[]>) => {
    const ks = tr.keyframes
    const i = ks.findIndex(
      (k, j) =>
        j > 0 &&
        k.value[0] > 1.01 &&
        ks[j - 1].value[0] > 1.01 &&
        Math.abs(k.value[1] - ks[j - 1].value[1]) > 0.01,
    )
    expect(i).toBeGreaterThan(0)
    return { start: ks[i - 1].t, land: ks[i].t }
  }

  it('waits for the cursor to set off, and has landed by the press', () => {
    const tr = lowerToComposition(doc(track)).data.zoomTrack as KeyframeTrack<
      number[]
    >
    const pan = panOf(tr)
    // The cursor leaves A at 5 s. The old pan left at 3.2, when z0 ended.
    expect(pan.start).toBeGreaterThanOrEqual(5 - 1 / 60)
    expect(pan.start).toBeLessThan(5.2)
    expect(pan.land).toBeLessThanOrEqual(5.7 + 1e-6)
    expect(pan.land - pan.start).toBeGreaterThanOrEqual(RAMP_FLOOR - 1e-6)
    // The camera holds the first target until then.
    expect(sample(tr, 4.5, lerpArray)[1]).toBeCloseTo(
      sample(tr, 3, lerpArray)[1],
      6,
    )
    expect(sample(tr, 5.69, lerpArray)[1]).toBeGreaterThan(
      sample(tr, 3, lerpArray)[1] + 0.2,
    )
  })

  it('keeps the old timing for a take with no cursor track', () => {
    const tr = lowerToComposition(doc([])).data.zoomTrack as KeyframeTrack<
      number[]
    >
    const pan = panOf(tr)
    expect(pan.start).toBeCloseTo(2 + glide.hold, 3)
    expect(pan.land).toBeCloseTo(2 + glide.hold + glide.pan, 3)
  })

  it('a lean over the same two spans waits with its zoom', () => {
    const tilt = [
      { id: 't0', in: 2 - glide.lead, out: 2 + glide.hold, rx: 4, ry: -6 },
      { id: 't1', in: 5.7 - glide.lead, out: 5.7 + glide.hold, rx: -4, ry: 6 },
    ]
    /** The swing: the keyframe pair that carries one pose to the other. */
    const swingOf = (tr: KeyframeTrack<number[]>) => {
      const ks = tr.keyframes
      const i = ks.findIndex(
        (k, j) =>
          j > 0 &&
          Math.abs(ks[j - 1].value[1] + 6) < 1e-6 &&
          Math.abs(k.value[1] - 6) < 1e-6,
      )
      expect(i).toBeGreaterThan(0)
      return { start: ks[i - 1].t, land: ks[i].t }
    }
    const swing = swingOf(
      lowerToComposition({ ...doc(track), tilt }).data
        .tiltTrack as KeyframeTrack<number[]>,
    )
    expect(swing.start).toBeGreaterThanOrEqual(5 - 1 / 60)
    expect(swing.start).toBeLessThan(5.2)
    expect(swing.land).toBeLessThanOrEqual(5.7 + 1e-6)
    // With no cursor track it leaves when the first lean ends, as it did.
    const bare = swingOf(
      lowerToComposition({ ...doc([]), tilt }).data.tiltTrack as KeyframeTrack<
        number[]
      >,
    )
    expect(bare.start).toBeCloseTo(2 + glide.hold, 3)
  })
})
