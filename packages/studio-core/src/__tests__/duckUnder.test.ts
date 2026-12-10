import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DUCK,
  envelopeAt,
  hasVoice,
  isVoiceSound,
  mergeDuckCurves,
  soundKind,
  studioAudioPlan,
  studioLayerData,
  voiceDuckCurve,
  voiceStretches,
} from '../index'
import { docFeatures } from '../docFeatures'
import type { AudioClip, ProjectDoc } from '../types'
import type { LoweredAudioClip } from '../index'

const clip = (over: Partial<AudioClip> & { id: string }): AudioClip => ({
  key: `https://example.test/${over.id}.mp3`,
  name: over.id,
  start: 0,
  in: 0,
  out: 10,
  duration: 10,
  gain: 1,
  fadeIn: 0,
  fadeOut: 0,
  ...over,
})

const music = (over: Partial<AudioClip> = {}) =>
  clip({ id: 'bed', kind: 'music', out: 60, duration: 60, duck: true, ...over })
const voice = (over: Partial<AudioClip> = {}) =>
  clip({ id: 'vo', kind: 'voice', start: 20, ...over })

describe('a voice that is a clip', () => {
  it('is a clip that says voice, or page sound that says nothing else', () => {
    expect(isVoiceSound({ kind: 'voice' })).toBe(true)
    expect(isVoiceSound({ source: 'page' })).toBe(true)
    expect(isVoiceSound({ source: 'page', kind: 'music' })).toBe(false)
    expect(isVoiceSound({ source: 'page', kind: 'effect' })).toBe(false)
    expect(isVoiceSound({ kind: 'music' })).toBe(false)
    expect(isVoiceSound({})).toBe(false)
  })

  it('agrees with the ladder: the two readings that are a voice', () => {
    const cases: AudioClip[] = [
      voice(),
      music(),
      clip({ id: 'p', source: 'page' }),
      clip({ id: 'pm', source: 'page', kind: 'music' }),
      clip({ id: 'pv', source: 'page', kind: 'voice' }),
      clip({ id: 'fx', kind: 'effect' }),
      clip({ id: 'file', start: 5 }),
    ]
    for (const c of cases) {
      const k = soundKind(c, 60)
      expect(isVoiceSound(c), c.id).toBe(k === 'voice' || k === 'page')
    }
  })

  it('gives a video a voice to duck under, with no mic', () => {
    const doc = {
      source: { videoKey: 'v', meta: { hasAudio: false } },
      audio: [music()],
    } as unknown as ProjectDoc
    expect(hasVoice(doc)).toBe(false)
    expect(hasVoice({ ...doc, audio: [music(), voice()] })).toBe(true)
    expect(
      hasVoice({ ...doc, audio: [clip({ id: 'p', source: 'page' })] }),
    ).toBe(true)
    expect(
      hasVoice({
        ...doc,
        source: { ...doc.source, micKey: 'mic' },
      } as ProjectDoc),
    ).toBe(true)
  })
})

describe('when the voice plays', () => {
  it('is each clip as placed, held to the video', () => {
    expect(voiceStretches([voice()], 60)).toEqual([{ start: 20, end: 30 }])
    expect(voiceStretches([voice({ start: 55 })], 60)).toEqual([
      { start: 55, end: 60 },
    ])
    expect(voiceStretches([music()], 60)).toEqual([])
  })

  it('joins voices whose ramps would meet, and keeps apart ones that would not', () => {
    const near = [voice(), voice({ id: 'vo2', start: 30.5 })]
    expect(voiceStretches(near, 60)).toEqual([{ start: 20, end: 40.5 }])
    const far = [voice(), voice({ id: 'vo2', start: 31 })]
    expect(voiceStretches(far, 60)).toHaveLength(2)
  })

  it('leaves out a voice turned all the way down', () => {
    expect(voiceStretches([voice({ gain: 0 })], 60)).toEqual([])
  })

  it('reads a looped voice by its placed length', () => {
    expect(voiceStretches([voice({ loop: true, loopLen: 25 })], 60)).toEqual([
      { start: 20, end: 45 },
    ])
  })
})

describe('the duck curve a voice clip asks for', () => {
  const { duckTo, attack, release } = DEFAULT_DUCK

  it('is down before the voice starts and back after it ends', () => {
    const env = voiceDuckCurve([voice()], 60)
    expect(env).toEqual([
      { t: 20 - attack, g: 1 },
      { t: 20, g: duckTo },
      { t: 30, g: duckTo },
      { t: 30 + release, g: 1 },
    ])
    expect(envelopeAt(env, 0, 1)).toBe(1)
    expect(envelopeAt(env, 25, 1)).toBe(duckTo)
    expect(envelopeAt(env, 59, 1)).toBe(1)
  })

  it('starts down under a voice from the top and ends down under one to the end', () => {
    const top = voiceDuckCurve([voice({ start: 0 })], 60)
    expect(top[0]).toEqual({ t: 0, g: duckTo })
    const end = voiceDuckCurve([voice({ start: 50 })], 60)
    expect(end.at(-1)).toEqual({ t: 60, g: duckTo })
  })

  it('comes back as far as the room lets it when the video ends in the release', () => {
    const env = voiceDuckCurve([voice({ start: 49.75 })], 60)
    const last = env.at(-1)
    expect(last?.t).toBe(60)
    expect(last?.g).toBeGreaterThan(duckTo)
    expect(last?.g).toBeLessThan(1)
  })

  it('is empty with no voice clip, and with no length', () => {
    expect(voiceDuckCurve([music()], 60)).toEqual([])
    expect(voiceDuckCurve([voice()], 0)).toEqual([])
  })

  it('never runs backwards in time', () => {
    const env = voiceDuckCurve(
      [voice({ start: 0.05 }), voice({ id: 'b', start: 40 })],
      60,
    )
    for (let i = 1; i < env.length; i++)
      expect(env[i].t).toBeGreaterThan(env[i - 1].t)
  })
})

describe('two duck curves as one', () => {
  it('takes the lower of the two at every moment', () => {
    const mic = [
      { t: 0, g: 1 },
      { t: 10, g: 1 },
      { t: 10.2, g: 0.25 },
      { t: 12, g: 0.25 },
      { t: 12.5, g: 1 },
      { t: 60, g: 1 },
    ]
    const clips = voiceDuckCurve([voice()], 60)
    const both = mergeDuckCurves(mic, clips)
    expect(envelopeAt(both, 11, 1)).toBe(0.25)
    expect(envelopeAt(both, 25, 1)).toBe(0.25)
    expect(envelopeAt(both, 5, 1)).toBe(1)
    expect(envelopeAt(both, 45, 1)).toBe(1)
    // Both speaking at once ducks once, never to the product.
    const over = mergeDuckCurves(
      [
        { t: 0, g: 1 },
        { t: 20, g: 0.25 },
        { t: 30, g: 0.25 },
        { t: 31, g: 1 },
      ],
      clips,
    )
    expect(envelopeAt(over, 25, 1)).toBe(0.25)
  })

  it('answers the other when one is empty', () => {
    const one = voiceDuckCurve([voice()], 60)
    expect(mergeDuckCurves(one, [])).toEqual(one)
    expect(mergeDuckCurves(undefined, one)).toEqual(one)
    expect(mergeDuckCurves([], [])).toEqual([])
  })
})

describe('the lowering', () => {
  it('writes the curve when music ducks and a voice clip plays', () => {
    const data = studioLayerData({ audio: [music(), voice()] }, 60)
    expect(data.duckEnv).toEqual(voiceDuckCurve([voice()], 60))
    const lowered = data.audio as LoweredAudioClip[]
    expect(lowered[0].duck).toBe(true)
    // The music's own envelope is untouched: the duck is the curve's.
    expect(lowered[0].env).toEqual([
      { t: 0, g: 1 },
      { t: 60, g: 1 },
    ])
  })

  it('writes nothing when nothing ducks or no voice clip plays', () => {
    expect(
      'duckEnv' in studioLayerData({ audio: [music(), clip({ id: 'x' })] }, 60),
    ).toBe(false)
    expect(
      'duckEnv' in
        studioLayerData({ audio: [music({ duck: false }), voice()] }, 60),
    ).toBe(false)
  })

  it('never ducks a voice under itself', () => {
    const data = studioLayerData(
      {
        audio: [
          voice({ duck: true }),
          clip({ id: 'p', source: 'page', duck: true }),
        ],
      },
      60,
    )
    const lowered = data.audio as LoweredAudioClip[]
    expect(lowered.map((c) => c.duck)).toEqual([false, false])
    expect('duckEnv' in data).toBe(false)
  })

  it('reaches the mix: the plan plays the music at a quarter under the voice', () => {
    const data = studioLayerData({ audio: [music(), voice()] }, 60)
    const plan = studioAudioPlan(
      data.audio as LoweredAudioClip[],
      data.duckEnv as { t: number; g: number }[],
      60,
      0.5,
    )
    const bed = plan.tracks[0].points
    const at = (t: number) => bed.find((p) => Math.abs(p.t - t) < 1e-9)?.gain
    expect(at(10)).toBe(1)
    expect(at(25)).toBe(DEFAULT_DUCK.duckTo)
    expect(at(40)).toBe(1)
    // The voice itself plays at its own level throughout.
    const vo = plan.tracks[1].points
    expect(vo.find((p) => Math.abs(p.t - 25) < 1e-9)?.gain).toBe(1)
  })
})

describe('the feature table', () => {
  const doc = (audio: AudioClip[]) =>
    ({
      source: { videoKey: 'v', meta: { duration: 60, hasAudio: false } },
      segments: [{ in: 0, out: 60 }],
      audio,
    }) as unknown as ProjectDoc
  const used = (audio: AudioClip[]) =>
    docFeatures(doc(audio)).find(
      (u) => u.feature.id === 'duck-under-voice-clip',
    )?.count ?? 0

  it('counts music that ducks under a voice clip, and nothing else', () => {
    expect(used([music(), voice()])).toBe(1)
    expect(used([music()])).toBe(0)
    expect(used([music({ duck: false }), voice()])).toBe(0)
    expect(used([music(), voice({ gain: 0 })])).toBe(0)
  })
})
