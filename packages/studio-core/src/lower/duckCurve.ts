/**
 * Auto-ducking under the take's own voice: lower music under speech. Pure
 * math over where the voice speaks, so every consumer applies identical
 * values:
 *
 *   host (async):  decode the voice once → `computeMicRms` → `speechSpans`,
 *                  the SOURCE stretches where it speaks, kept in the
 *                  document as `source.meta.speech`
 *   lowering:      `speechDuckCurve(speech, segments, duration)` → OUTPUT-time
 *                  gain points, written as the studio entry's `duckEnv`
 *   preview:       per ducked clip, a second GainNode applies the points
 *   export:        same points in the offline mix
 *
 * `duckCurve` is the same walk over the loudness grid itself, for a host
 * that holds the grid and no document.
 */
import { mapTime, segmentRate } from '@vosjs/timeline'
import type { Segment } from '@vosjs/timeline'
import type { EnvelopePoint } from './audioEnvelope'

/** SOURCE-time loudness grid (RMS per window). */
export interface MicRms {
  /** RMS value per window, linear 0..1. */
  values: Float32Array
  /** windows per second. */
  rate: number
}

export interface DuckOptions {
  /** RMS above this counts as speech. */
  threshold: number
  /** gain while ducked (≈ -12 dB). */
  duckTo: number
  /** seconds to reach the ducked level once speech starts. */
  attack: number
  /** seconds to recover after speech stops. */
  release: number
  /** output grid resolution, points per second. */
  gridHz: number
}

export const DEFAULT_DUCK: DuckOptions = {
  threshold: 0.02,
  duckTo: 0.25,
  attack: 0.2,
  release: 0.5,
  gridHz: 20,
}

const point = (t: number, g: number): EnvelopePoint => ({
  t: Math.round(t * 1000) / 1000,
  g: Math.round(g * 1000) / 1000,
})

/** RMS windows from raw PCM — the host runs this once per recording (cached). */
export function computeMicRms(
  channels: Float32Array[],
  sampleRate: number,
  windowSec = 0.05,
): MicRms {
  const rate = 1 / windowSec
  if (!channels.length || !channels[0].length)
    return { values: new Float32Array(0), rate }
  const length = channels[0].length
  const perWindow = Math.max(1, Math.round(sampleRate * windowSec))
  const windows = Math.ceil(length / perWindow)
  const values = new Float32Array(windows)
  for (let w = 0; w < windows; w++) {
    const from = w * perWindow
    const to = Math.min(length, from + perWindow)
    let sum = 0
    for (const ch of channels) {
      for (let i = from; i < to; i++) sum += ch[i] * ch[i]
    }
    values[w] = Math.sqrt(sum / Math.max(1, (to - from) * channels.length))
  }
  return { values, rate }
}

/**
 * The OUTPUT-time duck multiplier curve: walk an output grid, look up the mic
 * loudness at the mapped SOURCE moment, and smooth engage/recover with
 * attack/release one-poles. Points are thinned: one where the level has
 * moved 1%, and one where a held level ends, so straight lines between the
 * points are the curve.
 */
export function duckCurve(
  rms: MicRms,
  segments: Segment[],
  durationSec: number,
  opts: DuckOptions = DEFAULT_DUCK,
): EnvelopePoint[] {
  if (!rms.values.length || durationSec <= 0) return []
  const dt = 1 / opts.gridHz
  const points: EnvelopePoint[] = []
  let g = 1
  let lastEmitted = Number.NaN
  let held: EnvelopePoint | null = null
  const steps = Math.ceil(durationSec * opts.gridHz)
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(durationSec, i * dt)
    const srcT = mapTime(segments, t)
    const w = Math.min(
      rms.values.length - 1,
      Math.max(0, Math.floor(srcT * rms.rate)),
    )
    const speech = rms.values[w] > opts.threshold
    const target = speech ? opts.duckTo : 1
    const tau = target < g ? opts.attack : opts.release
    g += (target - g) * Math.min(1, dt / Math.max(1e-3, tau))
    if (
      Number.isNaN(lastEmitted) ||
      Math.abs(g - lastEmitted) >= 0.01 ||
      i === steps
    ) {
      // The level HELD until the step before this one: without its point a
      // reader that joins points with straight lines would slide toward
      // this change across the whole quiet stretch before it.
      if (held) points.push(held)
      points.push(point(t, g))
      lastEmitted = g
      held = null
    } else {
      held = point(t, g)
    }
  }
  return points
}

/**
 * A SOURCE-time stretch where the take's voice is speaking, in seconds:
 * `[from, to)`, on the grid the loudness was measured on (`SPEECH_RATE`).
 */
export type SpeechSpan = [from: number, to: number]

/** Windows a second of the speech grid: the loudness grid `computeMicRms` makes. */
export const SPEECH_RATE = 20

/**
 * Where a voice speaks, from its loudness grid: every run of windows above
 * the speech threshold, as SOURCE seconds. This is the fact a document
 * keeps (`source.meta.speech`): it is a property of the recording, small,
 * and enough to write the duck curve wherever the document is lowered,
 * with no audio in reach. A grid measured at another rate is read onto
 * `SPEECH_RATE` windows.
 */
export function speechSpans(
  rms: MicRms,
  threshold: number = DEFAULT_DUCK.threshold,
): SpeechSpan[] {
  const out: SpeechSpan[] = []
  const at = (w: number) =>
    Math.round((w / rms.rate) * SPEECH_RATE) / SPEECH_RATE
  let from = -1
  for (let w = 0; w <= rms.values.length; w++) {
    const speech = w < rms.values.length && rms.values[w] > threshold
    if (speech && from < 0) from = w
    else if (!speech && from >= 0) {
      out.push([at(from), at(w)])
      from = -1
    }
  }
  return out
}

/**
 * The OUTPUT-time duck curve under a take's voice, from where it speaks:
 * the walk `duckCurve` makes over the loudness grid, made over the spans
 * instead, so a document that keeps its speech lowers to the curve a host
 * holding the audio would have derived. Two things the grid's walk never
 * knew: a piece of another media is not the voice's footage (the voice is
 * the primary recording's), so nothing is spoken across it; and past the
 * last span nothing is spoken.
 */
export function speechDuckCurve(
  speech: readonly SpeechSpan[],
  segments: readonly (Segment & { media?: string })[],
  durationSec: number,
  opts: DuckOptions = DEFAULT_DUCK,
): EnvelopePoint[] {
  if (!speech.length || durationSec <= 0) return []
  // The spans as window ranges, in order, so a lookup is a binary search
  // and lands on the window the grid's walk would have read.
  const spans = speech
    .map(
      ([a, b]) =>
        [Math.round(a * SPEECH_RATE), Math.round(b * SPEECH_RATE)] as const,
    )
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0])
  if (!spans.length) return []
  const speaking = (srcT: number) => {
    const w = Math.max(0, Math.floor(srcT * SPEECH_RATE))
    let lo = 0
    let hi = spans.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (w < spans[mid][0]) hi = mid - 1
      else if (w >= spans[mid][1]) lo = mid + 1
      else return true
    }
    return false
  }
  // The piece playing at each output moment, found by walking forward with
  // the grid (the grid only ever advances).
  let piece = 0
  let acc = 0
  const lengthOf = (s: Segment) => Math.max(0, s.out - s.in) / segmentRate(s)
  const speechAt = (t: number) => {
    if (!segments.length) return speaking(t)
    while (
      piece < segments.length - 1 &&
      t >= acc + lengthOf(segments[piece])
    ) {
      acc += lengthOf(segments[piece])
      piece++
    }
    const s = segments[piece]
    if (s.media) return false
    const len = lengthOf(s)
    const srcT =
      t < acc + len ? s.in + Math.max(0, t - acc) * segmentRate(s) : s.out
    return speaking(srcT)
  }
  const dt = 1 / opts.gridHz
  const points: EnvelopePoint[] = []
  let g = 1
  let lastEmitted = Number.NaN
  let held: EnvelopePoint | null = null
  const steps = Math.ceil(durationSec * opts.gridHz)
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(durationSec, i * dt)
    const target = speechAt(t) ? opts.duckTo : 1
    const tau = target < g ? opts.attack : opts.release
    g += (target - g) * Math.min(1, dt / Math.max(1e-3, tau))
    if (
      Number.isNaN(lastEmitted) ||
      Math.abs(g - lastEmitted) >= 0.01 ||
      i === steps
    ) {
      // The level HELD until the step before this one: without its point a
      // reader that joins points with straight lines would slide toward
      // this change across the whole quiet stretch before it.
      if (held) points.push(held)
      points.push(point(t, g))
      lastEmitted = g
      held = null
    } else {
      held = point(t, g)
    }
  }
  // Nothing was ever lowered: the curve is rest, and rest is no curve.
  return points.some((p) => p.g < 1) ? points : []
}
