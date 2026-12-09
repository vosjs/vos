import { describe, expect, it } from 'vitest'
import { aimZoom, zoomCoversRect } from '../digest/framing'
import { computeCardLayout } from '../layout'
import { DEFAULT_FRAME_STYLE } from '../types'
import type { FrameStyle } from '../types'

/**
 * aimZoom: a zoom aimed at a rect, and what the frame shows of it. The
 * numbers a span stores are fractions of the VIDEO and the camera holds the
 * focus to its bounds, so where a target lands is a computation, done here
 * through the functions the lowering renders with.
 */
const frame = (over: Partial<FrameStyle> = {}): FrameStyle =>
  ({
    ...DEFAULT_FRAME_STYLE,
    padding: 90,
    browserBar: { kind: 'none' },
    camera: 'stage',
    ...over,
  }) as FrameStyle
const layoutOf = (f: FrameStyle) =>
  computeCardLayout(f, { width: 1280, height: 720 }, 1920, 1080)
const stage = layoutOf(frame())
const centre = (o: { x: number; y: number; w: number; h: number }) => ({
  x: o.x + o.w / 2,
  y: o.y + o.h / 2,
})

describe('aimZoom', () => {
  it('fits the level so the target fills the asked share of the FRAME, and lands it at the centre', () => {
    const rect = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }
    const aim = aimZoom(rect, stage, 'stage', { fill: 0.5 })
    // Inside 90 px of padding the 16:9 video is 1600 of the frame's 1920
    // across, so a fifth of the video is a sixth of the frame at rest, and
    // half the frame at 3×. Read against the video alone it would be 2.5×.
    expect(stage.dw).toBe(1600)
    expect(aim.level).toBe(3)
    expect(aim.fill).toBeCloseTo(0.5, 2)
    expect(aim.held).toBeNull()
    expect(aim.inFrame).toBe(true)
    expect(centre(aim.onScreen).x).toBeCloseTo(0.5, 3)
    expect(centre(aim.onScreen).y).toBeCloseTo(0.5, 3)
    expect(aim.off).toEqual({ x: 0, y: 0 })
  })

  it('stores the target’s own centre, in fractions of the video, whatever the camera does with it', () => {
    const rect = { x: 0.8, y: 0.05, w: 0.15, h: 0.1 }
    const aim = aimZoom(rect, stage, 'stage', { level: 2 })
    expect(aim.cx).toBe(0.875)
    expect(aim.cy).toBe(0.1)
    // The focus the frame renders was held off the corner.
    expect(aim.focus.cx).toBeLessThan(aim.cx)
    expect(aim.focus.cy).toBeGreaterThan(aim.cy)
  })

  it('says how far a target near a corner stands from the centre: the padding line holds it', () => {
    const rect = { x: 0.8, y: 0.05, w: 0.15, h: 0.1 }
    const aim = aimZoom(rect, stage, 'stage', { level: 2 })
    expect(aim.inFrame).toBe(true)
    expect(aim.off.x).toBeGreaterThan(0.05)
    expect(aim.off.y).toBeLessThan(-0.05)
    const c = centre(aim.onScreen)
    expect(c.x - 0.5).toBeCloseTo(aim.off.x, 3)
    expect(c.y - 0.5).toBeCloseTo(aim.off.y, 3)
  })

  it('a place on screen lifts the line: the target lands exactly there', () => {
    const rect = { x: 0.8, y: 0.05, w: 0.15, h: 0.1 }
    const aim = aimZoom(rect, stage, 'stage', {
      level: 2,
      screen: { x: 0.33, y: 0.6 },
    })
    const c = centre(aim.onScreen)
    expect(c.x).toBeCloseTo(0.33, 3)
    expect(c.y).toBeCloseTo(0.6, 3)
    expect(aim.off).toEqual({ x: 0, y: 0 })
    expect(aim.focus).toEqual({ cx: aim.cx, cy: aim.cy })
  })

  it('keeps a fitted level inside the range it is given, and says which end held it', () => {
    const small = { x: 0.45, y: 0.45, w: 0.02, h: 0.02 }
    const capped = aimZoom(small, stage, 'stage', {
      fill: 0.42,
      minLevel: 1.25,
      maxLevel: 1.8,
    })
    expect(capped.level).toBe(1.8)
    expect(capped.held).toBe('max')
    expect(capped.fit).toBeGreaterThan(5)
    const large = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }
    const floored = aimZoom(large, stage, 'stage', {
      fill: 0.42,
      minLevel: 1.25,
      maxLevel: 1.8,
    })
    expect(floored.level).toBe(1.25)
    expect(floored.held).toBe('min')
    // Without a range the hard limits stand: 1.1 and 5.
    expect(aimZoom(small, stage, 'stage', { fill: 0.5 }).level).toBe(5)
    expect(aimZoom(large, stage, 'stage', { fill: 0.5 }).level).toBe(1.1)
  })

  it('brings a fitted level down until the whole target is in the frame; a level given outright is kept', () => {
    // The magnifier: the focus stays where it is on screen and is held so
    // the card covers the canvas, so a wide target at the edge runs out of
    // the window as the level climbs.
    const card = layoutOf(frame({ camera: undefined }))
    const rect = { x: 0.0, y: 0.3, w: 0.45, h: 0.2 }
    const fitted = aimZoom(rect, card, 'card', { fill: 0.9 })
    expect(fitted.inFrame).toBe(true)
    expect(zoomCoversRect(fitted, rect, card, 0, 'card')).toBe(true)
    const given = aimZoom(rect, card, 'card', { level: 4 })
    expect(given.level).toBe(4)
    expect(given.inFrame).toBe(false)
    // Under the magnifier there is no place asked for, so nothing is "off".
    expect(given.off).toEqual({ x: 0, y: 0 })
  })

  it('reads the padding: the same span lands a target elsewhere on a frame with more of it', () => {
    const rect = { x: 0.2, y: 0.2, w: 0.1, h: 0.1 }
    const tight = aimZoom(rect, layoutOf(frame({ padding: 0 })), 'stage', {
      level: 1.5,
    })
    const roomy = aimZoom(rect, layoutOf(frame({ padding: 160 })), 'stage', {
      level: 1.5,
    })
    expect(tight.cx).toBe(roomy.cx)
    expect(tight.onScreen.x).not.toBeCloseTo(roomy.onScreen.x, 2)
    expect(tight.onScreen.w).toBeGreaterThan(roomy.onScreen.w)
  })

  it('what it says of the frame agrees with the window the framing check reads', () => {
    const rect = { x: 0.62, y: 0.7, w: 0.2, h: 0.12 }
    const aim = aimZoom(rect, stage, 'stage', { level: 2.2 })
    const w = aim.window
    // The rect's place inside the window, as a share of it, is its place on
    // the frame.
    const sx = (rect.x - w.x0) / (w.x1 - w.x0)
    const sy = (rect.y - w.y0) / (w.y1 - w.y0)
    expect(aim.onScreen.x).toBeCloseTo(sx, 3)
    expect(aim.onScreen.y).toBeCloseTo(sy, 3)
    expect(aim.onScreen.w).toBeCloseTo(rect.w / (w.x1 - w.x0), 3)
  })
})
