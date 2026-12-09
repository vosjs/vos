import { describe, expect, it } from 'vitest'
import {
  AUDIO_KINDS,
  SCORE_CLIP_ID,
  isBuiltInEffectKey,
  isLibraryMusicKey,
  soundKind,
} from '../soundKind'
import type { AudioClip } from '../types'

const clip = (over: Partial<AudioClip> = {}): AudioClip => ({
  id: 'c',
  key: 'voice-over.m4a',
  name: 'clip',
  start: 0,
  in: 0,
  out: 10,
  duration: 10,
  gain: 1,
  fadeIn: 0,
  fadeOut: 0,
  ...over,
})

const LIBRARY = 'https://assets.vos.so/music/screen-saver.mp3'
const CLICK = 'https://assets.vos.so/audio-sfx/sfx-click.wav'
/** A two-minute video. */
const OUT = 123

describe('a sound’s address', () => {
  it('knows a library track and a built-in effect', () => {
    expect(isLibraryMusicKey(LIBRARY)).toBe(true)
    expect(isLibraryMusicKey(`${LIBRARY}?v=2`)).toBe(true)
    expect(isLibraryMusicKey('music/theme.mp3')).toBe(false)
    expect(isLibraryMusicKey('https://example.com/music/')).toBe(false)
    expect(isBuiltInEffectKey(CLICK)).toBe(true)
    expect(isBuiltInEffectKey(LIBRARY)).toBe(false)
  })
})

describe('soundKind', () => {
  it('believes a clip that says what it is, over everything else', () => {
    // A voice-over that covers the whole video is shaped like a bed.
    expect(soundKind(clip({ out: OUT }), OUT)).toBe('music')
    expect(soundKind(clip({ out: OUT, kind: 'voice' }), OUT)).toBe('voice')
    // A library file used as a sting, and a page clip someone renamed.
    expect(soundKind(clip({ key: LIBRARY, kind: 'effect' }), OUT)).toBe(
      'effect',
    )
    expect(soundKind(clip({ source: 'page', kind: 'music' }), OUT)).toBe(
      'music',
    )
    for (const kind of AUDIO_KINDS)
      expect(soundKind(clip({ start: 40, kind }), OUT)).toBe(kind)
  })

  it('reads past a kind that is not one', () => {
    // A hand-written document can hold anything; the type cannot say so.
    const bad = {
      ...clip({ key: LIBRARY, start: 40 }),
      kind: 'ambience',
    } as unknown as AudioClip
    expect(soundKind(bad, OUT)).toBe('music')
  })

  it('keeps music music wherever the clip sits', () => {
    // Cut short, then continued quieter under a voice the page played.
    const first = clip({ id: 'score', key: LIBRARY, in: 5.5, out: 109.1 })
    const second = clip({
      id: 'score-duck',
      key: LIBRARY,
      start: 103,
      in: 108.5,
      out: 128.8,
    })
    const voice = clip({ id: 'voice', start: 103, out: 20.3, source: 'page' })
    expect([first, second, voice].map((c) => soundKind(c, OUT))).toEqual([
      'music',
      'music',
      'page',
    ])
  })

  it('reads a built-in effect, and the clip a score writes', () => {
    expect(soundKind(clip({ key: CLICK, start: 12, out: 0.07 }), OUT)).toBe(
      'effect',
    )
    expect(soundKind(clip({ id: SCORE_CLIP_ID, out: 60 }), OUT)).toBe('music')
  })

  it('a file nothing names is music only while it stands as the bed', () => {
    expect(soundKind(clip({ out: 30, loop: true, loopLen: OUT }), OUT)).toBe(
      'music',
    )
    expect(soundKind(clip({ start: 20, out: 68 }), OUT)).toBe('file')
    expect(soundKind(clip({ out: 3 }), OUT)).toBe('file')
  })
})
