import { afterEach, describe, expect, it } from 'vitest'
import { lerpArray, mapTime, sample } from '@vosjs/timeline'
import { lowerToComposition } from '../lower/lowerToComposition'
import { ZOOM_STYLES } from '../zoomStyle'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '../types'
import type { CursorTrack, ProjectDoc, ZoomSpan } from '../types'

// The motion blur spike. It reads a hand-set data key and paints the card
// across a shutter: a frame where nothing moves is today's one paint, call
// for call; a frame where the camera moves is painted more than once (the
// reference route) or once into a scratch canvas and resampled into the
// card (the one-paint routes).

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

describe('the motion blur spike', () => {
  const g = globalThis as Record<string, unknown>
  afterEach(() => {
    delete g.window
    delete g.document
    delete g.__vosTimeline
  })

  /** Every call and assignment the frame program makes, by canvas. */
  function run(time: number, blur?: Record<string, unknown>): string[] {
    const { config, data } = lowerToComposition(doc)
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
    g.window = { __vos__: { isPaused: true } }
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
        data: blur ? { ...data, motionBlur: blur } : data,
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

  const shutter = 1 / 60
  const paints = (log: string[]) =>
    log.filter((l) => l.startsWith('card.clearRect(')).length

  it('paints a frame where nothing moves exactly as it is painted today', () => {
    // 3.5 s: the camera rests on the first target and the cursor on its press.
    const plain = run(3.5)
    expect(paints(plain)).toBe(1)
    for (const route of ['a', 'b', 'd'])
      expect(run(3.5, { shutter, route })).toEqual(plain)
  })

  it('repeats the paint while the camera pans (the reference)', () => {
    // 5.35 s: the pan to the second target is under way.
    const plain = run(5.35)
    const blurred = run(5.35, { shutter, route: 'a' })
    expect(paints(plain)).toBe(1)
    // the probe's clear, then one a tap
    expect(paints(blurred)).toBeGreaterThan(3)
    expect(blurred.some((l) => l.startsWith('scratch.drawImage('))).toBe(true)
    expect(blurred).toContain('card.globalCompositeOperation=copy')
  })

  it('paints once into a scratch canvas and resamples it into the card', () => {
    const blurred = run(5.35, { shutter, route: 'd' })
    // the card is cleared by the probe alone: the paint lands in the scratch
    expect(paints(blurred)).toBe(1)
    expect(blurred.some((l) => l.startsWith('scratch.fill('))).toBe(true)
    expect(blurred).toContain('card.globalCompositeOperation=copy')
    expect(blurred).toContain('card.globalCompositeOperation=lighter')
    // no WebGL2 here: route B falls back to the 2D pass, on its own tap count
    const fallback = run(5.35, { shutter, route: 'b' })
    expect(paints(fallback)).toBe(1)
    expect(fallback).toContain('card.globalCompositeOperation=lighter')
  })

  it('smears the dot alone while only the dot moves', () => {
    // 1.25 s: before any zoom, the cursor is travelling to its first press.
    const plain = run(1.25)
    const blurred = run(1.25, { shutter, route: 'b' })
    expect(paints(blurred)).toBe(1)
    expect(blurred.length).toBeGreaterThan(plain.length)
    expect(blurred).toContain('scratch.globalCompositeOperation=lighter')
  })
})
