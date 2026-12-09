/**
 * Host-side mirror of ON_FRAME's card layout + the focus-space zoom clamp.
 *
 * ON_FRAME (lowerToComposition) is generated code — it computes the card rect
 * (padding, browser-bar strip, contain-fit) inline each frame. These pure
 * helpers duplicate that math for host consumers: focus clamping at lowering
 * time, and the preview focus-region overlay + the inspector's X/Y %
 * mapping. `layout.test.ts` pins the two implementations together — change
 * them TOGETHER or the overlay drifts from the rendered zoom.
 *
 * Clamping lives in normalized focus space (the OpenScreen trick): one bounds
 * function serves the camera, the overlay rect, and the % inputs, so "0%"
 * always means "camera flush against the card edge" at any zoom level.
 */
import {
  EXPORT_RESOLUTION_OPTIONS,
  aspectRatioValue,
  clampZoomLevel,
  resolveExportSize,
} from './types'
import type {
  CamStyle,
  ExportResolution,
  FrameStyle,
  ProjectDoc,
} from './types'
import { mediaFrame, mediaSource } from './media'

export interface CardLayout {
  /** canvas size the layout was computed for (comp px). */
  W: number
  H: number
  /** video destination rect, comp px. Contain: the fitted video. Cover
   *  the cover-scaled video, positioned by frame.focus — it can
   *  overflow the card, which crops it. */
  dx: number
  dy: number
  dw: number
  dh: number
  /** card rect = browser-bar strip + footage area — what the zoom must keep
   *  covering. Contain: cardX/cardW equal dx/dw. Cover: the padded area
   *  itself, which the video rect overflows. */
  cardX: number
  cardY: number
  cardW: number
  cardH: number
  /**
   * The frame's padding on each side, comp px: the box the card was fitted
   * inside (`frame.padding`, or the side's `frame.inset`; negative where the
   * card bleeds). The card's own margin is at least this on every side and
   * more on the axis the fit left room on. It is the line the stage camera
   * holds under zoom (`restGround`). Absent on a layout built by hand: the
   * card's own margins stand in.
   */
  pad?: { left: number; right: number; top: number; bottom: number }
}

/**
 * Mirror of ON_FRAME's destination-rect math (see the "video destination rect"
 * block in lowerToComposition's ON_FRAME string). `video` is the source's
 * pixel size — only its aspect matters (contain-fit scales it).
 */
export function computeCardLayout(
  frame: FrameStyle,
  video: { width: number; height: number },
  W: number,
  H: number,
  /**
   * The zoom track's current focus, for a frame whose cover crop FOLLOWS
   * the camera (`focusFollow: 'camera'`); absent = the frame's own focus.
   */
  zoomFocus?: { cx: number; cy: number },
): CardLayout {
  const s = H / 1080 // scale design-px controls to comp px (same rule as ON_FRAME)
  const pad = (frame.padding || 0) * s
  // Per-side placement (MIRRORS ON_FRAME): frame.inset fractions override
  // the symmetric padding on the sides they name; a negative side bleeds.
  const ins = frame.inset ?? {}
  const padL = ins.left == null ? pad : ins.left * W
  const padR = ins.right == null ? pad : ins.right * W
  const padT = ins.top == null ? pad : ins.top * H
  const padB = ins.bottom == null ? pad : ins.bottom * H
  const bar = frame.browserBar
  const vw = video.width || 16
  const vh = video.height || 9
  // Card-chrome scale (MIRRORS ON_FRAME — change together): card-owned sizes
  // (the browser bar here) shrink with the card when the frame is narrower
  // than the footage; exactly 1 at native/wider aspects, so native layouts are
  // untouched. Under cover the card is as wide as the frame allows, so cf = 1.
  const fitCover = frame.fit === 'cover'
  const cf = fitCover ? 1 : Math.min(1, W / H / (vw / vh))
  const barH = bar.kind !== 'none' ? (bar.height || 44) * s * cf : 0
  const availW = Math.max(1, W - padL - padR)
  const availH = Math.max(1, H - padT - padB - barH)
  if (fitCover) {
    // Cover (MIRRORS ON_FRAME): the padded area is the card; the video
    // cover-fills it, positioned by frame.focus and clamped gap-free.
    const sc = Math.max(availW / vw, availH / vh)
    const dw = vw * sc
    const dh = vh * sc
    const follow =
      frame.focusFollow === 'camera' && zoomFocus ? zoomFocus : null
    const fcx = clamp01(follow ? follow.cx : (frame.focus?.cx ?? 0.5))
    const fcy = clamp01(follow ? follow.cy : (frame.focus?.cy ?? 0.5))
    const vTop = padT + barH
    const dx = Math.min(
      padL,
      Math.max(padL + availW - dw, padL + availW / 2 - fcx * dw),
    )
    const dy = Math.min(
      vTop,
      Math.max(vTop + availH - dh, vTop + availH / 2 - fcy * dh),
    )
    return {
      W,
      H,
      dx,
      dy,
      dw,
      dh,
      cardX: padL,
      cardY: padT,
      cardW: availW,
      cardH: availH + barH,
      pad: { left: padL, right: padR, top: padT, bottom: padB },
    }
  }
  const sc = Math.min(availW / vw, availH / vh)
  const dw = vw * sc
  const dh = vh * sc
  // Centred inside the inset area: (W - dw) / 2 when no side is inset.
  const dx = padL + (availW - dw) / 2
  const dy = padT + barH + (availH - dh) / 2
  return {
    W,
    H,
    dx,
    dy,
    dw,
    dh,
    cardX: dx,
    cardY: dy - barH,
    cardW: dw,
    cardH: dh + barH,
    pad: { left: padL, right: padR, top: padT, bottom: padB },
  }
}

/**
 * The doc's card layout at design size (H = 1080, W from the output aspect).
 * All layout terms scale linearly with the canvas at a fixed aspect, so the
 * normalized focus bounds computed from this layout hold at ANY render size.
 *
 * Viewport-cropped window takes need no special casing here: normalization
 * rewrote meta.captureWidth/Height to the CROP dims, which is exactly what
 * ON_FRAME uses as source dims when `d.crop` is set (crp.w/crp.h) — the
 * golden contract holds through the crop.
 */
export function docCardLayout(
  doc: Pick<ProjectDoc, 'frame' | 'source' | 'media'>,
  /** The media whose card to lay out; absent or `''` = the primary. */
  media?: string | null,
): CardLayout {
  const meta = doc.source.meta
  const H = 1080
  const W = Math.max(
    2,
    Math.round(H * aspectRatioValue(doc.frame.aspectRatio, meta)),
  )
  // A media wears its own card on the take's frame (mediaFrame), and its
  // own footage dimensions size it.
  const src = mediaSource(doc, media) ?? doc.source
  const sm = src.meta
  return computeCardLayout(
    mediaFrame(doc, media),
    {
      width: sm.captureWidth ?? sm.width,
      height: sm.captureHeight ?? sm.height,
    },
    W,
    H,
  )
}

/**
 * Largest export preset whose footage card still gets ≥1 captured px per output
 * px. The composited chrome (background, bar, cursor, effects) is vector-drawn
 * and real at any size; the footage layer is bounded by capture pixels, so
 * presets above this one upscale the footage (the picker labels them, never
 * hides them). Judged on the width of
 * the contain-fitted card at each preset's output size vs meta.captureWidth
 * (crop-space when a viewport crop applies — ingest rewrote meta to crop dims).
 * Floors at the smallest preset for tiny captures.
 */
export function recommendedExportResolution(
  doc: Pick<ProjectDoc, 'frame' | 'source' | 'export'>,
): ExportResolution {
  const meta = doc.source.meta
  const capW = meta.captureWidth ?? meta.width
  const video = { width: capW, height: meta.captureHeight ?? meta.height }
  let best = EXPORT_RESOLUTION_OPTIONS[0]
  for (const r of EXPORT_RESOLUTION_OPTIONS) {
    const { width, height } = resolveExportSize(doc, r)
    // Card size grows linearly with output size at fixed aspect → first fail ends it.
    if (computeCardLayout(doc.frame, video, width, height).dw > capW) break
    best = r
  }
  return best
}

export interface CamBubbleRect {
  /** top-left corner of the bubble's square, design px (docCardLayout space). */
  x: number
  y: number
  /** the square's side — the bubble diameter. */
  size: number
  /** corner radius (size/2 for circles, the fixed rounded radius otherwise). */
  radius: number
}

/**
 * Host-side mirror of ON_FRAME's webcam-bubble geometry (the "webcam bubble"
 * block in lowerToComposition) — the picking oracle for the on-canvas cam
 * layer. Same design space as docCardLayout (H = 1080), and like ON_FRAME the
 * bubble is FRAME-owned chrome: everything scales by s = H/1080, never the
 * card-chrome cf. The bubble ignores card tilt/zoom (it paints on the
 * screen-space overlay plane), so this rect is valid under any camera pose.
 * camDraw.test.ts pins this to the painted geometry — change them TOGETHER.
 */
export function camBubbleRect(
  cam: CamStyle,
  W: number,
  H = 1080,
): CamBubbleRect {
  const s = H / 1080
  const size = Math.max(40, (cam.size || 0.25) * H)
  const mg = 24 * s
  // Free placement wins over the corner anchor — mirrors ON_FRAME.
  const x =
    cam.x != null
      ? cam.x * W - size / 2
      : cam.position.includes('right')
        ? W - mg - size
        : mg
  const y =
    cam.y != null
      ? cam.y * H - size / 2
      : cam.position.includes('top')
        ? mg
        : H - mg - size
  return {
    x,
    y,
    size,
    radius: cam.shape === 'rounded' ? (cam.radius ?? 18) * s : size / 2,
  }
}

export interface FocusBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/**
 * Focus bounds (normalized video coords) so the zoomed CARD covers the whole
 * canvas — the crop never reveals background past a card edge at full zoom.
 *
 * Derivation: ON_FRAME's transform maps content point p → f + (p − f)·L around
 * the focus anchor f (fx = dx + zx·dw), so the visible canvas [0, V] shows
 * content [f − f/L, f + (V − f)/L]. Requiring that window ⊆ the cover range
 * [o, o + c] and solving for the anchor (k = 1 − 1/L):
 *
 *   f ≥ o / k          and          f ≤ (o + c − V/L) / k
 *
 * When the zoomed card is too small to cover the canvas (low level + padding),
 * the bounds cross — collapse to their midpoint (the least-uncovered focus;
 * 0.5 for a centered card, matching OpenScreen's margin collapse).
 */
export function focusBounds(
  level: number,
  layout: CardLayout,
  camera: CameraModel = 'card',
  /**
   * The span's place on SCREEN (stage camera only). A placed target is a
   * composition the author chose, ground beside it included, so the cover
   * band does not apply: only the video's own edges bound the focus.
   */
  screen?: ZoomScreen,
): FocusBounds {
  if (camera === 'stage' && screen && level > 1.001) {
    return { minX: 0, maxX: 1, minY: 0, maxY: 1 }
  }
  if (level <= 1.001) {
    // Identity transform — focus is irrelevant; pin to center like OpenScreen
    // (margin = min(0.5, ratio/2L) also collapses to [0.5, 0.5] at L = 1).
    return { minX: 0.5, maxX: 0.5, minY: 0.5, maxY: 0.5 }
  }
  if (camera === 'stage') {
    // The stage camera clamps only to the padding line: at an apex the
    // ground beside the card is at most what the frame's padding leaves at
    // rest on that side (restGround), so a corner target stops with its
    // corner on the line the composition already drew, with a strip of
    // ground beside it rather than half a frame of it (a centred corner
    // would put the card's edge at the centre).
    const g = restGround(layout)
    const x = stageAxisBounds(
      layout.dx,
      layout.dw,
      layout.cardX,
      layout.cardW,
      layout.W,
      level,
      g.left,
      g.right,
    )
    const y = stageAxisBounds(
      layout.dy,
      layout.dh,
      layout.cardY,
      layout.cardH,
      layout.H,
      level,
      g.top,
      g.bottom,
    )
    return { minX: x.min, maxX: x.max, minY: y.min, maxY: y.max }
  }
  const x = axisBounds(
    layout.dx,
    layout.dw,
    layout.cardX,
    layout.cardW,
    layout.W,
    level,
  )
  const y = axisBounds(
    layout.dy,
    layout.dh,
    layout.cardY,
    layout.cardH,
    layout.H,
    level,
  )
  return { minX: x.min, maxX: x.max, minY: y.min, maxY: y.max }
}

/**
 * One axis of focusBounds. The focus is normalized over the ANCHOR rect (the
 * video: cx/cy ∈ [0,1] of it) while coverage is demanded of the COVER rect
 * (the card — bar included, since bar + video zoom together).
 */
function axisBounds(
  anchorOff: number,
  anchorSize: number,
  coverOff: number,
  coverSize: number,
  viewport: number,
  level: number,
): { min: number; max: number } {
  const k = 1 - 1 / level
  let lo = (coverOff / k - anchorOff) / anchorSize
  let hi =
    ((coverOff + coverSize - viewport / level) / k - anchorOff) / anchorSize
  if (lo > hi) {
    const mid = (lo + hi) / 2
    lo = mid
    hi = mid
  }
  return { min: clamp01(lo), max: clamp01(hi) }
}

/**
 * The most ground the stage camera may show on each side at an apex, comp
 * px: the frame's padding on that side, never more than the
 * `(1 − CAMERA_COVER_MIN) / 2` of the frame the band always allowed, and
 * none where the card bleeds past the frame at rest. So a zoom toward a
 * corner stops with that corner on the padding line: the frame never shows
 * more ground under zoom than its padding shows at rest.
 */
export function restGround(layout: CardLayout): {
  left: number
  right: number
  top: number
  bottom: number
} {
  const p = layout.pad ?? {
    left: layout.cardX,
    right: layout.W - layout.cardX - layout.cardW,
    top: layout.cardY,
    bottom: layout.H - layout.cardY - layout.cardH,
  }
  const side = (pad: number, viewport: number) =>
    Math.min(((1 - CAMERA_COVER_MIN) / 2) * viewport, Math.max(0, pad))
  return {
    left: side(p.left, layout.W),
    right: side(p.right, layout.W),
    top: side(p.top, layout.H),
    bottom: side(p.bottom, layout.H),
  }
}

/**
 * The stage camera's axis bounds. With the focus centred, the frame shows
 * content [f − V/2L, f + V/2L]; letting at most `gLo` px of ground show
 * before the cover range and `gHi` after it gives
 * f ∈ [o + (V/2 − gLo)/L, o + c − (V/2 − gHi)/L]. Bounds that cross (a
 * level too low for the card to reach both lines) collapse to their
 * midpoint, like the magnifier's: the card is centred between its lines.
 */
function stageAxisBounds(
  anchorOff: number,
  anchorSize: number,
  coverOff: number,
  coverSize: number,
  viewport: number,
  level: number,
  gLo: number,
  gHi: number,
): { min: number; max: number } {
  let lo = (coverOff + (viewport / 2 - gLo) / level - anchorOff) / anchorSize
  let hi =
    (coverOff + coverSize - (viewport / 2 - gHi) / level - anchorOff) /
    anchorSize
  if (lo > hi) {
    const mid = (lo + hi) / 2
    lo = mid
    hi = mid
  }
  return { min: clamp01(lo), max: clamp01(hi) }
}

/** Clamp a focus point into the bounds for its zoom level. */
export function clampFocus(
  cx: number,
  cy: number,
  level: number,
  layout: CardLayout,
  camera: CameraModel = 'card',
  screen?: ZoomScreen,
): { cx: number; cy: number } {
  const b = focusBounds(level, layout, camera, screen)
  return {
    cx: Math.min(b.maxX, Math.max(b.minX, cx)),
    cy: Math.min(b.maxY, Math.max(b.minY, cy)),
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/**
 * Where a zoom's target lands ON SCREEN under the stage camera, as
 * fractions of the frame (absent = the centre, 0.5/0.5). The camera solves
 * for this point instead of the centre; the magnifier ignores it (its
 * focus stays where it is on screen by construction).
 */
export interface ZoomScreen {
  x: number
  y: number
}

/** The screen point in canvas px a stage camera lands its focus on. */
function screenPoint(
  layout: CardLayout,
  camera: CameraModel,
  screen?: ZoomScreen,
): { ox: number; oy: number } {
  return camera === 'stage' && screen
    ? { ox: screen.x * layout.W, oy: screen.y * layout.H }
    : { ox: layout.W / 2, oy: layout.H / 2 }
}

/**
 * The zoom camera's model (FrameStyle.camera): the clamped magnifier every
 * existing document was cut with, or the stage camera a new take opens on.
 */
export type CameraModel = 'card' | 'stage'

/** The frame's camera model; absent = the magnifier. */
export function cameraModel(
  frame: { camera?: string | null } | null | undefined,
): CameraModel {
  return frame?.camera === 'stage' ? 'stage' : 'card'
}

/**
 * The stage camera's centring is a component of the zoom TRACK (0 at rest,
 * 1 at an apex, eased with the level), so the card's slide and its scale
 * are one motion. This band is the FALLBACK for a track lowered before the
 * component existed: centring as a smoothstep of the level over
 * 1 .. 1 + CAMERA_CENTRE_RAMP. Keyed to the level it front-loaded the
 * slide, since any ease crosses the band in its first frames (the twitch).
 */
export const CAMERA_CENTRE_RAMP = 0.3

/**
 * The LEAST of the frame (each axis, centred) the card must still cover at
 * a stage-camera apex: a floor under the padding line (`restGround`), so a
 * frame with a great deal of padding still shows no more than a tenth of
 * itself as ground beside a corner target. A frame with less padding than
 * that covers more (its padding is the line); 1 would be the magnifier's
 * rule, 0 no clamp at all.
 */
export const CAMERA_COVER_MIN = 0.8

/** 0..1: the stage camera's centring at `level` (MIRRORS ON_FRAME). */
export function cameraCentring(level: number): number {
  const u = clamp01((level - 1) / CAMERA_CENTRE_RAMP)
  return u * u * (3 - 2 * u)
}

/**
 * The zoom transform at one instant, in canvas px: content point p maps to
 * `(ox + (p.x − wcx)·level, oy + (p.y − wcy)·level)`. `fx/fy` is the focus
 * in canvas px; `wcx/wcy` is the content point that lands at the frame's
 * centre `ox/oy`. Under the magnifier `wc = f + (o − f) / L`, which is the
 * old "scale about the focus" transform written the long way (the focus
 * stays where it is on screen); under the stage camera that pull toward
 * the focus fades out with cameraCentring, so `wc → f` and the target sits
 * at the centre. ON_FRAME's zoom block mirrors this — change them together
 * (layout.test.ts pins the pair).
 */
export interface ZoomView {
  level: number
  fx: number
  fy: number
  wcx: number
  wcy: number
  ox: number
  oy: number
}

export function zoomView(
  level: number,
  cx: number,
  cy: number,
  layout: CardLayout,
  camera: CameraModel = 'card',
  /**
   * The stage camera's centring at this instant, 0..1: the zoom track's
   * fourth component (0 at rest, 1 at an apex, eased with the level).
   * Absent = the apex (1) under the stage camera, which is what a span's
   * stored focus describes; always 0 under the magnifier.
   */
  centring?: number,
  /** The span's place on screen (stage camera); absent = the centre. */
  screen?: ZoomScreen,
): ZoomView {
  const L = Math.max(1, level)
  const fx = layout.dx + cx * layout.dw
  const fy = layout.dy + cy * layout.dh
  // The point the focus lands on at an apex. At rest the pull fades and the
  // transform is a scale about the focus whatever `o` is (it cancels).
  const { ox, oy } = screenPoint(layout, camera, screen)
  const t = camera === 'stage' ? clamp01(centring ?? 1) : 0
  const wcx = fx + ((ox - fx) / L) * (1 - t)
  const wcy = fy + ((oy - fy) / L) * (1 - t)
  return { level: L, fx, fy, wcx, wcy, ox, oy }
}

/**
 * The visible window as fractions of the canvas (x/y its top-left, w/h its
 * size, both 1/level): what the studio's aiming rect draws and what the
 * framing lint tests a click rect against. The window may leave the card
 * under the stage camera; it never does under the magnifier once the focus
 * is clamped.
 */
export function zoomViewport(
  level: number,
  cx: number,
  cy: number,
  layout: CardLayout,
  camera: CameraModel = 'card',
  centring?: number,
  screen?: ZoomScreen,
): { x: number; y: number; w: number; h: number } {
  const v = zoomView(level, cx, cy, layout, camera, centring, screen)
  const size = 1 / v.level
  // The content point at the frame's centre: wc, offset by how far the
  // screen point sits from the centre (zero for a centred camera).
  const mx = v.wcx + (layout.W / 2 - v.ox) / v.level
  const my = v.wcy + (layout.H / 2 - v.oy) / v.level
  return {
    x: (mx - layout.W / (2 * v.level)) / layout.W,
    y: (my - layout.H / (2 * v.level)) / layout.H,
    w: size,
    h: size,
  }
}

/**
 * The inverse of zoomViewport's centre: the focus (normalized video coords)
 * that puts the visible window's centre at canvas fractions `cX/cY` at
 * `level`. The aiming rect's corner drag re-derives its focus through this
 * so the rect stays under the pointer in either camera model.
 */
export function focusForViewportCentre(
  cX: number,
  cY: number,
  level: number,
  layout: CardLayout,
  camera: CameraModel = 'card',
  centring?: number,
  screen?: ZoomScreen,
): { cx: number; cy: number } {
  const L = Math.max(1, level)
  const t = camera === 'stage' ? clamp01(centring ?? 1) : 0
  const a = 1 - (1 - t) / L
  if (a <= 1e-6) return { cx: 0.5, cy: 0.5 }
  // Solve the window centre `wc + (C − o)/L` for the focus, with
  // `wc = f + (o − f)(1 − t)/L`; o = C gives the centred camera's inverse.
  const { ox, oy } = screenPoint(layout, camera, screen)
  const fx = (cX * layout.W - (ox * (1 - t)) / L - (layout.W / 2 - ox) / L) / a
  const fy = (cY * layout.H - (oy * (1 - t)) / L - (layout.H / 2 - oy) / L) / a
  return { cx: (fx - layout.dx) / layout.dw, cy: (fy - layout.dy) / layout.dh }
}

/**
 * The zoom level a focus rect of this canvas-fraction size
 * means — the aiming rect's size is purely 1/level, so a corner drag IS a
 * level drag, and this is the inverse. Floored a hair above the identity so
 * a drag can never reach level ≈ 1 and dismiss the aiming rect mid-gesture;
 * clamped and quantized like every stored level (clampZoomLevel).
 */
export function levelForFocusFraction(frac: number): number {
  if (!(frac > 0)) return clampZoomLevel(Number.POSITIVE_INFINITY)
  return clampZoomLevel(Math.max(1.1, 1 / frac))
}
