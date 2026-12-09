/**
 * Cursor smoothing.
 *
 * Raw pointer samples are jittery and irregularly spaced. We resample to a
 * fixed cadence and run the same one-pole lag over them twice, which is a
 * critically damped response: the drawn pointer eases out of rest and eases
 * into it, where one pole alone leaves at full speed and creeps in. Pure and
 * deterministic: same input → same output.
 *
 * A lag trails what it follows, and the pointer on screen has things to be on
 * time for: the press it lands on, the knob it drags, the row that lights
 * under it. So the pass reads the raw track AHEAD by the response's own delay
 * (`smoothingLead`). The move keeps the response's shape and is centred on the
 * real one: it sets off a moment before the pointer did and comes to rest a
 * moment after.
 */
import type { CursorTrack } from '../types'

export interface SmoothPoint {
  /** seconds. */
  t: number
  x: number
  y: number
}

export interface SmoothOptions {
  /**
   * The smoothing number, 0..1: how closely the drawn pointer keeps to the
   * real one. HIGHER follows more closely (1 is the raw track), lower is
   * calmer. Default 0.15, which is `CURSOR_OMEGA`.
   */
  factor?: number
  /** resample cadence in fps. Default 60. */
  fps?: number
  /**
   * Pull the smoothed path onto each click's true position around the click
   * instant: click effects anchor at the
   * click point, so the smoothed cursor must be there on time or the
   * ring blooms away from the dot. The pull feeds back into the response's
   * state, so the path continues from the click point, from rest, afterwards.
   * Deterministic.
   */
  clickSnap?: boolean
}

/**
 * The response the default smoothing number stands for: a critically damped
 * spring of this natural frequency (radians a second), which is the one the
 * camera's moves were traced from. A drawn pointer and a camera on one
 * constant read as one mechanism.
 */
export const CURSOR_OMEGA = 13
/** The smoothing number `CURSOR_OMEGA` belongs to (the default). */
export const CURSOR_SMOOTHING = 0.15
/**
 * A smoothing number f was one pole's share of the gap closed each step.
 * Run twice, the same share would be a third again as slow, so each of the
 * two poles closes `1 - (1 - f)^k`, with k set so the default lands on
 * `CURSOR_OMEGA` at 60 steps a second. Every stored number keeps its place
 * on the slider: higher follows more closely, 1 is the raw track.
 */
const POLE_K = CURSOR_OMEGA / 60 / -Math.log(1 - CURSOR_SMOOTHING)

/** One pole's share of the gap closed each step, for a smoothing number. */
function poleShare(factor: number): number {
  return 1 - Math.pow(1 - clamp(factor, 0.01, 1), POLE_K)
}

/**
 * How far ahead of a moment the pass reads the raw track, in seconds: the
 * delay of the two poles as they are stepped, `(1 - g) / g` steps each, so
 * the drawn move is centred on the real one and a steady travel is drawn
 * where the pointer is. About two time constants (0.14 s at the default).
 * 0 when the number is 1 (the raw track has no delay).
 */
export function smoothingLead(
  factor: number = CURSOR_SMOOTHING,
  fps = 60,
): number {
  const g = poleShare(factor)
  return (2 * (1 - g)) / g / fps
}

/** Snap window: the pull ramps in over this many seconds before the click… */
const SNAP_BEFORE = 0.12
/** …and holds through this many seconds after it (covers the press dip)… */
const SNAP_AFTER = 0.18
/**
 * …unless the pointer leaves the press sooner (a drag, or a trip that sets
 * off at once): once it is this many pixels from the press the hold is over,
 * and the drawn path, which reads ahead, lets go that much before. A knob in
 * the footage follows the real pointer, and a dot held on the press while
 * the knob slides away is a dot off its knob.
 */
const SNAP_LEAVE = 4
/** Per-step pull gain at full envelope (60 fps steps → arrives by click time). */
const SNAP_GAIN = 0.5

/**
 * The tail settle. The response trails its target, so at the last raw sample
 * the smoothed point may not have arrived yet, and with no later sample to
 * pull it home it would stay short of where the pointer came to rest for the
 * rest of the take (a final hover parked visibly beside its button). So the
 * path keeps stepping toward the last sample until it is within `SETTLE_EPS`
 * pixels of it.
 *
 * `SETTLE_MAX` bounds it for a very calm number, and stays under the idle
 * fade's hold (`CURSOR_IDLE_HOLD`, one second), so the dot is at rest before
 * a trailing dwell begins to fade it.
 */
export const SETTLE_EPS = 0.5
export const SETTLE_MAX = 0.8

/** Linear interpolation of raw (move) samples at an arbitrary time. */
function sampleAt(points: SmoothPoint[], t: number): { x: number; y: number } {
  if (points.length === 0) return { x: 0, y: 0 }
  if (t <= points[0].t) return { x: points[0].x, y: points[0].y }
  const last = points[points.length - 1]
  if (t >= last.t) return { x: last.x, y: last.y }
  // linear scan is fine for studio-length tracks; binary search if needed later
  for (let i = 1; i < points.length; i++) {
    if (points[i].t >= t) {
      const a = points[i - 1]
      const b = points[i]
      const f = (t - a.t) / (b.t - a.t || 1)
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
    }
  }
  return { x: last.x, y: last.y }
}

/**
 * Produce a smoothed, fixed-cadence cursor path (in seconds) from a raw track.
 * Only `move`/`down`/`up` events carry positions; others are ignored here —
 * `scroll` re-emits a stale point, and `focus`/`key` synthesize element
 * centers the cursor never visited (letting those in would teleport the dot).
 *
 * The path runs from the first positional sample to the moment it comes to
 * rest on the last one, which is up to `SETTLE_MAX` seconds after it.
 */
export function smoothCursor(
  track: CursorTrack,
  options: SmoothOptions = {},
): SmoothPoint[] {
  const factor = options.factor ?? CURSOR_SMOOTHING
  const fps = options.fps ?? 60
  const share = poleShare(factor)
  const lead = smoothingLead(factor, fps)
  const raw: SmoothPoint[] = track
    .filter((e) => e.type === 'move' || e.type === 'down' || e.type === 'up')
    .map((e) => ({ t: e.t / 1000, x: e.x, y: e.y }))
  if (raw.length === 0) return []

  // Each press with the moment its hold ends: SNAP_AFTER on, or sooner when
  // the pointer has left it by then.
  const clicks: (SmoothPoint & { until: number })[] = options.clickSnap
    ? track
        .filter((e) => e.type === 'down')
        .map((e) => {
          const t = e.t / 1000
          const left = raw.find(
            (p) => p.t > t && Math.hypot(p.x - e.x, p.y - e.y) > SNAP_LEAVE,
          )
          const until = left
            ? clamp(left.t - lead, t, t + SNAP_AFTER)
            : t + SNAP_AFTER
          return { t, x: e.x, y: e.y, until }
        })
    : []

  const start = raw[0].t
  const rest = raw[raw.length - 1]
  const end = rest.t
  const step = 1 / fps
  const out: SmoothPoint[] = []
  // The two poles: (ax, ay) follows the raw track, (cx, cy) follows it and is
  // the point drawn.
  let ax = raw[0].x
  let ay = raw[0].y
  let cx = ax
  let cy = ay
  let ci = 0
  for (let t = start; ; t += step) {
    if (t > end + 1e-9) {
      // Past the last sample: the tail settle. Stop once the point has come
      // to rest where the pointer did, or at the bound.
      if (t > end + SETTLE_MAX + 1e-9) break
      if (Math.hypot(rest.x - cx, rest.y - cy) <= SETTLE_EPS) break
    }
    const target = sampleAt(raw, t + lead)
    ax += (target.x - ax) * share
    ay += (target.y - ay) * share
    cx += (ax - cx) * share
    cy += (ay - cy) * share
    if (clicks.length) {
      // smoothstep envelope rising into the click, held until its hold ends.
      // Both poles are pulled, so the response is at rest on the click point
      // when the window closes and leaves it as it leaves any rest.
      while (ci < clicks.length - 1 && t > clicks[ci].until) ci++
      const ck = clicks[ci]
      const u = clamp(
        (t - (ck.t - SNAP_BEFORE)) / SNAP_BEFORE,
        0,
        t <= ck.until + 1e-9 ? 1 : 0,
      )
      const w = u * u * (3 - 2 * u) * SNAP_GAIN
      if (w > 0) {
        ax += (ck.x - ax) * w
        ay += (ck.y - ay) * w
        cx += (ck.x - cx) * w
        cy += (ck.y - cy) * w
      }
    }
    out.push({ t, x: cx, y: cy })
  }
  return out
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}
