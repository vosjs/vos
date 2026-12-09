import { afterEach, describe, expect, it } from 'vitest'
import { lerpArray, mapTime, sample } from '@vosjs/timeline'
import {
  MOTION_BLUR_MAX_SHUTTER,
  MOTION_BLUR_SHUTTER,
  lowerToComposition,
} from '../lower/lowerToComposition'
import { copyStyle, pickStyle } from '../digest/style'
import { projectFromArtifact } from '../ingest'
import { ZOOM_STYLES } from '../zoomStyle'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
  NEW_TAKE_MOTION_BLUR,
} from '../types'
import type {
  CursorTrack,
  ProjectDoc,
  RecordingArtifact,
  ZoomSpan,
} from '../types'

// Motion blur (doc.motionBlur, the shutter in seconds). A frame where nothing
// moves is the one paint a take has always had, call for call; a frame where
// the camera moves is painted once into a scratch canvas and resampled into
// the card; a frame where only the dot moves smears the dot alone.

const SPACE = { w: 1600, h: 900 }
const A: [number, number] = [400, 300]
const B: [number, number] = [1200, 600]

function travel(
  a: [number, number],
  b: [number, number],
  t0: number,
  t1: number,
): CursorTrack {
  const out: CursorTrack = []
  const n = Math.round((t1 - t0) * 60)
  for (let i = 1; i <= n; i++) {
    const u = i / n
    const e = u * u * (3 - 2 * u)
    out.push({
      t: Math.round((t0 + (t1 - t0) * u) * 1000),
      x: a[0] + (b[0] - a[0]) * e,
      y: a[1] + (b[1] - a[1]) * e,
      type: 'move',
    })
  }
  return out
}

const glide = ZOOM_STYLES.glide
const span = (id: string, press: number, cx: number, cy: number): ZoomSpan => ({
  id,
  in: press - glide.lead,
  out: press + glide.hold,
  level: 1.8,
  cx,
  cy,
  source: 'auto',
})

const doc: ProjectDoc = {
  source: {
    videoKey: 'blob:video',
    cursor: [
      { t: 0, x: 100, y: 100, type: 'move' },
      ...travel([100, 100], A, 1, 1.5),
      { t: 2000, x: A[0], y: A[1], type: 'down' },
      { t: 2080, x: A[0], y: A[1], type: 'up' },
      ...travel(A, B, 5, 5.6),
      { t: 5700, x: B[0], y: B[1], type: 'down' },
      { t: 5780, x: B[0], y: B[1], type: 'up' },
    ],
    meta: {
      dpr: 1,
      zoom: 1,
      t0: 0,
      durationMs: 12000,
      width: SPACE.w,
      height: SPACE.h,
      fps: 30,
    },
  },
  segments: [{ in: 0, out: 12 }],
  zoom: [span('z0', 2, 0.25, 0.33), span('z1', 5.7, 0.75, 0.67)],
  audio: [],
  cursor: DEFAULT_CURSOR_STYLE,
  cam: DEFAULT_CAM_STYLE,
  frame: DEFAULT_FRAME_STYLE,
  export: { resolution: '1080p', fps: 60, format: 'mp4' },
}

describe('motion blur', () => {
  const g = globalThis as Record<string, unknown>
  afterEach(() => {
    delete g.window
    delete g.document
    delete g.__vosTimeline
  })

  /** Every call and assignment the frame program makes, by canvas. */
  function run(
    of: ProjectDoc,
    time: number,
    host: { playing?: boolean; data?: Record<string, unknown> } = {},
  ): string[] {
    const { config, data } = lowerToComposition(of)
    const onFrame = new Function(
      `"use strict"; return (${config.onFrame as string})`,
    )() as (ctx: unknown, content: unknown, dt: number) => void
    const log: string[] = []
    const context = (name: string) =>
      new Proxy(
        {},
        {
          get: (_t, key: string) => {
            if (key === 'measureText') return () => ({ width: 42 })
            if (
              key === 'createLinearGradient' ||
              key === 'createRadialGradient'
            )
              return () => ({ addColorStop: () => {} })
            if (key === 'getTransform')
              return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })
            return (...args: unknown[]) => {
              log.push(
                `${name}.${key}(${args.map((a) => (typeof a === 'number' ? a.toFixed(3) : typeof a)).join(',')})`,
              )
            }
          },
          set: (_t, key: string, value: unknown) => {
            log.push(`${name}.${key}=${String(value)}`)
            return true
          },
        },
      )
    const layer = (name: string) => ({
      c2d: context(name),
      canvas: { width: 1920, height: 1080 },
      texture: { needsUpdate: false, dispose: () => undefined },
    })
    g.window = { __vos__: { isPaused: !host.playing } }
    g.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: (kind: string) =>
          kind === '2d' ? context('scratch') : null,
      }),
    }
    g.__vosTimeline = { mapTime, sample, lerpArray }
    const video = {
      videoWidth: SPACE.w,
      videoHeight: SPACE.h,
      readyState: 2,
      paused: true,
      currentTime: time,
      duration: 12,
      play: () => undefined,
      pause: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }
    onFrame(
      {
        time,
        data: host.data ? { ...data, ...host.data } : data,
        renderer: undefined,
        resolution: {
          width: 1920,
          height: 1080,
          drawingBufferWidth: 1920,
          drawingBufferHeight: 1080,
        },
      },
      {
        refs: {
          bg: layer('bg'),
          card: layer('card'),
          ov: layer('ov'),
          video,
          cam: null,
        },
      },
      1 / 60,
    )
    return log
  }

  const blurred: ProjectDoc = { ...doc, motionBlur: MOTION_BLUR_SHUTTER }
  const paints = (log: string[]) =>
    log.filter((l) => l.startsWith('card.clearRect(')).length
  // 3.5 s: the camera rests on the first target and the cursor on its press.
  // 5.35 s: the pan to the second target is under way.
  // 1.25 s: before any zoom, the cursor is travelling to its first press.
  const REST = 3.5
  const PAN = 5.35
  const TRIP = 1.25

  it('is a number on the document that reaches the data only when it asks for a blur', () => {
    const plain = lowerToComposition(doc)
    expect('motionBlur' in plain.data).toBe(false)
    const on = lowerToComposition(blurred)
    expect(on.data.motionBlur).toBe(MOTION_BLUR_SHUTTER)
    // the program is the same program: the shutter is data, a live SET_DATA
    expect({ ...on.config, data: null }).toEqual({
      ...plain.config,
      data: null,
    })
    const { motionBlur: _shutter, ...rest } = on.data
    expect(rest).toEqual(plain.data)
    for (const none of [0, -1, Number.NaN])
      expect(
        'motionBlur' in lowerToComposition({ ...doc, motionBlur: none }).data,
      ).toBe(false)
    expect(lowerToComposition({ ...doc, motionBlur: 1 }).data.motionBlur).toBe(
      MOTION_BLUR_MAX_SHUTTER,
    )
  })

  it('paints a frame where nothing moves exactly as it is painted with no blur', () => {
    const plain = run(doc, REST)
    expect(paints(plain)).toBe(1)
    expect(run(blurred, REST)).toEqual(plain)
  })

  it('paints a take with no zoom and no cursor exactly as before, at any moment', () => {
    const bare: ProjectDoc = {
      ...doc,
      zoom: [],
      source: { ...doc.source, cursor: [] },
    }
    for (const t of [0, TRIP, REST, PAN, 11.9])
      expect(run({ ...bare, motionBlur: MOTION_BLUR_SHUTTER }, t)).toEqual(
        run(bare, t),
      )
  })

  it('paints once into a scratch canvas and resamples it into the card while the camera pans', () => {
    const plain = run(doc, PAN)
    const log = run(blurred, PAN)
    expect(paints(plain)).toBe(1)
    // the card is cleared by the probe alone: the paint lands in the scratch
    expect(paints(log)).toBe(1)
    expect(log.some((l) => l.startsWith('scratch.fill('))).toBe(true)
    // the last pass of the resample lands in the card: half of what there is,
    // and the same again carried on along the path
    expect(log).toContain('card.globalCompositeOperation=copy')
    expect(log).toContain('card.globalCompositeOperation=lighter')
    // ... as 127 and 128 parts of 255, which add to one where two halves of
    // an 8-bit alpha do not (a flat field would come out a level lighter)
    const parts = log
      .filter((l) => l.startsWith('card.globalAlpha='))
      .map((l) => Math.round(Number(l.split('=')[1]) * 255))
    expect(
      parts.some(
        (p, i) => Math.min(p, parts[i + 1]) === 127 && p + parts[i + 1] === 255,
      ),
    ).toBe(true)
    // a pass is two draws, and the copies double each pass
    const draws = log.filter(
      (l) =>
        (l.startsWith('card.drawImage(') ||
          l.startsWith('scratch.drawImage(')) &&
        l.endsWith('(object,0.000,0.000)'),
    ).length
    expect(draws).toBeGreaterThanOrEqual(1)
  })

  it('smears the dot alone while only the dot moves', () => {
    const plain = run(doc, TRIP)
    const log = run(blurred, TRIP)
    expect(paints(log)).toBe(1)
    expect(log.length).toBeGreaterThan(plain.length)
    expect(log).toContain('scratch.globalCompositeOperation=lighter')
    // the card itself is painted as it was: nothing of it is resampled
    expect(log).not.toContain('card.globalCompositeOperation=copy')
  })

  it("cuts the dot's smear to the card under a cover fit, as the one paint does", () => {
    const cover: ProjectDoc = {
      ...blurred,
      frame: { ...blurred.frame, fit: 'cover' },
    }
    const hidden = (of: ProjectDoc): ProjectDoc => ({
      ...of,
      cursor: { ...of.cursor, visible: false },
    })
    const clips = (log: string[]) =>
      log.filter((l) => l.startsWith('scratch.clip(')).length
    // every copy of the dot is cut on its own: the clips a hidden dot saves
    expect(clips(run(cover, PAN))).toBeGreaterThan(
      clips(run(hidden(cover), PAN)),
    )
    // contain never clips the dot: the video's box is the card
    expect(clips(run(blurred, PAN))).toBe(clips(run(hidden(blurred), PAN)))
  })

  it('is a paused frame alone for a host that cannot afford it while it plays', () => {
    const atRest = { data: { motionBlurAtRest: true } }
    // paused: the export's picture
    expect(run(blurred, PAN, atRest)).toEqual(run(blurred, PAN))
    // playing: the one paint, as with no blur at all
    expect(run(blurred, PAN, { ...atRest, playing: true })).toEqual(
      run(doc, PAN, { playing: true }),
    )
    // and a host that says nothing blurs while it plays
    expect(paints(run(blurred, PAN, { playing: true }))).toBe(1)
    expect(run(blurred, PAN, { playing: true })).toContain(
      'card.globalCompositeOperation=lighter',
    )
  })

  it('smears a floating take through its matte: one paint, resampled', () => {
    // The picture is drawn through the matte into whatever canvas the pass
    // paints, so the one paint holds the windows on nothing and the
    // resample carries that transparency along the path.
    const floating: ProjectDoc = {
      ...blurred,
      source: {
        ...blurred.source,
        meta: {
          ...blurred.source.meta,
          captureWidth: SPACE.w,
          captureHeight: SPACE.h,
          matte: {
            y: SPACE.h,
            w: SPACE.w / 2,
            h: SPACE.h / 2,
            bands: 2,
            bandHeight: SPACE.h / 4,
            height: SPACE.h + SPACE.h / 4,
          },
        },
      },
    }
    const log = run(floating, PAN)
    expect(paints(log)).toBe(1)
    expect(log).toContain('card.globalCompositeOperation=lighter')
    expect(run(floating, REST)).toEqual(
      run({ ...floating, motionBlur: undefined }, REST),
    )
  })

  it('stands aside while the editor aims a zoom', () => {
    expect(run(blurred, PAN, { data: { zoomSuppressed: true } })).toEqual(
      run(doc, PAN, { data: { zoomSuppressed: true } }),
    )
  })

  it('is part of a style: a copy carries it', () => {
    expect(pickStyle(blurred).motionBlur).toBe(MOTION_BLUR_SHUTTER)
    expect(copyStyle(blurred, doc).motionBlur).toBe(MOTION_BLUR_SHUTTER)
    expect('motionBlur' in pickStyle(doc)).toBe(false)
  })

  it('is on for a new take, at the shutter the switch writes', () => {
    // One number in two modules (types cannot import the lowering).
    expect(NEW_TAKE_MOTION_BLUR).toBe(MOTION_BLUR_SHUTTER)
    const fresh = projectFromArtifact(
      {
        videoKey: 'recording.webm',
        cursor: [],
        meta: {
          dpr: 1,
          zoom: 1,
          t0: 0,
          durationMs: 4000,
          width: SPACE.w,
          height: SPACE.h,
          fps: 30,
          captureSurface: 'tab',
        },
      } as unknown as RecordingArtifact,
      'recording.webm',
    ).doc
    expect(fresh.motionBlur).toBe(MOTION_BLUR_SHUTTER)
    // and it reaches the frame program's data as that shutter
    expect(lowerToComposition(fresh).data.motionBlur).toBe(MOTION_BLUR_SHUTTER)
  })

  it('stays off where a reference has it off: a copy removes the field', () => {
    // `doc` stores no shutter, as every take cut before the default does.
    expect('motionBlur' in copyStyle(doc, blurred)).toBe(false)
  })
})
