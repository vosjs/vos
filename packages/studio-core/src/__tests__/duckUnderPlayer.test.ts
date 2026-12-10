import { afterEach, describe, expect, it } from 'vitest'
import { lerpArray, mapTime, sample } from '@vosjs/timeline'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '../types'
import { DEFAULT_DUCK } from '../lower/duckCurve'
import { bothFrames, lowerMerged } from './helpers/studio'
import type { AudioClip, ProjectDoc } from '../types'

/**
 * Music that ducks under a voice CLIP, as the player schedules it. The
 * lowering writes the curve (`duckEnv`) from the document alone, so a take
 * played with no host to decode anything (a watch page, an embed) lowers
 * its music under the voice. The audio graph is a fake: what is asserted is
 * the ramps the duck's gain stage was given, and when sources restart.
 */
const FPS = 60

const clip = (over: Partial<AudioClip> & { id: string }): AudioClip => ({
  key: `blob:${over.id}`,
  name: over.id,
  start: 0,
  in: 0,
  out: 10,
  duration: 40,
  gain: 1,
  fadeIn: 0,
  fadeOut: 0,
  ...over,
})
const bed = clip({ id: 'bed', kind: 'music', out: 40, duck: true })
const voice = (over: Partial<AudioClip> = {}) =>
  clip({ id: 'vo', kind: 'voice', start: 10, ...over })

function doc(audio: Array<AudioClip>): ProjectDoc {
  return {
    source: {
      videoKey: 'blob:v',
      cursor: [],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 40_000,
        width: 1600,
        height: 900,
        fps: 30,
      },
      sourceKind: 'image',
    },
    segments: [{ in: 0, out: 40 }],
    zoom: [],
    audio,
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
  }
}

describe('music under a voice clip, in the player', () => {
  const g = globalThis as Record<string, unknown>
  afterEach(() => {
    delete g.window
    delete g.__vosTimeline
  })

  function session(audio: Array<AudioClip>) {
    const lowered = lowerMerged(doc(audio))
    const onFrame = bothFrames(lowered.config)
    let data = lowered.data as Record<string, unknown>
    let starts = 0
    const ramps: Array<{ g: number; t: number }> = []
    const actx = {
      currentTime: 100,
      state: 'running',
      resume: () => undefined,
      destination: {},
      createBufferSource: () => ({
        buffer: null as unknown,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        playbackRate: { value: 1 },
        connect: () => undefined,
        disconnect: () => undefined,
        start: () => void starts++,
        stop: () => undefined,
      }),
      createGain: () => ({
        connect: () => undefined,
        disconnect: () => undefined,
        gain: {
          setValueAtTime: (gv: number, t: number) => ramps.push({ g: gv, t }),
          linearRampToValueAtTime: (gv: number, t: number) =>
            ramps.push({ g: gv, t }),
        },
      }),
    }
    g.window = {
      __vos__: {
        isPaused: false,
        audioCtx: actx,
        audioBuffers: new Map(audio.map((a) => [a.key, { duration: 40 }])),
        audioPending: new Set(),
        transport: { playing: true, speed: 1, epoch: 0, time: 0 },
      },
    }
    g.__vosTimeline = { mapTime, sample, lerpArray }
    const c2d = new Proxy(
      {},
      {
        get: (_t, key: string) => {
          if (key === 'measureText') return () => ({ width: 10 })
          if (key === 'createLinearGradient')
            return () => ({ addColorStop: () => {} })
          return () => undefined
        },
        set: () => true,
      },
    )
    const content = {
      refs: {
        c2d,
        canvas: { width: 1920, height: 1080 },
        texture: { needsUpdate: false, dispose: () => undefined },
        video: { naturalWidth: 1600, naturalHeight: 900 },
        cam: null,
      },
    }
    let t = 0
    return {
      ramps,
      starts: () => starts,
      data: () => data,
      /** A SET_DATA: the player is handed a new data object. */
      setData(next: Record<string, unknown>) {
        data = next
      },
      play(seconds: number) {
        for (let i = 0; i < Math.round(seconds * FPS); i++) {
          onFrame(
            {
              time: t,
              data,
              renderer: undefined,
              resolution: { width: 1920, height: 1080 },
            },
            content,
            1 / FPS,
          )
          actx.currentTime += 1 / FPS
          t += 1 / FPS
        }
      },
    }
  }

  it('carries the curve in the lowered data and ramps the music down for the voice', () => {
    const s = session([bed, voice()])
    const env = s.data().duckEnv as Array<{ t: number; g: number }>
    expect(env.map((p) => p.g)).toEqual([
      1,
      DEFAULT_DUCK.duckTo,
      DEFAULT_DUCK.duckTo,
      1,
    ])
    s.play(0.1)
    // The voice starts at 10 s of output: ten seconds ahead on the audio
    // clock, the music's duck stage is at a quarter, and back by 20.5.
    expect(
      s.ramps.some(
        (r) => r.g === DEFAULT_DUCK.duckTo && Math.abs(r.t - 110) < 1e-9,
      ),
    ).toBe(true)
    expect(s.ramps.some((r) => r.g === 1 && Math.abs(r.t - 120.5) < 1e-9)).toBe(
      true,
    )
  })

  it('a document with no voice clip carries no curve', () => {
    const s = session([bed])
    expect('duckEnv' in s.data()).toBe(false)
  })

  it('reschedules when the curve changes in its middle alone', () => {
    const s = session([bed, voice(), voice({ id: 'vo2', start: 30 })])
    s.play(0.1)
    const before = s.starts()
    expect(before).toBe(3)
    // The same clips, a curve of the same length and the same ends, moved
    // in the middle: what a kind change on one of two voices can leave.
    const env = (s.data().duckEnv as Array<{ t: number; g: number }>).map(
      (p) => ({ ...p }),
    )
    env[1].g = 0.5
    env[2].g = 0.5
    s.setData({ ...s.data(), duckEnv: env })
    s.play(0.1)
    expect(s.starts()).toBe(before + 3)
    // And the same curve handed in again is no reschedule.
    s.setData({ ...s.data(), duckEnv: env.map((p) => ({ ...p })) })
    s.play(0.1)
    expect(s.starts()).toBe(before + 3)
  })
})
