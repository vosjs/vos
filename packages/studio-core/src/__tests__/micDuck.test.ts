import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '../types'
import {
  DEFAULT_DUCK,
  duckCurve,
  speechDuckCurve,
  speechSpans,
} from '../lower/duckCurve'
import { envelopeAt } from '../lower/audioPlan'
import {
  lowerToComposition,
  micDuckCurve,
  ratedSegments,
  studioLayerData,
} from '../lower/lowerToComposition'
import { docFeatures } from '../docFeatures'
import { STUDIO_ENTRY_ID } from '../lower/studioEntry'
import type { MicRms, SpeechSpan } from '../lower/duckCurve'
import type { AudioClip, ProjectDoc } from '../types'

/**
 * Music under the take's OWN voice, from the document. The voice's speech
 * is kept as SOURCE stretches (`source.meta.speech`), and the lowering
 * writes the duck curve from them, so a saved video lowers its music where
 * the studio (which had the audio) did. What is held: the stretches say
 * what the loudness grid said, the curve from them is the curve from the
 * grid, and the lowering writes it only where it is heard.
 */

/** A loudness grid, 20 windows a second, loud across the given stretches. */
function grid(seconds: number, loud: SpeechSpan[]): MicRms {
  const values = new Float32Array(Math.round(seconds * 20))
  for (const [a, b] of loud)
    for (let w = Math.round(a * 20); w < Math.round(b * 20); w++)
      values[w] = 0.2
  return { values, rate: 20 }
}

const LOUD: SpeechSpan[] = [
  [1, 3.5],
  [3.65, 6],
  [12, 12.05],
  [20, 28.4],
]

const clip = (over: Partial<AudioClip> & { id: string }): AudioClip => ({
  key: `blob:${over.id}`,
  name: over.id,
  start: 0,
  in: 0,
  out: 40,
  duration: 40,
  gain: 1,
  fadeIn: 0,
  fadeOut: 0,
  ...over,
})
const bed = clip({ id: 'bed', kind: 'music', duck: true })

function doc(
  over: Partial<ProjectDoc> = {},
  speech?: SpeechSpan[],
): ProjectDoc {
  return {
    source: {
      videoKey: 'blob:v',
      micKey: 'blob:mic',
      cursor: [],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 40_000,
        width: 1600,
        height: 900,
        fps: 30,
        hasMic: true,
        ...(speech ? { speech } : {}),
      },
      sourceKind: 'image',
    },
    segments: [{ in: 0, out: 40 }],
    zoom: [],
    audio: [bed],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
    ...over,
  }
}

describe('where a voice speaks', () => {
  it('is every run of windows above the threshold, in source seconds', () => {
    expect(speechSpans(grid(40, LOUD))).toEqual(LOUD)
  })

  it('reads a quiet grid as no speech, and a run to the end as closed', () => {
    expect(speechSpans(grid(10, []))).toEqual([])
    expect(speechSpans(grid(10, [[8, 10]]))).toEqual([[8, 10]])
  })

  it('reads a grid measured at another rate onto the 50 ms grid', () => {
    const values = new Float32Array(100) // 10 windows a second, 10 s
    for (let w = 20; w < 35; w++) values[w] = 0.3
    expect(speechSpans({ values, rate: 10 })).toEqual([[2, 3.5]])
  })

  it('holds the threshold it is given', () => {
    const values = new Float32Array(40).fill(0.01)
    expect(speechSpans({ values, rate: 20 })).toEqual([])
    expect(speechSpans({ values, rate: 20 }, 0.005)).toEqual([[0, 2]])
  })
})

describe('the duck curve from where a voice speaks', () => {
  const rms = grid(40, LOUD)
  const speech = speechSpans(rms)

  it('is the curve the loudness grid gives, on an untouched take', () => {
    const segments = [{ in: 0, out: 40 }]
    expect(speechDuckCurve(speech, segments, 40)).toEqual(
      duckCurve(rms, segments, 40),
    )
  })

  it('is the curve the loudness grid gives through cuts and speed', () => {
    const segments = [
      { in: 0.5, out: 5 },
      { in: 11, out: 14, rate: 2 },
      { in: 19, out: 30, rate: 0.5 },
      { in: 2, out: 4 },
    ]
    const duration = 4.5 + 1.5 + 22 + 2
    expect(speechDuckCurve(speech, segments, duration)).toEqual(
      duckCurve(rms, segments, duration),
    )
  })

  it('is down under speech and back at rest away from it', () => {
    const curve = speechDuckCurve(speech, [{ in: 0, out: 40 }], 40)
    expect(envelopeAt(curve, 0.5, 1)).toBeGreaterThan(0.95)
    expect(envelopeAt(curve, 5, 1)).toBeCloseTo(DEFAULT_DUCK.duckTo, 1)
    expect(envelopeAt(curve, 10, 1)).toBeGreaterThan(0.95)
    expect(envelopeAt(curve, 25, 1)).toBeCloseTo(DEFAULT_DUCK.duckTo, 1)
    expect(envelopeAt(curve, 35, 1)).toBeGreaterThan(0.95)
  })

  it('holds its level across a silence, right up to the next word', () => {
    // Read as straight lines between points, the music is still at rest a
    // tenth of a second before the voice comes back after 14 quiet seconds:
    // it does not slide toward the duck across the silence.
    const rms = grid(40, LOUD)
    for (const curve of [
      speechDuckCurve(speech, [{ in: 0, out: 40 }], 40),
      duckCurve(rms, [{ in: 0, out: 40 }], 40),
    ]) {
      expect(envelopeAt(curve, 0.9, 1)).toBeGreaterThan(0.99)
      expect(envelopeAt(curve, 19.9, 1)).toBeGreaterThan(0.98)
      // And held down through a long sentence, to its last word.
      expect(envelopeAt(curve, 28.3, 1)).toBeLessThan(0.27)
    }
  })

  it('hears nothing across a piece of another media', () => {
    // The second piece plays ANOTHER clip's seconds 20..28, where the
    // primary's voice would be speaking: it is not the voice's footage.
    const segments = [
      { in: 7, out: 11 },
      { in: 20, out: 28, media: 'm1' },
    ]
    expect(speechDuckCurve(speech, segments, 12)).toEqual([])
    const own = [
      { in: 7, out: 11 },
      { in: 20, out: 28 },
    ]
    expect(speechDuckCurve(speech, own, 12).some((p) => p.g < 0.5)).toBe(true)
  })

  it('is no curve when nothing is spoken in what the cut keeps', () => {
    expect(speechDuckCurve(speech, [{ in: 7, out: 11 }], 4)).toEqual([])
    expect(speechDuckCurve([], [{ in: 0, out: 40 }], 40)).toEqual([])
  })
})

describe('the lowering writes it', () => {
  const speech = speechSpans(grid(40, LOUD))

  it('into the studio entry, from the speech the document keeps', () => {
    const d = doc({}, speech)
    const data = studioLayerData(d, 40)
    expect(data.duckEnv).toEqual(micDuckCurve(d, 40))
    expect(data.duckEnv).toEqual(speechDuckCurve(speech, ratedSegments(d), 40))
    expect((data.audio as { duck: boolean }[])[0].duck).toBe(true)
  })

  it('as the stored program carries it', () => {
    const d = doc({}, speech)
    const lowered = lowerToComposition(d)
    const stack = lowered.config.stack as
      | { id: string; data?: { duckEnv?: unknown } }[]
      | undefined
    const entry = stack?.find((e) => e.id === STUDIO_ENTRY_ID)
    expect(entry?.data?.duckEnv).toEqual(micDuckCurve(d, lowered.duration))
  })

  it('writes nothing for a take whose speech nobody measured', () => {
    expect('duckEnv' in studioLayerData(doc(), 40)).toBe(false)
  })

  it('writes nothing when no clip ducks', () => {
    const d = doc({ audio: [{ ...bed, duck: false }] }, speech)
    expect('duckEnv' in studioLayerData(d, 40)).toBe(false)
  })

  it('writes nothing under a voice turned all the way down', () => {
    const d = doc({ micGain: 0 }, speech)
    expect('duckEnv' in studioLayerData(d, 40)).toBe(false)
    expect(micDuckCurve(d, 40)).toEqual([])
  })

  it('follows the cut: speech that was trimmed away lowers nothing', () => {
    const d = doc({ segments: [{ in: 7, out: 11 }] }, speech)
    expect('duckEnv' in studioLayerData(d, 4)).toBe(false)
  })

  it('is under whichever voice is speaking when a voice clip plays too', () => {
    const vo = clip({ id: 'vo', kind: 'voice', start: 14, out: 3 })
    const d = doc({ audio: [bed, vo] }, speech)
    const env = studioLayerData(d, 40).duckEnv as { t: number; g: number }[]
    // Under the mic alone, under the clip alone, and at rest between.
    expect(envelopeAt(env, 5, 1)).toBeCloseTo(DEFAULT_DUCK.duckTo, 1)
    expect(envelopeAt(env, 15.5, 1)).toBeCloseTo(DEFAULT_DUCK.duckTo, 2)
    expect(envelopeAt(env, 9.5, 1)).toBeGreaterThan(0.95)
    // Never lower than one duck, where both speak at once.
    expect(Math.min(...env.map((p) => p.g))).toBeGreaterThanOrEqual(
      DEFAULT_DUCK.duckTo - 0.001,
    )
  })

  it('takes a host’s fresh measurement for a document that keeps none', () => {
    const d = doc()
    expect(micDuckCurve(d, 40)).toEqual([])
    expect(micDuckCurve(d, 40, speech)).toEqual(
      speechDuckCurve(speech, ratedSegments(d), 40),
    )
  })

  it('makes the walk once for one cut, and again when the cut moves', () => {
    const d = doc({}, speech)
    const first = micDuckCurve(d, 40)
    expect(micDuckCurve(d, 40)).toBe(first)
    const cut = { ...d, segments: [{ in: 0, out: 10 }] }
    const second = micDuckCurve(cut, 10)
    expect(second).not.toBe(first)
    expect(second.at(-1)?.t).toBe(10)
  })
})

describe('the feature table', () => {
  const speech = speechSpans(grid(40, LOUD))
  const uses = (d: ProjectDoc) =>
    docFeatures(d).find((u) => u.feature.id === 'duck-under-kept-speech')

  it('names music ducked under kept speech, where it is heard', () => {
    expect(uses(doc({}, speech))?.count).toBe(1)
    expect(uses(doc())).toBeUndefined()
    expect(uses(doc({ micGain: 0 }, speech))).toBeUndefined()
    expect(
      uses(doc({ audio: [{ ...bed, duck: false }] }, speech)),
    ).toBeUndefined()
  })
})
