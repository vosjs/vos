/**
 * lowerToComposition — the IR bridge.
 *
 * Turns the app-level `ProjectDoc` into a vos `VosConfigJson` (+ a `data` value).
 * The editor's "opinion" lowers into vos core's function-string IR; vos core never
 * sees `ProjectDoc`.
 *
 * The studio's output is 2D compositing (gradient background, the video inset with
 * padding + rounded corners + shadow, zoom/pan, a cursor on top). Compositor v2
 * draws it as a **three-layer mesh stack** under one perspective camera —
 * a background quad (CSS fill + vos loop), the CARD (its own 2D canvas, on a
 * plane that can tilt), and an overlay quad (cam bubble + future overlays). Each
 * layer is a 2D canvas that `onFrame` paints from `ctx.data` (deterministic — a
 * pure function of ctx.time); at tilt = 0 the card fills the frustum and renders
 * pixel-identically to the pre-v2 fullscreen quad. See stage.ts for the geometry.
 *
 * THE INTERPRETER PATTERN: all four
 * function strings are module-level CONSTANTS — the program is a fixed
 * interpreter and the entire editable state travels in `ctx.data`. The compiled
 * program string is therefore a structural hash: every edit is a live SET_DATA
 * (T2), a trim is SET_DATA + SET_DURATION (T2.5, via the `vosCarrier` opt-in),
 * and the program only changes when this module changes. Even `duration` is
 * data: the config bakes a placeholder and the carrier timeline reads
 * `ctx.data.duration` (delivered with LOAD / deps.data).
 *
 * Time model: `t` (ctx.time) is OUTPUT-timeline seconds; the source moment on
 * screen is `srcT = mapTime(segments, t)` (@vosjs/timeline, inlined into the
 * program via `timelineRuntimeCode` so host and sandbox evaluate identically).
 * Cursor samples stay SOURCE-anchored and are read at `srcT`; zoom spans are
 * source-anchored in the doc and expanded to an OUTPUT-time keyframe track here
 * (ramps must run in output time so they never straddle a cut).
 *
 * NOTE: uses an HTMLVideoElement for the source (robust, any format). Frame-accurate
 * WebCodecs export is a later layer; this nails the *look* + makes every control work.
 */
import {
  EASINGS,
  lerpArray,
  sample,
  sortKeyframes,
  sourceToTimeline,
  splitBySpeed,
  totalDuration,
} from '@vosjs/timeline'
import { timelineRuntimeCode } from '@vosjs/timeline/bundle'
import {
  CAMERA_CENTRE_RAMP,
  camBubbleRect,
  cameraModel,
  clampFocus,
  docCardLayout,
} from '../layout'
import { smoothCursor, cursorWakeLead } from '../planner/smoothing'
import {
  BACKGROUND_Z,
  CAMERA_FAR,
  CAMERA_NEAR,
  CARD_FOV,
  CARD_OVERSCAN_MAX,
  CARD_OVERSCAN_STEP,
  CARD_Z,
  OVERLAY_Z,
} from '../stage'
import {
  OVERLAY_FONT_FACES,
  overlayFaceFor,
  overlayFontFaces,
  overlayLines,
  overlayPlainText,
  styledTextOf,
  resolveOverlayBox,
  resolveOverlayFx,
  resolveOverlayStyle,
} from '../overlayText'
import { migrateText } from '../richText/migrateEmphasis'
import { resolveText3dAsset } from '../text3d'
import {
  CARD_EDGE_OVERDRAW,
  CLICK_FX_INTENSITY,
  FRAME_BORDER_COLOR_DEFAULT,
  FRAME_BORDER_WIDTH_DEFAULT,
  LAYER_CARD_SHADOW,
  MOTION_EASE,
  OBJECT_DEFAULT_SCALE,
  OVERLAY_LINE_HEIGHT,
  OVERLAY_MEDIA_DEFAULT_RADIUS,
  OVERLAY_MEDIA_DEFAULT_WIDTH,
  OVERLAY_MIN_DURATION,
  clampCamSize,
  clampTiltDeg,
  clampZoomLevel,
  clipLength,
  barPages,
  pageDisplayUrl,
  transitionMult,
  TILT_SPAN_MIN,
  ZOOM_SPAN_MIN,
} from '../types'
import {
  GHOST_RENDER_ORDER,
  GHOST_Z_LIFT,
  TRANSITION_SCALE_STEP,
  TRANSITION_TRAVEL,
  docTransitions,
  restSpansThroughTransitions,
} from './transitions'
import {
  DEFAULT_ZOOM_STYLE,
  HOLD_DRIFT_MAX,
  ZOOM_STYLES,
  resolveZoomStyle,
} from '../zoomStyle'
import { isRecordingDoc, programDuration } from '../doc/studioDoc'
import { clipEnvelope } from './audioEnvelope'
import { clipGain } from './loudness'
import { isVoiceSound, mergeDuckCurves, voiceDuckCurve } from './duckUnder'
import { speechDuckCurve } from './duckCurve'
import type { SpeechSpan } from './duckCurve'
import type { EnvelopePoint } from './audioEnvelope'
import { followFocusEvents } from './cursorFollow'
import { pinPlacement, pinReferent } from './pin'
import { layerStart, placedOverlays, resolveOverlayAnchors } from './anchor'
import { cursorIdleFade } from './cursorIdle'
import { cursorSpot, cursorTrip } from './cursorTrip'
import { CURSOR_OFF_CODE } from './cursorOff'
import {
  cameraRestWindows,
  cameraSpanExtents,
  hasReplay,
  momentOutputs,
  spanOutputExtents,
} from './occurrences'
import { STUDIO_ENTRY_ID, studioEntry } from './studioEntry'
import {
  cardEnter,
  cardExit,
  cardPoseTrack,
  docFreezes,
  entranceTiltKeyframes,
  entranceZoomKeyframes,
  migrateMotion,
  outputEnd,
  prependEntrance,
  withFreezes,
} from './motion'
import { enterKey, exitKey, idleKey } from '../anim'
import {
  CLICK_FX_PRE,
  CLICK_HIGHLIGHT_FADE,
  CLICK_PULSE_DUR,
  CLICK_RIPPLE_DUR,
  extractClicks,
  hexToRgbTriplet,
} from './extractClicks'
import {
  cardFields,
  layerMedia,
  mediaFrame,
  mediaSource,
  sameMedia,
} from '../media'
import { htmlLayerPayload } from '../htmlLayer'
import type { StudioDoc } from '../doc/studioDoc'
import type { TimelineEdit } from '@vosjs/shared/timelineEdits'
import type { Keyframe, KeyframeTrack, Segment } from '@vosjs/timeline'
import type { ZoomStyleParams } from '../zoomStyle'
import type { CamBubbleRect, CameraModel, CardLayout } from '../layout'
import type { FollowEvent } from './cursorFollow'
import type { PinCandidate, PinPlacement } from './pin'
import type {
  AudioClip,
  CamPoseSpan,
  CamStyle,
  CursorTrack,
  FootageMatte,
  ObjectClip,
  OverlayClip,
  ProjectDoc,
  RecordingMeta,
  Rect,
  TiltSpan,
  ZoomSpan,
} from '../types'

export interface LoweredComposition {
  /** The composed config: the anchor's program plus the studio stack entry. */
  config: Record<string, unknown>
  /** The MAIN program's ctx.data. */
  data: Record<string, unknown>
  /** Each stack entry's own ctx.data, by entry id (`deps.stack` / `SET_DATA { target }`). */
  stack: Record<string, Record<string, unknown>>
  /**
   * A program anchor's tween-timing overlay: delivered to the player
   * LIVE (`SET_TWEEN_EDITS`, bridge protocol 8) so a retime never changes
   * the program string. Absent on a recording, and on a stored (baked)
   * program config.
   */
  tweenEdits?: readonly TimelineEdit[]
  /** Output duration in seconds (drives the carrier + SET_DURATION). */
  duration: number
}

/**
 * Zoom transition shape — deterministic pure keyframes evaluated by TL.sample
 * (no stateful springs, seek stays a pure function of t). The zoom-in ramp
 * starts BEFORE the span and lands rampInOverlap into it (the camera arrives
 * just after the moment it frames); the zoom-out starts at the span's end.
 * All timing/ease constants come from the doc's zoom STYLE (zoomStyle.ts —
 * named strategy presets grounded in the measured competitor comparison).
 * Eases are `css-bezier(…)` curves
 * (@vosjs/timeline >=0.4.0 — parsed identically by host + runtime bundle).
 *
 * Legacy constant names = the DEFAULT style's values, kept for scripts/tests
 * that reason about "the default ramp" symbolically.
 */
export const ZOOM_RAMP_IN = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].rampIn
export const ZOOM_RAMP_IN_OVERLAP =
  ZOOM_STYLES[DEFAULT_ZOOM_STYLE].rampInOverlap
export const ZOOM_RAMP_OUT = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].rampOut
/** Output-time gap ≤ this → pan straight to the next span (no zoom-out). */
export const ZOOM_CHAIN_GAP = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].chainGap
/** Connected-zoom pan duration (compressed into short gaps). */
export const ZOOM_PAN = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].pan
export const ZOOM_EASE = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].ease
export const ZOOM_PAN_EASE = ZOOM_STYLES[DEFAULT_ZOOM_STYLE].panEase

/**
 * The ease of a lean and of a camera-bubble morph: a gentle start and a
 * long settle. Their own, never the default zoom style's by reference: a
 * new curve on that style is a change to the camera, and neither a lean
 * nor the bubble moves with it.
 */
export const SWING_EASE = 'css-bezier(0.36, 0, 0.4, 1)'

/**
 * Tilt transition shape (tilt spans): the FALLBACK for a bare
 * tiltTrackFromDoc call. The lowering hands the track the camera style's
 * own tilt motion (`ZoomStyleParams.tilt`, the style's zoom tempo), so a
 * lean lands WITH its zoom in every style — the one thing the retired
 * keynote style had right, generalized. Unlike zoom, the pose is
 * SETTLED at span.in (the ramp starts TILT_RAMP_IN before, with no
 * overlap-into-span): tilt frames a moment, it doesn't chase content.
 */
export const TILT_RAMP_IN = 0.9
export const TILT_RAMP_OUT = 0.8
/** Output-time gap ≤ this → swing straight to the next pose (no flatten between). */
export const TILT_CHAIN_GAP = 1.35
/** Connected-tilt swing duration (compressed into short gaps). */
export const TILT_PAN = 0.9
export const TILT_EASE = SWING_EASE
export const TILT_PAN_EASE = SWING_EASE

/**
 * Cam-move transition shape (animated cam layouts). Own constants,
 * deliberately NOT the zoom style's or tilt's (switching another
 * subsystem's personality must never silently change the bubble's feel). The
 * premium band for an in-video layout morph is 0.6–1.0s (Descript's Smart
 * Transition defaults to 0.8s); the bubble is small chrome, so it sits at the
 * fast end. Like tilt, the pose is SETTLED at span.in (the ramp starts before,
 * no overlap-into-span): a cam move frames what follows.
 */
export const CAM_RAMP_IN = 0.65
export const CAM_RAMP_OUT = 0.65
/** Output-time gap ≤ this → morph straight to the next pose (no return to rest). */
export const CAM_CHAIN_GAP = 1.2
/** Connected-move morph duration (compressed into short gaps). */
export const CAM_PAN = 0.7
export const CAM_EASE = SWING_EASE
export const CAM_PAN_EASE = SWING_EASE

/**
 * The config `duration` placeholder. The REAL duration lives in `ctx.data`
 * (the carrier timeline reads it), so trims never change the program string.
 */
const PROGRAM_DURATION = 1

/**
 * The doc's kept spans with speed spans applied — the OUTPUT-time truth every
 * downstream consumer evaluates (mapTime in ON_FRAME, duration, zoom remap,
 * the export's audio splice). An empty segment list means "untrimmed", so
 * speed spans still apply over one synthesized full-source segment.
 */
export function ratedSegments(doc: StudioDoc): Segment[] {
  // A program is ONE source span, its own length: its speed spans
  // rate it exactly as a recording's rate the footage.
  const segs = isRecordingDoc(doc)
    ? doc.segments.length
      ? doc.segments
      : [{ in: 0, out: doc.source.meta.durationMs / 1000 }]
    : [{ in: 0, out: programDuration(doc) }]
  // A freeze is a rated piece placed at its source moment, so every reader
  // of this list inherits it (a legacy segment hold is one at its end).
  // Every span is its media's: a segment on another media is rated by that
  // media's speed spans, and the pieces keep the media they play.
  const freezes = isRecordingDoc(doc) ? docFreezes(doc) : []
  const speeds = doc.speed ?? []
  const pieces = segs.flatMap((seg) =>
    splitBySpeed(
      [seg],
      speeds.filter((sp) =>
        sameMedia(sp.media, (seg as { media?: string }).media),
      ),
    ),
  )
  return withFreezes(pieces, freezes)
}

/** The last curve made for a document's speech: a lowering runs on every
 * edit, and the walk is the output's length at 20 points a second. */
const micDuckMemo = new WeakMap<
  readonly SpeechSpan[],
  { key: string; curve: EnvelopePoint[] }
>()

/**
 * The duck curve under a take's OWN voice, in OUTPUT time: where the voice
 * speaks (`source.meta.speech`, or `speech` for a host that has just
 * measured it and holds a document that does not carry it yet), walked
 * through the cut. A voice turned all the way down lowers nothing, as a
 * voice clip at gain 0 lowers nothing. Empty when the take has no measured
 * speech.
 */
export function micDuckCurve(
  doc: ProjectDoc,
  duration: number,
  speech: readonly SpeechSpan[] | undefined = doc.source.meta.speech,
): EnvelopePoint[] {
  if (!speech?.length || (doc.micGain ?? 1) <= 0) return []
  const rated = ratedSegments(doc)
  const key = `${duration}|${JSON.stringify(rated)}`
  const held = micDuckMemo.get(speech)
  if (held && held.key === key) return held.curve
  const curve = speechDuckCurve(speech, rated, duration)
  micDuckMemo.set(speech, { key, curve })
  return curve
}

function durationSec(doc: ProjectDoc, rated: Segment[]): number {
  const trimmed = totalDuration(rated)
  return trimmed > 0 ? trimmed : doc.source.meta.durationMs / 1000
}

/**
 * Map a SOURCE-time span onto the output timeline through the RATED segment
 * list: the output extent of its KEPT footage (a partially-cut span snaps its
 * edges into kept footage; a fully-cut span returns null — it follows its
 * footage, like every source-anchored feature). Rate-aware: output positions
 * accumulate each piece's (out − in) / rate. When the cut plays the span's
 * seconds more than once this is the FIRST occurrence (what a lane draws, a
 * digest names); `spanOutputExtents` returns every one.
 */
export function spanOutputExtent(
  segments: readonly (Segment & { media?: string })[],
  sIn: number,
  sOut: number,
  media?: string,
): { start: number; end: number } | null {
  return spanOutputExtents(segments, sIn, sOut, media)[0] ?? null
}

/** A span's arrival ease, validated against the shared ease set. */
function spanEase(
  ease: string | undefined,
  fallback: string,
): NonNullable<Keyframe['ease']> {
  return (ease && ease in EASINGS ? ease : fallback) as NonNullable<
    Keyframe['ease']
  >
}

/**
 * The shortest ramp the tracks ever emit (seconds): the cut style's own
 * arrival, eight frames at 60 fps. A ramp that collides with the keyframe
 * before it shrinks to the room it has, never below this, instead of the
 * emitter's 1 ms nudge, which turned every ramp longer than its span (a
 * dwell of a second under a 1.8 s cinema ramp, a click under a 3× speed
 * span) into a hard cut inside a style sold as smooth.
 */
export const RAMP_FLOOR = 0.14

/**
 * Where a ramp lands. Unclamped (the emitter accepted the wanted start),
 * the landing is exactly start + duration, float-identical to the old
 * expression so a fitting track stays byte-identical. Clamped (the ramp
 * would have begun before t = 0, or before the previous keyframe), the
 * ramp keeps its full duration when the span has the room (a clip that
 * opens mid-zoom-in reads as the camera already moving, the way it
 * always did), lands at the span's end when it does not, and never lands
 * before its designed point (`startWanted + duration`, rampInOverlap into
 * the span) or less than RAMP_FLOOR after the actual start. The hold pin
 * and the exit take over from there.
 */
function rampLanding(
  start: number,
  startWanted: number,
  duration: number,
  spanEnd: number,
): number {
  if (Math.abs(start - startWanted) < 1e-9) return start + duration
  const landWanted = startWanted + duration
  const landFull = Math.min(start + duration, spanEnd)
  return Math.max(start + RAMP_FLOOR, landWanted, landFull)
}

/**
 * Monotonic keyframe emitter shared by every span→track expansion (zoom,
 * tilt): clamps into strictly-increasing time, skips exact no-op repeats,
 * nudges 1ms on time collisions. Extracted so the tracks can never drift on
 * these rules — zoom's emitted keyframes are byte-identical to the previous
 * in-closure version (verify-zoom-spans pins it).
 */
function trackEmitter(): {
  keyframes: Keyframe<number[]>[]
  push: (
    t: number,
    value: number[],
    ease: NonNullable<Keyframe['ease']>,
  ) => number
} {
  const keyframes: Keyframe<number[]>[] = []
  const push = (
    t: number,
    value: number[],
    ease: NonNullable<Keyframe['ease']>,
  ): number => {
    const prev = keyframes.at(-1)
    let tt = Math.max(0, t)
    if (prev) {
      if (tt <= prev.t + 1e-6 && sameVec(prev.value, value)) return prev.t
      if (tt <= prev.t + 1e-6) tt = prev.t + 0.001
    }
    keyframes.push({ t: round(tt), value: value.map(round), ease })
    return tt
  }
  return { keyframes, push }
}

/**
 * Where a CONNECTED transition runs: the tilt swing, the zoom pan and the
 * cam morph that carry one span's state straight into the next's. It wants
 * its full duration and to land by `landBy`. When the gap between the spans
 * holds that duration it leaves at the outgoing span's end, as it always
 * did; when the gap is SHORT it leaves earlier, borrowing the time from the
 * outgoing hold, the way a ramp-in starts before its span. Confined to the
 * gap, two spans 0.1 s apart swung the card 37° in 0.14 s, a whip at every
 * seam that no transition speed could slow. It never leaves before the
 * outgoing state has landed (`arrived`), and when even that leaves too
 * little room it spills into the next span, never past `latest`.
 *
 * A transition that goes where the cursor is going WAITS FOR THE CURSOR
 * (`left`): it never leaves before the cursor has set off, so the cursor
 * moves first and the camera follows it, where a pan timed from the next
 * span alone slid the frame to an empty part of the page and the cursor
 * walked in afterwards. It leaves `wait` after the cursor, and it has
 * landed by `by` (the press the cursor is travelling to): the order is
 * never bought by arriving late. A trip too short for the transition
 * SQUEEZES it, down to `min` and no further: a hand that
 * flicks to a button a moment before pressing it gets a transition that
 * leaves before it by the shortfall, since a slow style's pan drawn in a
 * fifth of its time is a whip. Without `left` the window is the one it
 * always was, float for float.
 */
export function connectedWindow(o: {
  /** When the outgoing span's state was reached (its hold begins). */
  arrived: number
  /** The outgoing span's end. */
  tOut: number
  /** Where the next state should be reached. */
  landBy: number
  /** The latest the next state may be reached. */
  latest: number
  /** The transition's full duration. */
  dur: number
  /** The shortest transition drawn (0 keeps an instant jump a jump). */
  floor: number
  /** When the cursor set off for the next state (output seconds). */
  left?: number
  /** How long after the cursor the transition leaves, room allowing. */
  wait?: number
  /** The press the cursor is travelling to: landed by it. */
  by?: number
  /** The shortest a waiting transition is squeezed to (at least `floor`). */
  min?: number
  /**
   * With `left` and no `by`: the latest such a pan may land, past the usual
   * spill, when the cursor set off late (the next span's end less a floor).
   */
  end?: number
}): { start: number; land: number } {
  const base = Math.max(o.arrived, Math.min(o.tOut, o.landBy - o.dur))
  if (o.left === undefined) {
    const land = Math.max(
      base + o.floor,
      Math.min(base + o.dur, Math.max(o.latest, o.landBy)),
    )
    return { start: base, land }
  }
  const spill = Math.max(o.latest, o.landBy)
  const least = Math.min(
    Math.max(o.floor, o.min ?? 0),
    Math.max(o.floor, o.dur),
  )
  // With no press to land by, the cursor's own arrival is the mark: a
  // cursor that set off late into a span it only rests in is still followed,
  // as far past the usual spill as `end` allows.
  const cap =
    o.by ??
    Math.max(spill, Math.min(o.left + (o.wait ?? 0) + least, o.end ?? spill))
  // After the cursor by `wait`. A trip too short for the full duration
  // squeezes the transition and keeps the wait (the cursor drawn is the
  // smoothed one, which trails the track, so a transition that leaves with
  // the track is seen to leave first); only a trip shorter than the squeeze
  // allows starts it sooner.
  const start = Math.max(base, Math.min(o.left + (o.wait ?? 0), cap - least))
  // Landed by the cap. With no room before it (the outgoing state only
  // just landed) the transition spills as it always did, never squeezed
  // under its least.
  const land = Math.max(
    start + o.floor,
    Math.min(
      Math.max(start + least, Math.min(start + o.dur, cap)),
      Math.max(cap, spill),
    ),
  )
  return { start, land }
}

/** What a span→track expansion is told about the time around it. */
export interface TrackOptions {
  /**
   * No span motion before this output time: the card's entrance owns it
   * (`prependEntrance` drops what the track put there). A span already
   * under way at it ramps in FROM it, at its full duration where the span
   * has the room, instead of losing its ramp and creeping from the
   * entrance's last pose to the span's end in one straight line.
   */
  notBefore?: number
  /**
   * The transition windows, in output seconds: the camera rests through
   * one (`restSpansThroughTransitions`), so no connected pan runs across
   * it. A span that ends at a boundary ramps out on its own and the span
   * after the window ramps in on its own, as two spans a wide gap apart.
   */
  rests?: readonly { t: number; d: number }[]
}

/**
 * A span track behind the card's entrance: the track is built knowing where
 * the entrance ends (`notBefore`), so a span under way there ramps in from
 * it, and the entrance's head is prepended. One function for the zoom and
 * the tilt, so the two can never disagree about the entrance's end.
 */
function withEntrance(
  head: Keyframe<number[]>[],
  build: (opts: TrackOptions) => KeyframeTrack<number[]> | undefined,
  rests?: TrackOptions['rests'],
): KeyframeTrack<number[]> | undefined {
  return prependEntrance(build({ notBefore: head.at(-1)?.t, rests }), head)
}

/**
 * Whether a transition window lies between one span's end and the next
 * span's start, so a connected transition would carry the camera through
 * it. The open's record (t = 0) is the entrance's and never rests a chain.
 */
function restsBetween(
  rests: TrackOptions['rests'],
  tOut: number,
  nextIn: number,
): boolean {
  return (rests ?? []).some(
    (w) => w.t > 0 && w.d > 0 && w.t < nextIn && w.t + w.d > tOut,
  )
}

/**
 * The windows no connected camera move crosses: the transitions' and the
 * passes of every segment whose camera rests. The transitions' own list
 * when no segment rests.
 */
function cameraRestsOf(
  rests: TrackOptions['rests'],
  segments: readonly Segment[],
): TrackOptions['rests'] {
  const resting = cameraRestWindows(segments)
  return resting.length ? [...(rests ?? []), ...resting] : rests
}

/** How far a connected transition may spill into the next span: half of it. */
const spillLimit = (tIn: number, tOut: number) => tIn + (tOut - tIn) / 2

/**
 * Map source-anchored spans onto the output timeline and order them by where
 * they PLAY there. A span's seconds are its own media's, and the cut places
 * the media in any order, so a span early in a second media may play late
 * in the output. Ordered by source time, that span reached the monotonic
 * emitter ahead of the spans that play before it, and every one of those
 * was clamped away: in a take of several media, every primary zoom after
 * the first vanished. A fully-cut span is dropped; two spans starting at
 * the same output time keep the one that ends first ahead. With one media
 * and the footage in order, output order IS source order, so a single-media
 * document lowers as it always did. A span over seconds the cut plays more
 * than once is an entry per occurrence, so the camera moves the same way
 * each time those seconds play, except in the pass of a segment whose
 * camera rests (`camera: 'rest'`), which holds no entry.
 */
function spansInOutputOrder<
  S extends { in: number; out: number; media?: string },
>(
  spans: readonly S[],
  segments: Segment[],
): { z: S; tIn: number; tOut: number }[] {
  return spans
    .flatMap((z) =>
      cameraSpanExtents(segments, z.in, z.out, z.media).map((ext) => ({
        z,
        tIn: ext.start,
        tOut: ext.end,
      })),
    )
    .sort((a, b) => a.tIn - b.tIn || a.tOut - b.tOut)
}

/**
 * Expand the doc's source-anchored zoom spans into a standard @vosjs/timeline
 * keyframe track in OUTPUT time (values are [level, cx, cy] vectors):
 *
 *   rest ──ramp-in──▶ [level,cx,cy] ──hold──▶ span end ──ramp-out──▶ rest
 *
 * with one twist: when the output gap to the NEXT span is ≤ ZOOM_CHAIN_GAP,
 * the camera never returns to rest — it pans straight to the next span's
 * state over ZOOM_PAN and holds it through the gap (OpenScreen's connected
 * zooms: the camera glides from focus to focus). Transitions run in output
 * time, so they never straddle a cut; keyframe times are strictly increasing
 * (dense spans compress rather than reorder).
 */
/**
 * A span enriched by the lowering with what it read off the cursor track:
 * the baked cursor-follow recenters, and the trip the cursor made to it.
 */
export interface LoweredZoomSpan extends ZoomSpan {
  followEvents?: FollowEvent[]
  /**
   * The cursor's trip to this span, SOURCE seconds of the span's media:
   * when it set off (`left`) and, when the span holds a press, that press
   * (`by`). A pan INTO this span waits for the first and has landed by the
   * second. Absent when the track cannot say (no cursor, or it never
   * travelled here): the pan keeps the timing the spans alone give it.
   */
  aim?: { left: number; by?: number }
}

/** A tilt span as the lowering hands it to its track: with its cursor's trip. */
export type LoweredTiltSpan = TiltSpan & { aim?: LoweredZoomSpan['aim'] }

/** The presses between two SOURCE seconds, in order. */
function pressesBetween(cursor: CursorTrack, a: number, b: number): number[] {
  return cursor
    .filter(
      (e) =>
        e.type === 'down' && e.t / 1000 >= a - 1e-6 && e.t / 1000 <= b + 1e-6,
    )
    .map((e) => e.t / 1000)
    .sort((x, y) => x - y)
}

/**
 * The trip the cursor made to a span from the one before it: to its first
 * press when it holds one, else to where the cursor is at the span's middle
 * (a hover the planner found by its rest, a field already clicked into),
 * from where it last pressed in the span before (or stood at its middle).
 *
 * A span opens `lead` before its press, and one clipped by the span before
 * it opens later than that, after its own press: the press is still its
 * own, so the search starts `lead` before the span does.
 */
function spanAim(
  z: { in: number; out: number },
  prev: { in: number; out: number } | undefined,
  cursor: CursorTrack,
  space: { w: number; h: number },
  lead: number,
): LoweredZoomSpan['aim'] {
  if (!cursor.length || !prev) return undefined
  const press = pressesBetween(
    cursor,
    Math.max(prev.in, z.in - lead),
    z.out,
  ).at(0)
  const at = press ?? (z.in + z.out) / 2
  // Where it came from: its last press in the span before that is not the
  // one this span is for.
  const before = pressesBetween(cursor, prev.in, prev.out)
    .filter((t) => t < at - 1e-6)
    .at(-1)
  const from = cursorSpot(
    cursor,
    before ?? Math.min((prev.in + prev.out) / 2, at),
  )
  if (!from) return undefined
  const trip = cursorTrip(cursor, space, at, from)
  if (!trip) return undefined
  return press !== undefined
    ? { left: trip.left, by: press }
    : { left: trip.left }
}

/**
 * Where a moment of a span's media plays nearest to that span's start: a
 * trip's departure and its press lie before or just inside the span, and on
 * a cut that replays seconds each pass reads its own. Null when the cut
 * leaves the moment out (the cursor then appears at the cut, and no trip is
 * seen).
 */
function momentNear(
  segments: Segment[],
  t: number,
  media: string | undefined,
  near: number,
): number | null {
  let best: number | null = null
  for (const o of momentOutputs(segments, t, media))
    if (best === null || Math.abs(o - near) < Math.abs(best - near)) best = o
  return best
}

export function zoomTrackFromDoc(
  zoom: LoweredZoomSpan[],
  segments: Segment[],
  style: ZoomStyleParams = ZOOM_STYLES[DEFAULT_ZOOM_STYLE],
  opts: TrackOptions = {},
): KeyframeTrack<number[]> {
  const notBefore = opts.notBefore ?? -Infinity
  const rests = cameraRestsOf(opts.rests, segments)
  const panEase = style.panEase as NonNullable<Keyframe['ease']>
  const mapped = spansInOutputOrder(zoom, segments)

  // Monotonic emit: clamp into strictly-increasing time (skip exact no-ops).
  const { keyframes, push } = trackEmitter()

  // A span placed on SCREEN (and not following the cursor) lands its target
  // there instead of the centre: the track then carries [sx, sy] as its
  // fifth and sixth components on EVERY keyframe, so a pan between two
  // placed spans glides the screen point too. Only when some span is
  // placed; every other document keeps the four-component track it had.
  const placedAt = (z: LoweredZoomSpan) =>
    z.screen && z.focusMode !== 'auto' ? z.screen : null
  const placed = mapped.some(({ z }) => placedAt(z) !== null)
  const sc = (z: LoweredZoomSpan): number[] => {
    if (!placed) return []
    const s = placedAt(z)
    return s ? [s.x, s.y] : [0.5, 0.5]
  }

  let chained = false
  for (let i = 0; i < mapped.length; i++) {
    const { z, tIn, tOut } = mapped[i]
    // [level, cx, cy, centring]: the fourth component is the stage camera's
    // pull of the focus toward the frame's centre, 0 at rest and 1 at the
    // apex, interpolated by the SAME ease as the level so the card's slide
    // and its scale are one motion. Keyed to the level over a fixed band it
    // was a jump: any ease reaches level 1.3 in its first frames, so the
    // whole slide landed at once and the corner drifted back out as the
    // scale caught up (the twitch measured on the tweakcn take).
    const entry = [clampZoomLevel(z.level), z.cx, z.cy, 1, ...sc(z)]
    // The camera's current state within the span — advanced by follow recenters.
    let cur = entry
    // Per-span transition speed: a multiplier on the style's ramps.
    // ×1 (absent/'smooth') is float-exact, so legacy tracks stay byte-identical.
    const m = transitionMult(z.transition)

    if (!chained) {
      // A span the entrance covers whole is the entrance's; the next one
      // ramps in on its own.
      if (tOut <= notBefore + RAMP_FLOOR) continue
      // Rest until the ramp starts; scale in place around this span's focus
      // (level 1 renders identically for any focus, so the rest focus is free).
      const startWanted = tIn - (style.rampIn - style.rampInOverlap) * m
      const start = push(
        Math.max(startWanted, notBefore),
        [1, z.cx, z.cy, 0, ...sc(z)],
        'none',
      )
      push(
        rampLanding(start, startWanted, style.rampIn * m, tOut),
        entry,
        spanEase(z.ease, style.ease),
      )
    }
    const arrived = keyframes.at(-1)?.t ?? tIn

    // The connected pan, decided before the hold: when the gap to the next
    // span is short the pan borrows the end of this hold, so the follow
    // recenters and the drift below stop where it begins.
    const next = mapped.at(i + 1)
    // The cursor's trip to the next span, on the output clock: the pan
    // waits for it to set off, and has landed by its press.
    const aim = next?.z.aim
    const left =
      next && aim
        ? momentNear(segments, aim.left, next.z.media, next.tIn)
        : null
    const by =
      next && aim?.by !== undefined
        ? momentNear(segments, aim.by, next.z.media, next.tIn)
        : null
    const pan =
      next &&
      next.tIn - tOut <= style.chainGap &&
      !restsBetween(rests, tOut, next.tIn)
        ? connectedWindow({
            arrived,
            tOut,
            landBy:
              next.tIn +
              style.rampInOverlap * transitionMult(next.z.transition),
            latest: spillLimit(next.tIn, next.tOut),
            dur: style.pan * transitionMult(next.z.transition),
            floor: RAMP_FLOOR,
            ...(left !== null && left < next.tOut
              ? {
                  left,
                  wait: style.panWait,
                  min:
                    style.pan *
                    transitionMult(next.z.transition) *
                    style.panSqueeze,
                  end: next.tOut - RAMP_FLOOR,
                  ...(by !== null && by > left ? { by } : {}),
                }
              : {}),
          })
        : null
    const holdEnd = pan ? pan.start : tOut

    // Cursor-follow recenters (focusMode 'auto', baked by the lowering): hold
    // at the current focus, glide to the recentered one over the style's
    // recenter duration.
    let inPath = false
    for (const e of z.followEvents ?? []) {
      // A recenter's time is a moment of the span's OWN media, in THIS
      // occurrence of the span's seconds: a span on another media maps
      // through that media's pieces (the media-blind lookup found the
      // primary's piece at the same source second, an output time outside
      // the span, and dropped every recenter), and on a cut that replays
      // those seconds each pass times its own recenters.
      const eOut = followEventOutput(segments, e.t, z.media, tIn, holdEnd)
      if (eOut === null || eOut <= tIn || eOut >= holdEnd) continue
      // A recenter with less than RAMP_FLOOR of room after the arrival or
      // before the exit would compress into a jump (the focus freezes for
      // the zoom-out anyway); it is dropped, and the next one glides.
      if (eOut - tIn < RAMP_FLOOR || holdEnd - eOut < RAMP_FLOOR) continue
      const next = [cur[0], e.cx, e.cy, 1, ...cur.slice(4)]
      if (e.path) {
        // A path sample: the camera is HERE at this time. The first sample
        // of a run is reached by a glide of the recenter length from the
        // held focus (a hold keyframe pins the start), every later one by
        // a linear segment, so the pan reads as the pointer's own motion.
        if (!inPath) {
          push(Math.max(tIn, eOut - style.followRecenter), cur, 'none')
          push(eOut, next, panEase)
          inPath = true
        } else {
          push(eOut, next, 'linear')
        }
      } else {
        inPath = false
        // It leaves the style's wait after the moment that asks for it, as
        // a pan does: the pointer drawn is the smoothed one, which trails
        // the track, so a glide level with the track is seen to leave
        // first. The wait never costs the glide its length (it gives way
        // when the hold ends sooner), and the glide has landed by the press
        // the pointer is on its way to when it can: it gives up the wait
        // first, then is squeezed as a pan is, and never leaves before it
        // is asked for.
        let from = Math.min(
          eOut + style.panWait,
          Math.max(eOut, holdEnd - style.followRecenter),
        )
        let land = Math.min(from + style.followRecenter, holdEnd)
        const by =
          e.by === undefined
            ? null
            : followEventOutput(segments, e.by, z.media, tIn, holdEnd)
        if (by !== null && by < land) {
          const least = Math.max(
            RAMP_FLOOR,
            style.followRecenter * style.panSqueeze,
          )
          from = Math.max(eOut, Math.min(from, by - least))
          land = Math.min(Math.max(by, from + least), holdEnd)
        }
        push(from, cur, 'none')
        push(land, next, panEase)
      }
      cur = next
    }

    // Pin the hold to where the exit starts: the span's end, or earlier when
    // a connected pan borrows the hold's tail. A
    // style with a hold drift pushes in through the hold instead of parking:
    // EASED in and out from the landing to the hold's end (sine.inOut), so it
    // starts and ends still and meets the arrival and the exit without the
    // jolt a constant rate makes at both joints; the exit (a pan or the
    // zoom-out) leaves from where the drift arrived. A span that FOLLOWS
    // the cursor never drifts: its recenters carry the level, and one whose
    // pointer stayed in the safe zone bakes no recenter yet is still a
    // follow camera, so the test is the span's intent, not its events.
    const drift = Math.max(0, style.holdDrift ?? 0)
    const landed = keyframes.at(-1)?.t
    if (
      drift > 0 &&
      z.focusMode !== 'auto' &&
      !(z.followEvents ?? []).length &&
      landed !== undefined &&
      holdEnd > landed
    ) {
      const grow = Math.min(HOLD_DRIFT_MAX, drift * (holdEnd - landed))
      cur = [
        clampZoomLevel(cur[0] * (1 + grow)),
        cur[1],
        cur[2],
        cur[3],
        ...cur.slice(4),
      ]
      push(holdEnd, cur, 'sine.inOut')
    } else {
      push(holdEnd, cur, 'none')
    }

    if (next && pan) {
      // Connected zooms: pan straight to the next state, at the pan's full
      // length (connectedWindow): adjacent spans borrow it from this hold
      // and land up to rampInOverlap into the next. The pan is the NEXT
      // span's arrival, so its transition speed governs.
      const nextValue = [
        clampZoomLevel(next.z.level),
        next.z.cx,
        next.z.cy,
        1,
        ...sc(next.z),
      ]
      push(pan.land, nextValue, panEase)
      chained = true
    } else {
      // Focus FREEZES for the zoom-out (Recordly's rule): the camera pulls
      // back from wherever the follow left it, no parting pan.
      push(
        tOut + style.rampOut * m,
        [1, cur[1], cur[2], 0, ...cur.slice(4)],
        spanEase(z.ease, style.ease),
      )
      chained = false
    }
  }
  return { keyframes: sortKeyframes(keyframes) }
}

/**
 * Where a follow recenter (a SOURCE moment) plays inside one occurrence of
 * its span (output seconds tIn..tEnd): its first occurrence when that lies
 * inside, the way the track always read it; on a cut that replays seconds,
 * else the later occurrence that does.
 */
function followEventOutput(
  segments: Segment[],
  t: number,
  media: string | undefined,
  tIn: number,
  tEnd: number,
): number | null {
  // A recenter is a moment of the span's OWN media. The primary's on a cut
  // with no replay reads as it always did; any other media's (and every
  // moment on a replaying cut) is mapped through that media's pieces only,
  // never the first piece of any media that holds the same second.
  if (sameMedia(media, undefined) && !hasReplay(segments)) {
    const first = sourceToTimeline(segments, t)
    return first
  }
  const outs = momentOutputs(segments, t, media)
  return outs.find((o) => o > tIn && o < tEnd) ?? outs[0] ?? null
}

function sameVec(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6)
}

/**
 * Expand the doc's source-anchored tilt spans into an OUTPUT-time keyframe
 * track of [rx, ry] DEGREES (ON_FRAME converts to radians at the mesh):
 *
 *   flat ──ramp-in──▶ [rx,ry] ──hold──▶ span end ──ramp-out──▶ flat
 *
 * Rest is FLAT: there is no static card pose to return to (decided
 * 2026-08-03 — a lean is a moment on the timeline), which makes this the
 * exact analog of zoom's level-1 rest. Deliberate
 * differences from zoomTrackFromDoc: the pose is SETTLED at
 * span.in (ramp starts TILT_RAMP_IN before, no overlap-into-span), there are
 * no follow events, and ramps are fixed constants rather than the zoom
 * style's. Spans ≤ TILT_CHAIN_GAP apart in output time swing pose-to-pose
 * without flattening between (the connected-zoom rule). Transitions run in
 * output time so they never straddle a cut; keyframe times are strictly
 * increasing (dense spans compress rather than reorder).
 */
export function tiltTrackFromDoc(
  tilt: LoweredTiltSpan[],
  segments: Segment[],
  // Motion overrides from the camera style's tilt personality —
  // absent fields fall back to the TILT_* constants, so a bare call keeps
  // the house motion and a style like 'drift' can slow its leans down.
  motion: {
    rampIn?: number
    rampOut?: number
    chainGap?: number
    pan?: number
    /**
     * The zoom pan's wait and squeeze (`panWait`, `panSqueeze`): with them
     * a swing into a span that carries its cursor's trip (`aim`) waits and
     * lands as the zoom's pan does, so a lean still lands with its zoom.
     * Absent, a swing keeps the timing the spans alone give it.
     */
    wait?: number
    squeeze?: number
  } = {},
  opts: TrackOptions = {},
): KeyframeTrack<number[]> {
  const notBefore = opts.notBefore ?? -Infinity
  const rampInDur = motion.rampIn ?? TILT_RAMP_IN
  const rampOutDur = motion.rampOut ?? TILT_RAMP_OUT
  const chainGap = motion.chainGap ?? TILT_CHAIN_GAP
  const panDur = motion.pan ?? TILT_PAN
  const panEase = TILT_PAN_EASE as NonNullable<Keyframe['ease']>
  const rest = [0, 0]
  const rests = cameraRestsOf(opts.rests, segments)
  const mapped = spansInOutputOrder(tilt, segments)

  const { keyframes, push } = trackEmitter()

  let chained = false
  for (let i = 0; i < mapped.length; i++) {
    const { z, tIn, tOut } = mapped[i]
    const pose = [clampTiltDeg(z.rx), clampTiltDeg(z.ry)]
    // Per-span transition speed — ×1 when absent, float-exact.
    const m = transitionMult(z.transition)

    if (!chained) {
      // A span the entrance covers whole is the entrance's.
      if (tOut <= notBefore + RAMP_FLOOR) continue
      // Rest until the ramp starts; arrive settled exactly at the span start.
      const startWanted = tIn - rampInDur * m
      const start = push(Math.max(startWanted, notBefore), rest, 'none')
      push(
        rampLanding(start, startWanted, rampInDur * m, tOut),
        pose,
        spanEase(z.ease, TILT_EASE),
      )
    }
    const arrived = keyframes.at(-1)?.t ?? tIn

    // Connected tilts swing straight to the next pose, settled by its start
    // and at the swing's full length: a short gap borrows the time from
    // this hold (connectedWindow). The swing is the next span's arrival,
    // so its transition speed governs.
    const next = mapped.at(i + 1)
    const aim = motion.wait === undefined ? undefined : next?.z.aim
    const left =
      next && aim
        ? momentNear(segments, aim.left, next.z.media, next.tIn)
        : null
    const by =
      next && aim?.by !== undefined
        ? momentNear(segments, aim.by, next.z.media, next.tIn)
        : null
    const swing =
      next &&
      next.tIn - tOut <= chainGap &&
      !restsBetween(rests, tOut, next.tIn)
        ? connectedWindow({
            arrived,
            tOut,
            landBy: next.tIn,
            latest: spillLimit(next.tIn, next.tOut),
            dur: panDur * transitionMult(next.z.transition),
            floor: RAMP_FLOOR,
            ...(left !== null && left < next.tOut
              ? {
                  left,
                  wait: motion.wait,
                  min:
                    panDur *
                    transitionMult(next.z.transition) *
                    (motion.squeeze ?? 1),
                  end: next.tOut - RAMP_FLOOR,
                  ...(by !== null && by > left ? { by } : {}),
                }
              : {}),
          })
        : null

    // Pin the hold to where the exit starts.
    push(swing ? swing.start : tOut, pose, 'none')

    if (next && swing) {
      push(
        swing.land,
        [clampTiltDeg(next.z.rx), clampTiltDeg(next.z.ry)],
        panEase,
      )
      chained = true
    } else {
      push(tOut + rampOutDur * m, rest, spanEase(z.ease, TILT_EASE))
      chained = false
    }
  }
  return { keyframes: sortKeyframes(keyframes) }
}

/**
 * The bubble's rest pose as [x, y, size] frame fractions, resolved through the
 * SAME oracle the picking layer uses (camBubbleRect) so the corner math can
 * never fork a third way (draw / pick / lowering). Fractions are resolution-
 * stable at a fixed aspect: the margin (24·s) and diameter (size·H) both
 * scale with s = H/1080, so the fraction depends only on the aspect ratio.
 */
export function camRestPose(cam: CamStyle, W: number, H = 1080): number[] {
  const r = camBubbleRect(cam, W, H)
  return [(r.x + r.size / 2) / W, (r.y + r.size / 2) / H, r.size / H]
}

/**
 * Expand the doc's source-anchored cam pose spans into an OUTPUT-time keyframe
 * track of [x, y, size] frame fractions (the third consumer of the
 * span→track seam):
 *
 *   rest ──ramp-in──▶ [x,y,size] ──hold──▶ span end ──ramp-out──▶ rest
 *
 * Rest is the doc's cam style resolved to fractions (camRestPose) — doc.cam IS
 * the rest pose, exactly as tilt's rest is flat. The pose is SETTLED at
 * span.in (ramp starts CAM_RAMP_IN before): a cam move frames what follows.
 * Spans ≤ CAM_CHAIN_GAP apart in output time morph pose-to-pose without
 * returning to rest (the connected-zoom rule). Absent pose fields inherit the
 * rest pose. Transitions run in output time so they never straddle a cut.
 */
export function camTrackFromDoc(
  cam: CamStyle,
  spans: CamPoseSpan[],
  segments: Segment[],
  W: number,
  H = 1080,
): KeyframeTrack<number[]> {
  const rest = camRestPose(cam, W, H)
  const poseOf = (z: CamPoseSpan): number[] => [
    z.x != null ? Math.min(1, Math.max(0, z.x)) : rest[0],
    z.y != null ? Math.min(1, Math.max(0, z.y)) : rest[1],
    z.size != null ? clampCamSize(z.size) : rest[2],
  ]
  const panEase = CAM_PAN_EASE as NonNullable<Keyframe['ease']>
  const rests = cameraRestWindows(segments)
  const mapped = spansInOutputOrder(spans, segments)

  const { keyframes, push } = trackEmitter()

  let chained = false
  for (let i = 0; i < mapped.length; i++) {
    const { z, tIn, tOut } = mapped[i]
    const pose = poseOf(z)
    // Per-span transition speed — 'instant' is the layout jump-cut.
    const m = transitionMult(z.transition)

    if (!chained) {
      // Rest until the ramp starts; arrive settled exactly at the span start.
      const start = push(tIn - CAM_RAMP_IN * m, rest, 'none')
      push(start + CAM_RAMP_IN * m, pose, spanEase(z.ease, CAM_EASE))
    }

    const arrived = keyframes.at(-1)?.t ?? tIn

    // Connected moves morph straight to the next pose, landing by its start
    // at the morph's full length, a short gap borrowing it from this hold
    // (connectedWindow); 'instant' stays the jump-cut. The next span's
    // arrival, so its transition speed governs.
    const next = mapped.at(i + 1)
    const morph =
      next &&
      next.tIn - tOut <= CAM_CHAIN_GAP &&
      !restsBetween(rests, tOut, next.tIn)
        ? connectedWindow({
            arrived,
            tOut,
            landBy: next.tIn,
            latest: spillLimit(next.tIn, next.tOut),
            dur: CAM_PAN * transitionMult(next.z.transition),
            floor: 0,
          })
        : null

    // Pin the hold to where the exit starts.
    push(morph ? morph.start : tOut, pose, 'none')

    if (next && morph) {
      push(morph.land, poseOf(next.z), panEase)
      chained = true
    } else {
      push(tOut + CAM_RAMP_OUT * m, rest, spanEase(z.ease, CAM_EASE))
      chained = false
    }
  }
  return { keyframes: sortKeyframes(keyframes) }
}

/**
 * Pose fractions → the bubble square, mirroring ON_FRAME's pose branch (the
 * 40px floor and the rounded radius ride s, exactly like the static path).
 */
export function camRectFromPose(
  pose: readonly number[],
  cam: CamStyle,
  W: number,
  H = 1080,
): CamBubbleRect {
  const s = H / 1080
  const size = Math.max(40, pose[2] * H)
  return {
    x: pose[0] * W - size / 2,
    y: pose[1] * H - size / 2,
    size,
    radius: cam.shape === 'rounded' ? (cam.radius ?? 18) * s : size / 2,
  }
}

/**
 * The bubble rect at OUTPUT time t — the time-aware picking oracle.
 * With no motion spans it is exactly camBubbleRect at the doc's design layout;
 * with spans it samples the SAME track the lowering ships, so picking can
 * never drift from the paint (camDraw.test.ts pins both paths). Design space
 * is docCardLayout's (H = 1080, W from the output aspect).
 */
export function camBubbleRectAt(doc: ProjectDoc, t: number): CamBubbleRect {
  const { W, H } = docCardLayout(doc)
  if (!doc.camMotion || !doc.camMotion.length) {
    return camBubbleRect(doc.cam, W, H)
  }
  const track = camTrackFromDoc(
    doc.cam,
    doc.camMotion,
    ratedSegments(doc),
    W,
    H,
  )
  if (!track.keyframes.length) return camBubbleRect(doc.cam, W, H)
  return camRectFromPose(sample(track, t, lerpArray), doc.cam, W, H)
}

/** A resolved pose keyframe: clip-local time + full value vector. */
export interface MotionKey {
  at: number
  value: number[]
  ease?: string
}

/**
 * Bake resolved pose keyframes into a CLIP-LOCAL keyframe track.
 * The base vector holds until the first pose (a leading keyframe at 0 pins
 * it), values interpolate across each gap (ease-into per pose), and the last
 * pose holds to the clip's end (sample clamps). Same emitter, same
 * interpolator, same purity as the zoom/tilt/cam tracks.
 */
export function motionTrack(
  base: readonly number[],
  keys: MotionKey[],
  dur: number,
): KeyframeTrack<number[]> {
  const sorted = keys
    .filter((k) => Number.isFinite(k.at))
    .sort((a, b) => a.at - b.at)
  const first = sorted.at(0)
  if (!first) return { keyframes: [] }
  const { keyframes, push } = trackEmitter()
  if (first.at > 0.001) push(0, [...base], 'none')
  for (const k of sorted) {
    push(
      Math.min(Math.max(0, k.at), dur),
      k.value,
      spanEase(k.ease, MOTION_EASE),
    )
  }
  return { keyframes: sortKeyframes(keyframes) }
}

/** An overlay clip's base vector: [x, y, scale, rotation, opacityMul]. */
export function overlayMotionBase(o: OverlayClip): number[] {
  return [
    o.transform.x,
    o.transform.y,
    o.transform.scale || 1,
    o.transform.rotation || 0,
    1,
  ]
}

function overlayMotionKeys(o: OverlayClip, base: readonly number[]) {
  return (o.motion ?? []).map((p) => ({
    at: p.at,
    ease: p.ease,
    value: [
      p.x ?? base[0],
      p.y ?? base[1],
      p.scale ?? base[2],
      p.rotation ?? base[3],
      p.opacity ?? base[4],
    ],
  }))
}

/**
 * Effective [x, y, scale, rotation, opacityMul] of an overlay clip at
 * CLIP-LOCAL time t — the host-side mirror of ON_FRAME's sampling (the
 * picking layer substitutes it into the clip's transform so hit rects track
 * the animated element). Null = the clip has no motion.
 */
export function overlayMotionPoseAt(
  o: OverlayClip,
  t: number,
): number[] | null {
  if (!o.motion || !o.motion.length) return null
  const base = overlayMotionBase(o)
  const track = motionTrack(
    base,
    overlayMotionKeys(o, base),
    Math.max(OVERLAY_MIN_DURATION, o.duration),
  )
  if (!track.keyframes.length) return null
  return [...sample(track, t, lerpArray)]
}

/** An object clip's base vector: [x, y, z, rx, ry, rz, scale]. */
export function objectMotionBase(o: ObjectClip): number[] {
  const t = o.transform3d
  return [t.x, t.y, t.z, t.rx, t.ry, t.rz, t.scale || OBJECT_DEFAULT_SCALE]
}

function objectMotionKeys(o: ObjectClip, base: readonly number[]) {
  return (o.motion ?? []).map((p) => ({
    at: p.at,
    ease: p.ease,
    value: [
      p.x ?? base[0],
      p.y ?? base[1],
      p.z ?? base[2],
      p.rx ?? base[3],
      p.ry ?? base[4],
      p.rz ?? base[5],
      p.scale ?? base[6],
    ],
  }))
}

/**
 * Effective [x, y, z, rx, ry, rz, scale] of an object clip at CLIP-LOCAL
 * time t (from the span start; 0 when span-less over `clipDur`). Null = the
 * clip has no motion. The 3D mirror of overlayMotionPoseAt.
 */
export function objectMotionPoseAt(
  o: ObjectClip,
  t: number,
  clipDur: number,
): number[] | null {
  if (!o.motion || !o.motion.length) return null
  const base = objectMotionBase(o)
  const track = motionTrack(
    base,
    objectMotionKeys(o, base),
    o.span?.duration ?? clipDur,
  )
  if (!track.keyframes.length) return null
  return [...sample(track, t, lerpArray)]
}

// The paused-frame steps: ONE source, inlined into SETUP (where the frame-prep
// hook runs it) and into ON_FRAME (where syncVid runs it), so a capture
// harness and the paint can never disagree on a target. `stepPaused` asks a
// WebCodecs provider (capture pages) by PTS at decode speed, else seeks the
// element and puts its 'seeked' promise (250ms fallback) on pendingDecodes for
// the export loop to await. `stepBg` is the background loop's step: the same
// provider ask when the loop has one (capture pages), else a seek, COALESCED:
// a scrub moves t every frame and re-assigning currentTime ABORTS the in-flight
// seek — on a remote (assets.vos.so) source that keeps the element mid-seek for
// the whole drag, so no frame ever decodes and the background pops in seconds
// late — so a seek is issued only when none is in flight; the frame after
// 'seeked' fires corrects toward the latest target, so seeks run serially and
// converge on the release point. Both read `ns` from the enclosing scope.
export const FRAME_STEP_SRC = `
  function stepPaused(vid, srcT) {
    if (!vid.paused) vid.pause()
    // A WebCodecs provider (capture pages) services the frame by PTS at
    // decode speed — no element seek, no 250ms settle cap. The element stays
    // paused as the dimension source and fallback.
    var wcp = vid.__vosWc
    if (wcp) {
      var wcT = Math.min(srcT, wcp.duration || srcT)
      if (wcp.req !== wcT) {
        var wdp = wcp.seek(wcT)
        if (ns.pendingDecodes) {
          ns.pendingDecodes.add(wdp)
          wdp.finally(function () { ns.pendingDecodes.delete(wdp) })
        }
      }
      return
    }
    var target = Math.min(srcT, vid.duration || srcT)
    if (vid.readyState >= 1 && Math.abs(vid.currentTime - target) > 0.02) {
      if (ns.pendingDecodes) {
        var dp = new Promise(function (resolve) {
          var done = function () { vid.removeEventListener('seeked', done); resolve() }
          vid.addEventListener('seeked', done)
          setTimeout(done, 250) // fallback so a missed 'seeked' can't hang the export
        })
        ns.pendingDecodes.add(dp)
        dp.finally(function () { ns.pendingDecodes.delete(dp) })
      }
      vid.currentTime = target
    }
  }
  function stepBg(bgEl, bgT) {
    if (!bgEl.paused) bgEl.pause()
    // Capture pages: the loop's frame by PTS from its own provider, like the
    // footage. The loop clock only moves forward between wraps, so the walk
    // stays sequential and a wrap is one re-seek to the keyframe at 0.
    var bwc = bgEl.__vosWc
    if (bwc) {
      var bwT = Math.min(bgT, bwc.duration || bgT)
      if (bwc.req !== bwT) {
        var bwp = bwc.seek(bwT)
        if (ns.pendingDecodes) {
          ns.pendingDecodes.add(bwp)
          bwp.finally(function () { ns.pendingDecodes.delete(bwp) })
        }
      }
      return
    }
    var bgTarget = Math.min(bgT, bgEl.duration || bgT)
    if (bgEl.readyState >= 1 && !bgEl.seeking && Math.abs(bgEl.currentTime - bgTarget) > 0.02) {
      if (ns.pendingDecodes) {
        var bgDp = new Promise(function (resolve) {
          var bgDone = function () { bgEl.removeEventListener('seeked', bgDone); resolve() }
          bgEl.addEventListener('seeked', bgDone)
          setTimeout(bgDone, 250) // fallback so a missed 'seeked' can't hang the export
        })
        ns.pendingDecodes.add(bgDp)
        bgDp.finally(function () { ns.pendingDecodes.delete(bgDp) })
      }
      bgEl.currentTime = bgTarget
    }
  }
  // A GHOST element: a second element on the same bytes, held on ONE frame
  // (a transition's outgoing snapshot), so one recording can be both cards
  // at a boundary. Cached by source. Its readiness rides pendingDecodes,
  // so an export's first paint inside a window waits for it, and a frame
  // asked before it could seek is sought the moment it can.
  function ghostEl(el) {
    var gc = ns.ghostCache || (ns.ghostCache = new Map())
    var src = el.currentSrc || el.src
    var g = gc.get(src)
    if (g) return g
    g = document.createElement('video')
    g.crossOrigin = 'anonymous'
    g.muted = true
    g.playsInline = true
    g.preload = 'auto'
    var gp = new Promise(function (resolve) {
      var fired = false
      var done = function () {
        if (fired) return
        fired = true
        g.removeEventListener('loadeddata', done)
        if (g.__vosWant != null && g.readyState >= 1) {
          var want = g.__vosWant
          g.__vosWant = null
          var seeked = function () { g.removeEventListener('seeked', seeked); resolve() }
          g.addEventListener('seeked', seeked)
          setTimeout(seeked, 250)
          g.currentTime = Math.min(want, g.duration || want)
        } else resolve()
      }
      g.addEventListener('loadeddata', done)
      setTimeout(done, 2000)
    })
    if (ns.pendingDecodes) {
      ns.pendingDecodes.add(gp)
      gp.finally(function () { ns.pendingDecodes.delete(gp) })
    }
    g.src = src
    g.load()
    gc.set(src, g)
    return g
  }
  function stepGhost(g, at) {
    if (g.readyState >= 1) { g.__vosWant = null; stepPaused(g, at); return }
    g.__vosWant = at
  }`

// Load the recording as an HTMLVideoElement (any container/codec the browser plays).
// Warm-swap asset reuse: cache the decoded <video> by src on window.__vos__ so a
// program swap reuses the already-decoded element instead of reloading it — no
// flash. The cached element deliberately survives cleanup (it is not appended to the
// scene/DOM and content has no dispose), so it persists across warm LOADs.
//
// The @vosjs/timeline runtime IIFE is inlined first: it defines
// globalThis.__vosTimeline (sample/mapTime/easings) with EXACTLY the code the host
// evaluates, so keyframes/segments in ctx.data render identically on both sides.
const SETUP = `async (ctx) => {
  ;${timelineRuntimeCode}
  const ns = (window.__vos__ = window.__vos__ || {})
  // Paused/decode machinery (the engine's video-renderer contract). The studio has no element
  // renderers, so set it up here: the player bridge toggles isPaused on play/pause, and the
  // deterministic export loop awaits pendingDecodes via waitForVideosReady before capturing.
  if (ns.isPaused === undefined) ns.isPaused = true
  if (!ns.setGlobalPaused) ns.setGlobalPaused = (p) => { ns.isPaused = p }
  ns.pendingDecodes = ns.pendingDecodes || new Set()
  if (!ns.waitForVideosReady) ns.waitForVideosReady = async () => {
    if (ns.pendingDecodes.size) await Promise.all([...ns.pendingDecodes])
  }
  ${FRAME_STEP_SRC}
  const cache = ns.videoCache || (ns.videoCache = new Map())
  // Server capture pages opt into BLOB-backed elements (data.videoFetchMode,
  // merged in by the render queue — never stored in a doc or config): a
  // detached, paused, network-backed video gets SUSPENDED by Chrome within
  // seconds (readyState drops to 0) and every later seek pays a ranged
  // re-fetch — the background-media rationale, applied to the
  // recording an export chunk seeks a hundred-plus times. Size-capped (a
  // page has a memory budget) and FAIL-OPEN: any fetch trouble degrades to
  // the plain network element, never a dead LOAD.
  const BLOB_FETCH_MAX = 400 * 1024 * 1024
  const BG_BLOB_MAX = 64 * 1024 * 1024
  const toBlobUrl = async (src) => {
    const resp = await fetch(src)
    if (!resp.ok) throw new Error('[studio] blob fetch HTTP ' + resp.status)
    const len = Number(resp.headers.get('content-length') || 0)
    if (len > BLOB_FETCH_MAX) {
      try { if (resp.body) await resp.body.cancel() } catch (e) { void e }
      throw new Error('[studio] blob fetch over size cap')
    }
    const fetched = await resp.blob()
    // Keep the Blob itself: the WebCodecs provider demuxes the SAME
    // bytes (BlobSource) instead of paying a second network read.
    ;(ns.videoBlobs || (ns.videoBlobs = new Map())).set(src, fetched)
    return URL.createObjectURL(fetched)
  }
  // Every element handed out by this SETUP, so two players never share one.
  // A take may name one file as two media (the same shot as a teaser and in
  // full), or as a media and the footage; the by-src cache would hand both
  // ONE element, and ON_FRAME's concat rule, which pauses every media that
  // is not under the playhead, then paused the playing clip every frame under
  // the other name: play/pause churn, the element falling behind the clock,
  // and a drift-guard seek every ~0.3 s that read as a stuck picture jumping
  // forward. A second claim on the same bytes gets its OWN element, kept in
  // the cache under a slot of its own so a warm LOAD reuses it like the first.
  const claimed = new Set()
  const load = async (src, muted) => {
    let key = src
    let v = cache.get(key)
    for (let n = 2; v && claimed.has(v); n++) {
      key = src + '#' + n
      v = cache.get(key)
    }
    // Whether this media carries sound that should be heard is the
    // document's fact, told to the player's follower: an element with none
    // may rest while a decoder supplies its picture.
    if (v) { v.__vosSilent = !!muted; claimed.add(v); return v }
    let url = src
    if (ctx.data.videoFetchMode === 'blob') {
      try { url = await toBlobUrl(src) }
      catch (e) { console.warn('[studio] blob fetch failed, using network src', e) }
    }
    v = document.createElement('video')
    v.src = url
    v.crossOrigin = 'anonymous'
    v.muted = muted
    v.__vosSilent = !!muted
    v.playsInline = true
    v.preload = 'auto'
    await new Promise((res, rej) => {
      v.oncanplay = () => res()
      // The MediaError rides along: code 4 is an unreadable/unsupported source
      // (a dead blob URL, a 404), code 3 a decode failure, code 2 a network
      // stall. A bare "failed to load" gave the fleet log nothing to act on.
      v.onerror = () => rej(new Error('[studio] video failed to load' + (v.error ? ' (' + v.error.code + (v.error.message ? ': ' + v.error.message : '') + ')' : '')))
      v.load()
    })
    cache.set(key, v)
    claimed.add(v)
    return v
  }
  // Shots: the "video" is a still image — drawImage accepts it directly and the
  // whole compositor (frame, browser bar, zoom) applies unchanged.
  const loadImage = (src) => {
    const hit = cache.get(src)
    if (hit) return Promise.resolve(hit)
    return new Promise((res, rej) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => { cache.set(src, img); res(img) }
      img.onerror = () => rej(new Error('[studio] image failed to load'))
      img.src = src
    })
  }
  // Capture pages only: a WebCodecs sequential frame provider for the
  // screen recording. Element seeks cost up to 250ms/frame under the settle
  // cap and currentTime is audio-clock-backed (not frame-accurate by spec);
  // sink-driven sequential decode delivers frames at decode speed and BY
  // PTS. The pull queue feeds canvasesAtTimestamps so the capture walk's
  // monotonic timestamps keep mediabunny's decode-each-packet-once fast
  // path. FAIL-OPEN at every step: a null provider leaves the element path
  // exactly as it was; preview/scrub never sets the flag.
  const makeWcProvider = async (src) => {
    if (!window.VideoDecoder) return null
    // The page says where mediabunny loads from (the engine template's
    // window.__vos__.modules, a mirror or esm.sh); esm.sh when it says nothing.
    const MB = await import((window.__vos__ && window.__vos__.modules && window.__vos__.modules.mediabunny) || 'https://esm.sh/mediabunny@1.55.7?target=es2022')
    const wcBlob = ns.videoBlobs && ns.videoBlobs.get(src)
    const input = new MB.Input({
      formats: MB.ALL_FORMATS,
      source: wcBlob ? new MB.BlobSource(wcBlob) : new MB.UrlSource(src),
    })
    try {
      const track = await input.getPrimaryVideoTrack()
      if (!track || !(await track.canDecode())) { input.dispose(); return null }
      // VideoSampleSink, NOT CanvasSink — CanvasSink converts EVERY
      // decoded source frame to a canvas, and that per-source-frame paint
      // lost 41% on the SwiftShader fleet (job 4f1e99ab), multiplied by
      // rate-N spans (N source frames decoded per output frame). Samples
      // skipped in rated spans now CLOSE unconverted; only the DISPLAYED
      // frame draws, straight into the card via sample.draw (crop-capable).
      //
      // Sequential walk: drive samples() (pre-decoding, each packet decoded
      // once) and advance to the frame CONTAINING each requested timestamp.
      // NOT samplesAtTimestamps — its pipeline prefetches the timestamp
      // iterable ahead of yielding frames, which deadlocks a demand-driven
      // feed. The iterator starts AT THE FIRST REQUESTED TIMESTAMP and
      // RE-SEEKS on any jump beyond WC_JUMP — samples(t) begins at the
      // preceding keyframe, which is chunk cold-seek semantics; starting at
      // 0 and grinding forward decoded the whole source prefix before a
      // mid-timeline chunk's first frame (job 639dd24c: startup grew
      // linearly with chunk index).
      const sink = new MB.VideoSampleSink(track)
      const WC_JUMP = 3
      let iter = null
      let cur = null
      const wcClose = (s) => { if (s) { try { s.close() } catch (e) { void e } } }
      const advanceTo = async (t) => {
        if (
          !iter ||
          (cur && t < cur.timestamp) ||
          (cur && t > cur.timestamp + cur.duration + WC_JUMP)
        ) {
          // Dispose the old walk so its in-flight pre-decoded samples close
          // (an abandoned iterator leaks VideoSamples — pool stall risk).
          if (iter && iter.return) { try { void iter.return() } catch (e) { void e } }
          wcClose(cur)
          iter = sink.samples(t)
          cur = null
        }
        for (;;) {
          if (cur && cur.timestamp + cur.duration > t) return
          const nx = await iter.next()
          if (nx.done || !nx.value) return
          wcClose(cur) // skipped (rated spans) or superseded — never converted
          cur = nx.value
        }
      }
      let chain = Promise.resolve()
      const provider = {
        req: -1,
        width: track.displayWidth,
        height: track.displayHeight,
        duration: await input.computeDuration(),
        seek(t) {
          provider.req = t
          chain = chain
            .then(() => advanceTo(t))
            .catch((e) => { console.warn('[studio] webcodecs frame failed', e) })
          return chain
        },
        // Draw the CURRENT frame into the card. Returns false (element path
        // draws instead) until the first seek resolves or after any failure.
        draw(c2, crp2, dx2, dy2, dw2, dh2) {
          if (!cur) return false
          if (crp2) cur.draw(c2, crp2.x, crp2.y, crp2.w, crp2.h, dx2, dy2, dw2, dh2)
          else cur.draw(c2, dx2, dy2, dw2, dh2)
          return true
        },
      }
      return provider
    } catch (e) {
      input.dispose()
      throw e
    }
  }
  // Mic recordings carry audio → unmute the screen video so it plays back during native
  // playback. (Export pulls audio from the source blob separately; the seek path is silent.)
  const video = ctx.data.isImage
    ? await loadImage(ctx.data.videoSrc)
    : await load(ctx.data.videoSrc, !ctx.data.hasAudio)
  if (!ctx.data.isImage && ctx.data.videoDecodeMode === 'webcodecs') {
    try {
      const wcProvider = await makeWcProvider(ctx.data.videoSrc)
      // The provider's canvases must be drop-in for the element at the draw
      // sites (crop rects are capture-pixel space) — dimension mismatch
      // (rotation metadata, anamorphic) keeps the element path.
      if (
        wcProvider &&
        (!video.videoWidth ||
          (wcProvider.width === video.videoWidth &&
            wcProvider.height === video.videoHeight))
      ) {
        video.__vosWc = wcProvider
      } else if (wcProvider) {
        console.warn('[studio] webcodecs dims mismatch — element path keeps the frame')
      }
    } catch (e) {
      console.warn('[studio] webcodecs provider unavailable, seeks stay html5', e)
    }
  }
  // The webcam is a separate recording (video-only) drawn as an editable bubble overlay.
  const cam = ctx.data.camSrc ? await load(ctx.data.camSrc, true) : null
  // The mic is a separate AUDIO sidecar (AT split): an off-DOM element driven by
  // the same sync as the screen video (source-anchored, so element time == the
  // video's). Unmuted — syncVid's autoplay net re-mutes on policy rejection.
  const mic = ctx.data.micSrc ? await load(ctx.data.micSrc, false) : null
  // A media whose file cannot be read NEVER borrows another clip's picture.
  // Its own card stands in, empty, and says so (an editor's "media offline"
  // frame): a still the compositor draws like any shot, so the film keeps
  // its timing and the gap is plain to see, live and in a render. The size
  // is the media's own recorded space, so its crop, zooms and card geometry
  // land where they would have.
  const offlineCard = (m) => {
    const sp = m.cursorSpace || {}
    const w = Math.max(16, Math.round(sp.w || 1920))
    const h = Math.max(9, Math.round(sp.h || 1080))
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    // The draw site reads a video's size; a canvas answers the same way.
    cv.videoWidth = w
    cv.videoHeight = h
    cv.__vosMissing = true
    try {
      const g = cv.getContext('2d')
      g.fillStyle = '#1b1a19'
      g.fillRect(0, 0, w, h)
      // Inside the crop when there is one: the words must be in the frame.
      const cr = m.crop || { x: 0, y: 0, w: w, h: h }
      g.fillStyle = 'rgba(255, 255, 255, 0.62)'
      g.font = '500 ' + Math.max(12, Math.round(cr.h * 0.036)) + 'px Lexend, system-ui, -apple-system, "Segoe UI", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText("This clip's footage did not load", cr.x + cr.w / 2, cr.y + cr.h / 2)
    } catch (e) { void e }
    return cv
  }
  // The take's OTHER media (concat): one element each, decoded the way the
  // primary is; ON_FRAME drives the one under the playhead and pauses the
  // rest. Absent = one media, byte-identical. What failed to load is named
  // at window.__vos__.mediaErrors[id] (the reason, in words) for a host.
  const mediaEls = {}
  if (ns.mediaErrors) ns.mediaErrors = {}
  for (const m of ctx.data.media || []) {
    try {
      const el = m.isImage ? await loadImage(m.src) : await load(m.src, !m.hasAudio)
      if (!m.isImage && ctx.data.videoDecodeMode === 'webcodecs') {
        try {
          const wp = await makeWcProvider(m.src)
          if (wp && (!el.videoWidth || (wp.width === el.videoWidth && wp.height === el.videoHeight))) el.__vosWc = wp
        } catch (e) {
          console.warn('[studio] webcodecs provider unavailable for a media, seeks stay html5', e)
        }
      }
      mediaEls[m.id] = el
    } catch (e) {
      ;(ns.mediaErrors || (ns.mediaErrors = {}))[m.id] = String((e && e.message) || e)
      console.error('[studio] media ' + m.id + ' failed to load; its card shows it offline', e)
      try { mediaEls[m.id] = offlineCard(m) } catch (e2) { void e2 }
    }
  }
  // Background media (frame.backgroundMedia): warm-load so the first paint is
  // complete. FAIL-OPEN — a bad key degrades to the CSS fill underneath, never
  // a dead LOAD (unlike the recording, which is the comp's reason to exist).
  const bgm = ctx.data.frame && ctx.data.frame.backgroundMedia
  if (bgm && bgm.key) {
    try {
      if (bgm.kind === 'image') await loadImage(bgm.key)
      else {
        const bgV = await load(bgm.key, true)
        bgV.loop = true
        // Capture pages: the loop gets its own provider. An element seek
        // decodes from the previous keyframe on EVERY frame (a baked loop
        // has one every few seconds), and the capture waits for it; the
        // sequential walk decodes each packet once. The whole loop is read
        // into a Blob first when it is small enough (one request instead
        // of ranged reads against a CDN). FAIL-OPEN to the element at
        // every step, like the footage.
        if (ctx.data.videoDecodeMode === 'webcodecs' && !bgV.__vosWc) {
          try {
            if (!(ns.videoBlobs && ns.videoBlobs.get(bgm.key)) && bgm.key.indexOf('blob:') !== 0 && bgm.key.indexOf('data:') !== 0) {
              try {
                const bgResp = await fetch(bgm.key)
                const bgLen = Number(bgResp.headers.get('content-length') || 0)
                if (bgResp.ok && bgLen <= BG_BLOB_MAX) {
                  ;(ns.videoBlobs || (ns.videoBlobs = new Map())).set(bgm.key, await bgResp.blob())
                } else {
                  try { if (bgResp.body) await bgResp.body.cancel() } catch (e) { void e }
                }
              } catch (e) { void e }
            }
            const bgWc = await makeWcProvider(bgm.key)
            if (bgWc && (!bgV.videoWidth || (bgWc.width === bgV.videoWidth && bgWc.height === bgV.videoHeight))) bgV.__vosWc = bgWc
          } catch (e) {
            console.warn('[studio] webcodecs provider unavailable for the background, seeks stay html5', e)
          }
        }
      }
    } catch (e) { console.warn('[studio] background media failed to load', e) }
  }
  // Which path decodes what, for a host's telemetry: 'provider' is the
  // sequential WebCodecs walk, 'element' an HTMLVideoElement seek per frame.
  ns.studioDecode = {
    recording: ctx.data.isImage ? 'none' : video.__vosWc ? 'provider' : 'element',
    backdrop: (function () {
      if (!bgm || !bgm.key || bgm.kind === 'image') return 'none'
      const bgHit = cache.get(bgm.key)
      return bgHit && bgHit.__vosWc ? 'provider' : 'element'
    })(),
  }
  // Frame prep: a capture harness calls every ns.framePrep hook right after
  // seeking the timeline and before the first paint, then awaits
  // waitForVideosReady. The footage for the frame is requested HERE, so the
  // paint that follows draws the right frame the first time. Without the
  // hook the request could only be issued from inside ON_FRAME (the only
  // place that knew the source time), so every take frame painted twice:
  // once with the previous footage, then again after the decode. The steps
  // are the SAME functions ON_FRAME's syncVid runs (one source, inlined in
  // both scopes), so the paint finds its target already met and registers
  // nothing. Keyed by program so a warm LOAD re-registers instead of
  // chaining; playback never calls it; a harness without it keeps the
  // two-phase loop and stays correct.
  ns.framePrep = ns.framePrep || new Map()
  ns.framePrep.set('studio.card', (t) => {
    if (ns.isPaused === false) return
    const d = ctx.data
    const TL = globalThis.__vosTimeline
    const srcT = TL.mapTime(d.segments || [], t)
    // The media under the playhead (concat): step its element; the
    // primary's sidecars belong to the primary's moments only.
    let am = ''
    {
      let acc = 0
      const sg = d.segments || []
      for (let i = 0; i < sg.length; i++) {
        const s0 = sg[i]
        const ln = Math.max(0, s0.out - s0.in) / (s0.rate || 1)
        if (t < acc + ln || i === sg.length - 1) { am = s0.media || ''; break }
        acc += ln
      }
    }
    const amEl = am ? mediaEls[am] : null
    if (amEl) {
      if (amEl.play) stepPaused(amEl, srcT)
    } else {
      if (video.play) stepPaused(video, srcT)
      if (cam) stepPaused(cam, srcT)
      if (mic) stepPaused(mic, srcT)
    }
    // A boundary's outgoing snapshot: the ghost element on the clip's last
    // frame, stepped like the footage, and warmed a second ahead.
    const trs = d.transitions || []
    for (let i = 0; i < trs.length; i++) {
      const tr = trs[i]
      if (!tr.out || t < tr.t - 1 || t >= tr.t + tr.d) continue
      const live = tr.out.media ? mediaEls[tr.out.media] : video
      if (live && live.play) stepGhost(ghostEl(live), tr.out.at)
    }
    const bg2 = d.frame && d.frame.backgroundMedia
    if (bg2 && bg2.key && bg2.kind !== 'image') {
      const bgEl2 = cache.get(bg2.key)
      if (bgEl2 && bgEl2.play) {
        const bgDur2 = bg2.duration || bgEl2.duration || 0
        stepBg(bgEl2, bgDur2 > 0 ? t % bgDur2 : 0)
      }
    }
  })
  return { video: video, cam: cam, mic: mic, media: mediaEls }
}`

// Compositor v2 — a three-layer mesh stack under ONE perspective camera.
// Each layer is a plane
// perpendicular to the camera axis, centered on it, sized to exactly FILL the
// frustum at its depth (stage.ts planeSizeAtDepth), so it projects to the whole
// viewport regardless of depth:
//
//   overlay quad (z ${OVERLAY_Z})   screen-space   cam bubble + overlays
//   card mesh    (z ${CARD_Z})   world-space    the card painting — TILTS
//   background   (z ${BACKGROUND_Z})   screen-space   CSS fill + vos loop
//
// Painter's order is renderOrder (0/1/2) with depthTest off, so depth is free —
// the card's tilt never z-fights. At tilt = 0 the card plane fills the viewport
// exactly like the pre-v2 ortho quad ⇒ pixel-identical. LinearFilter/no-mipmaps
// matches the old quad (1:1 texel↔pixel at tilt 0); mipmaps + anisotropy switch
// on only when the card tilts (ON_FRAME), where minification would shimmer.
const CREATE_CONTENT = `(ctx, setupData) => {
  const THREE = ctx.THREE
  const gl = ctx.renderer && ctx.renderer.domElement
  const res = ctx.resolution
  const W0 = Math.max(2, Math.floor((gl && gl.width) || res.drawingBufferWidth || res.width || 1280))
  const H0 = Math.max(2, Math.floor((gl && gl.height) || res.drawingBufferHeight || res.height || 720))
  const aspect = W0 / H0
  // Own the perspective camera's aspect (ON_FRAME keeps it in sync on resize),
  // so the frustum-filling planes never distort regardless of what the engine
  // initialised. Camera sits at the origin looking down −z; the planes are in
  // front at negative z.
  const cam = ctx.camera
  if (cam && cam.isPerspectiveCamera) { cam.aspect = aspect; cam.updateProjectionMatrix() }
  const planeH = (z) => 2 * Math.abs(z) * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
  const makeLayer = (z, order) => {
    const canvas = document.createElement('canvas')
    canvas.width = W0
    canvas.height = H0
    const c2d = canvas.getContext('2d')
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false
    const h = planeH(z)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(h * aspect, h),
      // transparent so each layer alpha-composites over the one behind (the card
      // padding, the overlay's blank area). depthTest off + renderOrder = the
      // painter's order that keeps a tilted card a single coherent layer.
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false })
    )
    mesh.position.set(0, 0, z)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    ctx.scene.add(mesh)
    return { canvas: canvas, c2d: c2d, texture: texture, mesh: mesh }
  }
  const bg = makeLayer(${BACKGROUND_Z}, 0)
  const card = makeLayer(${CARD_Z}, 1)
  const ov = makeLayer(${OVERLAY_Z}, 2)
  return {
    objects: [bg.mesh, card.mesh, ov.mesh],
    refs: {
      bg: bg, card: card, ov: ov,
      // flat aliases = the card layer, so stub-context tests (which build only
      // { c2d, canvas, texture }) drive the card and let bg/overlay fall back.
      canvas: card.canvas, c2d: card.c2d, texture: card.texture,
      video: setupData.video, cam: setupData.cam, mic: setupData.mic,
      media: setupData.media,
    },
  }
}`

// Pure duration carrier (the interpreter pattern): the timeline exists only to
// define duration and drive ctx.time — per-frame state derives from
// ctx.time + ctx.data in onFrame. Duration comes from ctx.data so trims are
// data edits; vosCarrier opts into the engine's setDuration (T2.5) capability.
const CREATE_TIMELINE = `(ctx, content, duration) => {
  const tl = ctx.gsap.timeline()
  tl.to({}, { duration: (ctx.data && ctx.data.duration) || duration || 1, ease: 'none' })
  tl.data = { vosCarrier: true }
  return tl
}`

/**
 * The shutter a take's motion blur is switched on with, in seconds: a full
 * frame at 60 fps and half a frame (a film shutter) at 30. `doc.motionBlur`
 * holds this number; the amount is the product's, so a host offers a switch
 * and writes this.
 */
export const MOTION_BLUR_SHUTTER = 1 / 60
/** The longest shutter the frame program will paint, in seconds. */
export const MOTION_BLUR_MAX_SHUTTER = 1 / 24
// A smear is copies of the picture MOTION_BLUR_STEP pixels apart at the point
// of the frame that travels furthest (wider and thin text shows a comb of its
// copies), up to MOTION_BLUR_TAPS of them. The card's resample doubles its
// copies a pass, so the count is a power of two.
const MOTION_BLUR_STEP = 1.5
const MOTION_BLUR_TAPS = 128

/** The shutter a document asks for, in seconds: 0 when it asks for none. */
export function motionBlurShutter(doc: { motionBlur?: unknown }): number {
  const s = doc.motionBlur
  if (typeof s !== 'number' || !(s > 0)) return 0
  return Math.min(s, MOTION_BLUR_MAX_SHUTTER)
}

// The compositor. Deterministic: a pure function of ctx.time + ctx.data.
const ON_FRAME = `(ctx, content, dt) => {
  var r = content.refs
  // Three layers (compositor v2). Stub-context tests build only the flat
  // { c2d, canvas, texture } — those fall back to the card layer, so bg/overlay
  // draw to the SAME c2d and the merged call log stays in draw order.
  var card = r.card || r, bg = r.bg || r, ov = r.ov || r
  var c = card.c2d, cv = card.canvas, video = r.video
  if (!c || !video) return
  var bgC = bg.c2d || c, ovC = ov.c2d || c
  var res = ctx.resolution
  // Track the LIVE renderer canvas size (resize-aware); ctx.resolution is stale.
  var gl = ctx.renderer && ctx.renderer.domElement
  var W = Math.max(2, Math.floor((gl && gl.width) || res.drawingBufferWidth || res.width || cv.width))
  var H = Math.max(2, Math.floor((gl && gl.height) || res.drawingBufferHeight || res.height || cv.height))
  // Resizing a backing canvas requires disposing its CanvasTexture (THREE keeps
  // the GPU texture allocated at the original dims and re-uploads the new canvas
  // against stale dims → stretch/duplicate; dispose() forces a full realloc) and
  // rebuilding each frustum-filling plane at the new aspect + syncing the camera.
  // Card OVERSCAN: the card's pose (the tilt track, the card-pose track)
  // lets the frame see MORE plane than the frame is wide on a receding
  // side, and the card's content (zoomed footage, a bled card, the shadow)
  // runs past the frame, so a plane that ends at the frame edge shows its
  // texture's edge, and the backdrop through it, as soon as it leans. The
  // card layer's canvas and plane therefore grow about the frame's centre
  // by the extent the two tracks can reach at the LIVE aspect: each frame
  // corner's viewing ray meets the posed plane and reads back in plane
  // units; the extremes of both tracks (largest lean per axis, smallest
  // scale, largest rise, every sign) bound every interpolated frame. This
  // is the twin of stage.ts cardVisibleExtent/cardOverscanFor (pinned by
  // stage.test.ts + cardTilt.test.ts; change them together). A card that
  // never moves, and the flat stub (no card layer), stay at 1: byte- and
  // pixel-identical. The factor is quantised up in steps so a scrubbed
  // pose grows the canvas a few times, not per tick.
  var d = ctx.data || {}
  var okx = 1, oky = 1
  if (r.card) {
    var okT = d.tiltTrack, okP = d.cardPoseTrack, okKf, oki, okv
    var okRx = 0, okRy = 0, okSc = 1, okDy = 0
    okKf = okT && okT.keyframes || []
    for (oki = 0; oki < okKf.length; oki++) { okv = okKf[oki].value || []; okRx = Math.max(okRx, Math.abs(okv[0] || 0)); okRy = Math.max(okRy, Math.abs(okv[1] || 0)) }
    okKf = okP && okP.keyframes || []
    for (oki = 0; oki < okKf.length; oki++) { okv = okKf[oki].value || []; okSc = Math.min(okSc, okv[0] == null ? 1 : okv[0]); okDy = Math.max(okDy, Math.abs(okv[1] || 0)) }
    if (okRx || okRy || okSc < 1 || okDy) {
      var okD = ${Math.abs(CARD_Z)}, okMax = ${CARD_OVERSCAN_MAX}, okStep = ${CARD_OVERSCAN_STEP}
      var okHh = okD * Math.tan(${CARD_FOV} * Math.PI / 180 / 2), okHw = okHh * W / H
      // [max |x|, max |y|] of the frame corners on the posed plane, in
      // half-plane units (R = Rx · Ry, three.js Euler XYZ with rz = 0).
      var okE = function (rxd, ryd, sc, dy) {
        var rx = rxd * Math.PI / 180, ry = ryd * Math.PI / 180
        var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry)
        var scl = Math.max(0.05, sc), py = dy * 2 * okHh
        var n0 = sy, n1 = -sx * cy, n2 = cx * cy
        var nPos = n1 * py - n2 * okD
        var ex = 0, ey = 0
        for (var kx = -1; kx <= 1; kx += 2) for (var ky = -1; ky <= 1; ky += 2) {
          var d0 = kx * okHw, d1 = ky * okHh, d2 = -okD
          var nd = n0 * d0 + n1 * d1 + n2 * d2
          var lam = nd === 0 ? -1 : nPos / nd
          if (!(lam > 0)) { ex = okMax; ey = okMax; continue }
          var q0 = lam * d0, q1 = lam * d1 - py, q2 = lam * d2 + okD
          ex = Math.max(ex, Math.abs((cy * q0 + sx * sy * q1 - cx * sy * q2) / scl / okHw))
          ey = Math.max(ey, Math.abs((cx * q1 + sx * q2) / scl / okHh))
        }
        return [Math.min(okMax, ex), Math.min(okMax, ey)]
      }
      for (var okA = -1; okA <= 1; okA += 2) for (var okB = -1; okB <= 1; okB += 2) for (var okC = -1; okC <= 1; okC += 2) {
        var okR = okE(okA * okRx, okB * okRy, okSc, okC * okDy)
        okx = Math.max(okx, okR[0]); oky = Math.max(oky, okR[1])
      }
      var okQ = function (k) { if (!(k > 1)) return 1; var q = Math.ceil(Math.round((k + okStep / 10) * 1000) / (okStep * 1000)) * okStep; return Math.min(okMax, Math.round(q * 1000) / 1000) }
      okx = okQ(okx); oky = okQ(oky)
    }
  }
  // The canvas grows by an EVEN number of pixels on each axis so the frame
  // region sits on whole pixels inside it (a half-pixel base translation
  // would resample every draw).
  var cW = W + 2 * Math.round(W * (okx - 1) / 2), cH = H + 2 * Math.round(H * (oky - 1) / 2)
  if (cv.width !== cW || cv.height !== cH) {
    var THREE = ctx.THREE
    var aspect = W / H
    var cm = ctx.camera
    if (cm && cm.isPerspectiveCamera) { cm.aspect = aspect; cm.updateProjectionMatrix() }
    // Each layer's canvas size and its plane's per-axis growth; the card's
    // plane grows by exactly its canvas's ratio, so a texel stays a pixel.
    var lyr = [[bg, ${BACKGROUND_Z}, W, H], [card, ${CARD_Z}, cW, cH], [ov, ${OVERLAY_Z}, W, H]]
    for (var Li = 0; Li < lyr.length; Li++) {
      var Ly = lyr[Li][0], Lz = lyr[Li][1], Lw = lyr[Li][2], Lhp = lyr[Li][3]
      if (Ly.canvas) { Ly.canvas.width = Lw; Ly.canvas.height = Lhp }
      if (Ly.texture && Ly.texture.dispose) Ly.texture.dispose()
      if (Ly.mesh && THREE) {
        if (Ly.mesh.geometry && Ly.mesh.geometry.dispose) Ly.mesh.geometry.dispose()
        var Lh = 2 * Math.abs(Lz) * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
        Ly.mesh.geometry = new THREE.PlaneGeometry(Lh * aspect * (Lw / W), Lh * (Lhp / H))
      }
    }
  }
  var frame = d.frame || {}
  var TL = globalThis.__vosTimeline
  // Output-timeline seconds (engine-fed master clock) → source seconds on screen.
  var t = ctx.time || 0
  var srcT = TL.mapTime(d.segments || [], t)
  // The media under the playhead (concat): its element, crop, cursor and
  // space stand in for the primary's below, and every other media's
  // element rests. An absent media list is the primary alone.
  var amId = ''
  { var amAcc = 0, amSg = d.segments || []
    for (var amI = 0; amI < amSg.length; amI++) {
      var amS = amSg[amI], amLn = Math.max(0, amS.out - amS.in) / (amS.rate || 1)
      if (t < amAcc + amLn || amI === amSg.length - 1) { amId = amS.media || ''; break }
      amAcc += amLn
    } }
  var actM = null
  if (amId && d.media) for (var amJ = 0; amJ < d.media.length; amJ++) if (d.media[amJ].id === amId) actM = d.media[amJ]
  if (actM && r.media && r.media[amId]) video = r.media[amId]
  else amId = ''
  // The card under the playhead: another media's own card fields over the
  // take's frame (resolved at lowering), the take's frame for the primary.
  var cfr = amId && actM && actM.frame ? actM.frame : frame
  if (r.media) for (var amK in r.media) { var amE = r.media[amK]; if (amK !== amId && amE && amE !== video && amE.pause && amE.paused === false) amE.pause() }
  if (amId) {
    if (r.video && r.video.pause && r.video.paused === false) r.video.pause()
    if (r.cam && r.cam.pause && r.cam.paused === false) r.cam.pause()
    if (r.mic && r.mic.pause && r.mic.paused === false) r.mic.pause()
  }
  var s = H / 1080 // scale design-px controls to comp px

  // Play natively while playing (smooth); seek precisely otherwise (paused, scrubbing,
  // export). isPaused is the source of truth (bridge toggles it; export forces it true);
  // playing => let the video advance, else step to the exact frame. During a seek we
  // register a decode promise so the deterministic export loop can await the exact frame.
  var ns = window.__vos__ || {}
  var playing = ns.isPaused === false
  // Speed spans: the rate of the segment under the playhead. Natural playback
  // mirrors the remap with playbackRate (clamped to the browser's supported
  // range); the paused/seek path needs nothing — mapTime already lands srcT.
  var srcRate = TL.rateAt ? TL.rateAt(d.segments || [], t) : 1
  var playRate = Math.min(16, Math.max(0.0625, srcRate))
  // Where the FOOTAGE ends in output seconds. The output may outlast it
  // (clips placed after the footage), and a hold is a freeze piece whose
  // rate is tiny: in both the element must stay PAUSED on its frame. An
  // ended element's play() rewinds it to zero and the drift guard then
  // seeks it back, which reads as frames jumping back and forth; a hold
  // crawling at the clamped 1/16 speed toward that same end was the same
  // bug in slow motion.
  var footEnd = TL.totalDuration ? TL.totalDuration(d.segments || []) : Infinity
  var frozen = srcRate < 0.01 || t >= footEnd - 1e-3
  // Drive a <video> to the on-screen SOURCE moment: play natively while playing (drift
  // correction covers cut-boundary jumps), else step to the exact frame (registering a
  // decode promise so the deterministic export awaits it). Shared by the screen video
  // and the webcam so both stay frame-accurate and in sync.
  ${FRAME_STEP_SRC}
  // Stepping the footage WHILE IT PLAYS (the paused step is FRAME_STEP_SRC).
  // Three rules, each closing a way the picture stopped:
  //  - ONE seek in flight. Assigning currentTime aborts the seek before it,
  //    so a step on every frame is a seek that never lands: nothing decodes
  //    and the card holds its last picture while the clock runs on. Only a
  //    CUT (another piece under the playhead) re-aims a seek still in flight.
  //  - A step is aimed where the playhead WILL be when it lands, by the
  //    element's own MEASURED seek time (never a guess: the first step is
  //    aimed at now), and never onto the piece's last frames (an ended
  //    element rewinds). Aimed at now, it lands a whole seek late, and N
  //    times that inside an N× span.
  //  - A landing is checked once and re-aimed once with what it measured,
  //    and only when it missed by more than half the leash; after that only
  //    the leash steps the element. A landing costs two seeks at most and
  //    can never loop. The lead is the measured cost and the leash is never
  //    under it, so a wrong latency can never itself be what steps the
  //    element next.
  // sv-prefixed (one var scope).
  var svNow = performance.now(), svPiece = amI, svPieceOut = amS ? amS.out : Infinity
  // THE PLAYER'S FOLLOWER, when the document has one (window.__vos__.media,
  // @vosjs/core's mediaFollower): the same rule, the player's current copy
  // of it, and it carries the player's speed. The code below it is this
  // program's own copy, which plays it right in a player that has none (an
  // older CLI, a standalone page made earlier) and never changes after a save.
  var svMedia = ns.media && typeof ns.media.follow === 'function' ? ns.media : null
  // THE PICTURE may be a decoder's, where the player has one and its host
  // switched it on (media.draw): above 1×, and over a hand-back. The card
  // asks it before drawing the element, which stays the picture at 1×, for
  // all sound, and wherever the decoder does not serve.
  var svDraw = svMedia && typeof svMedia.draw === 'function' ? svMedia : null
  // A fast piece somewhere in the document: the player may open the file
  // ahead of it.
  var svWarm = false
  if (svDraw) for (var svI = 0, svSg = d.segments || []; svI < svSg.length; svI++) if ((svSg[svI].rate || 1) > 1.001) { svWarm = true; break }
  // The piece after this one, when the same media plays it: where it
  // starts, its rate, and how far off it is on the output clock.
  var svNext = null
  if (svDraw && amS && amI + 1 < amSg.length && (amSg[amI + 1].media || '') === (amS.media || '')) {
    svNext = { at: amSg[amI + 1].in, rate: amSg[amI + 1].rate || 1, in: amAcc + amLn - t }
  }
  function svOf(vid) {
    var sv = vid.__vosSv
    if (!sv) {
      // lat < 0: no seek measured yet, so the first step is aimed at now.
      sv = vid.__vosSv = { lat: -1, at: 0, to: 0, piece: -1, landed: 0, fix: 0 }
      if (vid.addEventListener) vid.addEventListener('seeked', function () {
        if (!sv.at) return
        var took = Math.min(2, (performance.now() - sv.at) / 1000)
        sv.lat = sv.lat < 0 ? took : sv.lat * 0.3 + took * 0.7
        sv.at = 0
        sv.landed = 1
      })
    }
    return sv
  }
  // What one seek costs on this element, in seconds of the output clock (0
  // until one has been measured): 60ms in Chrome, most of a second in
  // Safari on footage with sound.
  function svCost(vid) {
    return Math.max(0, Math.min(svOf(vid).lat, 2))
  }
  // How far the element may be from the playhead, in SOURCE seconds, before
  // it is stepped. It is output time for a sped-up piece: what a viewer sees
  // late is output seconds, and an N× span moves N source seconds through
  // each of them. An element with sound runs its clock a device latency
  // behind (about 0.1s of wall time, so N × 0.1 source seconds), and a
  // decoder that cannot hold N× falls behind without end; a leash of fixed
  // source seconds under that is never met, and every miss was a seek. Slow
  // motion and 1× keep theirs. And it is never under what a seek COSTS here:
  // a step that takes longer than the error it removes lands late by more
  // than it fixed and calls the next one, which in Safari was footage with
  // sound never settling at plain 1×.
  function svAllow(vid) {
    return Math.max(srcRate > 1 ? 0.3 * srcRate : srcRate < 1 ? 0.12 : 0.3, svCost(vid) * srcRate)
  }
  function svStep(vid, fix) {
    var sv = svOf(vid)
    var to = Math.min(srcT + srcRate * svCost(vid), Math.max(srcT, svPieceOut - 0.05))
    sv.at = svNow; sv.to = to; sv.piece = svPiece; sv.fix = fix ? 1 : 0; sv.landed = 0
    vid.currentTime = to
  }
  // 0 = leave it, 1 = step it, 2 = step it as the one re-aim of a landing.
  function svDue(vid, tol) {
    var sv = svOf(vid)
    if (vid.seeking) return sv.at !== 0 && sv.piece !== svPiece && Math.abs(sv.to - srcT) > tol ? 1 : 0
    var off = Math.abs(vid.currentTime - srcT)
    if (sv.landed) {
      sv.landed = 0
      // Worth one more seek only when it missed by more than half of what
      // is allowed: a step aimed before any seek was measured lands a whole
      // seek late, which a cheap seek never notices and a dear one does.
      if (!sv.fix && sv.piece === svPiece && off > 0.5 * svAllow(vid)) return 2
    }
    return off > tol ? 1 : 0
  }
  // svCard: this element is the card's picture, drawn through svDraw.
  function syncVid(vid, svCard) {
    try {
      if (playing && !frozen && svMedia) {
        svMedia.follow(vid, { lead: true, at: srcT, rate: srcRate, piece: svPiece, end: svPieceOut, unlocked: !!d.audioUnlocked, picture: !!(svCard && svDraw), silent: vid.__vosSilent === true, warm: svWarm, next: svCard ? svNext : null })
      } else if (playing && !frozen) {
        if (vid.playbackRate !== playRate) {
          vid.playbackRate = playRate
          // Resampled (tape-style) speed, matching the export's offline mix.
          if (vid.preservesPitch !== false) vid.preservesPitch = false
          // Rate switches land LATE on the media clock — worst with an audio
          // track, where the element resyncs on the audio clock (~300ms of
          // source error at 4×, measured) — so a span's END plays the wrong
          // content moment. Resync position at the switch when it has already
          // drifted (an unconditional seek costs more than it fixes when the
          // media clock is tight, e.g. muted video-only playback).
          var svA = svDue(vid, 0.06)
          if (svA) svStep(vid, svA === 2)
        } else {
          var svB = svDue(vid, svAllow(vid))
          if (svB) svStep(vid, svB === 2)
        }
        if (vid.paused) {
          var p = vid.play()
          if (p && p.catch) p.catch(function (err) {
            // Autoplay policy: an UNMUTED play() without user activation
            // rejects (the studio tab opens programmatically, so there is no
            // gesture yet). Without this fallback the element never plays and
            // "playback" degrades to drift-correction seeks — a silent ~3fps
            // slideshow until the user's first scrub. Muted playback is always
            // allowed: play muted now, unmute below once the host reports a
            // user gesture (d.audioUnlocked; the player iframe carries
            // allow="autoplay" so the top frame's activation counts here).
            if (!vid.muted && err && err.name === 'NotAllowedError') {
              vid.muted = true
              vid.__vosAutoMuted = true
              var p2 = vid.play()
              if (p2 && p2.catch) p2.catch(function () {})
            }
          })
        } else if (vid.__vosAutoMuted && d.audioUnlocked) {
          // First user gesture happened — lift the policy fallback. If the
          // browser still objects it pauses the element, and the paused branch
          // above self-heals (re-mute + resume) on the next frame.
          vid.muted = false
          vid.__vosAutoMuted = false
        }
      } else {
        // The paused step (FRAME_STEP_SRC): the provider by PTS, else the
        // element seek. A capture harness that ran the frame-prep hook has
        // already met this target, so nothing registers and the paint is
        // the one that counts.
        stepPaused(vid, srcT)
      }
    } catch (e) {}
  }
  if (video.play) syncVid(video, true) // stills (HTMLImageElement) have nothing to sync
  if (r.cam && !amId) syncVid(r.cam)
  if (r.mic && !amId) syncVid(r.mic)

  // --- transitions at a boundary (data.transitions, output seconds): the
  // record whose window holds t, else the next one within a second (its
  // snapshot warms ahead, so playback never shows a blank ghost). Locals
  // are tr-prefixed (one var scope).
  var trs = d.transitions || [], trA = null, trW = null
  for (var trI = 0; trI < trs.length; trI++) {
    var trR = trs[trI]
    if (t >= trR.t && t < trR.t + trR.d) { trA = trR; break }
    if (trR.out && trR.t > t && trR.t <= t + 1) { trW = trR; break }
  }
  function trEase(p) { p = p < 0 ? 0 : p > 1 ? 1 : p; var q = 1 - p; return 1 - q * q * q }
  function trSide(side) { return side === 'left' ? [-1, 0] : side === 'right' ? [1, 0] : side === 'up' ? [0, 1] : [0, -1] }
  // A record's outgoing media: its live element, and the GHOST held on the
  // clip's last frame (a second element on the same bytes, so one
  // recording can be both cards: a page change inside a single take). A
  // still needs no ghost.
  function trLiveEl(o) { return o.media ? (r.media ? r.media[o.media] : null) : r.video }
  function trGhostEl(o) {
    var el = trLiveEl(o)
    if (!el) return null
    if (!el.play) return el
    var g = ghostEl(el)
    stepGhost(g, o.at)
    return g
  }
  if (trW) trGhostEl(trW.out)
  var trIn = trA && trA.in ? trA.in : null, trOut = trA && trA.out ? trA.out : null
  var trGEl = trOut ? trGhostEl(trOut) : null
  if (!trGEl) trOut = null
  // The live card's enter and the ghost's exit as plane-fraction offsets
  // (x in plane widths, y in plane heights; +y up), a scale and an opacity.
  var trOx = 0, trOy = 0, trSc = 1, trOp = 1
  if (trIn) {
    var trP = 1 - trEase((t - trA.t) / trIn.d)
    if (trIn.kind === 'slide') { var trV = trSide(trIn.side); trOx = trV[0] * trP * ${TRANSITION_TRAVEL}; trOy = trV[1] * trP * ${TRANSITION_TRAVEL} }
    else if (trIn.kind === 'fade') trOp = 1 - trP
    else { trSc = 1 - ${TRANSITION_SCALE_STEP} * trP; trOp = 1 - trP }
  }
  var trGox = 0, trGoy = 0, trGsc = 1, trGop = 1
  if (trOut) {
    var trQ = trEase((t - trA.t) / trOut.d)
    if (trOut.kind === 'slide') { var trV2 = trSide(trOut.side); trGox = trV2[0] * trQ * ${TRANSITION_TRAVEL}; trGoy = trV2[1] * trQ * ${TRANSITION_TRAVEL} }
    else if (trOut.kind === 'fade') trGop = 1 - trQ
    else { trGsc = 1 - ${TRANSITION_SCALE_STEP} * trQ; trGop = 1 - trQ }
  }
  var trGM = null
  if (trOut && trOut.media && d.media) for (var trJ = 0; trJ < d.media.length; trJ++) if (d.media[trJ].id === trOut.media) trGM = d.media[trJ]
  var trGFr = trOut && trOut.media && trGM && trGM.frame ? trGM.frame : frame
  // The ghost layer: made on first need (most documents never cross a
  // boundary), sized with the card layer, above it and below the stack's
  // card planes. The flat stub paints the ghost on the card's own canvas.
  var gh = null
  if (trOut) {
    if (!r.ghost && ctx.THREE && ctx.scene && card.mesh) {
      var gT = ctx.THREE
      var gCv = document.createElement('canvas')
      gCv.width = cW; gCv.height = cH
      var gTex = new gT.CanvasTexture(gCv)
      gTex.colorSpace = gT.SRGBColorSpace
      gTex.minFilter = gT.LinearFilter; gTex.magFilter = gT.LinearFilter; gTex.generateMipmaps = false
      var gPh = 2 * ${Math.abs(CARD_Z)} * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
      var gMesh = new gT.Mesh(new gT.PlaneGeometry(gPh * (W / H) * (cW / W), gPh * (cH / H)), new gT.MeshBasicMaterial({ map: gTex, transparent: true, depthTest: false, depthWrite: false }))
      gMesh.position.set(0, 0, ${CARD_Z + GHOST_Z_LIFT})
      gMesh.frustumCulled = false
      gMesh.renderOrder = ${GHOST_RENDER_ORDER}
      ctx.scene.add(gMesh)
      r.ghost = { canvas: gCv, c2d: gCv.getContext('2d'), texture: gTex, mesh: gMesh, w: cW, h: cH }
    }
    gh = r.ghost || { c2d: c, canvas: cv }
    if (r.ghost && (r.ghost.w !== cW || r.ghost.h !== cH)) {
      r.ghost.canvas.width = cW; r.ghost.canvas.height = cH; r.ghost.w = cW; r.ghost.h = cH
      if (r.ghost.texture.dispose) r.ghost.texture.dispose()
      if (r.ghost.mesh.geometry && r.ghost.mesh.geometry.dispose) r.ghost.mesh.geometry.dispose()
      var gPh2 = 2 * ${Math.abs(CARD_Z)} * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
      r.ghost.mesh.geometry = new ctx.THREE.PlaneGeometry(gPh2 * (W / H) * (cW / W), gPh2 * (cH / H))
    }
  }
  // The two cursor points a boundary lerps between (frame space), set by
  // the passes below: the ghost's last, the live card's current.
  var trQa = null, trQb = null, trQs = 0, trQw = 0
  // Gain routing (live via SET_DATA). With a mic sidecar (AT split) the
  // recording <video> carries SYSTEM audio — its volume is the system fader —
  // and the sidecar element is the voice (micGain). Legacy takes have one
  // mixed track on the <video>, governed by micGain as before.
  if (video.play && video.volume !== undefined) {
    var vidG = r.mic
      ? (d.sysGain != null ? d.sysGain : 1)
      : (d.micGain != null ? d.micGain : 1)
    if (Math.abs(video.volume - vidG) > 0.001) video.volume = vidG
  }
  if (r.mic && r.mic.volume !== undefined) {
    var micG = d.micGain != null ? d.micGain : 1
    if (Math.abs(r.mic.volume - micG) > 0.001) r.mic.volume = micG
  }

  // background — the BACKGROUND layer (screen-space plane, never tilts). Painted
  // to bgC (its own canvas at runtime; the card c2d under stub tests). Redraw +
  // re-upload ONLY when the signature changed or the media layer can paint a
  // FRESH frame (a ready video advances every frame). A static gradient thus
  // uploads once, so the common case steady-states at the card texture ALONE —
  // SwiftShader-fleet perf, compositor v2 risk #1.
  var bgSigM = frame.backgroundMedia
  var bgSig = (frame.background || '') + '|' + (bgSigM && bgSigM.key ? bgSigM.kind + ':' + bgSigM.key + ':' + (bgSigM.dim || 0) + ':' + (bgSigM.blur || 0) + ':' + (frame.parallax || 0) : '') + '|' + W + 'x' + H

  // --- background media: a baked vos loop
  // or still, cover-fit over the CSS fill, under the card, OUTSIDE the zoom
  // transform. Video time is OUTPUT-anchored modulo the loop (bgT = t % dur) —
  // pure f(t), so chunk cold-seeks land correctly and trims/speed never retime
  // ambience. Locals bg-prefixed (one var scope). Lazy element acquisition
  // keeps background SWAPS live SET_DATA edits (no LOAD): the element is
  // created + cached on first sight, and until it can paint the CSS fill shows
  // through (fail-open, never black). Acquisition + time-sync run EVERY frame
  // (even when the repaint below is skipped) so scrub seeks land and playback
  // stays locked to the modulo clock.
  var bgm = frame.backgroundMedia
  var bgEl = null, bgIsImg = !!(bgm && bgm.kind === 'image'), bgReady = false
  if (bgm && bgm.key && ns.videoCache) {
    bgEl = ns.videoCache.get(bgm.key)
    if (!bgEl) {
      if (bgIsImg) {
        bgEl = new Image()
        bgEl.crossOrigin = 'anonymous'
        bgEl.src = bgm.key
      } else {
        bgEl = document.createElement('video')
        bgEl.crossOrigin = 'anonymous'
        bgEl.muted = true
        bgEl.playsInline = true
        bgEl.preload = 'auto'
        bgEl.loop = true
        if (bgm.key.indexOf('blob:') === 0 || bgm.key.indexOf('data:') === 0) {
          bgEl.src = bgm.key
          bgEl.load()
        } else {
          // URL-backed loops (assets.vos.so bakes, /api proxies, take-dir
          // keys): fetch to a BLOB first — the render-page pattern. A
          // detached, paused, network-backed video gets SUSPENDED by Chrome
          // within seconds (readyState drops to 0, media resources released),
          // and the next seek then needs a full network reload — that's the
          // "official-vos background vanishes on scrub and pops in seconds
          // late" bug. Blob-backed elements seek instantly and never suspend.
          // Fail-open to the direct URL if the fetch dies; baked loops are
          // ≤~200KB so the buffer cost is trivial.
          ;(function (el, url) {
            fetch(url).then(function (r) { return r.ok ? r.blob() : Promise.reject(new Error('' + r.status)) })
              .then(function (b) { el.src = URL.createObjectURL(b); el.load() })
              .catch(function () { el.src = url; el.load() })
          })(bgEl, bgm.key)
        }
      }
      // Cache immediately (readiness gates drawing): the export settle guards
      // scan videoCache, so a still-loading background is waited on, not raced.
      ns.videoCache.set(bgm.key, bgEl)
    }
    if (!bgIsImg && bgEl.play) {
      var bgDur = bgm.duration || bgEl.duration || 0
      var bgT = bgDur > 0 ? t % bgDur : 0
      try {
        if (playing && svMedia && bgDur > 0) {
          // The loop runs on the OUTPUT clock, so its rate is 1 and the
          // follower measures around the wrap.
          svMedia.follow(bgEl, { at: bgT, rate: 1, piece: 'bg', loop: { dur: bgDur } })
        } else if (playing) {
          if (bgEl.playbackRate !== 1) bgEl.playbackRate = 1
          // Free-run on the element's native loop; drift-correct against the
          // modulo clock. Near the wrap the raw delta spans ~bgDur — treat
          // wrap-adjacent as in sync so every loop boundary isn't a seek.
          var bgDrift = Math.abs(bgEl.currentTime - bgT)
          if (bgDur > 0 && !bgEl.seeking && bgDrift > 0.3 && bgDur - bgDrift > 0.3) bgEl.currentTime = bgT
          if (bgEl.paused) { var bgP = bgEl.play(); if (bgP && bgP.catch) bgP.catch(function () {}) }
        } else {
          // The background step (FRAME_STEP_SRC): a coalesced seek, met
          // already when a capture harness ran the frame-prep hook.
          stepBg(bgEl, bgT)
        }
      } catch (e) {}
    }
    bgReady = bgIsImg ? !!(bgEl.complete && bgEl.naturalWidth) : bgEl.readyState >= 2
  }

  // Repaint on signature change, or when the media can paint a FRESH frame.
  // A video's readyState drops below HAVE_CURRENT_DATA while a seek is in
  // flight, and a scrub issues a new seek every frame — repainting then would
  // flash the CSS fill through until the drag ends (the background-vanishes-
  // while-scrubbing bug). Skipping the repaint keeps the LAST uploaded frame,
  // matching the card video's retained frame mid-seek (and the cam bubble's
  // sticky-readiness fix below). A sig change still repaints immediately —
  // fail-open to the CSS fill until the new medium decodes.
  var bgDirty = bg.sig !== bgSig || bgReady
  if (bgDirty) {
  bgC.clearRect(0, 0, W, H)
  // A KNOWN ground first: assigning an unpaintable string to fillStyle is a
  // silent no-op in canvas, so the layer would keep whatever colour the last
  // draw happened to leave — a backdrop the document never asked for and
  // nothing on screen explains.
  bgC.fillStyle = '#0b0b0c'
  bgC.fillStyle = (function () {
    var bgcss = frame.background || '#0b0b0c'
    if (typeof bgcss !== 'string') return '#0b0b0c'
    var gKind = bgcss.indexOf('linear-gradient') === 0 ? 'linear' : bgcss.indexOf('radial-gradient') === 0 ? 'radial' : ''
    if (!gKind) return bgcss
    // Split on TOP-LEVEL commas only: an rgba() or hsl() stop has commas of
    // its own, and splitting inside one hands canvas half a colour.
    var gin = bgcss.substring(bgcss.indexOf('(') + 1, bgcss.lastIndexOf(')'))
    var gps = [], gDepth = 0, gCur = ''
    for (var gi = 0; gi < gin.length; gi++) {
      var gch = gin.charAt(gi)
      if (gch === '(') gDepth++
      else if (gch === ')') gDepth--
      if (gch === ',' && gDepth === 0) { gps.push(gCur.trim()); gCur = '' } else gCur += gch
    }
    gps.push(gCur.trim())
    // The geometry (an angle, a side, a shape and centre) leads; every other
    // part is a STOP, a colour with an optional position ('#2b6f64 40%').
    var ang = 135, rcx = 0.5, rcy = 0.5, gStops = []
    for (var gj = 0; gj < gps.length; gj++) {
      var gp = gps[gj]
      if (!gp) continue
      if (gKind === 'linear' && gj === 0 && gp.indexOf('deg') >= 0) { ang = parseFloat(gp); continue }
      if (gKind === 'linear' && gj === 0 && gp.indexOf('to ') === 0) {
        var tdx = gp.indexOf('right') >= 0 ? 1 : gp.indexOf('left') >= 0 ? -1 : 0
        var tdy = gp.indexOf('bottom') >= 0 ? 1 : gp.indexOf('top') >= 0 ? -1 : 0
        ang = Math.atan2(tdx, -tdy) * 180 / Math.PI
        continue
      }
      if (gKind === 'radial' && gj === 0 && (gp.indexOf('circle') === 0 || gp.indexOf('ellipse') === 0 || gp.indexOf('at ') === 0 || gp.indexOf('closest') === 0 || gp.indexOf('farthest') === 0)) {
        var rat = /at\\s+([\\d.]+)%\\s+([\\d.]+)%/.exec(gp)
        if (rat) { rcx = parseFloat(rat[1]) / 100; rcy = parseFloat(rat[2]) / 100 }
        continue
      }
      var gSp = gp.lastIndexOf(' ')
      var gTail = gSp > 0 ? gp.substring(gSp + 1) : ''
      if (gTail.charAt(gTail.length - 1) === '%' && !isNaN(parseFloat(gTail))) {
        gStops.push({ c: gp.substring(0, gSp).trim(), p: parseFloat(gTail) / 100 })
      } else gStops.push({ c: gp, p: null })
    }
    if (!gStops.length) return '#0b0b0c'
    if (gStops.length === 1) gStops.push({ c: gStops[0].c, p: null })
    // CSS's own fix-up: an unplaced first stop sits at 0 and last at 1, a
    // position never runs backwards, and the unplaced stops between two
    // placed ones spread evenly. Canvas throws outside 0..1, so clamp.
    var gN = gStops.length
    if (gStops[0].p === null) gStops[0].p = 0
    if (gStops[gN - 1].p === null) gStops[gN - 1].p = 1
    var gMax = 0
    for (var gk = 0; gk < gN; gk++) {
      if (gStops[gk].p !== null) { gStops[gk].p = Math.min(1, Math.max(gMax, gStops[gk].p)); gMax = gStops[gk].p }
    }
    for (var gm = 1; gm < gN; gm++) {
      if (gStops[gm].p !== null) continue
      var gEnd = gm
      while (gStops[gEnd].p === null) gEnd++
      var gFrom = gStops[gm - 1].p, gTo = gStops[gEnd].p, gRun = gEnd - gm + 1
      for (var gq = gm; gq < gEnd; gq++) gStops[gq].p = gFrom + (gTo - gFrom) * (gq - gm + 1) / gRun
    }
    var g
    if (gKind === 'linear') {
      var rad = (ang - 90) * Math.PI / 180
      var ux = Math.cos(rad), uy = Math.sin(rad)
      g = bgC.createLinearGradient(W / 2 - ux * W / 2, H / 2 - uy * H / 2, W / 2 + ux * W / 2, H / 2 + uy * H / 2)
    } else {
      // CSS's default extent (farthest corner), so the last stop lands
      // exactly where a browser would put it.
      var rpx = rcx * W, rpy = rcy * H
      var rr = Math.max(
        Math.sqrt(rpx * rpx + rpy * rpy),
        Math.sqrt((W - rpx) * (W - rpx) + rpy * rpy),
        Math.sqrt(rpx * rpx + (H - rpy) * (H - rpy)),
        Math.sqrt((W - rpx) * (W - rpx) + (H - rpy) * (H - rpy))
      )
      g = bgC.createRadialGradient(rpx, rpy, 0, rpx, rpy, rr)
    }
    // A stop canvas still cannot parse (a colour keyword it lacks, a second
    // position) lands on the known ground: a background must never take the
    // frame down with it.
    try {
      for (var gs = 0; gs < gN; gs++) g.addColorStop(gStops[gs].p, gStops[gs].c)
    } catch (e) { return '#0b0b0c' }
    return g
  })()
  bgC.fillRect(0, 0, W, H)

  if (bgEl && bgReady) {
      var bgW = (bgIsImg ? bgEl.naturalWidth : bgEl.videoWidth) || 16
      var bgH = (bgIsImg ? bgEl.naturalHeight : bgEl.videoHeight) || 9
      // Parallax: the media counter-pans a touch as the zoom camera moves —
      // a depth cue. Pure f(t): offset from the SAME zoom-track sample the card
      // uses; over-scan the cover fit so the pan never reveals an edge.
      var bgPar = Math.min(1, Math.max(0, frame.parallax || 0))
      var bgOx = 0, bgOy = 0
      if (bgPar > 0 && d.zoomTrack && d.zoomTrack.keyframes && d.zoomTrack.keyframes.length) {
        var bgZ = TL.sample(d.zoomTrack, t, TL.lerpArray)
        var bgAmp = bgPar * (bgZ[0] - 1) * 0.08
        bgOx = -(bgZ[1] - 0.5) * bgAmp * W
        bgOy = -(bgZ[2] - 0.5) * bgAmp * H
      }
      var bgOver = 1 + (bgPar > 0 ? 0.1 : 0)
      var bgS = Math.max(W / bgW, H / bgH) * bgOver // cover-fit (+ parallax slack)
      var bgDw = bgW * bgS, bgDh = bgH * bgS
      // Clamp the pan into the cover slack so edges never show.
      var bgSlackX = (bgDw - W) / 2, bgSlackY = (bgDh - H) / 2
      bgOx = Math.max(-bgSlackX, Math.min(bgSlackX, bgOx))
      bgOy = Math.max(-bgSlackY, Math.min(bgSlackY, bgOy))
      // Blur: softens the media behind the card (design px × s).
      var bgBlur = bgm.blur || 0
      if (bgBlur > 0 && bgC.filter !== undefined) bgC.filter = 'blur(' + bgBlur * s + 'px)'
      // The loop's provider draws its current sample (paused capture
      // pages); false ⇒ the element (playback, or before the first ask).
      try {
        var bgWcp = !bgIsImg && !playing ? bgEl.__vosWc : null
        if (!(bgWcp && bgWcp.draw(bgC, null, (W - bgDw) / 2 + bgOx, (H - bgDh) / 2 + bgOy, bgDw, bgDh))) {
          bgC.drawImage(bgEl, (W - bgDw) / 2 + bgOx, (H - bgDh) / 2 + bgOy, bgDw, bgDh)
        }
      } catch (e) {}
      if (bgBlur > 0 && bgC.filter !== undefined) bgC.filter = 'none'
      var bgDim = bgm.dim || 0
      if (bgDim > 0) {
        bgC.fillStyle = 'rgba(0,0,0,' + Math.min(1, bgDim) + ')'
        bgC.fillRect(0, 0, W, H)
      }
  }
  bg.sig = bgSig
  if (bg.texture) bg.texture.needsUpdate = true
  }

  // The two painters every pass shares, and the overlay layer after the
  // loop too (the cam bubble, the dot across a boundary). They stand OUTSIDE
  // the loop on purpose: the program runs as a module, so it is strict, and
  // in strict code a function declared in a block exists only in that block.
  function rr(x, y, w, h, rd, cx) {
    var cc = cx || c
    if (cc.roundRect) { cc.beginPath(); cc.roundRect(x, y, w, h, rd) }
    else { cc.beginPath(); cc.rect(x, y, w, h) }
  }
  // A FLOATING take's picture, drawn through its matte: a canvas the picture's
  // size holding the windows and nothing where nothing was, or null when it
  // cannot be made (no WebGL2, no frame yet), and the caller then draws the
  // picture as it is, on the black the file holds.
  //
  // The file's frame is the picture with the matte's bands in a strip under it
  // (FootageMatte). One pass reads both from the one texture: the colour at a
  // pixel, and from the strip how much of that pixel is a window. The matte is
  // smaller than the picture, so its edge is a ramp a few pixels wide, and the
  // edge is rebuilt at the ramp's middle; the picture's own edge pixels were
  // mixed with black by their coverage when they were captured, and are
  // divided back out, never past what a third of a pixel would give.
  //
  // What is uploaded is the element, or, where a decoder draws the take's
  // frames (an export's, the player's in a fast span), that frame drawn whole
  // into a canvas first: a decoder only ever draws into a 2D context.
  function mtUnpack(el, m, crop, wc, sv, t) {
    var st = ns.matteGl
    if (st === undefined) {
      st = ns.matteGl = null
      try {
        var mtCv = document.createElement('canvas')
        var mtGl = mtCv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })
        if (mtGl && mtGl.createShader && mtGl.texImage2D) {
          var mtSh = function (type, src) {
            var sh = mtGl.createShader(type)
            mtGl.shaderSource(sh, src); mtGl.compileShader(sh)
            if (!mtGl.getShaderParameter(sh, mtGl.COMPILE_STATUS)) throw new Error('matte shader')
            return sh
          }
          var mtPr = mtGl.createProgram()
          mtGl.attachShader(mtPr, mtSh(mtGl.VERTEX_SHADER, [
            '#version 300 es',
            'in vec2 p; out vec2 uv;',
            'void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }',
          ].join('\\n')))
          mtGl.attachShader(mtPr, mtSh(mtGl.FRAGMENT_SHADER, [
            '#version 300 es',
            'precision highp float;',
            'uniform sampler2D tx;',
            'uniform vec2 pic;',   // the picture's size
            'uniform vec2 file;',  // the file's size
            'uniform vec2 mat;',   // the matte's size
            'uniform vec2 band;',  // a band's height, and how many there are
            'in vec2 uv; out vec4 o;',
            'void main() {',
            '  vec2 px = uv * pic;',
            '  vec2 mp = px * mat / pic;',
            '  float bn = min(floor(mp.y / band.x), band.y - 1.0);',
            // a lookup stays inside its own band: two bands are neighbours only in the file
            '  float mx = clamp(mp.x, 0.5, mat.x - 0.5) + bn * mat.x;',
            '  float my = clamp(mp.y - bn * band.x, 0.5, band.x - 0.5);',
            '  float a = texture(tx, vec2(mx, pic.y + my) / file).g;',
            '  float e = smoothstep(0.25, 0.75, a);',
            '  vec3 c = texture(tx, px / file).rgb;',
            '  o = vec4(min(c / max(a, 0.35), vec3(1.0)) * e, e);',
            '}',
          ].join('\\n')))
          mtGl.linkProgram(mtPr)
          if (!mtGl.getProgramParameter(mtPr, mtGl.LINK_STATUS)) throw new Error('matte program')
          mtGl.useProgram(mtPr)
          mtGl.bindBuffer(mtGl.ARRAY_BUFFER, mtGl.createBuffer())
          mtGl.bufferData(mtGl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), mtGl.STATIC_DRAW)
          var mtLo = mtGl.getAttribLocation(mtPr, 'p')
          mtGl.enableVertexAttribArray(mtLo); mtGl.vertexAttribPointer(mtLo, 2, mtGl.FLOAT, false, 0, 0)
          mtGl.bindTexture(mtGl.TEXTURE_2D, mtGl.createTexture())
          mtGl.texParameteri(mtGl.TEXTURE_2D, mtGl.TEXTURE_MIN_FILTER, mtGl.LINEAR)
          mtGl.texParameteri(mtGl.TEXTURE_2D, mtGl.TEXTURE_MAG_FILTER, mtGl.LINEAR)
          mtGl.texParameteri(mtGl.TEXTURE_2D, mtGl.TEXTURE_WRAP_S, mtGl.CLAMP_TO_EDGE)
          mtGl.texParameteri(mtGl.TEXTURE_2D, mtGl.TEXTURE_WRAP_T, mtGl.CLAMP_TO_EDGE)
          st = ns.matteGl = { cv: mtCv, gl: mtGl, pr: mtPr, sc: null }
        }
      } catch (e) { st = ns.matteGl = null }
    }
    if (!st || !crop) return null
    try {
      var mtW = crop.w, mtH = m.height
      var mtSrc = el
      if (wc || sv) {
        var mtSc = st.sc || (st.sc = document.createElement('canvas'))
        if (mtSc.width !== mtW || mtSc.height !== mtH) { mtSc.width = mtW; mtSc.height = mtH }
        var mtSx = mtSc.getContext('2d')
        if ((wc && wc.draw(mtSx, null, 0, 0, mtW, mtH)) || (sv && sv.draw(el, mtSx, null, 0, 0, mtW, mtH, t))) mtSrc = mtSc
      }
      // An element with no frame yet has nothing to upload.
      if (mtSrc === el && el.readyState != null && el.readyState < 2) return null
      var mtG = st.gl
      if (st.cv.width !== crop.w || st.cv.height !== crop.h) { st.cv.width = crop.w; st.cv.height = crop.h }
      mtG.viewport(0, 0, crop.w, crop.h)
      mtG.texImage2D(mtG.TEXTURE_2D, 0, mtG.RGBA, mtG.RGBA, mtG.UNSIGNED_BYTE, mtSrc)
      mtG.uniform2f(mtG.getUniformLocation(st.pr, 'pic'), crop.w, crop.h)
      mtG.uniform2f(mtG.getUniformLocation(st.pr, 'file'), mtW, mtH)
      mtG.uniform2f(mtG.getUniformLocation(st.pr, 'mat'), m.w, m.h)
      mtG.uniform2f(mtG.getUniformLocation(st.pr, 'band'), m.bandHeight, m.bands)
      mtG.clearColor(0, 0, 0, 0); mtG.clear(mtG.COLOR_BUFFER_BIT)
      mtG.drawArrays(mtG.TRIANGLE_STRIP, 0, 4)
      return st.cv
    } catch (e) { return null }
  }

  // The pointer's shape: an OS-style arrow (tip on the recorded point, a
  // black body with a white edge, the shape of the pointer on the viewer's
  // own screen) or the white dot every earlier take was cut with. One
  // painter for both draw sites (in the card, and the ghost across a
  // boundary); r is the dot's radius, so an arrow stands 2r tall.
  var curArrow = !!(d.cursorStyle && d.cursorStyle.style === 'arrow')
  // The dot's place at a source moment, on the line between the track's two
  // samples around it: the one read for every draw of the dot, the smear's
  // copies included. The track is baked at 60 a second, so a step to the
  // sample before would be a pointer at half the frame rate under a slow
  // span. Then the motion blur's helpers (see the card passes): the source
  // time an output offset spans, nothing across a cut; a scratch canvas
  // kept on the document.
  function mbCurAt(cu, T) {
    var i = 0
    for (var j = 0; j < cu.length; j++) { if (cu[j].t <= T) i = j }
    var a = cu[i], b = cu[i + 1]
    if (!b || !(b.t > a.t) || T <= a.t) return [a.x, a.y]
    var u = Math.min(1, (T - a.t) / (b.t - a.t))
    return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u]
  }
  function mbSrcD(off) {
    if (!off) return 0
    var v = TL.mapTime(d.segments || [], t + off) - TL.mapTime(d.segments || [], t)
    return Math.abs(v) > 16 * Math.abs(off) + 0.02 ? 0 : v
  }
  function mbCanvas(key, w, h) {
    var o = ns[key]
    if (!o) { var e = document.createElement('canvas'); o = ns[key] = { cv: e, c: e.getContext('2d') } }
    if (o.cv.width !== w || o.cv.height !== h) { o.cv.width = w; o.cv.height = h }
    return o
  }
  // The mean of the dot's copies across the shutter, laid over cc. A copy is
  // [x, y, k, ex, ey]: the dot's place in card space and the scale and
  // offset it is drawn under. Each is drawn whole on its own, then added at
  // 1 / n, so a copy's edge stays over its own body. clip is the card's box
  // under a cover fit ([x, y, w, h, radius], card space): each copy is cut
  // to it under its own pose, as the one paint cuts the dot to the card.
  function mbDotSmear(cc, cvs, n, at, r, a, lw, clip) {
    var pts = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (var j = 0; j < n; j++) {
      var p = at(j)
      pts.push(p)
      var reach = (2 * r + 2 * lw) * p[2] + 2
      var ex = p[2] * p[0] + p[3], ey = p[2] * p[1] + p[4]
      x0 = Math.min(x0, ex - reach); y0 = Math.min(y0, ey - reach)
      x1 = Math.max(x1, ex + reach); y1 = Math.max(y1, ey + reach)
    }
    var bx = Math.max(0, Math.floor(x0)), by = Math.max(0, Math.floor(y0))
    var bw = Math.min(cvs.width, Math.ceil(x1)) - bx, bh = Math.min(cvs.height, Math.ceil(y1)) - by
    if (!(bw > 0 && bh > 0)) return
    // Two scratch canvases the size of the smear's own box (they only grow,
    // in steps): a canvas drawn from is copied whole each time it changes,
    // and a frame-sized one made the dot cost what a card does.
    var acc = mbRoom('mbDotAcc', bw, bh), tmp = mbRoom('mbDotTmp', bw, bh)
    acc.c.setTransform(1, 0, 0, 1, 0, 0)
    acc.c.globalCompositeOperation = 'source-over'; acc.c.globalAlpha = 1
    acc.c.clearRect(0, 0, bw, bh)
    acc.c.globalCompositeOperation = 'lighter'; acc.c.globalAlpha = 1 / n
    for (var k = 0; k < n; k++) {
      tmp.c.setTransform(1, 0, 0, 1, 0, 0)
      tmp.c.clearRect(0, 0, bw, bh)
      tmp.c.setTransform(pts[k][2], 0, 0, pts[k][2], pts[k][3] - bx, pts[k][4] - by)
      if (clip) { tmp.c.save(); rr(clip[0], clip[1], clip[2], clip[3], clip[4], tmp.c); tmp.c.clip() }
      drawCur(tmp.c, pts[k][0], pts[k][1], r, a, lw)
      if (clip) tmp.c.restore()
      acc.c.drawImage(tmp.cv, 0, 0, bw, bh, 0, 0, bw, bh)
    }
    cc.save()
    cc.setTransform(1, 0, 0, 1, 0, 0)
    cc.drawImage(acc.cv, 0, 0, bw, bh, bx, by, bw, bh)
    cc.restore()
  }
  function mbRoom(key, w, h) {
    var o = ns[key]
    if (!o) { var e = document.createElement('canvas'); e.width = 0; e.height = 0; o = ns[key] = { cv: e, c: e.getContext('2d') } }
    if (o.cv.width < w) o.cv.width = 128 * Math.ceil(w / 128)
    if (o.cv.height < h) o.cv.height = 128 * Math.ceil(h / 128)
    return o
  }
  // The one paint resampled in 2D, by doubling: a pass averages what it has
  // with the same picture carried on by the step so far, so p passes make
  // n = 2^p copies from 2 draws each. The step is the root of the map from
  // the first copy's pose (a) to the last's (b): the path inside one
  // shutter is taken as even. from holds the paint with a margin of mg; the
  // last pass lands in the card.
  function mb2dPass(cc, cvs, from, n, a, b, bx, by, mg) {
    var passes = 1
    while ((1 << passes) < n) passes++
    var kD = b[0] / a[0], oDx = b[1] - a[1] * kD, oDy = b[2] - a[2] * kD
    var m = Math.pow(kD, 1 / (n - 1))
    var g = Math.abs(kD - 1) < 1e-9 ? 1 / (n - 1) : (m - 1) / (kD - 1)
    var cx = oDx * g, cy = oDy * g
    var ox = bx + mg, oy = by + mg
    var pong = mbCanvas('mbPong', from.cv.width, from.cv.height)
    for (var j = 0; j < passes; j++) {
      var e = 1 << j, s = Math.pow(m, e)
      var f = Math.abs(m - 1) < 1e-12 ? e : (s - 1) / (m - 1)
      var src = j % 2 === 0 ? from : pong
      var last = j === passes - 1
      var dc = last ? cc : (j % 2 === 0 ? pong.c : from.c)
      var sh = last ? mg : 0
      // The two halves are 127 and 128 parts of 255, never 0.5 twice: half
      // is not a whole level of alpha, so two halves add to 256 parts and a
      // flat field comes out a level lighter wherever its value is odd,
      // which tints the whole card on every moving frame. These two add to
      // one exactly. The larger part changes sides each pass, so neither
      // end of the smear is the heavier.
      var wa = j % 2 === 0 ? 127 : 128
      dc.save()
      dc.setTransform(1, 0, 0, 1, 0, 0)
      dc.globalCompositeOperation = 'copy'; dc.globalAlpha = wa / 255
      dc.drawImage(src.cv, -sh, -sh)
      dc.globalCompositeOperation = 'lighter'; dc.globalAlpha = (255 - wa) / 255
      dc.setTransform(s, 0, 0, s, cx * f + ox * (1 - s) - sh, cy * f + oy * (1 - s) - sh)
      dc.drawImage(src.cv, 0, 0)
      dc.restore()
    }
  }
  function drawCur(cc, x, y, r, a, lw) {
    cc.save()
    if (curArrow) {
      var h = 2 * r
      var P = [[0, 0], [0, 0.72], [0.19, 0.55], [0.31, 0.83], [0.43, 0.78], [0.31, 0.5], [0.55, 0.5]]
      cc.beginPath()
      cc.moveTo(x, y)
      for (var pi = 1; pi < P.length; pi++) cc.lineTo(x + P[pi][0] * h, y + P[pi][1] * h)
      cc.closePath()
      cc.lineJoin = 'round'
      cc.fillStyle = 'rgba(0,0,0,' + (0.92 * a) + ')'
      cc.strokeStyle = 'rgba(255,255,255,' + (0.95 * a) + ')'
      cc.lineWidth = Math.max(1, lw * 0.75)
      cc.fill(); cc.stroke()
    } else {
      cc.fillStyle = 'rgba(255,255,255,' + (0.95 * a) + ')'
      cc.strokeStyle = 'rgba(0,0,0,' + (0.4 * a) + ')'
      cc.lineWidth = lw
      cc.beginPath(); cc.arc(x, y, r, 0, Math.PI * 2); cc.fill(); cc.stroke()
    }
    cc.restore()
  }
  // The ranges the cursor is off (cursorStyle.off), read at OUTPUT time:
  // one factor for every place the dot is drawn below (the card, any media
  // it plays, the dot across a boundary). 1 when nothing is off.
  ${CURSOR_OFF_CODE}
  var cxoF = cxoAlpha(d.cursorStyle && d.cursorStyle.off, t)

  // The card paints in PASSES: the ghost first (the outgoing clip's last
  // frame on its own canvas, while a boundary is crossing), then the live
  // card. A pass swaps the canvas, the element, the media, the source
  // moment and the card fields it reads; the ghost reads the camera as it
  // stood at the boundary and paints no clicks and no dot. The live pass
  // runs last, so everything after the loop reads the live card.
  var lvVideo = video, lvActM = actM, lvAmId = amId, lvSrcT = srcT, lvCfr = cfr, lvC = c, lvCv = cv
  var trPasses = trOut ? [true, false] : [false]
  for (var tpI = 0; tpI < trPasses.length; tpI++) {
  var tpG = trPasses[tpI]
  var tpT = t
  if (tpG) { c = gh.c2d; cv = gh.canvas; video = trGEl; actM = trGM; amId = trOut.media; srcT = trOut.at; cfr = trGFr; tpT = trA.t - 0.001 }
  else { c = lvC; cv = lvCv; video = lvVideo; actM = lvActM; amId = lvAmId; srcT = lvSrcT; cfr = lvCfr }
  // MOTION BLUR (d.motionBlur: the shutter, in seconds; absent, none). When
  // the camera moves across the shutter the card is painted ONCE, at the
  // pose the shutter opens on and into a scratch canvas with a margin the
  // travel fits in, and that one paint is resampled along the camera's path
  // into the live card (mbOne is the count of copies). The dot is left out
  // of the paint and laid over as its own smear, each copy at its own
  // moment. The first trip round the loop is a probe: it runs the layout,
  // reads how far the picture and the dot travel across the shutter, and
  // either goes on as the one paint a take has always had (nothing moves:
  // the same draw calls, the same pixels) or starts again in the scratch.
  // The footage is the one frame for t throughout; only the camera and the
  // dot move inside a shutter. Tilt and the card's pose are the mesh's and
  // a cover fit's follow moves the footage inside the card: none of the
  // three is smeared. A host that cannot afford the smear while it plays
  // merges d.motionBlurAtRest, and the blur is then a paused frame's alone.
  var mbSh = !tpG && r.card && !d.zoomSuppressed && c.getTransform && d.motionBlur > 0 && !(d.motionBlurAtRest && playing)
    ? Math.min(d.motionBlur, ${MOTION_BLUR_MAX_SHUTTER}) : 0
  var mbProbed = false, mbBase = tpT, mbCurN = 0
  var mbOne = 0, mbMg = 0, mbDot = null
  for (;;) {
  if (mbOne) {
    tpT = mbBase + (0.5 / mbOne - 0.5) * mbSh
    var mbPt = mbCanvas('mbPaint', cW + 2 * mbMg, cH + 2 * mbMg)
    c = mbPt.c; cv = mbPt.cv
  }
  // The CARD layer canvas starts transparent each frame — the padding around
  // the contain-fit card shows the background layer through the plane's alpha.
  // Under overscan the canvas is larger than the frame and every frame-space
  // draw below rides a base translation to its centre.
  var okOn = cW !== W || cH !== H || mbOne > 0
  if (okOn) c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, cv.width, cv.height)
  if (okOn) c.setTransform(1, 0, 0, 1, (cW - W) / 2 + (mbOne ? mbMg : 0), (cH - H) / 2 + (mbOne ? mbMg : 0))
  // Footage is nearly always drawn SMALLER than it was recorded (a 1920
  // recording in a padded 1080 card, or a 440-wide tile): the default
  // bilinear tap aliases and blurs a large downscale; 'high' resamples.
  c.imageSmoothingQuality = 'high'

  // video destination rect (contain within the padded area). The optional browser-bar
  // strip is part of the card: it takes barH from the available height and the video
  // sits below it — bar + video share the rounded clip and zoom together.
  var pad = (frame.padding || 0) * s
  // Per-side placement (cfr.inset: fractions of the frame, a negative side
  // bleeds the card past the edge) overrides the symmetric padding on the
  // sides it names; absent sides keep pad, so the old math falls out.
  var ipIns = cfr.inset || {}
  var ipL = ipIns.left == null ? pad : ipIns.left * W
  var ipR = ipIns.right == null ? pad : ipIns.right * W
  var ipT = ipIns.top == null ? pad : ipIns.top * H
  var ipB = ipIns.bottom == null ? pad : ipIns.bottom * H
  var bar = cfr.browserBar || {}
  // Window takes carry a viewport crop (drawImage source rect, capture px) that
  // removes the real browser chrome — the card's source dims are then the CROP
  // dims (meta/cursor were rewritten into crop space at doc build).
  var crp = actM ? (actM.crop || null) : (d.crop || null)
  // A floating take: its picture is drawn through its matte (mtUnpack), stands on no card,
  // and casts its shadow from the windows' own shape.
  var mtt = (actM ? actM.matte : d.matte) || null
  if (mtt && !crp) mtt = null
  var vw = crp ? crp.w : (video.videoWidth || video.naturalWidth || 16)
  var vh = crp ? crp.h : (video.videoHeight || video.naturalHeight || 9)
  // Card-chrome scale: everything that belongs to the CARD (browser bar +
  // internals, corner radius, border, card shadow, cursor dot, click effects)
  // scales with the CARD, not the frame. When the frame is NARROWER than the
  // footage the card is width-limited and shrinks by frameAspect/videoAspect;
  // frame-relative sizing (s alone) was calibrated for native aspect and made
  // the chrome read giant on a small card ("the 9:16 huge browser bar" bug).
  // At native/wider aspects cf = 1 exactly, so nothing changes. MIRRORED by
  // computeCardLayout — change them together.
  // Cover fit: the CARD rect and the VIDEO rect separate. Under
  // contain (default, byte-identical for every existing doc) the card IS the
  // fitted video; under cover the card is the padded area itself and the
  // footage cover-fills it, cropped around cfr.focus (normalized video
  // fractions, the zoom cx/cy convention; clamped so no gap ever shows).
  // Chrome under cover scales by s alone (cf = 1): the card is as wide as
  // the frame allows, which is the case cf existed to protect against.
  var fitCover = cfr.fit === 'cover'
  var cf = fitCover ? 1 : Math.min(1, (W / H) / (vw / vh))
  var s2 = s * cf
  // current zoom — a standard keyframe track in OUTPUT time (hold + arrival pairs
  // expanded by the lowering), sampled with the shared deterministic interpolator.
  // Sampled here, before the rect math, so a cover crop can follow it.
  var lvl = 1, zx = 0.5, zy = 0.5, zc = -1, zsx = 0.5, zsy = 0.5
  var zt = d.zoomTrack
  if (zt && zt.keyframes && zt.keyframes.length) {
    var z = TL.sample(zt, tpT, TL.lerpArray)
    lvl = z[0]; zx = z[1]; zy = z[2]
    // The stage camera's centring rides the track (0 rest, 1 apex, eased
    // with the level); a three-component track (a document lowered before
    // the component existed) falls back to the level band below.
    if (z.length > 3) zc = z[3]
    // A span placed on screen carries where its target lands (frame
    // fractions); a track without them lands it at the centre.
    if (z.length > 5) { zsx = z[4]; zsy = z[5] }
  }
  var barH = bar.kind && bar.kind !== 'none' ? (bar.height || 44) * s2 : 0
  var availW = Math.max(1, W - ipL - ipR), availH = Math.max(1, H - ipT - ipB - barH)
  var sc, dw, dh, dx, dy, cardX, cardY, cardW, cardH
  if (fitCover) {
    sc = Math.max(availW / vw, availH / vh)
    dw = vw * sc; dh = vh * sc
    cardX = ipL; cardY = ipT; cardW = availW; cardH = availH + barH
    var fcv = cfr.focus || {}
    var fcx = fcv.cx == null ? 0.5 : Math.max(0, Math.min(1, fcv.cx))
    var fcy = fcv.cy == null ? 0.5 : Math.max(0, Math.min(1, fcv.cy))
    // focusFollow: the crop keeps the camera's focus in frame (a 9:16 cut).
    if (cfr.focusFollow === 'camera' && zt && zt.keyframes && zt.keyframes.length) { fcx = zx; fcy = zy }
    var vTop = ipT + barH
    dx = Math.min(cardX, Math.max(cardX + availW - dw, cardX + availW / 2 - fcx * dw))
    dy = Math.min(vTop, Math.max(vTop + availH - dh, vTop + availH / 2 - fcy * dh))
  } else {
    sc = Math.min(availW / vw, availH / vh)
    dw = vw * sc; dh = vh * sc
    // Centred inside the inset area (equal to (W - dw) / 2 when no side is
    // inset, the old formula).
    dx = ipL + (availW - dw) / 2; dy = ipT + barH + (availH - dh) / 2
    cardX = dx; cardY = dy - barH; cardW = dw; cardH = dh + barH
  }
  var radius = (cfr.radius || 0) * s2
  // Footage of a window is round at its own corners and opaque outside them.
  // The card is at least as round, or those corners show as notches. Under
  // cover the card crops the footage and its corners are not the card's.
  var ftR = (actM ? actM.footageRadius : d.footageRadius) || 0
  if (ftR > 0 && !fitCover) radius = Math.max(radius, ftR * dw)
  var shadow = cfr.shadow || 0
  // The shadow's colour (a #rrggbb; the strengths are its alpha) and the
  // optional tight CONTACT layer that makes a light card sit on a light
  // ground.
  var shC = cfr.shadowContact || 0
  var shRgb = '0,0,0'
  // Which way the shadows are thrown: the share of each layer's drop that
  // also goes sideways. The frame's, never a card's: one light for the
  // frame. 0 adds nothing to an offset, so a frame without the field casts
  // what it always did.
  var shSd = Math.max(-1, Math.min(1, +frame.shadowSide || 0))
  var shHex = cfr.shadowColor
  if (typeof shHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(shHex)) {
    shRgb = parseInt(shHex.slice(1, 3), 16) + ',' + parseInt(shHex.slice(3, 5), 16) + ',' + parseInt(shHex.slice(5, 7), 16)
  }

  if (!mbProbed) {
    mbProbed = true
    if (mbSh > 0) {
      // A pose is where the zoom puts the card: screen = k * p + [ox, oy]
      // (the transform below, as numbers).
      var mbPose = function (z) {
        var l = z && z[0] > 1.001 ? z[0] : 1
        if (l === 1) return [1, 0, 0]
        var px = dx + z[1] * dw, py = dy + z[2] * dh
        if (frame.camera !== 'stage') return [l, px * (1 - l), py * (1 - l)]
        var qx = z.length > 5 ? z[4] * W : W / 2, qy = z.length > 5 ? z[5] * H : H / 2
        var ct = z.length > 3 ? z[3] : -1
        if (ct < 0) { var cu = Math.max(0, Math.min(1, (l - 1) / ${CAMERA_CENTRE_RAMP})); ct = cu * cu * (3 - 2 * cu) }
        return [l, qx - (px + ((qx - px) / l) * (1 - ct)) * l, qy - (py + ((qy - py) / l) * (1 - ct)) * l]
      }
      var mbZt = d.zoomTrack, mbHas = mbZt && mbZt.keyframes && mbZt.keyframes.length
      var mbPa = mbHas ? mbPose(TL.sample(mbZt, mbBase - mbSh / 2, TL.lerpArray)) : [1, 0, 0]
      var mbPb = mbHas ? mbPose(TL.sample(mbZt, mbBase + mbSh / 2, TL.lerpArray)) : [1, 0, 0]
      // How far the picture travels across the shutter: a pose is affine,
      // so no point of the frame travels further than one of its corners.
      var mbTr = 0
      for (var mbK = 0; mbK < 4; mbK++) {
        var mbQx = mbK & 1 ? W : 0, mbQy = mbK & 2 ? H : 0
        var mbX = (mbQx - mbPa[1]) / mbPa[0] * mbPb[0] + mbPb[1], mbY = (mbQy - mbPa[2]) / mbPa[0] * mbPb[0] + mbPb[2]
        mbTr = Math.max(mbTr, Math.sqrt((mbX - mbQx) * (mbX - mbQx) + (mbY - mbQy) * (mbY - mbQy)))
      }
      // ... and the dot, on screen, each end under its own pose.
      var mbCt = 0
      var mbCu = (actM ? actM.cursor : d.cursor) || []
      if (mbCu.length && !video.__vosMissing && !(d.cursorStyle && d.cursorStyle.visible === false)) {
        var mbSp = (actM ? actM.cursorSpace : d.cursorSpace) || { w: vw, h: vh }
        var mbCa = mbCurAt(mbCu, srcT + mbSrcD(-mbSh / 2)), mbCb = mbCurAt(mbCu, srcT + mbSrcD(mbSh / 2))
        var mbAx = (dx + (mbCa[0] / (mbSp.w || vw)) * dw) * mbPa[0] + mbPa[1], mbAy = (dy + (mbCa[1] / (mbSp.h || vh)) * dh) * mbPa[0] + mbPa[2]
        var mbBx = (dx + (mbCb[0] / (mbSp.w || vw)) * dw) * mbPb[0] + mbPb[1], mbBy = (dy + (mbCb[1] / (mbSp.h || vh)) * dh) * mbPb[0] + mbPb[2]
        mbCt = Math.sqrt((mbBx - mbAx) * (mbBx - mbAx) + (mbBy - mbAy) * (mbBy - mbAy))
      }
      // Copies stand ${MOTION_BLUR_STEP} pixels apart at the point that travels
      // furthest, a power of two of them (the resample doubles its copies
      // a pass). The camera moving resamples the card; the dot moving alone
      // smears the dot alone. The margin only grows, in steps, so the
      // scratch is sized a few times and not every frame.
      if (mbTr > 0.5) {
        mbOne = 2
        while (mbOne * ${MOTION_BLUR_STEP} < Math.max(mbTr, mbCt) && mbOne < ${MOTION_BLUR_TAPS}) mbOne *= 2
        mbMg = Math.max(ns.mbMg || 0, 32 * Math.ceil((mbTr + 2) / 32))
        ns.mbMg = mbMg
        continue
      }
      if (mbCt > 1) mbCurN = Math.max(2, Math.min(${MOTION_BLUR_TAPS}, Math.ceil(mbCt / ${MOTION_BLUR_STEP})))
    }
  }
  c.save()
  // d.zoomSuppressed = editor aiming mode: the host merges it into ctx.data
  // while the focus overlay is up so the full frame renders. Never persisted.
  // ceZs = the zoom transform's device scale, for the two values below that
  // are sized in DEVICE pixels inside a scaled user space.
  var ceZs = 1
  // The camera model (frame.camera; MIRRORS layout.ts zoomView — change them
  // together). The camera is a FRAME-wide field, never a card's: a media's
  // card (cfr) carries only the card-owned keys, so reading it there drew
  // every media but the primary under the magnifier while the lowering
  // clamped its focus, and every host placed its pins, for the stage. The
  // magnifier scales the card about the focus, which stays
  // where it is on screen; the stage camera also slides the card so the
  // focus lands at the frame's centre, blended in over CAMERA_CENTRE_RAMP
  // of level (a smoothstep, 0 at level 1) so a ramp through the band slides
  // without a kink, and past the card's edge the ground shows. wcx/wcy is
  // the content point at the frame's centre under either model; the two
  // branches are the same map, the magnifier's kept in its old float order
  // so every existing document renders byte-identically.
  var camStage = frame.camera === 'stage'
  var fx = dx + zx * dw, fy = dy + zy * dh
  var wcx = fx, wcy = fy
  // The point the stage camera lands its focus on: the span's place on
  // screen, else the centre (0.5·W is W / 2 exactly). MIRRORS zoomView's
  // screenPoint — change together.
  var cox = camStage ? zsx * W : W / 2, coy = camStage ? zsy * H : H / 2
  if (lvl > 1.001 && !d.zoomSuppressed) {
    if (camStage) {
      var ctt = zc
      if (ctt < 0) {
        var ctu = Math.max(0, Math.min(1, (lvl - 1) / ${CAMERA_CENTRE_RAMP}))
        ctt = ctu * ctu * (3 - 2 * ctu)
      }
      wcx = fx + ((cox - fx) / lvl) * (1 - ctt)
      wcy = fy + ((coy - fy) / lvl) * (1 - ctt)
      c.translate(cox, coy); c.scale(lvl, lvl); c.translate(-wcx, -wcy)
    } else {
      c.translate(fx, fy); c.scale(lvl, lvl); c.translate(-fx, -fy)
    }
    ceZs = lvl
  }
  // The card's shadows are cast by a body drawn OFF-CANVAS and brought back
  // by shadowOffsetX alone. Shadow offsets are device space, untouched by
  // the transform, so the body moves by shD / ceZs in user space and the
  // offset is shD; shD clears the canvas by the card's own device size, so
  // no part of the body lands on it at any zoom. Painting the body in place
  // (opaque black under the footage) left a 1px dark seam along every
  // straight card edge at a fractional coordinate: the fill's anti-aliased
  // rim showed through where the clipped footage did not cover it, and the
  // corners, drawn by the clip alone, hid theirs inside the arc.
  var shD = ceZs * (cardW + cardH) + 2 * (W + H)
  var shX = cardX - shD / ceZs
  // The card shadow is LAYERED: four shadows whose blur and offset grow
  // while each stays at a low alpha (shadow is the strength they share):
  // a hairline that defines the edge, two that ground it, and a WIDE,
  // faint ambient bloom (120 design px of blur, dropped well below the
  // card) that is what lets a large card read as lifted off a light
  // ground instead of outlined on it. One wide layer at the full strength
  // was the old paint, and at the default 0.4 it read as a dark pool
  // under the card; three tight layers read as a rim.
  var shL = [[2, 1, 0.1], [12, 4, 0.1], [40, 16, 0.14], [120, 44, 0.3]]
  if (shadow > 0 && !mtt) {
    for (var shI = 0; shI < shL.length; shI++) {
      c.save()
      c.shadowColor = 'rgba(' + shRgb + ',' + +(shadow * shL[shI][2]).toFixed(3) + ')'
      c.shadowBlur = shL[shI][0] * s2; c.shadowOffsetX = shD + shSd * shL[shI][1] * s2; c.shadowOffsetY = shL[shI][1] * s2
      c.fillStyle = '#000'
      rr(shX, cardY, cardW, cardH, radius); c.fill()
      c.restore()
    }
  }
  // contact shadow: tight and close, over the ambient layer
  if (shC > 0 && !mtt) {
    c.save()
    c.shadowColor = 'rgba(' + shRgb + ',' + shC + ')'
    c.shadowBlur = 10 * s2; c.shadowOffsetX = shD + shSd * 3 * s2; c.shadowOffsetY = 3 * s2
    c.fillStyle = '#000'
    rr(shX, cardY, cardW, cardH, radius); c.fill()
    c.restore()
  }
  // The footage and the bar fill overdraw the clip by one device pixel
  // (CARD_EDGE_OVERDRAW) so the clip is the only edge: a destination rect
  // that lands exactly on the clip path anti-aliases the edge twice at a
  // fractional coordinate and leaves a half-covered seam pixel.
  var ceOv = ${CARD_EDGE_OVERDRAW} / ceZs
  var ceX = dx - ceOv, ceY = dy - ceOv, ceW = dw + 2 * ceOv, ceH = dh + 2 * ceOv
  // video, then bar, clipped to the card's rounded corners. The bar draws
  // AFTER the footage: under cover the video rect can overflow ABOVE the
  // bar strip (a vertical crop), and bar-first let the footage paint over
  // it (found by eye on the padded marquee check — the stub geometry tests
  // have no z-order). Contain never overlaps, so the order is free there.
  c.save()
  // Floating windows stand on no card: there is no edge to clip them to.
  if (!mtt) { rr(cardX, cardY, cardW, cardH, radius); c.clip() }
  try {
    // The provider draws the current sample directly (crop-capable,
    // dimension-checked at attach); false ⇒ element path (pre-first-seek,
    // or the provider never attached).
    var wcp3 = video.__vosWc
    var mtC = mtt ? mtUnpack(video, mtt, crp, wcp3, svDraw && !tpG && video.play ? svDraw : null, srcT) : null
    if (mtC) {
      // The four shadows a card casts, and its contact shadow, cast by the
      // windows themselves: the picture drawn OFF-CANVAS, as the card's body
      // is, so only what it casts comes back.
      for (var mtI = 0; mtI <= shL.length; mtI++) {
        var mtA = mtI < shL.length ? shadow * shL[mtI][2] : shC
        if (!(mtA > 0)) continue
        c.save()
        c.shadowColor = 'rgba(' + shRgb + ',' + +mtA.toFixed(3) + ')'
        c.shadowBlur = (mtI < shL.length ? shL[mtI][0] : 10) * s2
        c.shadowOffsetX = shD + shSd * (mtI < shL.length ? shL[mtI][1] : 3) * s2
        c.shadowOffsetY = (mtI < shL.length ? shL[mtI][1] : 3) * s2
        c.drawImage(mtC, ceX - shD / ceZs, ceY, ceW, ceH)
        c.restore()
      }
      c.drawImage(mtC, ceX, ceY, ceW, ceH)
    } else if (!(wcp3 && wcp3.draw(c, crp, ceX, ceY, ceW, ceH)) && !(svDraw && !tpG && video.play && svDraw.draw(video, c, crp, ceX, ceY, ceW, ceH, srcT))) {
      if (crp) c.drawImage(video, crp.x, crp.y, crp.w, crp.h, ceX, ceY, ceW, ceH)
      else c.drawImage(video, ceX, ceY, ceW, ceH)
    }
  } catch (e) {}
  if (barH > 0) {
    var dark = bar.kind.indexOf('dark') >= 0
    var minimal = bar.kind === 'minimal'
    // minimal-bar theme: resolved colors from ctx.data (MINIMAL_BAR_THEMES);
    // absent = the built-in graphite look
    var thm = (minimal && bar.theme) || null
    c.fillStyle = minimal ? (thm ? thm.bar : '#141417') : dark ? '#2a2a2e' : '#e9e9eb'
    c.fillRect(cardX - ceOv, cardY - ceOv, cardW + 2 * ceOv, barH + ceOv)
    c.fillStyle = dark || (minimal && !(thm && thm.light)) ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
    c.fillRect(cardX, cardY + barH - s2, cardW, s2) // hairline above the video
    var midY = cardY + barH / 2
    if (bar.showControls !== false && !minimal) {
      if (bar.kind.indexOf('mac') === 0) {
        var lights = ['#ff5f57', '#febc2e', '#28c840']
        for (var li = 0; li < 3; li++) {
          c.fillStyle = lights[li]
          c.beginPath(); c.arc(cardX + (20 + li * 20) * s2, midY, 6 * s2, 0, Math.PI * 2); c.fill()
        }
      } else {
        c.strokeStyle = dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.6)'
        c.lineWidth = 1.5 * s2
        var g = 4.5 * s2, gx = cardX + cardW - 22 * s2 // close ✕, then ▢, then — leftward
        c.beginPath()
        c.moveTo(gx - g, midY - g); c.lineTo(gx + g, midY + g)
        c.moveTo(gx + g, midY - g); c.lineTo(gx - g, midY + g)
        c.stroke()
        c.strokeRect(gx - 28 * s2 - g, midY - g, g * 2, g * 2)
        c.beginPath()
        c.moveTo(gx - 56 * s2 - g, midY); c.lineTo(gx - 56 * s2 + g, midY)
        c.stroke()
      }
    }
    // The address is the page's at the footage's own second (buP: SOURCE
    // seconds, in order), or the bar's one string when it has no track.
    var buL = bar.url, buP = (actM ? actM.barPages : d.barPages) || null
    if (buP) { for (var buI = 0; buI < buP.length && buP[buI][0] <= srcT + 1e-6; buI++) buL = buP[buI][1] }
    if (bar.showUrl !== false && buL) {
      var pillW = Math.min(cardW * 0.5, Math.max(200 * s2, cardW * 0.34))
      var pillH = barH - 16 * s2
      var px0 = cardX + (cardW - pillW) / 2, py0 = cardY + 8 * s2
      c.fillStyle = minimal ? (thm ? thm.pill : '#26262b') : dark ? '#1d1d20' : '#ffffff'
      rr(px0, py0, pillW, pillH, pillH / 2); c.fill()
      c.fillStyle = minimal ? (thm ? thm.text : '#9a9aa1') : dark ? '#a1a1a6' : '#5f5f64'
      c.font = 13 * s2 + 'px -apple-system, system-ui, sans-serif'
      c.textAlign = 'center'; c.textBaseline = 'middle'
      var label = String(buL)
      var maxTextW = pillW - 28 * s2
      if (c.measureText(label).width > maxTextW) {
        while (label.length > 1 && c.measureText(label + '\\u2026').width > maxTextW) label = label.slice(0, -1)
        label += '\\u2026'
      }
      c.fillText(label, px0 + pillW / 2, py0 + pillH / 2)
      c.textAlign = 'start'; c.textBaseline = 'alphabetic'
    }
  }
  c.restore()
  // border around the card, drawn OUTWARD like a CSS outline: the path is
  // expanded by half the width so the stroke's inner edge lands on the card's
  // own edge and never covers footage (inset, a 24px width ate 24px of the
  // recording). Outer corner radius grows with the width, the CSS-border rule;
  // a square card stays square. cfr.border is the ALPHA (0 = off) and rides
  // globalAlpha, so borderColor takes any CSS colour notation without this
  // having to parse one. Card chrome, so it scales by s2.
  if (cfr.border && !mtt) {
    var bdW = (cfr.borderWidth > 0 ? cfr.borderWidth : ${FRAME_BORDER_WIDTH_DEFAULT}) * s2
    var bdH = bdW / 2
    c.save()
    c.globalAlpha = Math.min(1, cfr.border)
    c.strokeStyle = cfr.borderColor || '${FRAME_BORDER_COLOR_DEFAULT}'
    c.lineWidth = bdW
    rr(cardX - bdH, cardY - bdH, cardW + bdW, cardH + bdW, radius > 0 ? radius + bdH : 0)
    c.stroke()
    c.restore()
  }
  // Cover crop: click effects and the cursor dot are video-anchored, so a
  // cropped-out moment must not paint over the padding — clip them to the
  // card. Contain never needs it (the video rect IS the card).
  if (fitCover) { c.save(); rr(cardX, cardY, cardW, cardH, radius); c.clip() }
  // cursor coordinate space + drawn radius (shared by click effects + the dot)
  var space = (actM ? actM.cursorSpace : d.cursorSpace) || { w: vw, h: vh }
  var curSize = ((d.cursorStyle && d.cursorStyle.size) || 24) * s2 * 0.5
  // A click's ring and orb are drawn for the pointer they bloom under: they
  // grow with its size, from what they were at 24.
  var ckSz = ((d.cursorStyle && d.cursorStyle.size) || 24) / 24
  // click effects — pure f(t): d.clicks are
  // OUTPUT-anchored records baked at lowering (sorted by ot; re-baked on every
  // edit, so they can't go stale), drawn UNDER the cursor and inside the zoom
  // transform so they scale with the camera. Locals are ck-prefixed (one var
  // scope). Effects anchor at the click point, never the smoothed cursor.
  var cks = d.clicks || []
  var ckF = d.clickFx || {}
  var ckPress = 1
  if (cks.length && !tpG && !video.__vosMissing) {
    var ckK = ckF.k || 1
    var ckPre = ckF.contact ? 0 : ${CLICK_FX_PRE}
    var ckRD = ${CLICK_RIPPLE_DUR} * (ckF.dur || 1)
    var ckPD = ${CLICK_PULSE_DUR} * (ckF.dur || 1)
    // 'highlight' keeps the ripple window too: clicks whose element rect
    // failed the lowering gates (huge/absent) fall back to a ripple per click
    var ckWin = ckF.style === 'pulse' ? ckPD : ckF.style === 'none' ? 0 : ckRD
    var ckCol = ckF.col || 0
    var ckDip = Math.min(0.3, 0.18 * ckK)
    for (var ci = 0; ci < cks.length; ci++) {
      var ck = cks[ci]
      if (ck.ot - (ckF.contact ? 0 : 0.08) > t) break // sorted: nothing later is active yet
      var ckEnd = ck.ot - ckPre + ckWin
      if (ckF.style === 'highlight' && ck.r && ck.up + ${CLICK_HIGHLIGHT_FADE} > ckEnd) ckEnd = ck.up + ${CLICK_HIGHLIGHT_FADE}
      if (ckF.press && ck.up + 0.16 > ckEnd) ckEnd = ck.up + 0.16
      if (t > ckEnd) continue
      // cross-cut guard: the on-screen source moment must still be near the
      // click's source moment, or an effect near a cut would keep painting
      // over the NEXT segment's unrelated footage
      if (Math.abs(srcT - ck.st) > 2) continue
      var ckSp = ck.sp || space
      var ckAx = dx + (ck.x / (ckSp.w || vw)) * dw
      var ckAy = dy + (ck.y / (ckSp.h || vh)) * dh
      // press dip: smoothstep down around the real mousedown (80 ms lead —
      // anticipation is what makes effects feel synced), hold through the real
      // down→up span (drags dip long), easeOutBack rebound with a slight
      // overshoot. Feeds the cursor dot's radius below.
      if (ckF.press) {
        var ckPs = 1
        if (t < ck.ot + 0.05) {
          var ckU = ckF.contact ? (t - ck.ot) / 0.05 : (t - (ck.ot - 0.08)) / 0.13
          if (ckU > 0) {
            if (ckU > 1) ckU = 1
            ckU = ckU * ckU * (3 - 2 * ckU)
            ckPs = 1 - ckDip * ckU
          }
        } else if (t <= ck.up) {
          ckPs = 1 - ckDip
        } else {
          var ckV = (t - ck.up) / 0.16
          if (ckV < 1) {
            var ckW2 = ckV - 1
            ckPs = 1 - ckDip + ckDip * (1 + 4 * ckW2 * ckW2 * ckW2 + 3 * ckW2 * ckW2)
          }
        }
        ckPress = ckPs
      }
      var ckStyle = ckF.style === 'highlight' && !ck.r ? 'ripple' : ckF.style
      if (ckStyle === 'ripple') {
        // expanding ring: cubic-out expansion, cubic fade, thinning stroke
        var ckU2 = (t - (ck.ot - ckPre)) / ckRD
        if (ckU2 >= 0 && ckU2 <= 1) {
          var ckFade = (1 - ckU2) * (1 - ckU2) * (1 - ckU2)
          var ckR = curSize * 0.8 + (1 - ckFade) * 44 * ckSz * s2 * ckK
          var ckA = Math.min(1, ckFade * 0.65 * ckK)
          var ckLw = Math.max(1.5 * s2, 3 * s2 * (1 - ckU2))
          c.save()
          if (ckCol) {
            c.strokeStyle = 'rgba(' + ckCol[0] + ',' + ckCol[1] + ',' + ckCol[2] + ',' + ckA + ')'
            c.lineWidth = ckLw
            c.beginPath(); c.arc(ckAx, ckAy, ckR, 0, Math.PI * 2); c.stroke()
            // thin white outline so accent colors read on dark content too
            c.strokeStyle = 'rgba(255,255,255,' + ckA * 0.5 + ')'
            c.lineWidth = Math.max(1, s2)
            c.beginPath(); c.arc(ckAx, ckAy, ckR + ckLw * 0.8, 0, Math.PI * 2); c.stroke()
          } else {
            // auto: the cursor dot's dual-stroke trick — dark rim under a
            // white ring, legible on any content
            c.strokeStyle = 'rgba(0,0,0,' + ckA * 0.35 + ')'
            c.lineWidth = ckLw + 2 * s2
            c.beginPath(); c.arc(ckAx, ckAy, ckR, 0, Math.PI * 2); c.stroke()
            c.strokeStyle = 'rgba(255,255,255,' + ckA + ')'
            c.lineWidth = ckLw
            c.beginPath(); c.arc(ckAx, ckAy, ckR, 0, Math.PI * 2); c.stroke()
          }
          c.restore()
        }
      } else if (ckStyle === 'pulse') {
        // soft filled orb: parabola opacity (in fast, out soft), cubic-out bloom
        var ckU3 = (t - (ck.ot - ckPre)) / ckPD
        if (ckU3 >= 0 && ckU3 <= 1) {
          var ckE3 = 1 - (1 - ckU3) * (1 - ckU3) * (1 - ckU3)
          var ckR3 = Math.max(1, 34 * ckSz * s2 * ckK * (0.35 + 0.65 * ckE3))
          var ckA3 = Math.min(1, 4 * ckU3 * (1 - ckU3) * 0.45 * ckK)
          var ckC3 = ckCol ? ckCol[0] + ',' + ckCol[1] + ',' + ckCol[2] : '255,255,255'
          var ckG = c.createRadialGradient(ckAx, ckAy, 0, ckAx, ckAy, ckR3)
          ckG.addColorStop(0, 'rgba(' + ckC3 + ',' + ckA3 + ')')
          ckG.addColorStop(1, 'rgba(' + ckC3 + ',0)')
          c.save()
          c.fillStyle = ckG
          c.beginPath(); c.arc(ckAx, ckAy, ckR3, 0, Math.PI * 2); c.fill()
          c.restore()
        }
      } else if (ckStyle === 'highlight') {
        // element glow (unique to DOM capture): rounded-rect around the
        // clicked element's rect — fast smoothstep in, hold while pressed,
        // quadratic fade after release
        var ckIn = (t - (ck.ot - ckPre)) / 0.08
        if (ckIn > 0) {
          if (ckIn > 1) ckIn = 1
          ckIn = ckIn * ckIn * (3 - 2 * ckIn)
          var ckOut = 1
          if (t > ck.up) {
            var ckV2 = (t - ck.up) / ${CLICK_HIGHLIGHT_FADE}
            ckOut = ckV2 >= 1 ? 0 : (1 - ckV2) * (1 - ckV2)
          }
          var ckA4 = Math.min(1, ckIn * ckOut * 0.9 * ckK)
          if (ckA4 > 0.004) {
            var ckRX = dx + (ck.r[0] / (space.w || vw)) * dw
            var ckRY = dy + (ck.r[1] / (space.h || vh)) * dh
            var ckRW = (ck.r[2] / (space.w || vw)) * dw
            var ckRH = (ck.r[3] / (space.h || vh)) * dh
            var ckRad = Math.min(10 * s2, ckRH / 2)
            var ckC4 = ckCol ? ckCol[0] + ',' + ckCol[1] + ',' + ckCol[2] : '255,255,255'
            c.save()
            // dark rim under the glowing stroke — legible on light content too
            c.strokeStyle = 'rgba(0,0,0,' + ckA4 * 0.35 + ')'
            c.lineWidth = 4 * s2
            rr(ckRX, ckRY, ckRW, ckRH, ckRad); c.stroke()
            c.shadowColor = 'rgba(' + ckC4 + ',' + ckA4 * 0.4 + ')'
            c.shadowBlur = 12 * s2
            c.strokeStyle = 'rgba(' + ckC4 + ',' + ckA4 + ')'
            c.lineWidth = 2 * s2
            rr(ckRX, ckRY, ckRW, ckRH, ckRad); c.stroke()
            c.restore()
          }
        }
      }
    }
  }

  // pinned layers' marks — a standing ring or underline on a layer's
  // REFERENT for the layer's life (d.pins: OUTPUT-anchored records baked at
  // lowering, the referent in normalised video fractions). Painted inside the
  // zoom transform so the mark sits on the element under any level or pose,
  // at a constant on-screen weight (÷ ceZs), with the layer's own entrance
  // and exit. Locals are pn-prefixed (one var scope). Skipped on the ghost
  // pass like the effects.
  var pns = d.pins || []
  if (pns.length && !tpG) {
    for (var pi = 0; pi < pns.length; pi++) {
      var pn = pns[pi]
      if (!pn.mark || pn.mark === 'none') continue
      var pnT = t - pn.start
      if (pnT < 0 || pnT > pn.dur) continue
      var pnA = 1
      if (pnT < 0.35) { var pnU = pnT / 0.35; pnA = 1 - Math.pow(1 - pnU, 3) }
      if (pn.dur - pnT < 0.35) { var pnV = (pn.dur - pnT) / 0.35; pnA = Math.min(pnA, 1 - Math.pow(1 - pnV, 3)) }
      if (pnA <= 0.004) continue
      var pnX = dx + pn.x * dw, pnY = dy + pn.y * dh, pnW = pn.w * dw, pnH = pn.h * dh
      // a carried referent (a drag): moved by where the pointer has taken
      // it at the on-screen source moment, held at the release
      if (pn.carry) {
        var pcC = (actM ? actM.cursor : d.cursor) || []
        var pcT = Math.max(pn.carry.t0, Math.min(pn.carry.t1, srcT))
        var pcx = -1, pcy = -1
        for (var pk = 0; pk < pcC.length; pk++) { if (pcC[pk].t <= pcT) { pcx = pcC[pk].x; pcy = pcC[pk].y } }
        if (pcx >= 0) { pnX += (pcx / (space.w || vw) - pn.carry.x0) * dw; pnY += (pcy / (space.h || vh) - pn.carry.y0) * dh }
      }
      var pnLw = 2 * s2 / ceZs, pnPad = 6 * s2 / ceZs
      var pnCol = pn.color || 'rgba(255,255,255,0.95)'
      c.save()
      c.globalAlpha = pnA
      if (pn.mark === 'underline') {
        // a bar under the referent: dark rim, then the ink
        var pnBy = pnY + pnH + pnPad * 0.5
        c.fillStyle = 'rgba(0,0,0,0.35)'
        c.fillRect(pnX - pnLw, pnBy - pnLw, pnW + pnLw * 2, pnLw * 1.5 + pnLw * 2)
        c.fillStyle = pnCol
        c.fillRect(pnX, pnBy, pnW, pnLw * 1.5)
      } else {
        // a ring around the referent: the cursor's dual stroke, a dark rim
        // under the ink, legible on any content
        c.lineWidth = pnLw + 2 * s2 / ceZs
        c.strokeStyle = 'rgba(0,0,0,0.35)'
        rr(pnX - pnPad, pnY - pnPad, pnW + pnPad * 2, pnH + pnPad * 2, pnPad, c); c.stroke()
        c.lineWidth = pnLw
        c.strokeStyle = pnCol
        rr(pnX - pnPad, pnY - pnPad, pnW + pnPad * 2, pnH + pnPad * 2, pnPad, c); c.stroke()
      }
      c.restore()
    }
  }

  // cursor (SOURCE-anchored samples, read at the on-screen source moment).
  // The dot is the only thing cursorStyle.visible hides — the track still drives
  // cursor-follow zoom, and click effects draw above on their own switch.
  // Undefined reads as visible so pre-toggle docs are unchanged. The ranges
  // in cursorStyle.off hide the dot the same way, by time (cxoF).
  var cur = (actM ? actM.cursor : d.cursor) || []
  if (cur.length && !video.__vosMissing && !(d.cursorStyle && d.cursorStyle.visible === false)) {
    var cuP = mbCurAt(cur, srcT)
    var ax = dx + (cuP[0] / (space.w || vw)) * dw
    var ay = dy + (cuP[1] / (space.h || vh)) * dh
    // Idle fade: a sparse SOURCE-time opacity curve baked by cursorIdleFade.
    // Linear between keys — opacity needs no easing, and the ramps are already
    // shaped by where the keys sit. Absent/empty = the cursor never dwells.
    var cuA = 1, cuK = actM ? actM.cursorFade : d.cursorFade
    if (cuK && cuK.length) {
      if (srcT <= cuK[0].t) cuA = cuK[0].a
      else if (srcT >= cuK[cuK.length - 1].t) cuA = cuK[cuK.length - 1].a
      else {
        for (var cuJ = 1; cuJ < cuK.length; cuJ++) {
          if (cuK[cuJ].t >= srcT) {
            var cuB = cuK[cuJ - 1], cuC = cuK[cuJ]
            cuA = cuB.a + (cuC.a - cuB.a) * ((srcT - cuB.t) / ((cuC.t - cuB.t) || 1))
            break
          }
        }
      }
    }
    // Across a boundary the dot is ONE, drawn in frame space on the
    // overlay layer (the lerp after the passes), never on a card that is
    // moving: each pass leaves its point, mapped out of the zoom.
    if (trOut) {
      var tqX = ax, tqY = ay
      if (lvl > 1.001 && !d.zoomSuppressed) {
        if (camStage) { tqX = cox + (ax - wcx) * lvl; tqY = coy + (ay - wcy) * lvl }
        else { tqX = fx + (ax - fx) * lvl; tqY = fy + (ay - fy) * lvl }
      }
      if (tpG) trQa = [tqX, tqY]
      else { trQb = [tqX, tqY]; trQs = curSize * ckPress; trQw = s2 }
    } else if (cuA * cxoF > 0.01) {
      if (mbOne) {
        // left out of the one paint: smeared over the resampled card below
        mbDot = { r: curSize * ckPress, a: cuA * cxoF, lw: 2 * s2 }
      } else if (mbCurN > 1) {
        // The dot moving over a still card: the mean of its copies laid over
        // the one paint, which over a card that does not move is the average
        // exactly.
        // The card's own clip (a cover fit) is still on c and cuts it.
        var mbT = c.getTransform()
        mbDotSmear(c, cv, mbCurN, function (j) {
          var p = mbCurAt(cur, srcT + mbSrcD(((j + 0.5) / mbCurN - 0.5) * mbSh))
          return [dx + (p[0] / (space.w || vw)) * dw, dy + (p[1] / (space.h || vh)) * dh, mbT.a, mbT.e, mbT.f]
        }, curSize * ckPress, cuA * cxoF, 2 * s2, null)
      } else {
        drawCur(c, ax, ay, curSize * ckPress, cuA * cxoF, 2 * s2)
      }
    }
  }
  if (fitCover) c.restore()
  c.restore()
  if (mbOne) {
    // Back to the live card: the one paint is resampled into it along the
    // camera's path, and the dot laid over as its own smear, each copy under
    // the pose of its own moment.
    var mbFrom = { cv: cv, c: c }
    c = lvC; cv = lvCv
    var mbOx = (cW - W) / 2, mbOy = (cH - H) / 2
    mb2dPass(c, cv, mbFrom, mbOne, mbPose(TL.sample(mbZt, mbBase + (0.5 / mbOne - 0.5) * mbSh, TL.lerpArray)), mbPose(TL.sample(mbZt, mbBase + (0.5 - 0.5 / mbOne) * mbSh, TL.lerpArray)), mbOx, mbOy, mbMg)
    if (mbDot) {
      var mbDn = mbCt > 1 ? Math.max(2, Math.min(${MOTION_BLUR_TAPS}, Math.ceil(mbCt / ${MOTION_BLUR_STEP}))) : 1
      mbDotSmear(c, cv, mbDn, function (j) {
        var off = ((j + 0.5) / mbDn - 0.5) * mbSh
        var ps = mbPose(TL.sample(mbZt, mbBase + off, TL.lerpArray))
        var p = mbCurAt(cur, srcT + mbSrcD(off))
        return [dx + (p[0] / (space.w || vw)) * dw, dy + (p[1] / (space.h || vh)) * dh, ps[0], ps[1] + mbOx, ps[2] + mbOy]
      }, mbDot.r, mbDot.a, mbDot.lw, fitCover ? [cardX, cardY, cardW, cardH, radius] : null)
    }
  }
  break
  }
  if (tpG && gh.texture) gh.texture.needsUpdate = true
  }

  // --- OVERLAY layer (screen-space plane, never tilts): the cam bubble, the
  // recording's own footage. Text/image/video overlay CLIPS are the studio
  // stack entry's (studioEntry.ts): they paint on their own layer in
  // ctx.overlayScene, above this one. Painted to ovC (its own canvas at
  // runtime; the card c2d under stubs). Redraw + re-upload only while the
  // bubble is active (a video → every frame), on resize, or once when it turns
  // off (to clear) — so a cam-less take never uploads the overlay after frame 1.
  var camV = amId ? null : r.cam, camS = d.cam || {}
  var camOn = !camS.window || (srcT >= camS.window.in && srcT <= camS.window.out)
  // Readiness is STICKY: readyState drops to HAVE_METADATA while a seek is in
  // flight, so gating each frame on it makes the bubble vanish on every scrub
  // step (the screen video is drawn ungated and just shows its retained frame).
  // Wait only for the FIRST decoded frame, then keep drawing through seeks.
  if (camV && camV.readyState >= 2) r.camHasFrame = true
  var camActiveNow = !!(camV && camOn && camS.visible !== false && r.camHasFrame)
  // A pinned layer's leader is live for the layer's life: the overlay layer
  // repaints while one is up (the referent moves with the camera).
  var pqs = d.pins || [], pqLive = false
  for (var pl = 0; pl < pqs.length; pl++) {
    var pq0 = pqs[pl]
    if (pq0.leader && t >= pq0.start && t <= pq0.start + pq0.dur) { pqLive = true; break }
  }
  var ovSig = W + 'x' + H
  var ovDirty = ov.sig !== ovSig || camActiveNow || ov.active || !!trOut || pqLive
  if (ovDirty) {
  ovC.clearRect(0, 0, W, H)
  // webcam bubble — pinned to the frame corner regardless of card tilt/zoom.
  if (camActiveNow) {
    // Cam pose track: [x, y, size] frame fractions sampled at t — wins
    // over the static pose while spans exist. camPoseOverride is ephemeral
    // editor state (the zoomSuppressed seam): the selected span's settled
    // pose while paused, merged by the host, never persisted.
    var camP = d.camPoseOverride || null
    var camTk = d.camTrack
    if (!camP && camTk && camTk.keyframes && camTk.keyframes.length) camP = TL.sample(camTk, t, TL.lerpArray)
    var diam = Math.max(40, (camP ? camP[2] : (camS.size || 0.25)) * H)
    var mg = 24 * s
    var pos = camS.position || 'bottom-left'
    // Free placement: x/y are the bubble CENTER as frame fractions and
    // win over the corner anchor when present; a sampled pose wins over both.
    var bx = camP ? camP[0] * W - diam / 2 : camS.x != null ? camS.x * W - diam / 2 : pos.indexOf('right') >= 0 ? W - mg - diam : mg
    var by = camP ? camP[1] * H - diam / 2 : camS.y != null ? camS.y * H - diam / 2 : pos.indexOf('top') >= 0 ? mg : H - mg - diam
    // The bubble's look is three knobs with the old paint as every default
    // (decided 2026-08-24: the defaults must stay editable): radius
    // (rounded only, 18), shadow ('soft'), border (3px white at 0.9).
    var rd = camS.shape === 'rounded' ? (camS.radius != null ? camS.radius : 18) * s : diam / 2
    var cw = camV.videoWidth || 16, ch = camV.videoHeight || 9
    var sc2 = Math.max(diam / cw, diam / ch)
    var sw = cw * sc2, sh = ch * sc2
    var sx = bx + (diam - sw) / 2, sy = by + (diam - sh) / 2
    var camShadow = camS.shadow || 'soft'
    if (camShadow !== 'none') {
      ovC.save()
      ovC.shadowColor = camShadow === 'strong' ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.4)'
      ovC.shadowBlur = (camShadow === 'strong' ? 60 : 30) * s
      ovC.shadowOffsetY = (camShadow === 'strong' ? 20 : 10) * s
      ovC.fillStyle = '#000'
      rr(bx, by, diam, diam, rd, ovC); ovC.fill()
      ovC.restore()
    }
    ovC.save()
    rr(bx, by, diam, diam, rd, ovC); ovC.clip()
    if (camS.mirror) { ovC.translate(bx * 2 + diam, 0); ovC.scale(-1, 1) } // mirror about bubble center
    try { ovC.drawImage(camV, sx, sy, sw, sh) } catch (e) {}
    ovC.restore()
    var camBW = camS.border ? camS.border.width : 3
    if (camBW > 0) {
      ovC.save()
      ovC.strokeStyle = (camS.border && camS.border.color) || 'rgba(255,255,255,0.9)'; ovC.lineWidth = camBW * s
      rr(bx, by, diam, diam, rd, ovC); ovC.stroke()
      ovC.restore()
    }
  }
  // pinned layers' leaders — a hairline from the layer's near edge (the
  // baked tip track, clip-local frame fractions) to the referent's near
  // edge, the referent mapped through the camera the way the boundary dot
  // is, with a dot at the referent. Fades with the layer; rides the rise
  // entrance so the line meets the card as it lands.
  if (pqLive) {
    for (var pj = 0; pj < pqs.length; pj++) {
      var pq = pqs[pj]
      if (!pq.leader) continue
      var pqT = t - pq.start
      if (pqT < 0 || pqT > pq.dur) continue
      var pqA = 1, pqRise = 0
      if (pqT < 0.35) {
        var pqU = 1 - Math.pow(1 - pqT / 0.35, 3)
        pqA = pqU
        if (pq.enter === 'rise') pqRise = (1 - pqU) * 24 * s
      }
      if (pq.dur - pqT < 0.35) { var pqV = (pq.dur - pqT) / 0.35; pqA = Math.min(pqA, 1 - Math.pow(1 - pqV, 3)) }
      if (pqA <= 0.004 || !pq.tip || !pq.tip.keyframes || !pq.tip.keyframes.length) continue
      var pqTip = TL.sample(pq.tip, pqT, TL.lerpArray)
      var pqTx = pqTip[0] * W, pqTy = pqTip[1] * H + pqRise
      // the referent's corners in frame space under the live camera
      var pqAx = dx + pq.x * dw, pqAy = dy + pq.y * dh
      var pqBx = dx + (pq.x + pq.w) * dw, pqBy = dy + (pq.y + pq.h) * dh
      if (pq.carry) {
        var pqcT = Math.max(pq.carry.t0, Math.min(pq.carry.t1, srcT))
        var pqcx = -1, pqcy = -1
        for (var pqk = 0; pqk < cur.length; pqk++) { if (cur[pqk].t <= pqcT) { pqcx = cur[pqk].x; pqcy = cur[pqk].y } }
        if (pqcx >= 0) {
          var pqOx = (pqcx / (space.w || vw) - pq.carry.x0) * dw, pqOy = (pqcy / (space.h || vh) - pq.carry.y0) * dh
          pqAx += pqOx; pqBx += pqOx; pqAy += pqOy; pqBy += pqOy
        }
      }
      if (lvl > 1.001 && !d.zoomSuppressed) {
        if (camStage) {
          pqAx = cox + (pqAx - wcx) * lvl; pqAy = coy + (pqAy - wcy) * lvl
          pqBx = cox + (pqBx - wcx) * lvl; pqBy = coy + (pqBy - wcy) * lvl
        } else {
          pqAx = fx + (pqAx - fx) * lvl; pqAy = fy + (pqAy - fy) * lvl
          pqBx = fx + (pqBx - fx) * lvl; pqBy = fy + (pqBy - fy) * lvl
        }
      }
      var pqRx = pq.side === 'right' ? pqBx : pq.side === 'left' ? pqAx : (pqAx + pqBx) / 2
      var pqRy = pq.side === 'below' ? pqBy : pq.side === 'above' ? pqAy : (pqAy + pqBy) / 2
      var pqCol = pq.color || 'rgba(255,255,255,0.95)'
      var pqLw = 2 * s
      ovC.save()
      ovC.globalAlpha = pqA
      ovC.lineCap = 'round'
      ovC.strokeStyle = 'rgba(0,0,0,0.35)'; ovC.lineWidth = pqLw + 2 * s
      ovC.beginPath(); ovC.moveTo(pqTx, pqTy); ovC.lineTo(pqRx, pqRy); ovC.stroke()
      ovC.strokeStyle = pqCol; ovC.lineWidth = pqLw
      ovC.beginPath(); ovC.moveTo(pqTx, pqTy); ovC.lineTo(pqRx, pqRy); ovC.stroke()
      ovC.fillStyle = 'rgba(0,0,0,0.35)'
      ovC.beginPath(); ovC.arc(pqRx, pqRy, 5 * s, 0, Math.PI * 2); ovC.fill()
      ovC.fillStyle = pqCol
      ovC.beginPath(); ovC.arc(pqRx, pqRy, 4 * s, 0, Math.PI * 2); ovC.fill()
      ovC.restore()
    }
  }
  // The boundary dot: the outgoing card's last cursor point and the
  // incoming's current one, each carried by its card's move, one dot on
  // the eased lerp between them (the idle fade never fires across a page
  // change). It lands on the incoming's own dot as the window closes.
  if (trOut && (trQa || trQb) && !(d.cursorStyle && d.cursorStyle.visible === false)) {
    var tqA = trQa || trQb, tqB = trQb || trQa
    var tqP = trEase((t - trA.t) / trA.d)
    var tqAx = (tqA[0] - W / 2) * trGsc + W / 2 + trGox * W, tqAy = (tqA[1] - H / 2) * trGsc + H / 2 - trGoy * H
    var tqBx = (tqB[0] - W / 2) * trSc + W / 2 + trOx * W, tqBy = (tqB[1] - H / 2) * trSc + H / 2 - trOy * H
    var tqX2 = tqAx + (tqBx - tqAx) * tqP, tqY2 = tqAy + (tqBy - tqAy) * tqP
    // A slide pulls the two cards a frame apart, so the lerp would cross
    // the bare ground between them: the dot rides the card that holds
    // more of the frame instead, moved with it, and only a card's own
    // point is ever drawn on that card.
    var tqOn = true
    if (trOut.kind === 'slide' || (trIn && trIn.kind === 'slide')) {
      var tqOut = Math.abs(trGox) + Math.abs(trGoy) <= Math.abs(trOx) + Math.abs(trOy)
      tqOn = tqOut ? !!trQa : !!trQb
      tqX2 = tqOut ? tqAx : tqBx; tqY2 = tqOut ? tqAy : tqBy
    }
    var tqR = trQs || (((d.cursorStyle && d.cursorStyle.size) || 24) * s * 0.5)
    if (tqOn && cxoF > 0.01) drawCur(ovC, tqX2, tqY2, tqR, cxoF, 2 * (trQw || s))
  }
  ov.sig = ovSig
  ov.active = camActiveNow || !!trOut || pqLive
  if (ov.texture) ov.texture.needsUpdate = true
  }

  // --- card presentation (compositor v2): the card's pose is the TILT
  // TRACK and nothing else (decided 2026-08-03 — a lean is a moment in time,
  // so it lives on the timeline; the static rest pose, entrance, exit, float
  // and glow are gone with the Card panel). No spans ⇒ no track ⇒ identity,
  // which is pixel-identical to the pre-v2 fullscreen quad. Mipmaps and
  // anisotropy switch on when the card actually tilts (minification would
  // otherwise shimmer). d.tiltSuppressed is pure editor ui state (the
  // zoomSuppressed seam): on-canvas edit overlays mirror UNtilted card
  // geometry, so edit views need the flat card.
  if (card.mesh) {
    var rx = 0, ry = 0
    var tk = d.tiltTrack
    if (tk && tk.keyframes && tk.keyframes.length && !d.tiltSuppressed) {
      var tkv = TL.sample(tk, t, TL.lerpArray)
      rx = tkv[0] * Math.PI / 180
      ry = tkv[1] * Math.PI / 180
    }
    card.mesh.rotation.x = rx
    card.mesh.rotation.y = ry
    // The card's pose through an entrance or an end card: [scale, dy,
    // opacity]; absent = the rest pose, exactly as before the track existed.
    // dy is a fraction of the FRAME plane's height (not the geometry's,
    // which the overscan grows).
    var cpk = d.cardPoseTrack
    var cpH = 2 * ${Math.abs(CARD_Z)} * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
    var cpv = null
    if (cpk && cpk.keyframes && cpk.keyframes.length) cpv = TL.sample(cpk, t, TL.lerpArray)
    // The pose track, then a boundary's enter on top: a slide is an offset
    // in plane widths and heights, a fade an opacity, a scale both. Outside
    // both, every term is its rest value.
    //
    // EVERY field is written EVERY frame, so the pose is a pure function of
    // t. A pose restored only when some field looked off-rest kept whatever
    // the last frame left in the fields it did not look at: a fade moves
    // opacity alone, so a scrub that jumped out of one mid-window left the
    // card translucent until something else moved it.
    var cpS = (cpv ? cpv[0] : 1) * trSc
    var cpO = (cpv ? cpv[2] : 1) * trOp
    if (card.mesh.scale) { card.mesh.scale.x = cpS; card.mesh.scale.y = cpS }
    if (card.mesh.position) {
      card.mesh.position.x = trOx * cpH * (W / H)
      card.mesh.position.y = ((cpv ? cpv[1] : 0) + trOy) * cpH
    }
    if (card.mesh.material) card.mesh.material.opacity = cpO
    // Gone past its clip: the mesh leaves the scene, not just its paint.
    card.mesh.visible = cpO > 0.001
    var tilted = rx * rx + ry * ry > 1e-6
    if (card.texture && card.texture.generateMipmaps !== tilted) {
      var THREE2 = ctx.THREE
      card.texture.generateMipmaps = tilted
      card.texture.minFilter = tilted && THREE2 ? THREE2.LinearMipmapLinearFilter : (THREE2 ? THREE2.LinearFilter : card.texture.minFilter)
      if (tilted && ctx.renderer && ctx.renderer.capabilities && card.texture.anisotropy !== undefined) {
        card.texture.anisotropy = ctx.renderer.capabilities.getMaxAnisotropy ? ctx.renderer.capabilities.getMaxAnisotropy() : 1
      }
      card.texture.needsUpdate = true
    }
  }

  // The ghost plane: posed as the card stood at the boundary (its lean, its
  // pose), then moved by its exit; hidden while no boundary is crossing.
  if (r.ghost && r.ghost.mesh) {
    var gm = r.ghost.mesh
    if (trOut && gh === r.ghost) {
      var gtT = trA.t - 0.001
      var grx = 0, gry = 0
      var gtk = d.tiltTrack
      if (gtk && gtk.keyframes && gtk.keyframes.length && !d.tiltSuppressed) { var gtv = TL.sample(gtk, gtT, TL.lerpArray); grx = gtv[0] * Math.PI / 180; gry = gtv[1] * Math.PI / 180 }
      gm.rotation.x = grx; gm.rotation.y = gry
      var gpv = [1, 0, 1]
      var gpk = d.cardPoseTrack
      if (gpk && gpk.keyframes && gpk.keyframes.length) gpv = TL.sample(gpk, gtT, TL.lerpArray)
      var gpH = 2 * ${Math.abs(CARD_Z)} * Math.tan(${CARD_FOV} * Math.PI / 180 / 2)
      var gS = gpv[0] * trGsc, gO = gpv[2] * trGop
      gm.scale.x = gS; gm.scale.y = gS
      gm.position.x = trGox * gpH * (W / H)
      gm.position.y = (gpv[1] + trGoy) * gpH
      if (gm.material) gm.material.opacity = gO
      gm.visible = gO > 0.001
    } else if (gm.visible !== false) gm.visible = false
  }

  // The card layer redraws every frame (dynamic content); bg/overlay uploads are
  // gated inside their blocks (dirty-tracking above).
  if (card.texture) card.texture.needsUpdate = true

  // verification hook (no-op unless the harness sets window.__STUDIO_DEBUG__).
  // cv = the CARD 2D canvas; bgCv/ovCv are the background/overlay layers (v2).
  if (typeof window !== 'undefined' && window.__STUDIO_DEBUG__) {
    window.__studioDebug = { cv: cv, bgCv: bg.canvas, ovCv: ov.canvas, W: W, H: H, glW: gl && gl.width, glH: gl && gl.height, t: t, canvases: document.querySelectorAll('canvas').length }
  }
}`

/**
 * The shared layers as the studio entry's data: overlay clips (presets resolved
 * to plain values HERE, ON_FRAME reads no registry), 3D props (numbers resolved
 * HERE), the extra font faces SETUP awaits. Every key is omitted when its layer
 * is absent — data byte parity for docs that never touched it. Both anchors
 * call this with their own output duration.
 */
export function studioLayerData(
  input: {
    overlays?: OverlayClip[]
    objects?: ObjectClip[]
    audio?: AudioClip[]
  },
  duration: number,
  /**
   * Pinned layers' placements by clip id (resolvePins): a pinned clip's
   * track is its place beside its referent through the camera, in the
   * same clip-local shape a `motion` pose bakes to. Absent for a program
   * document, which has no referents.
   */
  pins?: ReadonlyMap<string, PinPlacement>,
): Record<string, unknown> {
  // Both anchors bake their layers here, so this is where the retired text
  // spelling is read: a layer that still carries `emphasis` paints as runs
  // whichever kind of document holds it.
  // A layer reaches here placed (resolveOverlayAnchors gave an anchored
  // one its start); one still without a start resolved nowhere and has
  // no time to play at, so it is left out (validate refuses it).
  const layers = placedOverlays(migrateText(input))
  // A media layer resolves against the RECORDING it rides (a program
  // document has no media to show).
  const rec = 'source' in layers ? (layers as unknown as ProjectDoc) : null
  // A clip that is itself a voice never ducks: it is what the music goes
  // under. The curve its playing asks for is written only when something
  // ducks, so a document without both lowers byte for byte as it did.
  const ducks = (c: AudioClip) => !!c.duck && !isVoiceSound(c)
  const anyDucks = (layers.audio ?? []).some(ducks)
  // Two voices can be on a take: the clips that are one, and the take's own
  // (its mic), known by where it speaks. The music is under whichever is
  // speaking, once.
  const clipDuck = anyDucks ? voiceDuckCurve(layers.audio, duration) : []
  const micDuck = anyDucks && rec ? micDuckCurve(rec, duration) : []
  const voiceDuck =
    clipDuck.length && micDuck.length
      ? mergeDuckCurves(clipDuck, micDuck)
      : clipDuck.length
        ? clipDuck
        : micDuck
  return {
    // Music/SFX clips with their gain envelopes baked (shared truth for the
    // preview scheduler and the export's offline mix).
    // A measured `normalize` sets the gain (it may exceed 1); a clip with
    // no target keeps its own, byte for byte.
    audio: (layers.audio ?? []).map((c) => {
      const g = clipGain(c)
      return {
        key: c.key,
        start: round(c.start),
        in: round(c.in),
        out: round(c.out),
        gain: round(g.basis === 'normalize' ? g.gain : c.gain),
        loop: !!c.loop,
        len: round(clipLength(c)),
        duck: ducks(c),
        env: clipEnvelope(c).map((p) => ({ t: round(p.t), g: round(p.g) })),
      }
    }),
    // The duck curve, from the document alone: the music is lowered while
    // a voice CLIP plays (`voiceDuckCurve`) and while the take's own voice
    // speaks (`micDuckCurve`, from the speech the document keeps). A take
    // whose speech nobody has measured has no second half here: a host that
    // decodes the voice measures it (`speechSpans`), joins its curve with
    // `mergeDuckCurves` and writes the speech into the document it saves.
    ...(voiceDuck.length ? { duckEnv: voiceDuck } : {}),
    // Object clips: numbers resolved HERE; shapes are the drafted engine spec.
    ...(layers.objects && layers.objects.length
      ? {
          objects: layers.objects.map((o) => ({
            id: o.id,
            asset:
              o.asset.kind === 'primitive'
                ? {
                    kind: 'primitive',
                    shape: o.asset.shape,
                    color: o.asset.color ?? '#e4e4e7',
                  }
                : o.asset.kind === 'text3d'
                  ? resolveText3dAsset(o.asset)
                  : { kind: 'gltf', key: o.asset.key },
            ...(o.span
              ? {
                  span: {
                    start: round(o.span.start),
                    duration: round(o.span.duration),
                  },
                }
              : {}),
            x: round(o.transform3d.x),
            y: round(o.transform3d.y),
            z: round(o.transform3d.z),
            rx: round(o.transform3d.rx),
            ry: round(o.transform3d.ry),
            rz: round(o.transform3d.rz),
            scale: round(o.transform3d.scale || OBJECT_DEFAULT_SCALE),
            anim: idleKey(o),
            // Pose keyframes: clip-local [x,y,z,rx,ry,rz,scale] track,
            // sampled at t − span.start. Omitted when absent — parity.
            ...(() => {
              if (!o.motion || !o.motion.length) return {}
              const mb = objectMotionBase(o)
              const track = motionTrack(
                mb,
                objectMotionKeys(o, mb),
                o.span?.duration ?? duration,
              )
              return track.keyframes.length ? { track } : {}
            })(),
          })),
        }
      : {}),
    // Text overlays: presets resolved to plain values HERE (ON_FRAME reads
    // no registry). Omitted when absent/empty — byte parity for docs without them.
    // Full face list for SETUP's cold-load await (export parity). Baked only
    // when overrides add faces beyond the base three — old-doc data parity;
    // SETUP falls back to the base literal.
    ...(layers.overlays &&
    overlayFontFaces(layers).length > OVERLAY_FONT_FACES.length
      ? { overlayFonts: overlayFontFaces(layers) }
      : {}),
    ...(layers.overlays && layers.overlays.length
      ? {
          overlays: layers.overlays.map((o) => {
            const base = {
              id: o.id,
              kind: o.kind,
              start: round(o.start!),
              dur: round(Math.max(OVERLAY_MIN_DURATION, o.duration)),
              x: round(o.transform.x),
              y: round(o.transform.y),
              scale: round(o.transform.scale || 1),
              rot: round(o.transform.rotation || 0),
              enter: enterKey(o),
              exit: exitKey(o),
              // Pose keyframes: a CLIP-LOCAL [x, y, scale, rot, opacity]
              // track, sampled in ON_FRAME at t − start. Omitted when the clip
              // has no motion — data byte parity.
              ...(() => {
                const pinned = pins?.get(o.id)
                if (pinned) return { track: pinned.track }
                if (!o.motion || !o.motion.length) return {}
                const mb = overlayMotionBase(o)
                const track = motionTrack(
                  mb,
                  overlayMotionKeys(o, mb),
                  Math.max(OVERLAY_MIN_DURATION, o.duration),
                )
                return track.keyframes.length ? { track } : {}
              })(),
            }
            if (o.kind === 'html') {
              // An HTML layer lowers to an IMAGE clip carrying its SOURCE:
              // setup builds the picture into the cache under a
              // content-addressed key and every paint path downstream is the
              // one a picture already takes. The key is a cache handle, never
              // a URL; nothing must ever fetch it. The compositor adds no
              // chrome (the painter casts a clip's shadow from its BOX, and a
              // layer is mostly transparent bleed, so a 'soft' default came
              // out as a black rectangle): the CSS is the chrome.
              const hl = htmlLayerPayload(o)
              return {
                ...base,
                kind: 'image',
                key: hl.key,
                w: round(hl.width),
                radius: 0,
                shadow: 'none',
                opacity: round(o.opacity ?? 1),
                html: hl.html,
              }
            }
            if (o.kind !== 'text') {
              // Media overlay: sized by frame-width fraction; corners in design
              // px; video time is clip-local (ON_FRAME seeks el to t − start).
              // A `media:<id>` key shows a DOCUMENT media: the reference
              // resolves to the media's own key here, the media's kind wins,
              // and its facts (the cursor track in its space, the clicks,
              // the recorded page) ride the clip for the card painter.
              const lm = rec ? layerMedia(rec, o.key) : null
              const lmImage = lm
                ? lm.sourceKind === 'image'
                : o.kind === 'image'
              const lmCard = o.frame
                ? {
                    bar: {
                      kind: o.frame.browserBar?.kind ?? 'none',
                      url:
                        o.frame.browserBar?.url ??
                        (lm ? pageDisplayUrl(lm.meta.pageUrl) : ''),
                      // The layer's clock is its footage's: the pill
                      // follows the page as the take's own bar does.
                      ...(lm
                        ? barPagesData(
                            {
                              kind: o.frame.browserBar?.kind ?? 'none',
                              url:
                                o.frame.browserBar?.url ??
                                pageDisplayUrl(lm.meta.pageUrl),
                              showUrl: o.frame.browserBar?.showUrl ?? true,
                              host:
                                o.frame.browserBar?.host ??
                                rec?.frame?.browserBar?.host,
                            },
                            lm.meta,
                            o.frame.browserBar?.host !== undefined
                              ? lm.meta.pageUrl
                              : rec?.source.meta.pageUrl,
                            'pages',
                          )
                        : {}),
                      showUrl: o.frame.browserBar?.showUrl ?? true,
                      showControls: o.frame.browserBar?.showControls ?? true,
                      height: o.frame.browserBar?.height ?? 44,
                      ...(o.frame.browserBar?.theme
                        ? { theme: o.frame.browserBar.theme }
                        : {}),
                    },
                    lean: [
                      round(o.frame.lean?.rx ?? 0),
                      round(o.frame.lean?.ry ?? 0),
                    ],
                    shadow: o.frame.shadow ?? LAYER_CARD_SHADOW,
                    shadowContact: o.frame.shadowContact ?? 0,
                    ...(o.frame.shadowColor
                      ? { shadowColor: o.frame.shadowColor }
                      : {}),
                    // The frame's light: a layer's card is thrown the way
                    // the footage's is.
                    ...(rec?.frame?.shadowSide
                      ? { shadowSide: rec.frame.shadowSide }
                      : {}),
                  }
                : null
              const lmFacts =
                lm && o.frame && o.frame.cursor !== false && lm.cursor.length
                  ? (() => {
                      const lfx = rec!.cursor.clickFx
                      const sm = smoothCursor(lm.cursor, {
                        factor: rec!.cursor.smoothing,
                        contact: rec!.cursor.contact,
                        preserveTiming: rec!.cursor.preserveTiming,
                        dragDelayMs: rec!.cursor.dragDelayMs,
                        precision: rec!.cursor.precision?.filter((r) =>
                          lm === rec!.source
                            ? !r.media
                            : rec!.media?.some(
                                (m) => m === lm && m.id === r.media,
                              ),
                        ),
                        clickSnap: lfx.style !== 'none' || lfx.press,
                      })
                      const clicks: { t: number; x: number; y: number }[] = []
                      for (const ev of lm.cursor) {
                        if (ev.type === 'down')
                          clicks.push({
                            t: round(ev.t / 1000),
                            x: round(ev.x),
                            y: round(ev.y),
                          })
                      }
                      return {
                        cur: {
                          pts: cursorSamples(sm),
                          space: { w: lm.meta.width, h: lm.meta.height },
                          size: rec!.cursor.size,
                          clicks,
                          // The take's cursor-off ranges (OUTPUT time),
                          // only when there are any.
                          ...(rec!.cursor.off?.length
                            ? { off: rec!.cursor.off }
                            : {}),
                        },
                      }
                    })()
                  : {}
              return {
                ...base,
                ...(lm ? { kind: lmImage ? 'image' : 'video' } : {}),
                key: lm ? lm.videoKey : o.key,
                ...(lm && (lm.crop ?? matteCrop(lm.meta))
                  ? { crop: lm.crop ?? matteCrop(lm.meta) }
                  : {}),
                ...(lmCard ? { card: lmCard } : {}),
                ...lmFacts,
                w: round(o.width ?? OVERLAY_MEDIA_DEFAULT_WIDTH),
                radius: o.radius ?? OVERLAY_MEDIA_DEFAULT_RADIUS,
                opacity: o.opacity ?? 1,
                loop: !!o.loop,
                // Emitted only when SET, so a doc without the
                // fields lowers byte-identically (ON_FRAME defaults absent
                // shadow to 'soft' — the baked look docs predating the field render).
                ...(o.shadow ? { shadow: o.shadow } : {}),
                ...(o.border && o.border.width > 0
                  ? {
                      border: {
                        width: round(o.border.width),
                        color: o.border.color,
                      },
                    }
                  : {}),
              }
            }
            const st = resolveOverlayStyle(o)
            const bx = resolveOverlayBox(o)
            const rt = styledTextOf(o)
            return {
              ...base,
              text: overlayPlainText(o),
              // The lines a person reads: what a plain layer is laid out
              // from, one run a line. A styled layer (rt) is laid out from
              // its runs; these are then its words, for the signature.
              lines: overlayLines(overlayPlainText(o)),
              // The styled payload, only when the layer is set in more than
              // one style.
              ...(rt ? { rt } : {}),
              fs: st.size,
              weight: st.weight,
              stack: st.stack,
              color: st.color,
              shadow: st.shadow,
              // Style-v2 fields bake only when non-default (byte parity for
              // older docs); ON_FRAME reads them unconditionally.
              ...(st.fontStyle === 'italic' ? { sty: 'italic' } : {}),
              ...(o.maxWidth ? { mw: round(o.maxWidth) } : {}),
              ...(st.letterSpacing ? { ls: round(st.letterSpacing) } : {}),
              ...(st.lineHeight !== OVERLAY_LINE_HEIGHT
                ? { lh: round(st.lineHeight) }
                : {}),
              ...(st.align !== 'center' ? { align: st.align } : {}),
              ...(st.stroke
                ? { stroke: { c: st.stroke.color, w: round(st.stroke.width) } }
                : {}),
              // Hosted face behind an override: ON_FRAME lazy-loads it so a
              // live family/weight edit paints without a LOAD (SETUP only
              // runs on cold load).
              ...(() => {
                const face = overlayFaceFor(o)
                return face
                  ? { face: { f: face.family, w: face.weight, u: face.url } }
                  : {}
              })(),
              // Background pill, resolved to design px at fs (absent = none;
              // conditional spread keeps box-less docs' data byte-identical).
              ...(bx
                ? {
                    box: {
                      c: bx.color,
                      o: round(bx.opacity),
                      px: round(bx.padX),
                      py: round(bx.padY),
                      r: round(bx.radius),
                    },
                  }
                : {}),
              // Entrance animation: timing normalized HERE (deterministic
              // doc-derived data) — ON_FRAME cuts the units from the layout
              // and interprets per-unit progress as pure f(t). Absent = data
              // byte parity.
              ...(() => {
                const olFx = resolveOverlayFx(
                  o,
                  Math.max(OVERLAY_MIN_DURATION, o.duration),
                )
                return olFx ? { fx: olFx } : {}
              })(),
            }
          }),
        }
      : {}),
  }
}

export function lowerToComposition(input: ProjectDoc): LoweredComposition {
  // One vocabulary first: a legacy entrance, end card or clip spelling is
  // read into `anim` (the end card into clips after the footage plus a
  // card exit), so every track below is laid out against one shape.
  // A layer anchored to a step starts where that step plays in this cut
  // (the rated pieces carry no layer, so they are read before it).
  const read = migrateText(migrateMotion(input))
  const rated = ratedSegments(read)
  const doc = resolveOverlayAnchors(read, rated)
  // The boundaries that move (a clip's enter or exit, the card's slide at
  // the open), in output seconds; the camera rests through each window.
  const transitions = docTransitions(doc)
  // The footage's end, holds included; the output lasts until the last
  // visual clip ends, and past its footage the card holds its last frame.
  const footageEnd = durationSec(doc, rated)
  const duration = outputEnd(doc, footageEnd)
  // Legacy cuts snap only when effects are on. New recordings protect contact independently.
  const fx = doc.cursor.clickFx
  const smoothed = smoothCursor(doc.source.cursor, {
    factor: doc.cursor.smoothing,
    contact: doc.cursor.contact,
    preserveTiming: doc.cursor.preserveTiming,
    dragDelayMs: doc.cursor.dragDelayMs,
    precision: doc.cursor.precision?.filter((r) => !r.media),
    clickSnap: fx.style !== 'none' || fx.press,
  })
  // Idle fade (SOURCE-anchored, so trims/cuts/speed inherit it). Skipped when
  // the dot is hidden outright, and empty when nothing dwells long enough —
  // either way no `cursorFade` key is emitted and the data stays as it was.
  const cursorFade =
    doc.cursor.hideWhenIdle !== false && doc.cursor.visible !== false
      ? cursorIdleFade(doc.source.cursor, {
          space: { w: doc.source.meta.width, h: doc.source.meta.height },
          sourceDuration: (doc.source.meta.durationMs || 0) / 1000,
          lead: cursorWakeLead(doc.cursor),
        })
      : []
  // Clamp each span's focus so the zoomed card always covers the canvas —
  // focusBounds is the same function the aiming overlay/inspector uses, so what
  // the editor shows and what renders can't disagree. Auto-focus spans get
  // their entry focus + dead-zone recenters baked from the cursor track
  // (followFocusEvents clamps internally).
  const layout = docCardLayout(doc)
  const zoomStyle = resolveZoomStyle(doc.zoomStyle, doc.zoomParams)
  // The frame's camera model: the stage camera never clamps (the window may
  // show the ground past the card), the magnifier always does.
  const camera = cameraModel(doc.frame)
  const zoomSpans = loweredZoomSpans(
    doc,
    rated,
    transitions,
    layout,
    camera,
    zoomStyle,
  )
  // The OUTPUT-time zoom track; a pull-out entrance writes its head.
  const zoomTrack = withEntrance(
    entranceZoomKeyframes(cardEnter(doc.frame)),
    (opts) => zoomTrackFromDoc(zoomSpans, rated, zoomStyle, opts),
    transitions,
  )
  // Pinned layers: each resolved beside its referent through this camera.
  const pins = resolvePins(doc, layout, camera, zoomTrack)
  const pinsData = pinsDataOf(doc, pins)

  const data = {
    videoSrc: doc.source.videoKey,
    isImage: doc.source.sourceKind === 'image',
    // Viewport crop for window takes (drawImage source rect; null = full frame).
    crop: doc.source.crop ?? matteCrop(doc.source.meta) ?? null,
    camSrc: doc.source.camKey ?? null,
    cam: doc.cam,
    // Cam pose spans: OUTPUT-time [x, y, size] fraction track built at
    // the doc's design layout (fractions are aspect-stable, so the track holds
    // at any render size). Omitted when the doc has no spans or no cam track —
    // byte parity with pre-MO docs.
    ...(doc.camMotion && doc.camMotion.length && doc.source.camKey
      ? {
          camTrack: camTrackFromDoc(doc.cam, doc.camMotion, rated, layout.W),
        }
      : {}),
    // Mic sidecar (AT split) — conditional spread keeps legacy docs' data
    // byte-identical; ON_FRAME reads both keys guarded.
    ...(doc.source.micKey
      ? { micSrc: doc.source.micKey, sysGain: doc.systemGain ?? 1 }
      : {}),
    hasAudio: !!doc.source.meta.hasAudio,
    duration,
    // Rated segments (speed spans pre-intersected): ON_FRAME's mapTime and the
    // export's audio splice read the rate straight off each segment.
    segments: rated.map((seg) => ({
      in: round(seg.in),
      out: round(seg.out),
      ...(seg.rate !== undefined && seg.rate !== 1
        ? { rate: round(seg.rate) }
        : {}),
      ...((seg as { media?: string }).media
        ? { media: (seg as { media?: string }).media }
        : {}),
    })),
    frame: doc.frame,
    micGain: doc.micGain ?? 1,
    cursor: cursorSamples(smoothed),
    cursorStyle: doc.cursor,
    cursorSpace: { w: doc.source.meta.width, h: doc.source.meta.height },
    ...footageRadiusData(doc.source.meta, doc.source.crop),
    ...matteData(doc.source.meta, doc.source.crop),
    // The browser bar's address over the recording, SOURCE-anchored: the
    // pill names the page the footage is at. Absent when one string says
    // it all (a take of one page, an address a person typed): byte parity.
    ...barPagesData(doc.frame.browserBar, doc.source.meta),
    // The other media (concat): each with its element's source, its crop
    // and its own cursor in its own capture space; absent = one media.
    ...(doc.media && doc.media.length
      ? {
          media: doc.media.map((m) => {
            const sm = smoothCursor(m.cursor, {
              factor: doc.cursor.smoothing,
              contact: doc.cursor.contact,
              preserveTiming: doc.cursor.preserveTiming,
              dragDelayMs: doc.cursor.dragDelayMs,
              precision: doc.cursor.precision?.filter((r) => r.media === m.id),
              clickSnap: fx.style !== 'none' || fx.press,
            })
            const fade =
              doc.cursor.hideWhenIdle !== false && doc.cursor.visible !== false
                ? cursorIdleFade(m.cursor, {
                    space: { w: m.meta.width, h: m.meta.height },
                    sourceDuration: (m.meta.durationMs || 0) / 1000,
                    lead: cursorWakeLead(doc.cursor),
                  })
                : []
            return {
              id: m.id,
              src: m.videoKey,
              isImage: m.sourceKind === 'image',
              crop: m.crop ?? matteCrop(m.meta) ?? null,
              hasAudio: !!m.meta.hasAudio,
              cursor: cursorSamples(sm),
              cursorSpace: { w: m.meta.width, h: m.meta.height },
              ...footageRadiusData(m.meta, m.crop),
              ...matteData(m.meta, m.crop),
              // The card this media wears (its own placement, bar, corner,
              // shadow, border, fit and focus over the take's), resolved
              // here so ON_FRAME swaps one object and reads no document.
              frame: cardFields(mediaFrame(doc, m.id)),
              // A host the take names is its app's: it reaches this
              // media's pages only where they are that app's too.
              ...barPagesData(
                mediaFrame(doc, m.id).browserBar,
                m.meta,
                m.frame?.browserBar?.host !== undefined
                  ? m.meta.pageUrl
                  : doc.source.meta.pageUrl,
              ),
              ...(fade.length ? { cursorFade: fade } : {}),
            }
          }),
        }
      : {}),
    ...(cursorFade.length ? { cursorFade } : {}),
    // The boundaries that move: ON_FRAME reads them by output time and
    // needs no document. Absent when none moves.
    ...(transitions.length ? { transitions } : {}),
    // Click effects: OUTPUT-anchored click records + resolved styling (named
    // intensities/colors become numbers HERE — ON_FRAME reads no registry).
    ...clickFxData(doc, rated),
    // Rated segments so zoom spans land at their speed-adjusted output times.
    zoomTrack,
    // The motion blur's shutter, in seconds (doc.motionBlur). Absent when
    // the document asks for none: byte parity, and the frame program then
    // paints the card once, as it always has.
    ...(motionBlurShutter(doc) > 0
      ? { motionBlur: motionBlurShutter(doc) }
      : {}),
    // Pinned layers' marks and leaders: the referent (normalised video
    // fractions) plus the leader's tip track, painted by ON_FRAME beside the
    // camera. Absent when no pinned layer asks for either — byte parity.
    ...(pinsData.length ? { pins: pinsData } : {}),
    // Tilt spans: OUTPUT-time [rx, ry] degree track. The rest pose is
    // FLAT — there is no static card tilt any more — and the motion constants
    // come from the camera style's tilt personality ('drift' slows its
    // leans, 'keynote' matches the zoom ramps). Omitted when the doc has no
    // spans and no tilt-in entrance — byte parity. The entrance is a
    // producer of this track, never a second pose.
    ...(() => {
      const head = entranceTiltKeyframes(cardEnter(doc.frame))
      const tilts = doc.tilt
        ? restSpansThroughTransitions(
            doc.tilt,
            rated,
            transitions,
            TILT_SPAN_MIN,
          )
        : []
      // Each span's cursor trip, read as a zoom span's is: the swing into
      // it waits for the cursor and lands by its press, with its zoom.
      const aimed: LoweredTiltSpan[] = tilts.map((z, i, all) => {
        let prev: TiltSpan | undefined
        for (let b = i - 1; b >= 0 && !prev; b--)
          if ((all[b].media ?? '') === (z.media ?? '')) prev = all[b]
        const src = mediaSource(doc, z.media) ?? doc.source
        const aim = spanAim(
          z,
          prev,
          src.cursor,
          { w: src.meta.width, h: src.meta.height },
          zoomStyle.lead,
        )
        return aim ? { ...z, aim } : z
      })
      const spans = tilts.length
        ? (opts: TrackOptions) =>
            tiltTrackFromDoc(
              aimed,
              rated,
              {
                ...zoomStyle.tilt,
                wait: zoomStyle.panWait,
                squeeze: zoomStyle.panSqueeze,
              },
              opts,
            )
        : () => undefined
      const track = withEntrance(head, spans, transitions)
      return track ? { tiltTrack: track } : {}
    })(),
    // The card's pose through its enter and its exit: [scale, dy, opacity]
    // in output seconds. Absent when the card carries neither.
    ...(() => {
      const track = cardPoseTrack(
        cardEnter(doc.frame),
        cardExit(doc.frame),
        footageEnd,
        duration,
      )
      return track ? { cardPoseTrack: track } : {}
    })(),
  }

  // The studio stack entry's OWN ctx.data (E0): the shared layers. The
  // recording anchor lights its props itself (`lights`); a program anchor's
  // entry carries no lights, its scene has its own.
  const entryData: Record<string, unknown> = {
    lights: true,
    ...studioLayerData(doc, duration, pins),
  }

  const config: Record<string, unknown> = {
    version: 2,
    // Placeholder — the carrier timeline reads ctx.data.duration, so the program
    // string stays constant across trims (see the interpreter-pattern note above).
    duration: PROGRAM_DURATION,
    // Compositor v2: a perspective camera so the world-space card plane can
    // TILT with real foreshortening. Every layer plane is sized to fill this
    // frustum (stage.ts), so tilt = 0 projects pixel-identically to the pre-v2
    // ortho 'fullscreen' quad. Camera sits at the origin looking down −z.
    camera: {
      preset: 'perspective',
      fov: CARD_FOV,
      near: CAMERA_NEAR,
      far: CAMERA_FAR,
    },
    data,
    setup: SETUP,
    createContent: CREATE_CONTENT,
    createTimeline: CREATE_TIMELINE,
    onFrame: ON_FRAME,
    stack: [studioEntry(entryData)],
  }

  return { config, data, stack: { [STUDIO_ENTRY_ID]: entryData }, duration }
}

/**
 * Whether a config is a RECORDING's lowered program: its four functions are
 * this module's constants, byte for byte, with the document in `data`. A
 * host that lints an author's code can tell this code apart and leave it to
 * the tests here; a program document's functions are the author's and stay
 * under the author's lints.
 */
export function isLoweredRecording(config: unknown): boolean {
  if (!config || typeof config !== 'object') return false
  const c = config as Record<string, unknown>
  return (
    c.setup === SETUP &&
    c.createContent === CREATE_CONTENT &&
    c.createTimeline === CREATE_TIMELINE &&
    c.onFrame === ON_FRAME
  )
}

/**
 * The zoom spans as the camera reads them: rested through the transition
 * windows, focus clamped under the frame's camera model, an auto-focus
 * span's entry and dead-zone recenters baked from the cursor track.
 */
function loweredZoomSpans(
  doc: ProjectDoc,
  rated: Segment[],
  transitions: ReturnType<typeof docTransitions>,
  layout: CardLayout,
  camera: CameraModel,
  zoomStyle: ZoomStyleParams,
): LoweredZoomSpan[] {
  // A span on another media is clamped against THAT media's card and
  // follows THAT media's cursor: its cx/cy are fractions of its own footage,
  // which ON_FRAME lays out in its own card (and the framing lint reads the
  // same card). The primary's layout is the one the caller handed in.
  const cards = new Map<string, CardLayout>([['', layout]])
  const cardOf = (id: string | undefined): CardLayout => {
    const key = id ?? ''
    let l = cards.get(key)
    if (!l) {
      l = mediaSource(doc, key) ? docCardLayout(doc, key) : layout
      cards.set(key, l)
    }
    return l
  }
  return restSpansThroughTransitions(
    doc.zoom,
    rated,
    transitions,
    ZOOM_SPAN_MIN,
  ).map((z, i, all) => {
    const src = mediaSource(doc, z.media) ?? doc.source
    const card = cardOf(z.media)
    // The span of this media the camera comes from, when there is one.
    let prev: ZoomSpan | undefined
    for (let b = i - 1; b >= 0 && !prev; b--)
      if ((all[b].media ?? '') === (z.media ?? '')) prev = all[b]
    const aim = spanAim(
      z,
      prev,
      src.cursor,
      { w: src.meta.width, h: src.meta.height },
      zoomStyle.lead,
    )
    if (z.focusMode === 'auto') {
      // The pointer the camera follows is the one recorded with the span's
      // own media (another media's cursor is another recording's hand),
      // laid out in that media's card.
      const f = followFocusEvents(
        z,
        src.cursor,
        { w: src.meta.width, h: src.meta.height },
        card,
        {
          safeRatio: zoomStyle.followSafeRatio,
          recenter: zoomStyle.followRecenter,
          lookahead: zoomStyle.followLookahead,
          camera,
        },
      )
      if (f.entry)
        return {
          ...z,
          cx: f.entry.cx,
          cy: f.entry.cy,
          followEvents: f.events,
          aim,
        }
    }
    return {
      ...z,
      aim,
      // A span placed on screen is the author's composition: no padding line.
      ...clampFocus(
        z.cx,
        z.cy,
        clampZoomLevel(z.level),
        card,
        camera,
        z.focusMode !== 'auto' ? z.screen : undefined,
      ),
    }
  })
}

/**
 * The document's OUTPUT-time zoom track — the camera as ON_FRAME samples
 * it, for a host that needs the camera without lowering everything (a
 * pinned layer's on-canvas rect).
 */
export function docZoomTrack(
  input: ProjectDoc,
): KeyframeTrack<number[]> | undefined {
  // A layer anchored to a step starts where that step plays in this cut
  // (the rated pieces carry no layer, so they are read before it).
  const read = migrateText(migrateMotion(input))
  const rated = ratedSegments(read)
  const doc = resolveOverlayAnchors(read, rated)
  const transitions = docTransitions(doc)
  const layout = docCardLayout(doc)
  const camera = cameraModel(doc.frame)
  const zoomStyle = resolveZoomStyle(doc.zoomStyle, doc.zoomParams)
  const spans = loweredZoomSpans(
    doc,
    rated,
    transitions,
    layout,
    camera,
    zoomStyle,
  )
  return withEntrance(
    entranceZoomKeyframes(cardEnter(doc.frame)),
    (opts) => zoomTrackFromDoc(spans, rated, zoomStyle, opts),
    transitions,
  )
}

/**
 * Every pinned layer's placement, by clip id. A pin that names nothing
 * (an unknown step, a step without a rect or a press) resolves to nothing
 * and the layer keeps its `transform` — the lint says why.
 */
export function resolvePins(
  doc: ProjectDoc,
  layout: CardLayout,
  camera: CameraModel,
  zoomTrack: KeyframeTrack<number[]> | undefined,
): Map<string, PinPlacement> {
  const out = new Map<string, PinPlacement>()
  const rated = ratedSegments(doc)
  const space = { w: doc.source.meta.width, h: doc.source.meta.height }
  for (const o of doc.overlays ?? []) {
    if (!o.pin) continue
    // A host hands in the document as it stands: an anchored layer with no
    // start is placed by its anchor, and one placed nowhere has no life.
    const start = o.start ?? layerStart(o, doc, rated)
    if (start === null) continue
    const ref = pinReferent(doc, o.pin)
    if (!ref) continue
    const base = overlayMotionBase(o)
    const motion =
      o.motion && o.motion.length
        ? motionTrack(
            base,
            overlayMotionKeys(o, base),
            Math.max(OVERLAY_MIN_DURATION, o.duration),
          )
        : null
    out.set(
      o.id,
      pinPlacement({
        clip: { ...o, start },
        referent: ref.rect,
        layout,
        camera,
        zoomTrack,
        base,
        motion,
        carry: ref.carry ?? null,
        cursor: doc.source.cursor,
        space,
        rated,
      }),
    )
  }
  return out
}

/**
 * The steps an unpinned layer could name: every step with an element (a
 * rect, or presses inside its window) whose output window overlaps the
 * layer's, most overlap first. The studio's Pin-to select and the lint's
 * advice read this.
 */
export function pinCandidates(
  doc: ProjectDoc,
  clip: { start: number; duration: number },
): PinCandidate[] {
  const rated = ratedSegments(doc)
  const out: PinCandidate[] = []
  const a0 = clip.start
  const a1 = clip.start + clip.duration
  for (const s of doc.source.meta.steps ?? []) {
    if (s.skipped) continue
    const ref = pinReferent(doc, { step: s.id ?? s.step })
    if (!ref) continue
    // The occurrence of the step's seconds the layer overlaps most (a cut
    // may play them more than once).
    let ext: { start: number; end: number } | null = null
    let overlap = 0
    for (const e of spanOutputExtents(rated, s.tStart, s.tEnd)) {
      const o = Math.min(a1, e.end) - Math.max(a0, e.start)
      if (o > overlap) {
        ext = e
        overlap = o
      }
    }
    if (!ext || overlap <= 0) continue
    out.push({
      step: s.id ?? s.step,
      do: s.do,
      ...(s.selector ? { selector: s.selector } : {}),
      output: { start: round(ext.start), end: round(ext.end) },
      overlap: round(overlap),
    })
  }
  return out.sort((x, y) => y.overlap - x.overlap)
}

/**
 * A pinned layer's effective [x, y, scale, rotation, opacity] at CLIP-LOCAL
 * time t — the host-side mirror the picking layer substitutes into the
 * clip's transform, the way overlayMotionPoseAt does for a `motion` clip.
 * Null when the clip is not pinned or its pin resolves to nothing.
 */
export function overlayPinPoseAt(
  doc: ProjectDoc,
  o: OverlayClip,
  t: number,
): number[] | null {
  if (!o.pin) return null
  const layout = docCardLayout(doc)
  const camera = cameraModel(doc.frame)
  const pins = resolvePins(
    { ...doc, overlays: [o] },
    layout,
    camera,
    docZoomTrack(doc),
  )
  const p = pins.get(o.id)
  if (!p) return null
  return [...sample(p.track, t, lerpArray)]
}

/** The `pins` slice of ctx.data: one record per pinned layer that asks for a mark or a leader. */
function pinsDataOf(
  doc: ProjectDoc,
  pins: ReadonlyMap<string, PinPlacement>,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  for (const o of doc.overlays ?? []) {
    const p = o.pin
    const placed = p ? pins.get(o.id) : undefined
    if (!p || !placed || o.start === undefined) continue
    const mark = p.mark ?? 'none'
    // A layer over its referent has nothing between the two to draw.
    const leader = !!p.leader && placed.side !== 'over'
    if (mark === 'none' && !leader) continue
    const ref = pinReferent(doc, p)
    if (!ref) continue
    out.push({
      id: o.id,
      start: round(o.start),
      dur: round(Math.max(OVERLAY_MIN_DURATION, o.duration)),
      x: round4(ref.rect.x),
      y: round4(ref.rect.y),
      w: round4(ref.rect.w),
      h: round4(ref.rect.h),
      side: placed.side,
      mark,
      leader,
      ...(p.color ? { color: p.color } : {}),
      // A carried referent (a drag): ON_FRAME moves the mark and the
      // leader's end with the pointer through [t0, t1], source seconds.
      ...(ref.carry
        ? {
            carry: {
              t0: round(ref.carry.t0),
              t1: round(ref.carry.t1),
              x0: round4(ref.carry.x0),
              y0: round4(ref.carry.y0),
            },
          }
        : {}),
      enter: enterKey(o),
      tip: placed.tip,
    })
  }
  return out
}

function round4(v: number): number {
  return Math.round(v * 100000) / 100000
}

/**
 * How round the footage's own corners are, as a fraction of its WIDTH (what
 * ON_FRAME multiplies by the drawn width): `meta.cornerRadius` over the
 * cursor space it is measured in. Nothing when the footage is square, or when
 * a crop has taken its corners away. The key is absent then, so a document
 * without it lowers to the data it always did.
 */
/**
 * A bar's address track as data (`barPages`), under the key its painter
 * reads: nothing when one string says it all.
 */
function barPagesData(
  bar: Parameters<typeof barPages>[0],
  meta: Parameters<typeof barPages>[1],
  appUrl: string | undefined = meta.pageUrl,
  key: 'barPages' | 'pages' = 'barPages',
): { barPages?: [number, string][]; pages?: [number, string][] } {
  const pages = barPages(bar, meta, appUrl)
  return pages ? { [key]: pages } : {}
}

function footageRadiusData(
  meta: RecordingMeta,
  crop: Rect | null | undefined,
): { footageRadius?: number } {
  const r = meta.cornerRadius
  if (!r || !(r > 0) || crop || !(meta.width > 0)) return {}
  return { footageRadius: round4(r / meta.width) }
}

/**
 * A floating take's picture: the top of its file, above the matte's strip. It rides the
 * crop every draw of footage already takes, so nothing that draws the file shows the strip.
 */
function matteCrop(meta: RecordingMeta): Rect | undefined {
  const m = meta.matte
  const w = meta.captureWidth
  if (!m || !(m.y > 0) || !(m.w > 0) || !(m.h > 0) || !w) return undefined
  return { x: 0, y: 0, w, h: m.y }
}

/**
 * Where a floating take's matte stands, for the card to draw the picture through. Absent
 * for every other take, so a document without one lowers to the data it always did; and
 * absent beside a crop of the document's own, which says the picture is somewhere else.
 */
function matteData(
  meta: RecordingMeta,
  crop: Rect | null | undefined,
): { matte?: FootageMatte } {
  if (crop || !meta.matte || !matteCrop(meta)) return {}
  return { matte: meta.matte }
}

/**
 * Click-effect slice of ctx.data: extracted OUTPUT-anchored clicks + the
 * doc's named style resolved to numbers (k/dur multipliers, [r,g,b] color).
 * With effects fully off the click list is skipped so the doc lowers as light
 * as before the feature.
 */
function clickFxData(doc: ProjectDoc, rated: Segment[]) {
  const fx = doc.cursor.clickFx
  const on = fx.style !== 'none' || fx.press
  const meta = doc.source.meta
  const level = CLICK_FX_INTENSITY[fx.intensity]
  return {
    clicks: on
      ? [
          ...extractClicks(doc.source.cursor, rated, {
            rects: fx.style === 'highlight',
            space: { w: meta.width, h: meta.height },
          }),
          // The other media's clicks map through their own pieces and carry
          // their own capture space, so the ring lands where the press was.
          ...(doc.media ?? []).flatMap((m) =>
            extractClicks(m.cursor, rated, {
              rects: fx.style === 'highlight',
              space: { w: m.meta.width, h: m.meta.height },
              media: m.id,
            }).map((ck) => ({
              ...ck,
              sp: { w: m.meta.width, h: m.meta.height },
            })),
          ),
        ].sort((a, b) => a.ot - b.ot)
      : [],
    clickFx: {
      style: fx.style,
      ...(doc.cursor.contact ? { contact: true } : {}),
      press: fx.press,
      k: level.k,
      dur: level.dur,
      col: fx.color === 'auto' ? 0 : (hexToRgbTriplet(fx.color) ?? 0),
    },
  }
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000
}

// Protected input samples and the 60 Hz filter can land in the same
// millisecond. Keep distinct times there so interpolation cannot choose
// a neighbouring tick in place of the recorded contact.
function cursorSamples(points: ReturnType<typeof smoothCursor>) {
  return points.map((p, i) => {
    const t = round(p.t)
    const collision =
      (i > 0 && round(points[i - 1].t) === t) ||
      (i + 1 < points.length && round(points[i + 1].t) === t)
    return { t: collision ? p.t : t, x: round(p.x), y: round(p.y) }
  })
}
