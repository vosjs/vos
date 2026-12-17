/**
 * Element-aware auto-zoom planner — the differentiator.
 *
 * Because we capture inside the browser, a click is not a guessed pixel point
 * but a known element (`rect`). We frame that element's bounding box, merge
 * clustered clicks into one sustained zoom span, and pick an adaptive level
 * that fits the element (unlike fixed-level recorders). Clicks are the PRIMARY
 * signal (Recordly's stance); TYPING SESSIONS are their peer (nobody
 * ships this): `key` activity pings group into sessions that frame the field
 * being typed into, absorb the click that focused it (the camera commits as
 * the field is clicked), and hold until typing stops; DWELLS augment last
 * (OpenScreen's stance) only where no other span exists — the cursor parking
 * on the thing being narrated is worth framing even without a click. Pure &
 * deterministic: same track → same spans. The editor edits this *output*, not
 * the planner — every span is tagged `source: 'auto'`, so a regenerate can
 * replace planner suggestions while leaving user-touched ('manual') spans
 * alone. Ids by origin: `z{n}` clicks, `k{n}` typing, `g{n}` drags, `d{n}` dwells.
 */
import { aimZoom } from '../digest/framing'
import { cameraModel, docCardLayout } from '../layout'
import { clampZoomLevel } from '../types'
import { resolveZoomStyle } from '../zoomStyle'
import { eventPoint, planStageZoom, windowAtPoint } from './stage'
import type { CameraModel, CardLayout } from '../layout'
import type {
  CursorTrack,
  ProjectDoc,
  Rect,
  StepSpan,
  WindowSample,
  ZoomSpan,
} from '../types'
import type { ZoomStyleName, ZoomStyleParams } from '../zoomStyle'

/** Normalized step distance that ends a dwell run (OpenScreen's 0.02). */
const DWELL_MOVE_FRAC = 0.02
/** A run qualifies as a dwell when it lasts this long (seconds). */
const DWELL_MIN = 0.45
const DWELL_MAX = 2.6
/** Min gap between accepted dwell centers (longest dwell wins). */
const DWELL_SPACING = 1.8
/**
 * A click cluster's targets, taken together, must sit within this fraction
 * of the zoom window (each axis), so the camera lands with room around the
 * union rather than an edge on a target. It is what makes a cluster: presses
 * that cannot share one window at a level worth zooming to are two beats,
 * however close in time.
 */
export const CLUSTER_FILL = 0.85
/**
 * A press whose element FITS the frame at less than this level is not a
 * target: it is a drag (aiming, scrubbing, moving a thing across the canvas)
 * or a frame-sized surface (a canvas, a panel, a modal clicked to focus or
 * dismiss it), and a zoom on it says nothing. Five real takes (2026-08-25)
 * each carried 1-4 clusters of these, planned at the floor level for 10-25s;
 * every one was dropped by hand. Now they plan nothing.
 *
 * The rule is PER PRESS, never per cluster: a target cluster's level came
 * from its LARGEST element, so one press on a panel inside a chain of button
 * clicks read the whole chain as a drag and threw every zoom away — two real
 * takes (2026-09-11) lost 5 of 8 and 4 of 4 clicks that way. A surface press
 * is set aside before clustering; the targets around it keep their zoom.
 */
export const DRAG_FIT_LEVEL = 1.15
/**
 * Two `down`s this close in time and space are ONE press seen twice: a
 * recorder listening to pointer AND mouse events records each click as a
 * pair 0-1 ms apart (the extension did for a year). Counting the echo made
 * every lone click a two-click cluster and doubled the digest's counts.
 */
const PRESS_ECHO_MS = 4
const PRESS_ECHO_PX = 2
/**
 * A press that TRAVELS before its release is a drag (a slider thumb, a
 * scrubber, a thing moved across a canvas): the pointer's path is the
 * content, so the camera follows it for the whole press at the style's
 * dragLevel instead of framing the press as a click. Travel is the farthest
 * the pointer gets from the press point, as a fraction of the frame width;
 * a press held still (a long click) stays a click.
 */
export const DRAG_MIN_TRAVEL_FRAC = 0.015
export const DRAG_MIN_S = 0.2

/** A press that travelled before its release, in seconds and frame fractions. */
export interface Drag {
  /** the press and the release, seconds */
  t0: number
  t1: number
  /** the press point, normalized */
  nx: number
  ny: number
  /** the pointer's farthest excursion from the press point, frame widths */
  travel: number
}

/**
 * The drags in a cursor track: each `down` paired with the next `up`, kept
 * when the pointer travelled ≥ DRAG_MIN_TRAVEL_FRAC between them over
 * ≥ DRAG_MIN_S. Shared by the planner (a drag plans a follow span, and its
 * press is not a click) and the lowering's cursor follow (a drag inside any
 * follow span is tracked as a path).
 */
export function dragsFromTrack(
  track: CursorTrack,
  width: number,
  height: number,
): Drag[] {
  if (!(width > 0) || !(height > 0)) return []
  const downs = dedupePresses(track.filter((e) => e.type === 'down'))
  const out: Drag[] = []
  for (const d of downs) {
    const up = track.find((e) => e.type === 'up' && e.t > d.t)
    if (!up) continue
    const t0 = d.t / 1000
    const t1 = up.t / 1000
    if (t1 - t0 < DRAG_MIN_S) continue
    let travel = 0
    for (const e of track) {
      if (e.t < d.t) continue
      if (e.t > up.t) break
      if (e.type !== 'move' && e.type !== 'up') continue
      const dist = Math.hypot(e.x - d.x, e.y - d.y) / width
      if (dist > travel) travel = dist
    }
    if (travel < DRAG_MIN_TRAVEL_FRAC) continue
    out.push({
      t0,
      t1,
      nx: clamp01(d.x / width),
      ny: clamp01(d.y / height),
      travel,
    })
  }
  return out
}

// ── typing sessions ────────────────────────────────────────────────────
/** A session needs at least this many `key` pings (a lone Enter never zooms). */
const TYPING_MIN_PINGS = 2
/** …spanning at least this long (seconds) — sub-half-second typing is a blip. */
const TYPING_MIN_DUR = 0.5
/**
 * A `down` this close before the first ping, on the same field, is absorbed:
 * the span enters at the click so the camera commits as the field is clicked,
 * not after the fact (the anticipatory beat).
 */
const TYPING_CLICK_ABSORB = 1.5
/**
 * Normalized field-center distance that means "a different field" — splits a
 * session (form-filling becomes a field-to-field pan chain via the lowering's
 * chainGap) and gates click absorption / same-field span merging.
 */
const TYPING_REFOCUS_FRAC = 0.08

export interface PlanOptions {
  /** captured frame size (for normalizing rects → [0..1] focus points). */
  width: number
  height: number
  /**
   * Camera style whose planner params seed every default below (zoomStyle.ts).
   * Explicit options still win. Absent = DEFAULT_ZOOM_STYLE.
   */
  style?: ZoomStyleName
  /** per-doc overrides on top of the style (doc.zoomParams — the Custom seam). */
  params?: Partial<ZoomStyleParams>
  /** target: zoom so the element fills ~this fraction of the frame. */
  targetFill?: number
  /** clamp zoom level. */
  minLevel?: number
  maxLevel?: number
  /** clicks within this many seconds merge into one zoom (session merge). */
  clusterGap?: number
  /** span lead-in before the first click + hold after the last. */
  lead?: number
  hold?: number
  /** minimum clicks for a cluster to earn a zoom (Cursorful's ≥2 rule). */
  minClusterClicks?: number
  /** the level a drag is followed at (see ZoomStyleParams.dragLevel). */
  dragLevel?: number
  /** emit spans with focusMode 'auto' (cursor-follow camera). */
  followByDefault?: boolean
  /**
   * the footage's length in seconds: no span runs past it. The cursor
   * track ends at the last event, before the footage does, so the track
   * alone cannot say where the footage ends.
   */
  duration?: number
  /** typing sessions plan spans. */
  typingZoom?: boolean
  /** max silence between `key` pings before the typing session ends. */
  typingGap?: number
  /** hold after the last keystroke (the read-what-you-typed beat). */
  typingHold?: number
  /** level floor for typing spans (a wide field still reads punchier). */
  typingMinLevel?: number
  /**
   * The step timeline of a scripted take (`meta.steps`): one zoom per step
   * where its presses share a window, never one per press.
   */
  steps?: readonly StepSpan[] | null
  /**
   * Where a stage take's windows were (`meta.windows`). With it a press
   * belongs to a window: the take is planned window by window, and the
   * camera rests on the window being worked in (planner/stage.ts).
   */
  windows?: readonly WindowSample[] | null
  /**
   * The frame the take plays in (`docCardLayout(doc)` and
   * `cameraModel(doc.frame)`): a subject a step named (`StepSpan.frame`) is
   * then aimed at the level the frame really holds the whole of it at.
   */
  view?: PlanView | null
}

/** One press (or ping) in seconds, with the target element when known. */
export interface Click {
  t: number // seconds
  rect?: Rect
  x: number
  y: number
  /**
   * Its step named a subject to frame (`StepSpan.frame`): `rect` is that
   * subject's box and the point its centre, in place of what was pressed.
   */
  framed?: boolean
}

/**
 * Below this level, framing a subject is no zoom: it already fills the
 * frame, and a camera move onto it would only crop it.
 */
export const FRAME_MIN_LEVEL = 1.1

/** What the step playing at `t` (seconds) asked the camera to frame, if it asked. */
export function stepFrameAt(
  steps: readonly StepSpan[] | null | undefined,
  t: number,
): Rect | null {
  const st = steps?.find(
    (s) =>
      !s.skipped &&
      s.frame !== undefined &&
      s.frame.w > 0 &&
      s.frame.h > 0 &&
      s.tStart <= t &&
      t <= s.tEnd,
  )
  return st?.frame ?? null
}

/**
 * The frame a take plays in: where the video sits in it and which camera
 * moves over it. With it a named subject is aimed exactly, through the
 * functions the lowering renders with.
 */
export interface PlanView {
  layout: CardLayout
  camera?: CameraModel
}

/** A document's frame as the planner reads it; `media` = one of its inputs. */
export function planView(
  doc: Pick<ProjectDoc, 'frame' | 'source' | 'media'>,
  media?: string | null,
): PlanView | null {
  try {
    return {
      layout: docCardLayout(doc, media),
      camera: cameraModel(doc.frame),
    }
  } catch {
    return null
  }
}

/**
 * The camera on a subject a step named: its centre, as close as holds the
 * WHOLE of it, filling up to CLUSTER_FILL of the frame, up to `maxLevel`.
 * Null when it already fills the frame (FRAME_MIN_LEVEL). The style's level
 * floor is for a pressed control; a named subject is held whole, so the
 * camera stands as far back as that takes.
 *
 * With `view` the level is the one the frame really holds the subject at
 * (`aimZoom`): a camera that zooms about its focus shows less of a subject
 * near an edge than its size alone says, and the level comes down until
 * all of it is in. Without one (a caller with no document, a stage's
 * window) it is read in the video's own space, which is right for a
 * subject near the middle.
 */
export function frameFocus(
  rect: Rect,
  width: number,
  height: number,
  maxLevel: number,
  view?: PlanView | null,
): { cx: number; cy: number; level: number } | null {
  if (view && width > 0 && height > 0) {
    const aim = aimZoom(
      {
        x: rect.x / width,
        y: rect.y / height,
        w: rect.w / width,
        h: rect.h / height,
      },
      view.layout,
      view.camera ?? 'card',
      { fill: CLUSTER_FILL, minLevel: 1, maxLevel },
    )
    if (!(aim.level >= FRAME_MIN_LEVEL) || !aim.inFrame) return null
    return { cx: aim.cx, cy: aim.cy, level: aim.level }
  }
  const level = Math.min(unionFitLevel(rect, width, height), maxLevel)
  if (!(level >= FRAME_MIN_LEVEL)) return null
  return {
    cx: clamp01((rect.x + rect.w / 2) / width),
    cy: clamp01((rect.y + rect.h / 2) / height),
    level,
  }
}

const sameRect = (a: Rect | undefined, b: Rect | undefined): boolean =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/**
 * The planner's first two passes, exported so the take DIGEST lists
 * the same click clusters and typing sessions the planner zooms on — one
 * grouping, never a second implementation that drifts. Typing sessions come
 * FIRST: a session may ABSORB the click that focused its field, and that
 * click must then not seed a click cluster — the two passes never compete
 * for the same press.
 */
export function groupTrack(
  track: CursorTrack,
  opts: {
    width: number
    height: number
    clusterGap: number
    typingGap: number
    typingZoom: boolean
    /** the style's fill target — what decides a press is on a SURFACE. */
    targetFill: number
    /**
     * the style's level floor: a press joins a cluster only while the
     * cluster's targets still share one window at this level or above.
     * Absent = the default style's.
     */
    minLevel?: number
    /**
     * The step timeline of a scripted take: presses inside one step's
     * window are one beat (a click and the dialog it opened, a drag's
     * presses) and join one cluster past the time gap, while their
     * targets still share a window.
     */
    steps?: readonly StepSpan[] | null
    /**
     * Where a stage take's windows were: presses in two windows are two
     * beats, however close in time and place.
     */
    windows?: readonly WindowSample[] | null
    /** The frame the take plays in, for a step's named subject (`frame`). */
    view?: PlanView | null
  },
): { sessions: TypingSession[]; clusters: Click[][]; surfaces: Click[][] } {
  const { width, height, clusterGap, typingGap, typingZoom, targetFill } = opts
  const windowOf = (c: Click): number | null =>
    opts.windows?.length
      ? (windowAtPoint(opts.windows, c.t, ...eventPoint(c))?.id ?? null)
      : null
  const sameWindow = (a: Click, b: Click): boolean =>
    !opts.windows?.length || windowOf(a) === windowOf(b)
  const stepOf = (t: number): StepSpan | null =>
    opts.steps?.find(
      (st) => st.do !== 'wait' && !st.skipped && st.tStart <= t && t <= st.tEnd,
    ) ?? null
  const sameStep = (a: Click, b: Click): boolean => {
    const sa = stepOf(a.t)
    return sa !== null && sa === stepOf(b.t)
  }
  const minLevel = opts.minLevel ?? resolveZoomStyle().minLevel
  const clicks: Click[] = dedupePresses(
    track.filter((e) => e.type === 'down'),
  ).map((e) => ({ t: e.t / 1000, rect: e.rect, x: e.x, y: e.y }))

  const sessions = typingZoom
    ? typingSessions(track, width, height, typingGap, opts.steps)
    : []
  const absorbed = new Set<Click>()
  for (const s of sessions) {
    let best: Click | null = null
    for (const c of clicks) {
      if (absorbed.has(c)) continue
      if (c.t >= s.first || s.first - c.t > TYPING_CLICK_ABSORB) continue
      const [nx, ny] = fieldCenter(c, width, height)
      if (Math.hypot(nx - s.cx, ny - s.cy) > TYPING_REFOCUS_FRAC) continue
      if (!best || c.t > best.t) best = c
    }
    if (best) {
      absorbed.add(best)
      // Anticipatory entry: the span opens on the click into the field, so the
      // camera is already moving when the first character appears.
      s.start = best.t
      s.events = [best, ...s.events]
    }
  }

  // Surface presses (DRAG_FIT_LEVEL) are set aside BEFORE clustering, each
  // press on its own: the targets around one keep their chain. A press that
  // a typing session absorbed is its field, never a surface.
  const targets: Click[] = []
  const surfaces: Click[] = []
  for (const c of clicks) {
    if (absorbed.has(c)) continue
    // A press in a step that named its subject is a press on that subject:
    // a target while the camera can hold it whole, and otherwise a surface
    // (it fills the frame, so its press reserves its window and plans no
    // zoom, never one onto the control that was pressed).
    const subject = stepFrameAt(opts.steps, c.t)
    if (subject) {
      const framed: Click = {
        t: c.t,
        rect: subject,
        x: subject.x + subject.w / 2,
        y: subject.y + subject.h / 2,
        framed: true,
      }
      if (frameFocus(subject, width, height, Infinity, opts.view))
        targets.push(framed)
      else surfaces.push(framed)
      continue
    }
    if (isSurfacePress(c, width, height, targetFill)) surfaces.push(c)
    else targets.push(c)
  }
  // Merge clicks that are close in time into one sustained zoom, while the
  // cluster's targets still share one window: a press that would push the
  // union past what the camera can show at the level floor starts a new
  // cluster, and the chain gap pans between them. Time alone once merged a
  // corner press with one at the top of the frame into a span aimed at
  // their midpoint, which framed neither. Surface presses reserve their
  // window and plan no zoom, so for them time is the whole test.
  const chain = (list: Click[], spatial: boolean): Click[][] => {
    const clusters: Click[][] = []
    for (const c of list) {
      const last = clusters.at(-1) // Click[] | undefined
      const prev = last?.at(-1)
      // A framed press shares a cluster only with presses on the same
      // subject: its span is that subject's, never a midpoint.
      const subject = !!prev?.framed || !!c.framed
      const joins =
        last &&
        prev &&
        (c.t - prev.t <= clusterGap || sameStep(prev, c)) &&
        sameWindow(prev, c) &&
        (subject
          ? !!prev.framed && !!c.framed && sameRect(prev.rect, c.rect)
          : !spatial ||
            unionFitLevel(unionRect([...last, c]), width, height) >= minLevel)
      if (joins) last!.push(c)
      else clusters.push([c])
    }
    return clusters
  }
  return {
    sessions,
    clusters: chain(targets, true),
    surfaces: chain(surfaces, false),
  }
}

/** Drop a `down` that echoes the previous one (PRESS_ECHO_MS/PX). */
export function dedupePresses(downs: CursorTrack): CursorTrack {
  const kept: CursorTrack = []
  for (const e of downs) {
    const prev = kept.at(-1)
    if (
      prev &&
      e.t - prev.t <= PRESS_ECHO_MS &&
      Math.abs(e.x - prev.x) <= PRESS_ECHO_PX &&
      Math.abs(e.y - prev.y) <= PRESS_ECHO_PX
    ) {
      continue
    }
    kept.push(e)
  }
  return kept
}

/** The rect that holds every press: its element when known, else the point. */
export function unionRect(clicks: Click[]): Rect {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const c of clicks) {
    const r = c.rect ?? { x: c.x, y: c.y, w: 0, h: 0 }
    x0 = Math.min(x0, r.x)
    y0 = Math.min(y0, r.y)
    x1 = Math.max(x1, r.x + r.w)
    y1 = Math.max(y1, r.y + r.h)
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * The highest level at which `rect` sits within CLUSTER_FILL of the zoom
 * window on both axes, in the video's own frame (the window shows 1/level
 * of it; a padded frame shows a little more, so this errs toward splitting,
 * whose cost is one pan). Infinity for a point.
 */
export function unionFitLevel(
  rect: Rect,
  width: number,
  height: number,
): number {
  const fx = rect.w > 0 ? (width * CLUSTER_FILL) / rect.w : Infinity
  const fy = rect.h > 0 ? (height * CLUSTER_FILL) / rect.h : Infinity
  return Math.min(fx, fy)
}

/**
 * The level at which the element fills `targetFill` of the frame — the
 * planner's zoom level before clamping, and the drag test's measure. Null
 * without a usable rect (a point press zooms at the ceiling).
 */
export function fitLevel(
  rect: Rect | undefined,
  width: number,
  height: number,
  targetFill: number,
): number | null {
  if (!rect || rect.w <= 0 || rect.h <= 0) return null
  return Math.min((width * targetFill) / rect.w, (height * targetFill) / rect.h)
}

/** A press on a frame-sized element (a drag, a canvas, a panel): no target. */
export function isSurfacePress(
  c: Click,
  width: number,
  height: number,
  targetFill: number,
): boolean {
  const fit = fitLevel(c.rect, width, height, targetFill)
  return fit !== null && fit < DRAG_FIT_LEVEL
}

export function planAutoZoom(
  track: CursorTrack,
  options: PlanOptions,
): ZoomSpan[] {
  const style = resolveZoomStyle(options.style, options.params)
  // The 'none' style (or an autoZoom:false override): manual zooms only.
  if (!style.autoZoom) return []
  // A stage is planned window by window: each visit to a window by this
  // same planner, with that window as its frame.
  if (options.windows?.length) {
    const noZoom = playStretches(options.steps)
    return planStageZoom(track, options, {
      plan: planAutoZoom,
      clear: (spans) =>
        noZoom.length ? spans.flatMap((z) => clearOf(z, noZoom)) : spans,
    })
  }
  const {
    width,
    height,
    targetFill = style.targetFill,
    minLevel = style.minLevel,
    maxLevel = style.maxLevel,
    clusterGap = style.clusterGap,
    lead = style.lead,
    hold = style.hold,
    minClusterClicks = style.minClusterClicks,
    dragLevel = style.dragLevel,
    followByDefault = style.followByDefault,
    typingZoom = style.typingZoom,
    typingGap = style.typingGap,
    typingHold = style.typingHold,
    typingMinLevel = style.typingMinLevel,
    duration,
  } = options
  // No span past the footage; a span the clamp leaves too short is dropped.
  const within = <T extends { in: number; out: number }>(spans: T[]): T[] =>
    duration === undefined
      ? spans
      : spans
          .map((z) => ({ ...z, out: Math.min(z.out, round(duration)) }))
          .filter((z) => z.out - z.in >= 0.3)

  // A stretch a program marked as PLAY (`do: 'play'`, `zoom: false`), or a
  // scripted wait marked the same, is watched whole: the pointer there is
  // steering or idle, not pointing, so its presses, keys and rests plan
  // nothing, and no span from either side reaches into it.
  const play = playStretches(options.steps)
  const inPlay = (t: number): boolean =>
    play.some((q) => t >= q.in && t <= q.out)
  const allTrack = track
  if (play.length)
    track = track.filter((e) => e.type === 'move' || !inPlay(e.t / 1000))
  const outsidePlay = <T extends { in: number; out: number }>(
    spans: T[],
  ): T[] => (play.length ? spans.flatMap((z) => clearOf(z, play)) : spans)

  const grouped = groupTrack(track, {
    width,
    height,
    clusterGap,
    typingGap,
    typingZoom,
    targetFill,
    minLevel,
    steps: options.steps,
    view: options.view,
  })
  const { sessions } = grouped
  const view = options.view

  // A drag's press is the drag's, never a click: it leaves its cluster (a
  // target's or a surface's) before the clusters plan anything.
  const drags = dragsFromTrack(track, width, height)
  const dragPress = new Set(drags.map((d) => round(d.t0)))
  const withoutDrags = (list: Click[][]): Click[][] =>
    list
      .map((cl) => cl.filter((c) => !dragPress.has(round(c.t))))
      .filter((cl) => cl.length > 0)
  const clusters = withoutDrags(grouped.clusters)
  const surfaces = withoutDrags(grouped.surfaces)

  interface Working {
    in: number
    out: number
    cx: number
    cy: number
    level: number
    dead?: boolean
    /** Aimed at a subject its step named: it holds that, never the cursor. */
    framed?: boolean
  }
  // Windows where a step's subject already fills the frame: nothing is
  // proposed there, and the rest of the pointer over it is no dwell.
  const filled: ZoomSpan[] = []
  const fill = (a: number, b: number, rect: Rect): void => {
    filled.push({
      id: `fill${filled.length}`,
      in: Math.max(0, a),
      out: b,
      level: 1,
      cx: clamp01((rect.x + rect.w / 2) / width),
      cy: clamp01((rect.y + rect.h / 2) / height),
    })
  }

  // One follow span per drag, at the drag level, from the press to the
  // release: the lowering's cursor follow tracks the pointer's path for
  // the whole press. Drags closer than a lead plus a hold chain: the
  // earlier ends where the later enters.
  // A drag whose step named a subject holds that subject for the press.
  const dragWork: Working[] = drags.flatMap((d): Working[] => {
    const span = { in: Math.max(0, d.t0 - lead), out: d.t1 + hold }
    const subject = stepFrameAt(options.steps, d.t0)
    if (subject) {
      const f = frameFocus(subject, width, height, maxLevel, view)
      if (!f) {
        fill(span.in, span.out, subject)
        return []
      }
      return [{ ...span, ...f, framed: true }]
    }
    return [
      {
        ...span,
        cx: d.nx,
        cy: d.ny,
        level: Math.min(Math.max(dragLevel, 1.1), maxLevel),
      },
    ]
  })
  for (let i = 0; i + 1 < dragWork.length; i++) {
    if (dragWork[i].out > dragWork[i + 1].in)
      dragWork[i].out = dragWork[i + 1].in
  }

  // Lone clicks below the cluster minimum earn no zoom (the Cursorful rule:
  // one stray click isn't worth a camera move — dwells may still cover it).
  const eligible = clusters.filter(
    (c) => c.length >= minClusterClicks || c[0].framed,
  )
  const clickSpans: Working[] = []
  // Surface clusters (drags, canvas and panel presses) plan no zoom but still
  // RESERVE their window: the cursor was working there, and the pauses
  // between drags are not dwells.
  const dragReserved: ZoomSpan[] = surfaces.map((cluster, i) => {
    const f = clusterFocus(cluster, width, height)
    return {
      id: `drag${i}`,
      in: Math.max(0, cluster[0].t - lead),
      out: cluster[cluster.length - 1].t + hold,
      level: 1,
      cx: f.cx,
      cy: f.cy,
    }
  })
  for (const cluster of eligible) {
    const first = cluster[0]
    const last = cluster[cluster.length - 1]
    // focus point + level from the element rect when present, else the point
    const f = focusFor(
      cluster,
      width,
      height,
      targetFill,
      minLevel,
      maxLevel,
      view,
    )
    clickSpans.push({
      in: Math.max(0, first.t - lead),
      out: last.t + hold,
      cx: f.cx,
      cy: f.cy,
      level: f.level,
      ...(first.framed ? { framed: true } : {}),
    })
  }

  // Two beats less than a lead plus a hold apart (a corner press and a
  // press at the top of the frame within a second) are two spans since the
  // cluster rule split them, and they must not overlap: the earlier span
  // ends where the later one enters, and adjacent spans chain into a pan.
  clickSpans.sort((a, b) => a.in - b.in)
  for (let i = 0; i + 1 < clickSpans.length; i++) {
    if (clickSpans[i].out > clickSpans[i + 1].in)
      clickSpans[i].out = clickSpans[i + 1].in
  }
  for (const z of clickSpans) if (z.out - z.in < 0.3) z.dead = true

  // Typing spans clamp to their own floor: the field is the moment being
  // narrated, so a wide input still reads a notch punchier than a wide click.
  const typingFloor = Math.min(Math.max(minLevel, typingMinLevel), maxLevel)
  let typing: Working[] = sessions.flatMap((s): Working[] => {
    const span = { in: Math.max(0, s.start - lead), out: s.last + typingHold }
    // Typing in a step that named its subject frames the subject (the
    // form, the preview that fills in), not the field alone.
    const subject = stepFrameAt(options.steps, s.first)
    if (subject) {
      const framed = frameFocus(subject, width, height, maxLevel, view)
      if (!framed) {
        fill(span.in, span.out, subject)
        return []
      }
      return [{ ...span, ...framed, framed: true }]
    }
    const f = focusFor(
      s.events,
      width,
      height,
      targetFill,
      typingFloor,
      maxLevel,
    )
    return [{ ...span, cx: f.cx, cy: f.cy, level: f.level }]
  })

  // Resolve typing↔click overlaps. Same field → MERGE (union extents, the
  // typing focus wins: the field is the payload). Different field → the click
  // beat keeps its span and the typing span CEDES the overlap — the camera
  // moves off the field for the click and the chainGap pan carries the travel.
  for (const t of typing) {
    for (const z of clickSpans) {
      if (z.dead || t.dead) continue
      if (t.in >= z.out || t.out <= z.in) continue
      if (Math.hypot(t.cx - z.cx, t.cy - z.cy) <= TYPING_REFOCUS_FRAC) {
        t.in = Math.min(t.in, z.in)
        t.out = Math.max(t.out, z.out)
        z.dead = true
      } else if (z.in <= t.in && z.out >= t.out) {
        t.dead = true
      } else if (z.in > t.in) {
        t.out = z.in
      } else {
        t.in = z.out
      }
    }
  }
  // A field switch splits sessions faster than lead+hold shrink — trim the
  // earlier span to the later one's entry (adjacent spans chain into a pan).
  typing = typing.filter((t) => !t.dead).sort((a, b) => a.in - b.in)
  for (let i = 0; i + 1 < typing.length; i++) {
    if (typing[i].out > typing[i + 1].in) typing[i].out = typing[i + 1].in
  }
  typing = typing.filter((t) => t.out - t.in >= 0.3)

  // A drag is a beat of its own, like a click on another field: its span
  // keeps the whole press, and a click or typing span beside it CEDES the
  // overlap (a label typed between two drags on a canvas sits between
  // them, never under them). Without this the planner handed the linter
  // spans it refuses.
  for (const w of [...clickSpans, ...typing]) cedeTo(w, dragWork)
  typing = typing.filter((t) => !t.dead && t.out - t.in >= 0.3)
  for (const z of clickSpans) if (z.out - z.in < 0.3) z.dead = true
  const dragSpans: ZoomSpan[] = dragWork
    .filter((d) => d.out - d.in >= 0.3)
    .map((d, i) => ({
      id: `g${i}`,
      in: round(d.in),
      out: round(d.out),
      level: clampZoomLevel(d.level),
      cx: round(d.cx),
      cy: round(d.cy),
      ...(d.framed ? {} : { focusMode: 'auto' as const }),
      source: 'auto',
    }))

  // Deterministic ids (pure planner: same track → same spans, same ids),
  // re-numbered in TIME order per origin so ids stay stable under replans.
  const zSpans: ZoomSpan[] = clickSpans
    .filter((s) => !s.dead)
    .sort((a, b) => a.in - b.in)
    .map((s, i) => ({
      id: `z${i}`,
      in: round(s.in),
      out: round(s.out),
      level: clampZoomLevel(s.level),
      cx: round(s.cx),
      cy: round(s.cy),
      // Follow styles ride the cursor through the span (entry + dead-zone
      // recenters baked at lowering); typing/dwell spans stay fixed-focus.
      // A span on a subject its step named holds the subject: the cursor
      // is on the control that was pressed, which is not what is framed.
      ...(followByDefault && !s.framed ? { focusMode: 'auto' as const } : {}),
      source: 'auto',
    }))
  const kSpans: ZoomSpan[] = typing.map((s, i) => ({
    id: `k${i}`,
    in: round(s.in),
    out: round(s.out),
    level: clampZoomLevel(s.level),
    cx: round(s.cx),
    cy: round(s.cy),
    // Never focusMode:'auto': the dot is parked (and fading) while typing —
    // the FIELD is the anchor, and a follow would be a no-op at best.
    source: 'auto',
  }))
  const spans = within([...zSpans, ...kSpans, ...dragSpans]).sort(
    (a, b) => a.in - b.in,
  )

  // Dwell augmentation: sustained cursor rests no click/typing/drag span
  // covers.
  // On a scripted take, a park before the first step is the cursor
  // arriving (the recorder parks it on the page's first target, often the
  // logo, until the flow begins), not a thing being read.
  const firstStep = options.steps?.find((st) => !st.skipped)?.tStart
  const dwells = dwellSpans(allTrack, width, height, maxLevel, [
    ...spans,
    ...dragReserved,
    ...filled,
  ])
    .filter((d) => firstStep === undefined || d.out > firstStep)
    .filter((d) => !play.some((q) => d.in < q.out && d.out > q.in))
    // A rest inside a step that named its subject (a hover) is a look at
    // the subject, not at the point the pointer rests on.
    .flatMap((d): ZoomSpan[] => {
      const subject = stepFrameAt(options.steps, (d.in + d.out) / 2)
      if (!subject) return [d]
      const f = frameFocus(subject, width, height, maxLevel, view)
      if (!f) return []
      return [
        {
          ...d,
          level: clampZoomLevel(f.level),
          cx: round(f.cx),
          cy: round(f.cy),
        },
      ]
    })
  return outsidePlay(within([...spans, ...dwells])).sort((a, b) => a.in - b.in)
}

/** The stretches of a take a program marked as play: nothing is proposed over one. */
function playStretches(
  steps: readonly StepSpan[] | null | undefined,
): { in: number; out: number }[] {
  return (steps ?? [])
    .filter(
      (st) =>
        (st.do === 'play' || st.do === 'wait' || st.do === 'expect') &&
        st.zoom === false &&
        !st.skipped &&
        st.tEnd > st.tStart,
    )
    .map((st) => ({ in: st.tStart, out: st.tEnd }))
}

/**
 * A span kept clear of every stretch: it ends where one begins, or begins
 * where one ends. Nothing is left of a span a stretch holds whole, or of
 * one cut too short to read.
 */
function clearOf<T extends { in: number; out: number }>(
  span: T,
  stretches: readonly { in: number; out: number }[],
): T[] {
  let { in: a, out: b } = span
  for (const q of stretches) {
    if (b <= q.in || a >= q.out) continue
    if (a < q.in) b = q.in
    else if (b > q.out) a = q.out
    else return []
  }
  return b - a >= 0.3 ? [{ ...span, in: round(a), out: round(b) }] : []
}

/**
 * Trim `w` off every window in `keep` it overlaps: it ends where a later
 * window enters, starts where an earlier one leaves, keeps the longer side
 * of one it straddles, and dies under one that covers it.
 */
function cedeTo(
  w: { in: number; out: number; dead?: boolean },
  keep: { in: number; out: number }[],
): void {
  for (const k of keep) {
    if (w.dead || w.in >= k.out || w.out <= k.in) continue
    if (k.in <= w.in && k.out >= w.out) w.dead = true
    else if (k.in > w.in && k.out < w.out) {
      if (k.in - w.in >= w.out - k.out) w.out = k.in
      else w.in = k.out
    } else if (k.in > w.in) w.out = k.in
    else w.in = k.out
  }
}

export interface TypingSession {
  /** pings (+ the absorbed focusing click) — fed to focusFor unchanged. */
  events: Click[]
  first: number
  last: number
  /** span anchor: the absorbed click's time, else the first ping's. */
  start: number
  /** normalized field center of the FIRST ping — the session's identity. */
  cx: number
  cy: number
}

/**
 * Group `key` pings into typing sessions: a ping joins the current session
 * while the silence stays ≤ typingGap AND it is still the same field (a ping
 * whose field center moved > TYPING_REFOCUS_FRAC starts a new session — that
 * split is what turns form-filling into a field-to-field pan chain). Sessions
 * below TYPING_MIN_PINGS/TYPING_MIN_DUR are noise (a lone Enter, a shortcut
 * chord) and plan nothing.
 */
export function typingSessions(
  track: CursorTrack,
  width: number,
  height: number,
  typingGap: number,
  steps?: readonly StepSpan[] | null,
): TypingSession[] {
  const pings: Click[] = track
    .filter((e) => e.type === 'key')
    .map((e) => ({ t: e.t / 1000, rect: e.rect, x: e.x, y: e.y }))
  const all: TypingSession[] = []
  let cur: TypingSession | null = null
  for (const p of pings) {
    const [nx, ny] = fieldCenter(p, width, height)
    if (
      cur &&
      p.t - cur.last <= typingGap &&
      Math.hypot(nx - cur.cx, ny - cur.cy) <= TYPING_REFOCUS_FRAC
    ) {
      cur.events.push(p)
      cur.last = p.t
    } else {
      cur = { events: [p], first: p.t, last: p.t, start: p.t, cx: nx, cy: ny }
      all.push(cur)
    }
  }
  // Scripted shortcuts also send anonymous key pings. When every ping
  // came from a press at a parked pointer, there is no field to frame.
  // Keep mixed typing/Enter sessions, explicit subjects and older takes
  // without step evidence. Leave the source events intact for the digest.
  const shortcuts = steps?.filter(
    (st) => st.do === 'press' && !st.skipped && !st.frame,
  )
  return all.filter((s) => {
    if (s.events.length < TYPING_MIN_PINGS) return false
    // A short label can finish between pings. Use the scripted field
    // gesture as evidence for it, without relying on a later Escape burst
    // at a different point to stand in for the missing typing zoom.
    if (s.last - s.first < TYPING_MIN_DUR)
      return (
        !!s.events[0].rect &&
        steps?.some(
          (st) =>
            st.do === 'type' &&
            !st.skipped &&
            st.tStart <= s.first &&
            s.last <= st.tEnd &&
            st.tEnd - st.tStart >= TYPING_MIN_DUR,
        )
      )
    return !s.events.every(
      (p) =>
        !p.rect && shortcuts?.some((st) => st.tStart <= p.t && p.t <= st.tEnd),
    )
  })
}

/** Normalized center of the event's element rect (or its point). */
export function fieldCenter(
  c: Click,
  width: number,
  height: number,
): [number, number] {
  const px = c.rect ? c.rect.x + c.rect.w / 2 : c.x
  const py = c.rect ? c.rect.y + c.rect.h / 2 : c.y
  return [clamp01(px / width), clamp01(py / height)]
}

/**
 * Dwell detection over move samples. One capture subtlety drives the shape:
 * the recorder is event-driven with a distance gate, so a PARKED cursor emits
 * NO samples — stillness is the time gap between a run's last sample and the
 * sample that finally breaks the distance threshold. A run therefore extends
 * to its breaking sample's time (or the track end). Candidates are ranked by
 * duration (longest wins), deduped by DWELL_SPACING between centers, and any
 * span that would overlap an existing (click) span is dropped.
 */
export function dwellSpans(
  track: CursorTrack,
  width: number,
  height: number,
  maxLevel: number,
  reserved: ZoomSpan[],
): ZoomSpan[] {
  const moves = track
    .filter((e) => e.type === 'move')
    .map((e) => ({ t: e.t / 1000, nx: e.x / width, ny: e.y / height }))
  if (moves.length < 2) return []
  const trackEnd = track[track.length - 1].t / 1000

  interface Candidate {
    center: number
    cx: number
    cy: number
    strength: number
  }
  const candidates: Candidate[] = []
  let start = 0
  for (let i = 1; i <= moves.length; i++) {
    const breaks =
      i === moves.length ||
      Math.hypot(moves[i].nx - moves[i - 1].nx, moves[i].ny - moves[i - 1].ny) >
        DWELL_MOVE_FRAC
    if (!breaks) continue
    const endT = i < moves.length ? moves[i].t : trackEnd
    const dur = endT - moves[start].t
    // The run that starts at the track's FIRST sample is the cursor before
    // it has done anything: on a CLI take it is parked at the frame's
    // corner until the first step, and six of eight real takes opened on a
    // point zoom at the ceiling onto that corner. Not a moment.
    const opening = start === 0
    if (!opening && dur >= DWELL_MIN && dur <= DWELL_MAX) {
      const run = moves.slice(start, i)
      candidates.push({
        center: (moves[start].t + endT) / 2,
        cx: run.reduce((s, p) => s + p.nx, 0) / run.length,
        cy: run.reduce((s, p) => s + p.ny, 0) / run.length,
        strength: dur,
      })
    }
    start = i
  }

  // Longest dwell wins; enforce center spacing; drop-on-overlap vs everything
  // already accepted (click spans + earlier dwells — adjacency is fine).
  const sorted = [...candidates].sort((a, b) => b.strength - a.strength)
  const sourceDuration = trackEnd
  const len = Math.max(1, sourceDuration * 0.05)
  const taken: ZoomSpan[] = [...reserved]
  const accepted: ZoomSpan[] = []
  const centers: number[] = []
  for (const c of sorted) {
    if (centers.some((t) => Math.abs(t - c.center) < DWELL_SPACING)) continue
    const spanIn = Math.max(
      0,
      Math.min(c.center - len / 2, sourceDuration - len),
    )
    const spanOut = Math.min(sourceDuration, spanIn + len)
    if (spanOut - spanIn < 0.3) continue
    if (taken.some((z) => spanIn < z.out && spanOut > z.in)) continue
    const span: ZoomSpan = {
      id: `d${accepted.length}`,
      in: round(spanIn),
      out: round(spanOut),
      // No element rect on moves → point zoom at the planner ceiling.
      level: clampZoomLevel(maxLevel),
      cx: round(clamp01(c.cx)),
      cy: round(clamp01(c.cy)),
      source: 'auto',
    }
    accepted.push(span)
    taken.push(span)
    centers.push(c.center)
  }
  // Deterministic ids in TIME order (rank order depends on durations, which
  // would make ids unstable under small edits) — re-id after sorting.
  return accepted
    .sort((a, b) => a.in - b.in)
    .map((z, i) => ({ ...z, id: `d${i}` }))
}

function focusFor(
  cluster: Click[],
  width: number,
  height: number,
  targetFill: number,
  minLevel: number,
  maxLevel: number,
  view?: PlanView | null,
): { cx: number; cy: number; level: number } {
  // A cluster on a subject its step named is that subject's (groupTrack
  // keeps such a cluster to one subject the camera can hold).
  if (cluster[0]?.framed && cluster[0].rect) {
    const framed = frameFocus(cluster[0].rect, width, height, maxLevel, view)
    if (framed) return framed
  }
  // Average the rect centers (or points) in the cluster.
  let sx = 0
  let sy = 0
  let maxW = 0
  let maxH = 0
  for (const c of cluster) {
    if (c.rect) {
      sx += c.rect.x + c.rect.w / 2
      sy += c.rect.y + c.rect.h / 2
      maxW = Math.max(maxW, c.rect.w)
      maxH = Math.max(maxH, c.rect.h)
    } else {
      sx += c.x
      sy += c.y
    }
  }
  const n = cluster.length
  const cx = clamp01(sx / n / width)
  const cy = clamp01(sy / n / height)

  // Level: zoom so the LARGEST element fills ~targetFill of the frame
  // (element-aware). No rect → the max level (point zoom). Every member
  // cleared DRAG_FIT_LEVEL on its own (groupTrack), so the level is a
  // target's, never a surface's.
  // …and no closer than the whole cluster allows: two targets that share a
  // window at 1.4× but not at 1.8× get 1.4×, so both stay in frame.
  const own =
    fitLevel({ x: 0, y: 0, w: maxW, h: maxH }, width, height, targetFill) ??
    maxLevel
  const together = unionFitLevel(unionRect(cluster), width, height)
  return { cx, cy, level: clamp(Math.min(own, together), minLevel, maxLevel) }
}

/**
 * Normalized focus + union rect of a click cluster or typing session (the
 * digest's per-moment `focus`/`rect`, in the doc's [0..1] units) — the same
 * averaging `focusFor` zooms on, minus the level.
 */
export function clusterFocus(
  events: readonly Click[],
  width: number,
  height: number,
): { cx: number; cy: number; rect: Rect | null } {
  let sx = 0
  let sy = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  let rects = 0
  for (const c of events) {
    if (c.rect) {
      sx += c.rect.x + c.rect.w / 2
      sy += c.rect.y + c.rect.h / 2
      x0 = Math.min(x0, c.rect.x)
      y0 = Math.min(y0, c.rect.y)
      x1 = Math.max(x1, c.rect.x + c.rect.w)
      y1 = Math.max(y1, c.rect.y + c.rect.h)
      rects++
    } else {
      sx += c.x
      sy += c.y
    }
  }
  const n = Math.max(1, events.length)
  const rect =
    rects > 0
      ? {
          x: clamp01(x0 / width),
          y: clamp01(y0 / height),
          w: clamp01((x1 - x0) / width),
          h: clamp01((y1 - y0) / height),
        }
      : null
  return { cx: clamp01(sx / n / width), cy: clamp01(sy / n / height), rect }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}
function clamp01(v: number): number {
  return clamp(v, 0, 1)
}
function round(v: number): number {
  return Math.round(v * 1000) / 1000
}
