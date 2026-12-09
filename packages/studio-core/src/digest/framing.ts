/**
 * The framing check: does a zoom span's visible window contain the
 * thing it points at? A host-side mirror of ON_FRAME's transform, the same
 * derivation focusBounds uses (layout.ts) — content point p maps to
 * f + (p − f)·L around the anchor f = dx + cx·dw, so the canvas [0, W] shows
 * content [f − f/L, f + (W − f)/L]. `layout.test.ts`'s rule binds: change the
 * two together. Lowering clamps the focus first (clampFocus), so the window
 * is computed from the clamped focus, exactly what renders.
 */
import { clampFocus, zoomView, zoomViewport } from '../layout'
import { ZOOM_LEVEL_MAX, clampZoomLevel } from '../types'
import type { CameraModel, CardLayout } from '../layout'
import type { NormRect } from './moments'

export interface ZoomWindow {
  x0: number
  x1: number
  y0: number
  y1: number
}

/**
 * The visible window in normalized video coords at `level` around the
 * focus, under the frame's camera model (absent = the magnifier, whose
 * focus is clamped first exactly as the lowering clamps it).
 */
export function zoomWindow(
  span: {
    level: number
    cx: number
    cy: number
    screen?: { x: number; y: number }
    focusMode?: string
  },
  layout: CardLayout,
  camera: CameraModel = 'card',
): ZoomWindow {
  const L = Math.max(1, span.level)
  // A span placed on screen lands its target there (a follow span ignores
  // it, as the lowering does).
  const screen = span.focusMode !== 'auto' ? span.screen : undefined
  const { cx, cy } = clampFocus(span.cx, span.cy, L, layout, camera, screen)
  const v = zoomViewport(L, cx, cy, layout, camera, undefined, screen)
  const px0 = v.x * layout.W
  const px1 = (v.x + v.w) * layout.W
  const py0 = v.y * layout.H
  const py1 = (v.y + v.h) * layout.H
  return {
    x0: (px0 - layout.dx) / layout.dw,
    x1: (px1 - layout.dx) / layout.dw,
    y0: (py0 - layout.dy) / layout.dh,
    y1: (py1 - layout.dy) / layout.dh,
  }
}

/**
 * True when the rect (normalized) sits inside the zoom's visible window, with
 * `tol` of slack per edge (frame fractions). A level ≤ 1 zoom shows the whole
 * frame and covers everything.
 */
export function zoomCoversRect(
  span: {
    level: number
    cx: number
    cy: number
    screen?: { x: number; y: number }
    focusMode?: string
  },
  rect: NormRect,
  layout: CardLayout,
  tol = 0.02,
  camera: CameraModel = 'card',
): boolean {
  if (span.level <= 1.001) return true
  const w = zoomWindow(span, layout, camera)
  return (
    rect.x >= w.x0 - tol &&
    rect.x + rect.w <= w.x1 + tol &&
    rect.y >= w.y0 - tol &&
    rect.y + rect.h <= w.y1 + tol
  )
}

/** What `aimZoom` is asked: the level outright, or how much of the frame the target fills. */
export interface ZoomAimOptions {
  /** The level, as given: it is kept even when the target then leaves the frame. */
  level?: number
  /** The share of the FRAME the target fills on its tighter axis (absent = 0.5). */
  fill?: number
  /** The least and most a fitted level may be (absent = 1.1 and the hard ceiling). */
  minLevel?: number
  maxLevel?: number
  /** Where the target lands on screen (stage camera): lifts the padding line. */
  screen?: { x: number; y: number }
}

/** A zoom aimed at a rect, and what the frame shows of it at the apex. */
export interface ZoomAim {
  /** What a span stores: the level, and the target's own centre as its focus. */
  level: number
  cx: number
  cy: number
  /** The focus the lowering renders once it has held it to its bounds. */
  focus: { cx: number; cy: number }
  /** The target on screen at the apex, as fractions of the frame. */
  onScreen: { x: number; y: number; w: number; h: number }
  /** The share of the frame the target fills on its tighter axis. */
  fill: number
  /** The level that fits the target to the asked fill, before any limit. */
  fit: number
  /** Which limit held the level off the fit, when one did. */
  held: 'min' | 'max' | 'frame' | null
  /** The whole target is in the frame. */
  inFrame: boolean
  /**
   * How far the target's centre stands from where it was asked to land
   * (the frame's centre, or `screen`), in frame fractions. Zero under the
   * magnifier, whose focus stays where it is on screen by construction.
   */
  off: { x: number; y: number }
  /** The visible window in normalized video coords. */
  window: ZoomWindow
}

/**
 * Aim a zoom at a rect (normalized video coords): the level that makes the
 * target fill `fill` of the frame, the target's centre as the focus, and
 * what the frame then shows, read through the same functions the lowering
 * renders with. A stored focus is fractions of the VIDEO, which sits inside
 * the frame's padding, and the camera holds the focus to its bounds, so the
 * numbers in a span do not say where a target lands: this does.
 *
 * A fitted level is lowered until the whole target is in the frame (a
 * target near an edge under a held focus); a level given outright is kept,
 * and `inFrame` says what it cost.
 */
export function aimZoom(
  rect: NormRect,
  layout: CardLayout,
  camera: CameraModel = 'card',
  options: ZoomAimOptions = {},
): ZoomAim {
  const cx = clamp01(rect.x + rect.w / 2)
  const cy = clamp01(rect.y + rect.h / 2)
  const screen = camera === 'stage' ? options.screen : undefined
  const want = Math.min(0.98, Math.max(0.02, options.fill ?? 0.5))
  // On screen the target is its share of the video rect times the level.
  const wPx = Math.max(1e-6, rect.w * layout.dw)
  const hPx = Math.max(1e-6, rect.h * layout.dh)
  const fit = Math.min((want * layout.W) / wPx, (want * layout.H) / hPx)
  const lo = Math.max(1, options.minLevel ?? 1.1)
  const hi = Math.min(ZOOM_LEVEL_MAX, options.maxLevel ?? ZOOM_LEVEL_MAX)
  let level: number
  let held: ZoomAim['held'] = null
  if (options.level !== undefined) level = clampZoomLevel(options.level)
  else {
    level = clampZoomLevel(Math.min(hi, Math.max(lo, fit)))
    if (fit > hi + 0.005) held = 'max'
    else if (fit < lo - 0.005) held = 'min'
    // A held focus near an edge can leave part of the target outside the
    // window at the fitted level: come down until the frame holds it all.
    const inside = (l: number) =>
      zoomCoversRect({ level: l, cx, cy, screen }, rect, layout, 0, camera)
    if (!inside(level)) {
      let l = level
      while (l > 1 && !inside(l)) l = clampZoomLevel(l - 0.01)
      if (l < level) {
        level = l
        held = 'frame'
      }
    }
  }
  const span = { level, cx, cy, screen }
  const focus = clampFocus(cx, cy, level, layout, camera, screen)
  const v = zoomView(
    level,
    focus.cx,
    focus.cy,
    layout,
    camera,
    undefined,
    screen,
  )
  const at = (nx: number, ny: number) => ({
    x: (v.ox + (layout.dx + nx * layout.dw - v.wcx) * v.level) / layout.W,
    y: (v.oy + (layout.dy + ny * layout.dh - v.wcy) * v.level) / layout.H,
  })
  const a = at(rect.x, rect.y)
  const b = at(rect.x + rect.w, rect.y + rect.h)
  const onScreen = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }
  const asked = screen ?? { x: 0.5, y: 0.5 }
  const off =
    camera === 'stage' && level > 1.001
      ? {
          x: onScreen.x + onScreen.w / 2 - asked.x,
          y: onScreen.y + onScreen.h / 2 - asked.y,
        }
      : { x: 0, y: 0 }
  return {
    level,
    cx: round4(cx),
    cy: round4(cy),
    focus: { cx: round4(focus.cx), cy: round4(focus.cy) },
    onScreen: {
      x: round4(onScreen.x),
      y: round4(onScreen.y),
      w: round4(onScreen.w),
      h: round4(onScreen.h),
    },
    fill: round4(Math.max(onScreen.w, onScreen.h)),
    fit: Math.round(fit * 100) / 100,
    held,
    inFrame:
      onScreen.x >= -1e-6 &&
      onScreen.y >= -1e-6 &&
      onScreen.x + onScreen.w <= 1 + 1e-6 &&
      onScreen.y + onScreen.h <= 1 + 1e-6,
    off: { x: round4(off.x), y: round4(off.y) },
    window: zoomWindow(span, layout, camera),
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000
}
