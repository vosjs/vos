/**
 * What a sound on a video IS: music, an effect, a voice, sound the recording
 * brought with it, or a file nothing has named. One derivation, so the
 * surfaces that name a sound (a studio's panel, `vos info`, a music pick)
 * cannot disagree.
 *
 * A kind is read from what the document holds ABOUT the clip, never from
 * where the clip sits on the timeline: music that stops before the end,
 * starts late or is cut in two to sit quietly under a voice is still music.
 * First match wins:
 *
 * 1. `kind`: the clip says what it is. Whoever placed it wrote it (a music
 *    pick, an effect added at the playhead, `vos score`), and a person may
 *    change it.
 * 2. `source: 'page'`: the recorded page played it.
 * 3. Its file is a track of the hosted music library: music.
 * 4. Its file is one of the built-in effects: an effect.
 * 5. It is the clip a score writes (`SCORE_CLIP_ID`): music.
 * 6. It starts at the top and loops or covers the video (`isMusicBed`):
 *    music. The one reading left for a file placed before clips could say.
 * 7. Anything else is a file nothing has named. Never called an effect,
 *    which it may well not be (a voice-over).
 */
import { isMusicBed } from './audioBeds'
import type { AudioClip, AudioKind } from './types'

/** What a sound reads as: a stated kind, or one of the two derived only. */
export type SoundKind = AudioKind | 'page' | 'file'

/** The kinds a clip may state, in the order a control offers them. */
export const AUDIO_KINDS: readonly AudioKind[] = ['music', 'effect', 'voice']

/** The id of the one clip a score writes and replaces. */
export const SCORE_CLIP_ID = 'score'

/** A hosted library track's address: `…/music/<slug>.mp3`. */
export const isLibraryMusicKey = (key: string): boolean =>
  /\/music\/[^/?#]+\.mp3(?:[?#]|$)/.test(key)

/** A built-in effect's address: under `…/audio-sfx/`. */
export const isBuiltInEffectKey = (key: string): boolean =>
  /\/audio-sfx\//.test(key)

const isAudioKind = (v: unknown): v is AudioKind =>
  v === 'music' || v === 'effect' || v === 'voice'

/** What this clip is. `outputDuration` is the video's length, seconds. */
export function soundKind(clip: AudioClip, outputDuration: number): SoundKind {
  if (isAudioKind(clip.kind)) return clip.kind
  if (clip.source === 'page') return 'page'
  if (isLibraryMusicKey(clip.key)) return 'music'
  if (isBuiltInEffectKey(clip.key)) return 'effect'
  if (clip.id === SCORE_CLIP_ID) return 'music'
  if (isMusicBed(clip, outputDuration)) return 'music'
  return 'file'
}
