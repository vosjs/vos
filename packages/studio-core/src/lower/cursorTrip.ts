/**
 * The trip that carried the cursor to where it is at a moment: when it set
 * off from rest for that place, and when it came within reach of it.
 *
 * A camera that pans to a target before the cursor has set off for it looks
 * as though it knows what is about to happen. The zoom track reads this to
 * hold a connected pan until the cursor leaves (`connectedWindow`'s
 * `left`), so the cursor moves first and the camera follows it.
 *
 * Told where the cursor came FROM, the trip is the one that carried it
 * over from that place's side to this one's (nearer to where it stands at
 * the moment than to where it was), not the last thing it did here: a hand
 * travels to a button, hovers, nudges and presses, and the camera follows
 * the travel, never the nudge.
 *
 * Read from the RAW track, real positions only (a move, a press, a release;
 * a scroll re-emits a stale point and a focus or a key synthesizes an
 * element's centre the pointer never visited). Pure and deterministic: the
 * same track and moment give the same trip, so the lowered track stays a
 * function of the document.
 */
import { CURSOR_IDLE_EPS_FRAC } from './cursorIdle'
import type { CursorTrack } from '../types'

export interface CursorTrip {
  /**
   * SOURCE seconds: the cursor sets off from the rest it was at before the
   * trip (it reaches a tenth of the trip's peak speed).
   */
  left: number
  /** SOURCE seconds: the first sample of its stay at the place. */
  arrived: number
}

/**
 * The cursor is at REST when it stays on one spot (inside the idle fade's
 * tolerance) for at least this long. Shorter than a person's pause before a
 * press, longer than the gap between two samples of one motion.
 */
export const TRIP_REST_MIN = 0.12

/** A sample period: the track is throttled to about one move a frame. */
const SAMPLE = 1 / 60

/** The share of a trip's peak speed at which it is seen to have set off. */
const SET_OFF_SHARE = 0.1

/** A slower stretch this short does not part two runs of one trip. */
const SET_OFF_JOIN = 0.08

interface Pt {
  t: number
  x: number
  y: number
}

export function cursorTrip(
  track: CursorTrack,
  space: { w: number; h: number },
  /** SOURCE seconds. */
  t: number,
  /**
   * Where it came from, source pixels. Absent: anywhere off the spot it
   * stands on (the idle fade's tolerance).
   */
  from?: { x: number; y: number },
): CursorTrip | null {
  const pts = realPoints(track)
  // Where the cursor is at the moment: its last sample at or before it.
  let k = -1
  for (let i = 0; i < pts.length && pts[i].t <= t + 1e-9; i++) k = i
  if (k < 0) return null
  const eps = Math.max(
    2,
    CURSOR_IDLE_EPS_FRAC * Math.min(space.w || 0, space.h || 0),
  )
  const on = (a: Pt, b: Pt) =>
    (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) <= eps * eps
  const far = (a: Pt, x: number, y: number) =>
    (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y)
  // The two places are one: there was no trip between them.
  if (from && far(pts[k], from.x, from.y) <= eps * eps) return null
  const there = (a: Pt) =>
    from ? far(a, pts[k].x, pts[k].y) < far(a, from.x, from.y) : on(a, pts[k])

  // The arrival: the first of the samples that have been there since.
  let j = k
  while (j > 0 && there(pts[j - 1])) j--
  // There since the track began: it never travelled here.
  if (j === 0) return null

  // The rest it left: walking back through the travel, the nearest spot the
  // cursor held for a rest (or the track's first sample, when it never
  // rested on the way).
  let rest = 0
  for (let i = j - 1; i >= 0; i--) {
    let m = i
    while (m > 0 && on(pts[m - 1], pts[i])) m--
    if (pts[i + 1].t - pts[m].t >= TRIP_REST_MIN) {
      rest = i
      break
    }
    i = m
  }
  return { left: setOff(pts, rest, j), arrived: pts[j].t }
}

/** Where the cursor stands at a SOURCE second: its last real sample. */
export function cursorSpot(
  track: CursorTrack,
  t: number,
): { x: number; y: number } | null {
  let at: Pt | null = null
  for (const p of realPoints(track)) {
    if (p.t > t + 1e-9) break
    at = p
  }
  return at && { x: at.x, y: at.y }
}

function realPoints(track: CursorTrack): Pt[] {
  return track
    .filter((e) => e.type === 'move' || e.type === 'down' || e.type === 'up')
    .map((e) => ({ t: e.t / 1000, x: e.x, y: e.y }))
}

/**
 * When a trip from sample `from` to sample `to` got going: the start of the
 * run of travel its fastest step is in, a run being steps at a tenth of
 * that peak or more with no slower stretch longer than `SET_OFF_JOIN`. The
 * first sample off the rest is too early a mark, since a hand creeps and
 * trembles before it travels and a camera timed from that is seen to move
 * first.
 */
function setOff(pts: Pt[], from: number, to: number): number {
  // A still cursor emits nothing, so the step off a rest may span the whole
  // rest: it is read as one sample period long.
  const begins = (s: number) =>
    s === from ? Math.max(pts[s].t, pts[s + 1].t - SAMPLE) : pts[s].t
  const speed = (s: number) =>
    Math.hypot(pts[s + 1].x - pts[s].x, pts[s + 1].y - pts[s].y) /
    Math.max(1e-6, pts[s + 1].t - begins(s))
  let fastest = from
  for (let s = from; s < to; s++) if (speed(s) > speed(fastest)) fastest = s
  const floor = speed(fastest) * SET_OFF_SHARE
  let first = fastest
  for (let s = fastest - 1; s >= from; s--) {
    if (speed(s) >= floor) first = s
    else if (begins(first) - begins(s) > SET_OFF_JOIN) break
  }
  return begins(first)
}
