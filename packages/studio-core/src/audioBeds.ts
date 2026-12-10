/**
 * Music beds — the doc semantics of "background music under the cut".
 *
 * A bed is an ordinary AudioClip with music-true defaults: it starts at 0,
 * covers the whole output (looping to fill when the track is shorter than
 * the cut, trimming its tail when it is longer), ducks when there is a voice
 * to duck under (`hasVoice`), and fades out instead of stopping dead.
 * Every default is a plain clip field the user can change afterwards —
 * defaults, not policy.
 *
 * `refillAudioBeds` is the trim-follow rule: when an edit changes the output
 * duration, any clip whose END tracked the previous output end is re-fit to
 * the new one, inside the SAME edit (one undo step, never a stored rule in
 * the doc — lowering stays pure).
 */
import { totalDuration } from '@vosjs/timeline'
import { ratedSegments } from './lower/lowerToComposition'
import { migrateMotion, outputEnd } from './lower/motion'
import { resolveOverlayAnchors } from './lower/anchor'
import { isRecordingDoc } from './doc/studioDoc'
import { isVoiceSound } from './lower/duckUnder'
import type { StudioDoc } from './doc/studioDoc'
import type { AudioClip, ProjectDoc } from './types'

const round3 = (v: number) => Math.round(v * 1000) / 1000

/** Rate-aware OUTPUT duration of a doc (what the viewer experiences). */
/**
 * The OUTPUT length of either document: a recording's kept footage
 * through its speed spans, a program's own length (its `program.duration`,
 * else the config's).
 */
export function docOutputDuration(doc: StudioDoc): number {
  const rated = ratedSegments(doc)
  const footage = totalDuration(rated)
  // A recording's output lasts until its last visual clip ends (a legacy
  // end card's clips are placed after the footage on read, a step-anchored
  // one where its step plays); a program's length is its own.
  if (!isRecordingDoc(doc)) return footage
  return outputEnd(resolveOverlayAnchors(migrateMotion(doc), rated), footage)
}

export interface MusicBedInput {
  id: string
  /** Durable URL of the track (assets.vos.so catalog or an owned asset). */
  key: string
  name: string
  /** Full source-file length, seconds. */
  trackDuration: number
  /** Current output duration of the doc, seconds. */
  outputDuration: number
  /**
   * Whether the video has a voice for the music to go under (`hasVoice`):
   * a mic, a voice clip, or sound the recorded page played. The ducking
   * default. The name is from when the mic was the only one.
   */
  hasMic: boolean
}

/** A catalog track placed as the doc's background music bed. */
export function musicBedClip(input: MusicBedInput): AudioClip {
  const track = round3(input.trackDuration)
  const output = round3(input.outputDuration)
  const clip: AudioClip = {
    id: input.id,
    key: input.key,
    name: input.name,
    // Placed as the music, and says so: it stays the music however it is
    // trimmed or moved afterwards.
    kind: 'music',
    start: 0,
    in: 0,
    out: track,
    duration: track,
    // Under speech, not over it; catalog tracks are loudness-normalized so
    // one default means the same thing across the library.
    gain: 0.5,
    fadeIn: 0,
    // A bed that just stops reads as a glitch; clamp so a very short cut
    // still spends most of its time at full level.
    fadeOut: output > 0 ? Math.min(1.5, round3(output / 4)) : 1.5,
    duck: input.hasMic || undefined,
  }
  if (output <= 0) return clip
  if (track >= output) {
    // Track outruns the cut: trim the tail to the output end.
    clip.out = output
  } else {
    // Cut outruns the track: loop the whole track to fill it.
    clip.loop = true
    clip.loopLen = output
  }
  return clip
}

/**
 * Is this clip SHAPED like a music bed: from the top, looping or covering
 * the cut? A shape, not a name: what a clip IS comes from `soundKind`, which
 * reads this only for a file nothing else names. Music that was trimmed,
 * moved or cut in two is still music there, and no longer a bed here.
 */
export function isMusicBed(clip: AudioClip, outputDuration: number): boolean {
  if (clip.start > 0.05) return false
  if (clip.loop) return true
  const placed = clip.out - clip.in
  return Math.abs(placed - outputDuration) <= 1
}

/**
 * Re-fit clips that tracked the output end after the duration changed from
 * `prevDuration` to `nextDuration` (both OUTPUT seconds). Mutates `doc`
 * (an immer draft in practice); returns whether anything changed.
 */
export function refillAudioBeds(
  doc: ProjectDoc,
  prevDuration: number,
  nextDuration: number,
): boolean {
  const EPS = 0.05
  if (Math.abs(nextDuration - prevDuration) <= EPS || nextDuration <= 0) {
    return false
  }
  let changed = false
  for (const clip of doc.audio) {
    if (clip.start >= nextDuration) continue
    const placed = clip.loop
      ? Math.max(clip.out - clip.in, clip.loopLen ?? clip.out - clip.in)
      : clip.out - clip.in
    // Only clips whose end sat AT the previous output end follow it — a clip
    // deliberately placed mid-timeline is the user's to manage.
    if (Math.abs(clip.start + placed - prevDuration) > EPS) continue
    const span = clip.out - clip.in
    const nextLen = round3(nextDuration - clip.start)
    if (clip.loop) {
      if (nextLen >= span) {
        clip.loopLen = nextLen
      } else {
        // Shorter than one pass: a loop cannot shrink below its span
        // (clipLength floors at the span), so it becomes a plain trim.
        clip.loop = undefined
        clip.loopLen = undefined
        clip.out = round3(clip.in + nextLen)
      }
    } else {
      if (clip.in + nextLen <= clip.duration) {
        clip.out = round3(clip.in + nextLen)
      } else {
        // The cut outgrew the source file: loop the full remainder to fill.
        clip.out = clip.duration
        clip.loop = true
        clip.loopLen = nextLen
      }
    }
    changed = true
  }
  return changed
}

/**
 * The take's VOICE source key, or null when it has none: the mic sidecar when
 * the take was recorded split (AT), else the legacy mixed track (pre-split
 * takes carried mic+system in the recording's own file). The mic's duck and
 * its RMS decode read this; whether a video has ANY voice for music to go
 * under, a voice clip included, is `hasVoice`.
 */
export function voiceKey(
  doc: Pick<ProjectDoc, 'source'> | StudioDoc,
): string | null {
  // A program has no voice: the duck controls simply do not show.
  if (!('source' in doc)) return null
  const src = doc.source
  if (src.micKey) return src.micKey
  if (src.meta.hasAudio && !src.meta.hasMic) return src.videoKey
  return null
}

/**
 * Does this video have a voice for music to go under: the take's own
 * (`voiceKey`), a clip that says it is a voice, or sound the recorded page
 * played that says nothing else? What a music pick reads to turn `duck` on,
 * and what a surface reads to offer the switch at all.
 */
export function hasVoice(doc: StudioDoc): boolean {
  return !!voiceKey(doc) || (doc.audio ?? []).some(isVoiceSound)
}
