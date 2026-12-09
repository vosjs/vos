import { describe, expect, it } from 'vitest'
import {
  CAMERA_CENTRE_RAMP,
  CAMERA_COVER_MIN,
  cameraCentring,
  cameraModel,
  clampFocus,
  computeCardLayout,
  docCardLayout,
  focusBounds,
  focusForViewportCentre,
  levelForFocusFraction,
  restGround,
  zoomView,
  zoomViewport,
} from '../layout'
import {
  BASE_FRAME_STYLE,
  DEFAULT_BROWSER_BAR,
  DEFAULT_FRAME_STYLE,
  FOOTAGE_FRAME_STYLE,
  NEW_TAKE_PADDING,
} from '../types'
import type { CardLayout } from '../layout'
import type { FrameStyle } from '../types'

/**
 * GOLDEN CONTRACT: computeCardLayout must mirror ON_FRAME's inline layout math
 * (lowerToComposition's "video destination rect" block) — the values below are
 * hand-derived from that code. If an ON_FRAME layout change breaks these,
 * update BOTH implementations together (see layout.ts header).
 */
describe('computeCardLayout (golden vs ON_FRAME math)', () => {
  it('contain-fits a 16:9 video inside 48 px of padding on a 1920×1080 canvas', () => {
    const frame = { ...DEFAULT_FRAME_STYLE, padding: 48 } // bar off
    const l = computeCardLayout(frame, { width: 1600, height: 900 }, 1920, 1080)
    // s = 1, pad = 48 → avail 1824×984; sc = min(1824/1600, 984/900) = 984/900
    const sc = 984 / 900
    expect(l.dw).toBeCloseTo(1600 * sc, 6)
    expect(l.dh).toBeCloseTo(984, 6)
    expect(l.dx).toBeCloseTo((1920 - 1600 * sc) / 2, 6)
    expect(l.dy).toBeCloseTo(48, 6)
    expect(l.cardY).toBe(l.dy) // no bar → card == video
    expect(l.cardH).toBe(l.dh)
  })

  it('reserves the browser-bar strip above the video (card = bar + video)', () => {
    const frame: FrameStyle = {
      ...DEFAULT_FRAME_STYLE,
      padding: 48,
      browserBar: { ...DEFAULT_BROWSER_BAR, kind: 'mac-dark', height: 44 },
    }
    const l = computeCardLayout(frame, { width: 1600, height: 900 }, 1920, 1080)
    // availH loses barH: 1080 − 96 − 44 = 940 → sc = 940/900
    expect(l.dh).toBeCloseTo(940, 6)
    expect(l.dy).toBeCloseTo((1080 - 940 + 44) / 2, 6)
    expect(l.cardY).toBeCloseTo(l.dy - 44, 6)
    expect(l.cardH).toBeCloseTo(940 + 44, 6)
  })

  it('scales design-px controls with canvas height (s = H/1080, like ON_FRAME)', () => {
    const frame = { ...DEFAULT_FRAME_STYLE }
    const half = computeCardLayout(
      frame,
      { width: 1600, height: 900 },
      960,
      540,
    )
    const full = computeCardLayout(
      frame,
      { width: 1600, height: 900 },
      1920,
      1080,
    )
    expect(half.dx).toBeCloseTo(full.dx / 2, 6)
    expect(half.dw).toBeCloseTo(full.dw / 2, 6)
  })

  it('docCardLayout resolves the design canvas from the output aspect', () => {
    const doc = {
      frame: { ...DEFAULT_FRAME_STYLE, aspectRatio: '1:1' },
      source: {
        meta: {
          dpr: 1,
          zoom: 1,
          t0: 0,
          durationMs: 1000,
          width: 1600,
          height: 900,
          fps: 30,
        },
      },
    }
    const l = docCardLayout(doc as never)
    expect(l.W).toBe(1080)
    expect(l.H).toBe(1080)
  })
})

describe('focusBounds', () => {
  const layout = (frame: Partial<FrameStyle> = {}): CardLayout =>
    computeCardLayout(
      { ...DEFAULT_FRAME_STYLE, ...frame },
      { width: 1600, height: 900 },
      1920,
      1080,
    )

  /** The content window visible through the zoom transform on one axis. */
  const visible = (
    anchorOff: number,
    anchorSize: number,
    f01: number,
    level: number,
    viewport: number,
  ) => {
    const f = anchorOff + f01 * anchorSize
    return { lo: f - f / level, hi: f + (viewport - f) / level }
  }

  it('keeps the visible crop inside the card for any in-bounds focus (property)', () => {
    for (const padding of [0, 24, 48, 96]) {
      for (const level of [1.25, 1.5, 1.8, 2.2, 3.5, 5]) {
        const l = layout({ padding })
        const b = focusBounds(level, l)
        for (const fx of [b.minX, (b.minX + b.maxX) / 2, b.maxX]) {
          const { lo, hi } = visible(l.dx, l.dw, fx, level, l.W)
          // feasible only when the zoomed card can cover the canvas — when the
          // bounds collapsed to a midpoint, coverage is best-effort; skip.
          if (b.minX < b.maxX) {
            expect(lo).toBeGreaterThanOrEqual(l.dx - 1e-6)
            expect(hi).toBeLessThanOrEqual(l.dx + l.dw + 1e-6)
          }
        }
        for (const fy of [b.minY, b.maxY]) {
          if (b.minY < b.maxY) {
            const { lo, hi } = visible(l.dy, l.dh, fy, level, l.H)
            expect(lo).toBeGreaterThanOrEqual(l.cardY - 1e-6)
            expect(hi).toBeLessThanOrEqual(l.cardY + l.cardH + 1e-6)
          }
        }
      }
    }
  })

  it('collapses to the center at level 1 (identity transform, focus irrelevant)', () => {
    expect(focusBounds(1, layout())).toEqual({
      minX: 0.5,
      maxX: 0.5,
      minY: 0.5,
      maxY: 0.5,
    })
  })

  it('widens monotonically with the zoom level', () => {
    const l = layout()
    const b2 = focusBounds(2, l)
    const b4 = focusBounds(4, l)
    expect(b4.minX).toBeLessThanOrEqual(b2.minX)
    expect(b4.maxX).toBeGreaterThanOrEqual(b2.maxX)
  })

  it('clampFocus pulls out-of-bounds points onto the bounds', () => {
    const l = layout()
    const b = focusBounds(2, l)
    expect(clampFocus(0, 1, 2, l)).toEqual({ cx: b.minX, cy: b.maxY })
    const inside = clampFocus(0.5, 0.5, 2, l)
    expect(inside).toEqual({ cx: 0.5, cy: 0.5 })
  })

  it('is scale-invariant (same normalized bounds at any canvas size, fixed aspect)', () => {
    const small = computeCardLayout(
      DEFAULT_FRAME_STYLE,
      { width: 1600, height: 900 },
      960,
      540,
    )
    const large = computeCardLayout(
      DEFAULT_FRAME_STYLE,
      { width: 1600, height: 900 },
      3840,
      2160,
    )
    const bs = focusBounds(1.8, small)
    const bl = focusBounds(1.8, large)
    expect(bs.minX).toBeCloseTo(bl.minX, 9)
    expect(bs.maxY).toBeCloseTo(bl.maxY, 9)
  })
})

describe('levelForFocusFraction (the corner drag is a level drag)', () => {
  it('inverts the rect size: size 1/L round-trips to L', () => {
    for (const level of [1.25, 1.8, 2.2, 3.5, 5]) {
      expect(levelForFocusFraction(1 / level)).toBeCloseTo(level, 6)
    }
  })

  it('clamps to the stored-level ceiling', () => {
    expect(levelForFocusFraction(0.1)).toBe(5)
  })

  it('never reaches the identity mid-drag (the rect must not dismiss itself)', () => {
    expect(levelForFocusFraction(1)).toBeCloseTo(1.1, 6)
    expect(levelForFocusFraction(2)).toBeCloseTo(1.1, 6)
  })

  it('a degenerate size means the tightest zoom, not NaN', () => {
    expect(levelForFocusFraction(0)).toBe(5)
    expect(levelForFocusFraction(-1)).toBe(5)
  })
})

describe('the camera models (zoomView / zoomViewport / focusForViewportCentre)', () => {
  const l = computeCardLayout(
    DEFAULT_FRAME_STYLE,
    { width: 1600, height: 900 },
    1920,
    1080,
  )

  it('the magnifier is the old "scale about the focus" window, written the long way', () => {
    for (const level of [1.2, 1.5, 1.8, 2.5])
      for (const [cx, cy] of [
        [0.5, 0.5],
        [0.2, 0.8],
        [0.9, 0.1],
      ]) {
        const v = zoomViewport(level, cx, cy, l, 'card')
        const fx = l.dx + cx * l.dw
        const fy = l.dy + cy * l.dh
        expect(v.x * l.W).toBeCloseTo(fx - fx / level, 6)
        expect(v.y * l.H).toBeCloseTo(fy - fy / level, 6)
        expect(v.w).toBeCloseTo(1 / level, 9)
      }
  })

  it('the stage camera puts the focus at the frame centre once the centring has ramped in', () => {
    for (const level of [1 + CAMERA_CENTRE_RAMP, 1.5, 1.8, 3])
      for (const [cx, cy] of [
        [0, 1],
        [1, 0],
        [0.05, 0.5],
        [0.5, 0.5],
      ]) {
        const v = zoomView(level, cx, cy, l, 'stage')
        expect(v.wcx).toBeCloseTo(v.fx, 6)
        expect(v.wcy).toBeCloseTo(v.fy, 6)
        const p = zoomViewport(level, cx, cy, l, 'stage')
        expect((p.x + p.w / 2) * l.W).toBeCloseTo(v.fx, 6)
        expect((p.y + p.h / 2) * l.H).toBeCloseTo(v.fy, 6)
      }
  })

  it('both models are the identity at level 1 and continuous just above it', () => {
    for (const camera of ['card', 'stage'] as const) {
      // A rest keyframe carries centring 0, so the identity holds for both.
      const at1 = zoomViewport(1, 0.05, 0.9, l, camera, 0)
      expect(at1).toEqual({ x: 0, y: 0, w: 1, h: 1 })
      const just = zoomViewport(1.001, 0.05, 0.9, l, camera, 0)
      expect(Math.abs(just.x)).toBeLessThan(0.01)
      expect(Math.abs(just.y)).toBeLessThan(0.01)
    }
    // The centring is what moves the window's centre toward the focus,
    // linearly: half the centring is half the way.
    const f = zoomView(1.5, 0.05, 0.9, l, 'stage', 1)
    const half = zoomView(1.5, 0.05, 0.9, l, 'stage', 0.5)
    const none = zoomView(1.5, 0.05, 0.9, l, 'stage', 0)
    expect(half.wcx).toBeCloseTo((f.wcx + none.wcx) / 2, 9)
    expect(f.wcx).toBeCloseTo(f.fx, 9)
    expect(cameraCentring(1)).toBe(0)
    expect(cameraCentring(1 + CAMERA_CENTRE_RAMP)).toBe(1)
    expect(cameraCentring(1 + CAMERA_CENTRE_RAMP / 2)).toBeCloseTo(0.5, 9)
  })

  it('the stage camera clamps only to the padding line; the magnifier to the whole frame', () => {
    const g = restGround(l)
    for (const level of [1.5, 1.8, 2.5, 4]) {
      const stage = focusBounds(level, l, 'stage')
      // The line, analytically: with the focus at the centre the frame
      // shows V/2L of content each way, and may show g px of ground past
      // the card's edge. (The magnifier's bounds are not comparable: they
      // bound where the WINDOW may sit, and a focus at its bound puts the
      // target at the frame's edge; here a focus at the bound puts the
      // target at the centre.)
      expect(stage.minX).toBeCloseTo(
        (l.cardX + (l.W / 2 - g.left) / level - l.dx) / l.dw,
        9,
      )
      expect(stage.maxX).toBeCloseTo(
        (l.cardX + l.cardW - (l.W / 2 - g.right) / level - l.dx) / l.dw,
        9,
      )
      expect(clampFocus(0.5, 0.5, level, l, 'stage')).toEqual({
        cx: 0.5,
        cy: 0.5,
      })
    }
    // Level 1 pins to the centre in both (nothing to aim).
    expect(focusBounds(1, l, 'stage')).toEqual(focusBounds(1, l, 'card'))
  })

  it('focusForViewportCentre inverts the viewport centre in both models', () => {
    for (const camera of ['card', 'stage'] as const)
      for (const level of [1.15, 1.3, 1.8, 2.5])
        for (const [cx, cy] of [
          [0.5, 0.5],
          [0.15, 0.85],
          [0.95, 0.2],
        ]) {
          const p = zoomViewport(level, cx, cy, l, camera)
          const f = focusForViewportCentre(
            p.x + p.w / 2,
            p.y + p.h / 2,
            level,
            l,
            camera,
          )
          expect(f.cx).toBeCloseTo(cx, 6)
          expect(f.cy).toBeCloseTo(cy, 6)
        }
  })

  it('cameraModel reads the frame field, absent = the magnifier', () => {
    expect(cameraModel(undefined)).toBe('card')
    expect(cameraModel({})).toBe('card')
    expect(cameraModel({ camera: 'stage' })).toBe('stage')
    expect(cameraModel({ camera: 'card' })).toBe('card')
  })
})

/**
 * THE PADDING LINE: at a stage-camera apex the frame shows no more ground on
 * a side than its padding shows there at rest. Read the way a render would
 * be: where the card's edges stand on screen.
 */
describe('the padding line under zoom', () => {
  const VIDEO = { width: 1600, height: 900 }
  const at = (frame: Partial<FrameStyle>, W = 1920, H = 1080, video = VIDEO) =>
    computeCardLayout({ ...DEFAULT_FRAME_STYLE, ...frame }, video, W, H)
  /** Ground on screen at each side, px, with the focus where it clamps. */
  const ground = (l: CardLayout, level: number, cx: number, cy: number) => {
    const f = clampFocus(cx, cy, level, l, 'stage')
    const v = zoomViewport(level, f.cx, f.cy, l, 'stage')
    const sx = (r: number) => (r - v.x * l.W) * level
    const sy = (r: number) => (r - v.y * l.H) * level
    return {
      left: Math.max(0, sx(l.cardX)),
      right: Math.max(0, l.W - sx(l.cardX + l.cardW)),
      top: Math.max(0, sy(l.cardY)),
      bottom: Math.max(0, l.H - sy(l.cardY + l.cardH)),
    }
  }

  it('a corner target stops with the corner on the padding, at every padding and level', () => {
    for (const padding of [24, 48, 72, 90])
      for (const level of [1.4, 1.8, 2.2, 3]) {
        const l = at({ padding })
        expect(l.pad).toEqual({
          left: padding,
          right: padding,
          top: padding,
          bottom: padding,
        })
        const tl = ground(l, level, 0, 0)
        expect(tl.left).toBeCloseTo(padding, 6)
        expect(tl.top).toBeCloseTo(padding, 6)
        expect(tl.right).toBe(0)
        expect(tl.bottom).toBe(0)
        const br = ground(l, level, 1, 1)
        expect(br.right).toBeCloseTo(padding, 6)
        expect(br.bottom).toBeCloseTo(padding, 6)
        // The line is the PADDING, never the card's own margin: on the axis
        // the fit left room on, the card stands further in at rest than a
        // zoom lets the ground show.
        expect(l.cardX).toBeGreaterThan(padding)
      }
  })

  it('a target inside the lines is centred, with no ground beside it', () => {
    const l = at({ padding: 72 })
    const f = clampFocus(0.5, 0.4, 2, l, 'stage')
    expect(f).toEqual({ cx: 0.5, cy: 0.4 })
    expect(ground(l, 2, 0.5, 0.4)).toEqual({
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    })
  })

  it('a great deal of padding never shows more than a tenth of the frame', () => {
    const l = at({ padding: 300 })
    const cap = (1 - CAMERA_COVER_MIN) / 2
    expect(restGround(l)).toEqual({
      left: cap * 1920,
      right: cap * 1920,
      top: cap * 1080,
      bottom: cap * 1080,
    })
    // 300 px of card at 3 reaches both lines on both axes.
    const tl = ground(l, 3, 0, 0)
    expect(tl.left).toBeCloseTo(cap * 1920, 6)
    expect(tl.top).toBeCloseTo(cap * 1080, 6)
  })

  it('no padding shows no ground, and a side that bleeds shows none', () => {
    const none = ground(at({ padding: 0 }), 2, 0, 0)
    expect(none.left).toBeCloseTo(0, 6)
    expect(none.top).toBeCloseTo(0, 6)
    // A hero placement: room at the sides and above, the bottom off the frame.
    const l = at({
      inset: { left: 0.08, right: 0.08, top: 0.16, bottom: -0.02 },
    })
    expect(l.pad?.bottom).toBeCloseTo(-0.02 * 1080, 6)
    const g = restGround(l)
    expect(g.bottom).toBe(0)
    expect(g.left).toBeCloseTo(0.08 * 1920, 6)
    // 16% of the height is past the cap: the cap stands.
    expect(g.top).toBeCloseTo(((1 - CAMERA_COVER_MIN) / 2) * 1080, 6)
    const bl = ground(l, 2, 0, 1)
    expect(bl.left).toBeCloseTo(0.08 * 1920, 6)
    expect(bl.bottom).toBeCloseTo(0, 6)
  })

  it('each side keeps its own line', () => {
    const l = at({
      inset: { left: 0.02, right: 0.06, top: 0.03, bottom: 0.05 },
    })
    const tl = ground(l, 2.5, 0, 0)
    const br = ground(l, 2.5, 1, 1)
    expect(tl.left).toBeCloseTo(0.02 * 1920, 6)
    expect(tl.top).toBeCloseTo(0.03 * 1080, 6)
    expect(br.right).toBeCloseTo(0.06 * 1920, 6)
    expect(br.bottom).toBeCloseTo(0.05 * 1080, 6)
  })

  it('a card too narrow to reach both lines is centred between them', () => {
    // 4:3 footage in a 16:9 frame: 1312 px of card, 2296 at 1.75 reaches;
    // 1.2 does not (1574 against 1824).
    const l = at({ padding: 48 }, 1920, 1080, { width: 1200, height: 900 })
    const level = 1.2
    expect(l.cardW * level).toBeLessThan(1920 - 96)
    for (const cx of [0, 0.5, 1]) {
      const g = ground(l, level, cx, 0.5)
      expect(g.left).toBeCloseTo(g.right, 6)
      expect(g.left).toBeGreaterThan(48)
    }
    const reach = ground(l, 1.75, 0, 0.5)
    expect(reach.left).toBeCloseTo(48, 6)
  })

  it('the rule is the same at every render size and under a bar', () => {
    for (const [W, H] of [
      [1280, 720],
      [3840, 2160],
      [1080, 1920],
    ]) {
      const l = at(
        {
          padding: 72,
          browserBar: { ...DEFAULT_BROWSER_BAR, kind: 'mac-dark', height: 44 },
        },
        W,
        H,
      )
      const pad = 72 * (H / 1080)
      const cap = (g: number, V: number) =>
        Math.min(g, ((1 - CAMERA_COVER_MIN) / 2) * V)
      const tl = ground(l, 3, 0, 0)
      // The bar is card: the line holds above it, not above the footage.
      if (l.cardW * 3 >= W - 2 * cap(pad, W))
        expect(tl.left).toBeCloseTo(cap(pad, W), 5)
      if (l.cardH * 3 >= H - 2 * cap(pad, H))
        expect(tl.top).toBeCloseTo(cap(pad, H), 5)
    }
  })

  it("a layout built by hand, with no padding on it, holds the card's own margins", () => {
    const { pad: _pad, ...bare } = at({ padding: 48 })
    const g = restGround(bare)
    // 85 px of margin where the fit left room, against 48 of padding.
    expect(g.left).toBeCloseTo(bare.cardX, 9)
    expect(g.right).toBeCloseTo(1920 - bare.cardX - bare.cardW, 9)
    expect(g.left).toBeGreaterThan(80)
    expect(g.top).toBeCloseTo(48, 9)
    expect(g.bottom).toBeCloseTo(48, 9)
  })

  it('the magnifier is untouched: its card covers the frame', () => {
    const l = at({ padding: 72 })
    for (const level of [1.5, 2, 3]) {
      const f = clampFocus(0, 0, level, l, 'card')
      const v = zoomViewport(level, f.cx, f.cy, l, 'card')
      // The window's left edge is at the card's left edge or inside it.
      expect(v.x * l.W).toBeGreaterThanOrEqual(l.cardX - 1e-6)
    }
  })
})

describe('the room a new take opens with', () => {
  it('is NEW_TAKE_PADDING on the base frame, and none on finished footage', () => {
    expect(BASE_FRAME_STYLE.padding).toBe(NEW_TAKE_PADDING)
    expect(DEFAULT_FRAME_STYLE.padding).toBe(NEW_TAKE_PADDING)
    expect(NEW_TAKE_PADDING).toBe(72)
    expect(FOOTAGE_FRAME_STYLE.padding).toBe(0)
    // The card at about the share of the frame the house looks give theirs.
    const l = computeCardLayout(
      BASE_FRAME_STYLE,
      { width: 1920, height: 1080 },
      1920,
      1080,
    )
    expect(l.cardH / 1080).toBeCloseTo(1 - (2 * NEW_TAKE_PADDING) / 1080, 6)
    expect(l.cardW / 1920).toBeGreaterThan(0.84)
    expect(l.cardW / 1920).toBeLessThan(0.88)
  })
})
