/**
 * Ducking under a voice that is a CLIP: a voice-over file, or sound the
 * recorded page played. The mic's duck needs the recording decoded, which a
 * synchronous lowering cannot do, so a host adds that curve later
 * (`duckCurve`). A clip needs nothing decoded: the document says when it
 * plays, so the lowering writes the curve itself, and every player and every
 * export that reads the studio entry's `duckEnv` lowers the music with it,
 * with no host in between.
 *
 * The curve is a multiplier over OUTPUT time: 1 away from a voice, `duckTo`
 * while one plays. It is down BEFORE the voice starts (the ramp ends where
 * the voice begins, which a detector listening to the sound cannot do) and
 * recovers after it ends. Two voices close enough that the music would only
 * start back up between them are one stretch: the music stays down.
 */
import { clipLength } from '../types'
import { clipGain } from './loudness'
import { DEFAULT_DUCK } from './duckCurve'
import { envelopeAt } from './audioPlan'
import type { AudioClip } from '../types'
import type { DuckOptions } from './duckCurve'
import type { EnvelopePoint } from './audioEnvelope'

/** A stretch of OUTPUT time a voice plays over, seconds. */
export interface VoiceStretch {
  start: number
  end: number
}

const round3 = (v: number) => Math.round(v * 1000) / 1000

/**
 * Is this clip heard as a voice: one that says so, or sound the recorded
 * page played that says nothing else? The two readings of `soundKind` that
 * need no video length (`voice` and `page`), spelled here so the lowering
 * does not import the ladder; a test holds the two together. A page's sound
 * that is its music or an effect says so (`kind`) and lowers nothing.
 */
export function isVoiceSound(
  clip: Pick<AudioClip, 'kind' | 'source'>,
): boolean {
  if (clip.kind === 'voice') return true
  if (clip.kind === 'music' || clip.kind === 'effect') return false
  return clip.source === 'page'
}

/**
 * When the document's voice clips play, in order, as far as the video runs.
 * A voice turned all the way down is not heard, so it lowers nothing.
 * Stretches whose ramps would meet are joined.
 */
export function voiceStretches(
  audio: readonly AudioClip[] | undefined,
  duration: number,
  opts: Pick<DuckOptions, 'attack' | 'release'> = DEFAULT_DUCK,
): VoiceStretch[] {
  const raw: VoiceStretch[] = []
  for (const c of audio ?? []) {
    if (!isVoiceSound(c) || !(clipGain(c).gain > 0)) continue
    const start = Math.max(0, c.start)
    const end = Math.min(duration, c.start + clipLength(c))
    if (end - start > 1e-3) raw.push({ start, end })
  }
  raw.sort((a, b) => a.start - b.start)
  const out: VoiceStretch[] = []
  for (const s of raw) {
    const last = out.at(-1)
    if (last && s.start - opts.attack <= last.end + opts.release)
      last.end = Math.max(last.end, s.end)
    else out.push({ ...s })
  }
  return out
}

/**
 * The duck curve those stretches ask for: 1 away from a voice, `duckTo`
 * under one. Empty when there is no voice clip, so a document without one
 * lowers byte for byte as it did.
 */
export function voiceDuckCurve(
  audio: readonly AudioClip[] | undefined,
  duration: number,
  opts: DuckOptions = DEFAULT_DUCK,
): EnvelopePoint[] {
  if (!(duration > 0)) return []
  const pts: EnvelopePoint[] = []
  const push = (t: number, g: number) => {
    const at = round3(Math.min(duration, Math.max(0, t)))
    const last = pts.at(-1)
    if (last && at <= last.t) {
      // Two points on one moment (a voice from the very top, or to the very
      // end): the lower one is the one heard.
      last.g = Math.min(last.g, round3(g))
      return
    }
    pts.push({ t: at, g: round3(g) })
  }
  for (const s of voiceStretches(audio, duration, opts)) {
    if (s.start - opts.attack > 0) push(s.start - opts.attack, 1)
    else if (s.start > 0) push(0, 1)
    push(s.start, opts.duckTo)
    push(s.end, opts.duckTo)
    if (s.end < duration) {
      const back = s.end + opts.release
      // A voice that ends inside the release of the video's end: the music
      // is as far back as the room lets it come.
      const g =
        back <= duration
          ? 1
          : opts.duckTo +
            ((1 - opts.duckTo) * (duration - s.end)) / opts.release
      push(back, g)
    }
  }
  return pts
}

/**
 * Two duck curves as one: at every moment the LOWER of the two, so music
 * under a voice clip while the mic also speaks is ducked once, not twice.
 * A host that derives the mic's curve joins it to the one the lowering
 * wrote with this. Either may be empty.
 */
export function mergeDuckCurves(
  a: readonly EnvelopePoint[] | undefined,
  b: readonly EnvelopePoint[] | undefined,
): EnvelopePoint[] {
  const x = a ?? []
  const y = b ?? []
  if (!x.length) return y.map((p) => ({ ...p }))
  if (!y.length) return x.map((p) => ({ ...p }))
  const times = [...new Set([...x, ...y].map((p) => p.t))].sort((m, n) => m - n)
  // Past its last point a curve holds that point's value; before its first,
  // its first. A voice curve starts and ends at rest unless a voice runs to
  // the video's edge, so holding is what it means.
  return times.map((t) => ({
    t,
    g: round3(Math.min(envelopeAt(x, t, 1), envelopeAt(y, t, 1))),
  }))
}
