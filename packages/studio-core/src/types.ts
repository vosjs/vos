/**
 * The studio — shared contracts.
 *
 * These are the seams between the capture extension, the editor, the planner,
 * and the lowering. Branding lives at the app layer;
 * these types are intentionally generic so the core stays extraction-ready.
 */
import type { RichText } from '@vosjs/elements/text'
import type { Segment } from '@vosjs/timeline'
import type { ZoomStyleName, ZoomStyleParams } from './zoomStyle'
import type { SpeedParams } from './planner/autoSpeed'

export type { Segment }

/**
 * A kept span. `hold` is the LEGACY spelling of a trailing freeze (a
 * freeze on the segment's last frame for these output seconds): it is
 * read on every path and migrated into `doc.freeze` on read
 * (`migrateMotion`), so nothing new writes it.
 */
export type DocSegment = Segment & {
  /** The media this clip plays (`doc.media[].id`); absent = the primary, `doc.source`. */
  media?: string
  /**
   * How this clip meets the clips beside it: `enter` is its arrival at the
   * boundary with the clip BEFORE it, `exit` its leaving at the boundary
   * with the clip AFTER it (`slide` | `fade` | `scale` | `none`; a slide
   * names its `side`, a step its `seconds`). When an exit and the next
   * clip's enter meet at one boundary they run together, the outgoing
   * frozen on its last frame sliding away while the incoming plays: a
   * push. The first clip's enter and the last clip's exit are the CARD's
   * own (`frame.anim`) and are ignored here. Absent = a hard cut.
   */
  anim?: Anim
  /** @deprecated migrated on read into a `FreezeSpan` at this segment's `out`. */
  hold?: number
  /**
   * `'rest'`: the camera rests through this clip's pass. No source-anchored
   * camera move applies there (zoom, tilt, cam move, a follow zoom's
   * recenters), even over seconds another pass zooms on; the cursor, the
   * click effects, the speed spans and the freezes are the footage's and
   * still play. A span that runs into or out of the pass ramps at its edge
   * as at any span's. Absent = the camera plays here as everywhere.
   */
  camera?: 'rest'
}

/** A single input event captured in the page, relative to the recording's t0. */
export interface CursorEvent {
  /** ms since t0 (recording start). */
  t: number
  /** viewport CSS px. */
  x: number
  y: number
  /**
   * Screen-coordinate CSS px (MouseEvent.screenX/Y) — the mapping anchor for
   * window/monitor captures, where the viewport is only part of the frame.
   * Carrying both spaces per event also gives an exact per-event viewport→screen
   * offset (sx−x, sy−y) for transforming element rects. Absent on old tracks.
   */
  sx?: number
  sy?: number
  /**
   * `key` is a typing-ACTIVITY ping (throttled): when and where typing is
   * happening, never what is typed — the payload must not carry key identity
   * or input contents at any layer. Position/rect follow the `focus`
   * convention: the focused editable element's center + bounds.
   */
  type: 'move' | 'down' | 'up' | 'scroll' | 'focus' | 'key'
  /** pointer button for down/up (0=left). */
  button?: 0 | 1 | 2
  /** target element bounds at event time — enables element-aware auto-zoom. */
  rect?: Rect
}

export type CursorTrack = CursorEvent[]

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** A part of the desk a `'desktop'` take can keep in its picture. */
export type DeskPart = 'menubar' | 'dock' | 'wallpaper'

/** One window on a `'desktop'` take's stage, in cursor space. */
export interface StageWindow {
  /** The window's id for the length of the take. Never its title. */
  id: number
  /** The application that owns it, by name. */
  app: string
  x: number
  y: number
  w: number
  h: number
  /**
   * A window with no title: an alert, a popover, a tip. What happens in one
   * is happening in its app's window, so a press there belongs to that
   * window and not to a place of its own.
   */
  panel?: boolean
}

/** The stage's windows from `t` (ms on the file's timeline) on, front to back. */
/**
 * Where a floating take's matte stands in its file, in the file's own pixels. Such a
 * take has nothing behind its windows; a video file carries no transparency, so its frame
 * holds the picture in its top `y` rows and, under it, a MATTE: how much of each pixel of
 * the picture is a window (white) or nothing (black). The matte is `w` by `h` pixels of
 * its own standing for the whole picture, cut into `bands` bands of `bandHeight` rows laid
 * side by side from the left (band n at x `n * w`, y `y`, holding the matte's rows from
 * `n * bandHeight`). `height` is the file's whole height.
 */
export interface FootageMatte {
  y: number
  w: number
  h: number
  bands: number
  bandHeight: number
  height: number
}

export interface WindowSample {
  t: number
  windows: StageWindow[]
}

/** Recording metadata needed to map captured pixels ↔ cursor coords ↔ time. */
export interface RecordingMeta {
  /** device pixel ratio at capture. */
  dpr: number
  /** page/browser zoom at capture. */
  zoom: number
  /**
   * Wall-clock origin (Date.now) of the take's timeline: the instant the
   * recorder's `start()` was CALLED, which is where the file's first frame
   * sits. Never the recorder's `start` EVENT — Chrome fires that from the
   * muxer's first write, seconds late under load, and a t0 stamped there runs
   * every cursor event ahead of the footage by that lag.
   */
  t0: number
  /**
   * The take's length in ACTIVE ms — the file's timeline, which a pause does
   * not advance (MediaRecorder removes paused time from the file). Cursor
   * event times live on the same timeline.
   */
  durationMs: number
  /** Total ms the take was paused (removed from the file and from every `t`). Absent = none. */
  pausedMs?: number
  /**
   * Diagnostic: how long after the `start()` call the recorder's `start`
   * event fired. A large value is the load the recorder was under; it is
   * never used for alignment.
   */
  startEventDelayMs?: number
  /** captured pixel dimensions. */
  width: number
  height: number
  fps: number
  /**
   * The recording's OWN file carries an audio track — unmute preview, mux into
   * export. After the AT split that track is SYSTEM/tab audio only (it rides
   * the same stream as the video, sample-aligned by construction); on takes
   * recorded before the split it is the legacy record-time mic+system mix.
   */
  hasAudio?: boolean
  /**
   * A separately-recorded microphone sidecar exists. The mic never
   * enters the video file — it records through its own audio-only
   * MediaRecorder so the studio can gain/mute/duck it independently.
   */
  hasMic?: boolean
  /**
   * Where the take's VOICE speaks: SOURCE-second stretches `[from, to)` on
   * a 50 ms grid, measured once from the voice's decoded file (the mic
   * sidecar, or the recording's own track on a take with no sidecar) by
   * whoever had the audio in reach (`speechSpans`). It is what lets a
   * lowering with no audio write the duck curve under the voice, so a saved
   * video lowers its music where the studio did. A fact of the file: when
   * the voice's file is replaced, drop it and it is measured again. Absent =
   * not measured, and nothing ducks under the take's own voice outside a
   * host that decodes it.
   */
  speech?: [number, number][]
  /**
   * Recorder start skew: wall-clock ms between the main recorder's `start()`
   * call and the mic/cam sidecar recorders' `start()` calls (positive =
   * sidecar started later), each the zero of its own file. Lets the consume
   * path trim/pad a sidecar head instead of assuming t0 equality. Absent on
   * takes without the matching sidecar.
   */
  micT0DeltaMs?: number
  camT0DeltaMs?: number
  /**
   * Encoded frame dimensions in device px, from the capture track's settings.
   * `width`/`height` are the CSS-px viewport (the CursorEvent coordinate space);
   * these are the actual video pixels — same aspect when capture is constrained
   * to the tab size, but keep both spaces so mapping never assumes it.
   */
  captureWidth?: number
  captureHeight?: number
  /**
   * The tab viewport changed size mid-take. Capture resolution is fixed for the
   * whole take, so Chrome letterboxes the resized content — surface a notice.
   */
  resizedDuringTake?: boolean
  /**
   * How round the footage's own corners are, in cursor-space units (a recorded
   * window's points). Outside them the footage is opaque: a window recorded
   * alone is black there. A card drawn around the footage is at least this
   * round, or those corners show as notches. Absent or 0 = square footage.
   */
  cornerRadius?: number
  /**
   * A floating take: where the matte stands in the file. The picture is then the file's
   * top `captureWidth` by `matte.y` pixels, which is what `captureHeight` says too, and it
   * is drawn through the matte: no card behind it, a shadow cast by the windows' own shape.
   * Absent = the file is the picture.
   */
  matte?: FootageMatte
  /**
   * Page URL/title at record start (seeds the browser-bar mock's address pill).
   * Query/hash are stripped at capture for privacy.
   */
  pageUrl?: string
  pageTitle?: string
  /**
   * Every address the recorded page was at, in order: the SOURCE second it
   * got there and the address as a take keeps one (origin and path, never a
   * query or a hash). The first is where the take opened. A route change
   * inside one document counts; a change of query or hash alone does not.
   * It is what the browser bar's address follows (`pageVisits`). Absent on
   * a take recorded before the recorder kept it, which is read from its
   * steps' own `url` instead.
   */
  pages?: PageVisit[]
  /**
   * The application an `'app'` take recorded, where a page take says
   * `pageUrl`: its name as the OS shows it, and its bundle id or executable
   * name. Never a window title, which carries document and account names.
   */
  app?: { name: string; id?: string }
  /**
   * The applications on a `'desktop'` take's stage, each as `app` names one.
   * Never a window title.
   */
  apps?: { name: string; id?: string }[]
  /**
   * The parts of the desk a `'desktop'` take kept in its picture. Absent or
   * empty = none: the stage's windows stand on a flat ground.
   */
  desk?: DeskPart[]
  /**
   * Where a `'desktop'` take's windows were: what was on the stage at the
   * first frame, then every change, each entry front to back. SOURCE-anchored
   * like the cursor (`t` in ms on the file's timeline), in cursor space. It
   * is what lets a planner know that a press belongs to a window.
   */
  windows?: WindowSample[]
  /**
   * What the frame contains. Absent = 'tab' (back-compat). `'window'` and
   * `'monitor'` are a BROWSER's display captures: they use CursorEvent.sx/sy +
   * the geometry rects below to map cursor → capture px (see
   * normalizeCaptureSpace), and tab-only studio features (browser-bar mock,
   * letterbox notice) are gated off for them. `'app'` is one application's
   * window recorded by a desktop producer: the frame IS the window, the cursor
   * is already in the frame's own space (`width × height` are the window's
   * points, `captureWidth × captureHeight` its pixels), and the footage
   * carries the window's own title bar, so no bar is drawn over it.
   * `'desktop'` is a display, or what a take kept of one, recorded by a
   * desktop producer: the windows of the applications the take named
   * (`apps`), where they were (`windows`), with the cursor in the frame's own
   * space as on an `'app'` take and no bar drawn. It is not `'monitor'`: a
   * browser cannot say where the pointer is outside its pages, and this
   * producer can.
   */
  captureSurface?: 'tab' | 'window' | 'monitor' | 'app' | 'desktop'
  /**
   * Target-tab browser-window bounds at record start, screen-coord CSS px
   * (window.screenX/Y + outerWidth/Height). Anchor for 'window' captures.
   */
  windowRect?: Rect
  /**
   * FULL bounds of the display hosting the target window at record start,
   * screen-coord CSS px (chrome.system.display bounds — the true origin,
   * including the macOS menu bar; page availLeft/Top only as a fallback).
   * Anchor for 'monitor' captures; wrong-display shares surface as low
   * coverage and fall back to no auto-zoom.
   */
  screenRect?: Rect
  /**
   * The target window moved or resized during a 'window' take — the single
   * windowRect anchor can't map the whole track, so the studio drops the
   * cursor rather than rendering it at stale positions.
   */
  windowMovedDuringTake?: boolean
  /**
   * Viewport CSS-px size (innerWidth/Height) of the recorded tab at record
   * start. On 'window' takes this + windowRect + the cursor events' screen
   * coords derive the viewport crop that removes the real browser chrome from
   * the footage (deriveViewportCrop) so the synthetic browser bar applies.
   */
  viewport?: { w: number; h: number }
  /**
   * The tab viewport changed size mid-take on a display take (resize, devtools
   * dock, zoom) — the static viewport crop can't map the whole take, so crop
   * derivation fails closed.
   */
  viewportChangedDuringTake?: boolean
  /**
   * Fraction of a 'window' take during which the target tab's browser window
   * was the FOCUSED window (chrome.windows.onFocusChanged, pause-gated).
   * The wrong-window tell that geometry can't provide: cursor events come from
   * the recorded tab and its window geometry is self-consistent, so sharing a
   * DIFFERENT window (Finder, another app — even one with identical bounds)
   * still maps events "in frame". But driving that other window means focusing
   * it — a low fraction ⇒ the footage isn't the browser window, so cursor
   * effects and the viewport crop must fail closed (WINDOW_FOCUS_MIN).
   */
  windowFocusedFrac?: number
  /** Recorder OS (chrome.runtime.getPlatformInfo) — seeds the browser-bar style. */
  platform?: 'mac' | 'windows' | 'linux'
  /**
   * Which recorder produced the artifact. CLI takes synthesize the cursor
   * track from automation (exact coords, fresh rects, coverage 1 by
   * construction) and encode WebM; `ingest` is someone else's recording
   * brought in as a take (`vos ingest`, or a file dropped on the studio),
   * whose cursor track, if any, came from a trace beside it; `desktop` is a
   * capture helper recording an application's window, its cursor either
   * sampled from the real pointer or synthesized from a script; absent means
   * the extension.
   */
  producer?: 'extension' | 'cli' | 'ingest' | 'desktop'
  /**
   * The step timeline: when each actions.json step ran, in SOURCE
   * seconds. This is what makes a cut re-anchorable across re-records — a
   * span anchored to a step re-times to wherever that step landed in the
   * new recording (`vos plan --reuse`). CLI takes only; a human recording
   * has no script and carries none.
   */
  steps?: StepSpan[]
  /**
   * The other people on the page while the take ran (`peers` in
   * actions.json): each a browser of its own, OFF CAMERA, its steps placed
   * in the take's SOURCE seconds. Information only: no cursor event, zoom
   * or anchor is ever made from a peer's step; what a peer did reaches the
   * footage through the app itself. Absent on a take with no peers.
   */
  peers?: PeerTrack[]
  /**
   * The recorder did not land where it was asked: a sign-in, an identity
   * provider, a 401/403, or a redirect to somewhere else. Present only when
   * the take was recorded ANYWAY, so whoever reads it later (a digest, an
   * agent cutting the footage) knows the picture may be the wrong page.
   * `asked`/`landed` are origin + path, never a query or hash.
   */
  wall?: {
    kind: 'status' | 'idp' | 'signin' | 'redirect'
    asked: string
    landed: string
  }
  /**
   * Sensitive-looking text the recorder saw IN the frame: an email address,
   * something shaped like a key, a card number. The KIND and the place, never
   * the string. Each is listed once, at the first step it was visible
   * (`step` -1 = as the page opened); `seen` counts the scans that saw it.
   * `rect` is viewport CSS px. Absent on a recorder that does not look.
   */
  exposures?: {
    step: number
    kind: 'email' | 'key' | 'card' | 'card-tail'
    selector: string
    rect: { x: number; y: number; w: number; h: number }
    seen: number
  }[]
  /**
   * INFORMATION the recorder noticed in the frame, never a failure: the
   * signed-in account's own name (every place it showed, never the name
   * itself) and a list of the account's recent items. Listed once, at the
   * first step it was seen; `seen` counts the scans that saw it.
   */
  notices?: RecordingNotice[]
  /**
   * What the script asked the recorder to hide before the camera rolled, and
   * how many elements each selector reached. `hits: 0` is a mask that hid
   * nothing, so whatever it was for may be showing; unless the script
   * marked it `optional` (something that may not appear in a given take),
   * where reaching nothing is no miss.
   */
  masks?: {
    selector: string
    as: 'blur' | 'text' | 'fill'
    hits: number
    optional?: true
  }[]
  /** The cuts `await` steps made, in order (CLI takes only). */
  skips?: RecordingSkip[]
  /** The files `download` steps kept (CLI takes only). */
  outputs?: RecordingOutput[]
  /**
   * Sound the page played during the take: every `<video>` or `<audio>`
   * (the page's own and its same-origin frames') that played audibly,
   * with the footage stretches it was heard (CLI takes only).
   */
  media?: RecordingPageMedia[]
}

/** Something the recorder noticed in the frame (`meta.notices`): information, never a failure. */
export interface RecordingNotice {
  /** the first step it was seen at; -1 = as the page opened */
  step: number
  kind: 'account-name' | 'personal-list'
  /** account-name: every place in the frame the name was seen (viewport CSS px); never the name */
  places?: { selector: string; rect: Rect }[]
  /** account-name: read from a line that says whose account it is; false = it may be the name */
  sure?: boolean
  /** personal-list: the page's own heading over it (`Recents`, `History`) */
  heading?: string
  /** personal-list: the list, as a selector a mask can take */
  selector?: string
  rect?: Rect
  /** personal-list: how many items it showed */
  items?: number
  seen: number
}

/** A media element the page played during the take (`meta.media`). */
export interface RecordingPageMedia {
  /** the step during which it first played audibly */
  step?: number
  /** what it played: its `currentSrc`, query and hash kept off */
  src: string
  /** `video` or `audio` */
  tag?: 'video' | 'audio'
  /** the element's own length, seconds, when it knew one */
  duration?: number
  /** its volume while heard, 0..1 */
  volume?: number
  /**
   * The stretches it was heard: footage seconds `at` while it played media
   * seconds `from`..`to`. An off-camera wait splits a stretch.
   */
  intervals: { at: number; from: number; to: number }[]
  /** it played, but never with sound: nothing to place */
  muted?: boolean
  /**
   * Where the fetched source landed, take-relative (`page-sound/voice.mp3`):
   * what the plan's clips are keyed to. Absent when nothing was fetched
   * (a hosted take, or a fetch that failed: `fetchError` says why).
   */
  file?: string
  fetchError?: string
}

/**
 * A span's tie to an actions.json step: metadata for `vos plan
 * --reuse`, which re-times the span onto a NEW recording of the same script
 * by resolving the step in the new `meta.steps`. NEVER read by lowering —
 * seconds stay the wire truth (`in`/`out` are always authoritative), so a
 * human recording with no steps renders identically with or without one.
 */
export interface StepAnchor {
  /** The step: its `id` from actions.json when it has one, else its index. */
  step: string | number
  /** Which edge of the step the span's `in` is measured from. Default 'start'. */
  at?: 'start' | 'end'
  /** Seconds from that edge to the span's `in` (negative = before it). */
  offset?: number
}

/** The lanes whose planners propose spans, and whose proposals can be rejected. */
export type RejectedLane = 'zoom' | 'tilt' | 'speed'

/**
 * A planner proposal the human or the agent deleted, kept so no re-plan
 * proposes it again: the lane and the SOURCE extent of the deleted `auto`
 * span (plus its step anchor when it had one). Every auto-merge drops a
 * fresh proposal that lands on a rejected extent of the same lane;
 * `plan --reuse` re-times these the way it re-times a manual span.
 */
export interface RejectedSpan {
  /** `r{n}`, stable for the differ and the history. */
  id: string
  lane: RejectedLane
  /** The media the deleted span sat on; absent = the primary. */
  media?: string
  /** SOURCE seconds, the deleted span's extent. */
  in: number
  out: number
  anchor?: StepAnchor
  /** Why, in the deleter's words. Optional. */
  note?: string
}

/** One peer's steps as they ran during a take, in SOURCE seconds. */
export interface PeerTrack {
  /** The peer's id from actions.json. */
  id: string
  steps: PeerStepSpan[]
  /** Steps whose trigger never fired before the take's steps were over. */
  notRun?: number[]
}

/** One peer step as it ran. */
export interface PeerStepSpan {
  /** index into the peer's own steps */
  step: number
  id?: string
  do: string
  /** the take step it started with (as it started) or after (as it ended) */
  with?: string
  after?: string
  selector?: string
  tStart: number
  tEnd: number
  skipped?: boolean
  reason?: string
  /** its trigger had fired before the peer reached it: it ran late */
  late?: boolean
  /**
   * What an `expect` last answered when its check reads the app's state
   * (a `js` expression), kept as the take's own steps keep it: JSON, at
   * most 2 KB, else that JSON cut short as a string. Absent otherwise.
   */
  value?: unknown
}

/** One address the recorded page was at (`RecordingMeta.pages`). */
export interface PageVisit {
  /** SOURCE second the page got there. */
  t: number
  /** Origin and path only, never a query or a hash. */
  url: string
}

/** One executed actions.json step's extent in the recording. */
export interface StepSpan {
  /** index into actions.steps at record time. */
  step: number
  /** the step's own id from actions.json, when it names one — an id lets a
   *  step move or be reordered without breaking anchors (absent = the index
   *  is the identity). */
  id?: string
  do: string
  selector?: string
  /** SOURCE seconds the gesture occupied, [tStart, tEnd]. */
  tStart: number
  tEnd: number
  /**
   * `true` on the ONE step that is the film's payoff (the script's
   * `"payoff": true`, or a play's mark), kept on the step so the film
   * summary reads it whether or not the script travelled with the take.
   */
  payoff?: boolean
  /** the selector never became visible — the gesture did not run. */
  skipped?: boolean
  /**
   * The page's URL changed while the step ran: a click that navigated, or
   * the `wait` that let a navigation land. The planner proposes a
   * transition at the page change.
   */
  navigated?: boolean
  /**
   * The selector's element bounds at the gesture, in the cursor track's
   * space (the recorded viewport's CSS px, `meta.width` × `meta.height`) —
   * what a pinned layer names (`overlays[].pin.step`). Absent on a step
   * without a selector, and on takes recorded before the recorder kept it
   * (a pin then reads the presses inside the step's window).
   */
  rect?: Rect
  /**
   * What the step asked the camera to FRAME (the script's `frame`
   * selector), measured once the step had settled, in the cursor track's
   * space and held to the recorded viewport. The planner aims the zoom it
   * proposes over the step at this box in place of the pressed element's
   * (a Play button's press frames the video it starts). Absent when the
   * step named none, or when nothing matched after the step.
   */
  frame?: Rect
  /** The page the step left, origin and path only (never a query or a hash). */
  url?: string
  /**
   * The words of the element the step's `read` named, once the step had
   * settled: trimmed, whitespace collapsed, at most 2 KB. The take's own
   * payload, which a layer quotes instead of replaying the flow.
   */
  text?: string
  /**
   * What an `expect` or an `await` with a `js` expression last answered,
   * as JSON (at most 2 KB, else that JSON cut short as a string): the
   * app's own state at that moment, which the frames cannot say. Absent
   * when the expression answered nothing JSON can hold.
   */
  value?: unknown
  /**
   * The step carries a guard (`"spend"`): `confirmed` says the recording
   * pressed it because the command named it; a rehearsal only hovers one
   * and leaves `confirmed` absent.
   */
  guard?: 'spend'
  confirmed?: boolean
  /**
   * The script's `zoom` mark on the step: `true` = the beat's payoff, the
   * step a per-beat plan keeps its zoom on; `false` = never zoom here.
   */
  zoom?: boolean
  /**
   * An `await` step: the wall-clock ms it waited OFF CAMERA. The footage
   * clock stood still meanwhile, so `tStart`..`tEnd` hold only the
   * moments around the cut, which is at `tStart` (`meta.skips[]`).
   */
  offCameraMs?: number
  /** An `await` that gave up and let the take go on (`onTimeout: "continue"`). */
  timedOut?: boolean
  /** A failed `expect`, a download that never came: why the step was skipped. */
  reason?: string
  /**
   * A rehearsal did not wait on this `expect` or `await`: it follows the
   * guarded step at this index, which a rehearsal never presses, so what it
   * waits for cannot come.
   */
  followsGuard?: number
  /**
   * A paced gesture (a drag's travel, a drawn path, typing, a key
   * sequence) ran this many ms past what the script planned, more than a
   * fifth over: the page could not keep up with what it was sent.
   */
  overrunMs?: number
  /**
   * The step waited on the app after its gesture (`settle`): the ms until
   * the page made no DOM change and painted no new frame for a beat.
   */
  settleMs?: number
}

/**
 * A cut the recorder made: an `await` step waited off camera, so the
 * footage runs straight from the moment before the wait to the moment
 * after. `at` is the SOURCE second of the cut, `ms` the wall time that
 * did not reach the footage. A fresh plan starts a segment there.
 */
export interface RecordingSkip {
  step: number
  id?: string
  at: number
  ms: number
  timedOut?: boolean
}

/** A file a `download` step kept, in the take's `outputs/`. */
export interface RecordingOutput {
  step: number
  id?: string
  /** the file name inside `outputs/` */
  name: string
  bytes: number
  contentType?: string
}

/** Everything the capture extension hands off to the studio. */
export interface RecordingArtifact {
  /** OPFS key / object URL for the recorded video. */
  videoKey: string
  cursor: CursorTrack
  /** object URL for the separately-recorded mic sidecar (the mic/system split). */
  audioKey?: string
  /** object URL for a separately-recorded webcam track (drawn as an editable bubble). */
  camKey?: string
  meta: RecordingMeta
}

/**
 * Per-span transition speed — how fast the camera/bubble/card moves
 * into and out of a span's state, as NAMED steps (the category convention:
 * Screen Studio's speed words, Descript's one knob — never a curve editor).
 * Multipliers on the lane's own ramp constants, so 'smooth' (absent) is
 * byte-identical to the pre-feature motion and each lane keeps its feel.
 * 'instant' is a hard cut: the ramp collapses to the track emitter's 1ms
 * collision nudge.
 */
export type TransitionSpeed = 'instant' | 'fast' | 'smooth' | 'slow'

export const TRANSITION_SPEED_MULT: Record<TransitionSpeed, number> = {
  instant: 0,
  fast: 0.5,
  smooth: 1,
  slow: 1.6,
}

/** A span's ramp multiplier (absent = 'smooth' = 1, the exact legacy motion). */
export function transitionMult(t: TransitionSpeed | undefined): number {
  return t !== undefined && t in TRANSITION_SPEED_MULT
    ? TRANSITION_SPEED_MULT[t]
    : 1
}

/**
 * A speed-change region over a SOURCE-time span (seconds). Footage-anchored
 * like zoom keyframes — it follows its content through trims/splits, and a
 * span whose footage is fully cut away simply has no effect (and comes back
 * if the trim is undone). Non-overlapping (the lane clamps). The lowering
 * intersects spans with `segments` via @vosjs/timeline `splitBySpeed` into
 * rated segments; playback, export, and lane display all evaluate those.
 */
export interface SpeedSpan {
  /** Stable identity for selection/editing in the timeline UI. */
  id: string
  /** The media this span's source seconds belong to; absent = the primary. */
  media?: string
  in: number
  out: number
  /** Re-record tie to an actions.json step; `in`/`out` stay the truth. */
  anchor?: StepAnchor
  /** Playback rate (> 0): 2 = twice as fast, 0.5 = half speed. */
  rate: number
  /**
   * The auto-zoom wand contract: 'auto' = planner suggestion
   * (planAutoSpeed — typing/scroll/idle), replaced by a re-plan; 'manual' =
   * user/agent work, always preserved. Absent = manual (spans predating the contract).
   */
  source?: 'auto' | 'manual'
}

/**
 * A FREEZE: the footage frozen on one frame for `seconds` of output. A
 * SOURCE moment (`at`), footage-anchored like a speed span so it follows
 * its frame through trims and splits (a freeze whose frame is cut away has
 * no effect, and comes back if the trim is undone), plus output seconds.
 * The retime primitive beside `SpeedSpan`, on the same lane: a speed span
 * is a source RANGE with a rate, a freeze a source POINT with a length,
 * and a rate of zero is deliberately not how it is spelled (the pointer-
 * true gesture maps divide by the rate). Lowered as a rated piece whose
 * hair of source time plays for the seconds, so every consumer of the
 * rated list (mapTime, the zoom remap, the audio splice, the duration)
 * inherits it from one seam. The still every still-taking surface takes
 * is where the LAST freeze begins (`docRestTime`).
 */
export interface FreezeSpan {
  /** Stable identity for selection/editing (`f{n}`). */
  id: string
  /** The media the frozen frame is on; absent = the primary. */
  media?: string
  /** SOURCE seconds: the frame that freezes is the one just before `at`. */
  at: number
  /** OUTPUT seconds the frame holds. */
  seconds: number
  /** Re-record tie to an actions.json step; `at` stays the truth. */
  anchor?: StepAnchor
  /** The template that placed it (the clips' `from`), so a re-apply replaces it and a loop drops it. */
  from?: string
}

/** Freeze length bounds, output seconds. */
export const FREEZE_SECONDS_MIN = 0.25
export const FREEZE_SECONDS_MAX = 30
/** A new freeze's length, output seconds. */
export const FREEZE_DEFAULT_SECONDS = 2

/** Clamp + quantize a freeze's seconds for storage (3 decimals). */
export function clampFreezeSeconds(seconds: number): number {
  const s = Math.min(FREEZE_SECONDS_MAX, Math.max(FREEZE_SECONDS_MIN, seconds))
  return Math.round(s * 1000) / 1000
}

/**
 * Speed-rate bounds. 16 is also Chromium's HTMLMediaElement.playbackRate
 * ceiling, so preview (native playback) and export (offline resample) can
 * honor the same range.
 */
export const SPEED_RATE_MIN = 0.1
export const SPEED_RATE_MAX = 16

/**
 * Minimum speed-span length in OUTPUT seconds (the lane converts through the
 * span's own rate: a 2× span may not shrink below 0.5s of source). A source
 * floor shrank with the rate — 0.1s of source at 5× was 20ms of screen, a
 * sliver nobody could grab again.
 */
export const SPEED_SPAN_MIN = 0.25

/** Clamp + quantize a speed rate for storage (2 decimals, like "1.75×"). */
export function clampSpeedRate(rate: number): number {
  const r = Math.min(SPEED_RATE_MAX, Math.max(SPEED_RATE_MIN, rate))
  return Math.round(r * 100) / 100
}

/**
 * A zoom region over a SOURCE-time span (seconds) — one adjustable clip on the
 * zoom lane. Footage-anchored like SpeedSpan/CamStyle.window: it follows its
 * content through trims/splits (a span whose footage is fully cut away renders
 * nothing, and comes back if the trim is undone; a partially-cut span keeps its
 * kept extent). Non-overlapping (the lane clamps). The camera ramps in around
 * `in`, holds `[level, cx, cy]` until `out`, then ramps back to 1× — or pans
 * straight to the next span when the gap is short (see `zoomTrackFromDoc`).
 */
export interface ZoomSpan {
  /** Stable identity for selection/editing (`z{n}` planner, `u{n}` user). */
  id: string
  /** The media this span's source seconds belong to; absent = the primary. */
  media?: string
  in: number
  out: number
  /** Re-record tie to an actions.json step; `in`/`out` stay the truth. */
  anchor?: StepAnchor
  /** zoom level (1 = no zoom), ZOOM_LEVEL_MIN..ZOOM_LEVEL_MAX, 2 decimals. */
  level: number
  /** focus point in normalized [0..1] video-frame coords. */
  cx: number
  cy: number
  /** arrival ease (@vosjs/timeline EASINGS name). Absent = the default ramp ease. */
  ease?: string
  /**
   * Transition speed for THIS span's ramps (in, out, and the pan arriving
   * here from a chained neighbor). Absent = 'smooth', the camera style's
   * stock motion; 'instant' is a hard cut.
   */
  transition?: TransitionSpeed
  /**
   * 'auto' = the camera follows the cursor through the span (dead-zone
   * recenter, baked deterministically at lowering — see followFocusEvents);
   * absent/'manual' = the fixed cx/cy focus.
   */
  focusMode?: 'manual' | 'auto'
  /**
   * Where the target lands ON SCREEN at the apex, as fractions of the frame
   * (0.35, 0.5 = a third of the way across, centred vertically), under the
   * stage camera. Absent = the centre. A placed span is a composition the
   * author chose (ground beside the card included), so the stage camera's
   * padding line does not clamp it. A span that follows the cursor
   * (`focusMode: 'auto'`) ignores it, and the magnifier camera has no use
   * for it (its focus never moves on screen).
   */
  screen?: { x: number; y: number }
  /**
   * 'auto' = planner suggestion — regenerate replaces these freely, never
   * 'manual' ones. Any edit gesture promotes the span to 'manual' (OpenScreen's
   * contract: suggestions are disposable, user work is sacred).
   */
  source?: 'auto' | 'manual'
}

/** Zoom-level preset chips (OpenScreen-style picker). */
export const ZOOM_LEVELS = [1.25, 1.5, 1.8, 2.2, 3.5, 5] as const
export const ZOOM_LEVEL_MIN = 1
export const ZOOM_LEVEL_MAX = 5
/** Default level for new/user-created zooms. */
export const DEFAULT_ZOOM_LEVEL = 1.8
/**
 * Minimum zoom-span length in OUTPUT seconds (the lane clamps resizes,
 * converting through the rate in force so the floor is what the eye sees).
 */
export const ZOOM_SPAN_MIN = 0.3

/** Clamp + quantize a zoom level for storage (2 decimals, like "1.8×"). */
export function clampZoomLevel(level: number): number {
  const l = Math.min(ZOOM_LEVEL_MAX, Math.max(ZOOM_LEVEL_MIN, level))
  return Math.round(l * 100) / 100
}

/**
 * A tilt region over a SOURCE-time span (seconds) — one adjustable clip on the
 * tilt lane. Footage-anchored
 * like ZoomSpan/SpeedSpan: it follows its content through trims/splits and
 * speed changes (a span whose footage is fully cut away renders nothing, and
 * comes back if the trim is undone). Non-overlapping (the lane clamps). While
 * active the card leans to this pose; between spans it returns to the RESTING
 * FLAT rest pose (there is no static card tilt) — expanded at lowering into an
 * OUTPUT-time [rx, ry] degree keyframe track (see tiltTrackFromDoc).
 */
export interface TiltSpan {
  /** The media this span's source seconds belong to; absent = the primary. */
  media?: string
  /** Stable identity for selection/editing (`t{n}` planner, `u{n}` user). */
  id: string
  in: number
  out: number
  /** Re-record tie to an actions.json step; `in`/`out` stay the truth. */
  anchor?: StepAnchor
  /**
   * Pose in DEGREES (the CardTilt convention): rx leans the card back/forward,
   * ry swings it left/right. Gentle values read best (±5..18°).
   */
  rx: number
  ry: number
  /** arrival ease (@vosjs/timeline EASINGS name). Absent = the house tilt ease. */
  ease?: string
  /**
   * Transition speed for this span's ramps. Absent = 'smooth' (the stock
   * tilt motion); 'instant' snaps the card to the pose.
   */
  transition?: TransitionSpeed
  /**
   * 'auto' = Dynamic-tilt wand suggestion — regenerate replaces these freely,
   * never 'manual' ones. Any edit gesture promotes the span to 'manual' (the
   * auto-zoom wand contract).
   */
  source?: 'auto' | 'manual'
}

/** Hard tilt bound in degrees (schema/lint); UI sliders stay within ±20. */
export const TILT_DEG_MAX = 45
/** UI slider bound — matches the Card panel's static (rest) tilt sliders. */
export const TILT_UI_DEG_MAX = 20
/**
 * Minimum tilt-span length in OUTPUT seconds (the lane clamps resizes). Bigger
 * than ZOOM_SPAN_MIN because tilt ramps are longer — a pose that can't settle
 * isn't a pose.
 */
export const TILT_SPAN_MIN = 0.8
/** Default pose for user-created spans: a medium three-quarter "showcase" lean. */
export const DEFAULT_TILT_POSE = { rx: 6, ry: -9 }

/** Clamp + quantize a tilt angle for storage (1 decimal, degrees). */
export function clampTiltDeg(deg: number): number {
  const d = Math.min(TILT_DEG_MAX, Math.max(-TILT_DEG_MAX, deg))
  return Math.round(d * 10) / 10
}

/**
 * Dynamic-tilt wand intensity ladder (the category convention — FocuSee ships
 * Subtle/Default/Strong): the max degrees planAutoTilt will lean per axis.
 */
export type TiltStyleName = 'off' | 'subtle' | 'medium' | 'strong'
export const TILT_INTENSITY_MAX: Record<
  Exclude<TiltStyleName, 'off'>,
  number
> = {
  subtle: 5,
  medium: 9,
  strong: 14,
}

export interface CursorStyle {
  /** Preserve the recorded grip and start click feedback at contact. Absent on legacy cuts. */
  contact?: boolean
  /** Smooth locally between contacts to retain the recorded speed profile. */
  preserveTiming?: boolean
  /** Optional measured source paint delay during drags. Only with contact, 0..100 ms. */
  dragDelayMs?: number
  /** Bypass smoothing in sensitive source intervals (e.g. cascading menus). */
  precision?: { in: number; out: number; media?: string }[]
  /**
   * Draw the cursor dot. Off still keeps the track: auto-zoom cursor-follow
   * and click effects are independent of whether the dot is painted. Absent
   * reads as visible (pre-toggle docs).
   */
  visible: boolean
  /**
   * 0..1: how closely the drawn pointer keeps to the real one. HIGHER
   * follows more closely (1 is the raw track); lower is calmer. 0.15 is a
   * critically damped response at the camera's constant (`CURSOR_OMEGA`).
   */
  smoothing: number
  /**
   * rendered cursor size in px. A click's ring and its glow grow with it
   * (they are drawn at their designed size at 24).
   */
  size: number
  /**
   * What the pointer is drawn as. `'arrow'` is an OS-style pointer (a
   * black arrow with a white edge, its tip on the recorded point), the
   * default for new takes: it is the pointer the viewer's own screen wears,
   * so the frame reads as a screen and not as a screen recorder's overlay.
   * `'default'`, `'dot'` and `'ring'` all draw the white dot every earlier
   * take was cut with. Click effects bloom under the tip either way.
   */
  style: 'default' | 'dot' | 'ring' | 'arrow'
  hideWhenIdle: boolean
  clickFx: ClickFxStyle
  /**
   * Time ranges in which the drawn cursor is off, in OUTPUT seconds (the
   * timeline the viewer sees, like overlays: a hide stays where it was put
   * through trims and speed changes). The track still drives cursor-follow
   * zoom and click effects, as with `visible: false`. The dot fades out over
   * a short beat before `in` and back in after `out`, so the range itself is
   * fully hidden. Overlapping ranges read as their union. Absent = the cursor
   * is never hidden by time.
   */
  off?: CursorOff[]
}

/**
 * One range in which the drawn cursor is hidden (`CursorStyle.off`), in
 * OUTPUT seconds. An absent `out` hides it to the end of the film. `from`
 * marks a range something else placed (`'endcard'`: the end card's), which
 * that thing replaces or removes on its next pass; a range without one is a
 * person's and is never touched by a re-plan.
 */
export interface CursorOff {
  in: number
  out?: number
  from?: string
}

/**
 * Click-effect styling. Clicks are extracted
 * at lowering (OUTPUT-anchored — see extractClicks) and drawn by ON_FRAME as a
 * pure function of t; every field here is a live SET_DATA edit.
 */
export interface ClickFxStyle {
  /** ring drawn at the click point ('highlight' glows the clicked element's rect). */
  style: 'none' | 'ripple' | 'pulse' | 'highlight'
  /** cursor press dip on real down→up spans — independent of ring style. */
  press: boolean
  intensity: 'subtle' | 'medium' | 'strong'
  /** resolved hex for rings/glow; 'auto' = neutral white-over-dark-rim. */
  color: string | 'auto'
}

/**
 * Named intensity levels → resolved multipliers (size/alpha `k`, duration
 * `dur`), baked into ctx.data at lowering so ON_FRAME needs no registry —
 * the same pattern as MINIMAL_BAR_THEMES resolving to concrete colors.
 */
export const CLICK_FX_INTENSITY: Record<
  ClickFxStyle['intensity'],
  { k: number; dur: number }
> = {
  subtle: { k: 0.7, dur: 0.9 },
  medium: { k: 1, dur: 1 },
  strong: { k: 1.35, dur: 1.1 },
}

/** Webcam bubble overlay — an editable layer composited over the frame. */
export interface CamStyle {
  visible: boolean
  /**
   * Free placement: the bubble CENTER as frame fractions (the overlay
   * and zoom cx/cy convention, so positions survive aspect switches). When
   * present they WIN over `position`; clearing them snaps back to the corner.
   */
  x?: number
  y?: number
  /** corner the bubble is anchored to when x/y are absent. */
  position: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'
  /** bubble diameter as a fraction of frame height (0..1). */
  size: number
  shape: 'circle' | 'rounded'
  /**
   * Corner radius in design px for the 'rounded' shape (absent = 18, the
   * house look; a circle ignores it). Scales with the canvas like every
   * frame-owned control.
   */
  radius?: number
  /**
   * Ring stroke over the bubble edge. Absent = the house ring (3px white at
   * 0.9 alpha — the pre-existing paint); `width: 0` = no ring.
   */
  border?: { width: number; color: string }
  /** Bubble shadow. Absent = 'soft', the pre-existing paint. */
  shadow?: 'none' | 'soft' | 'strong'
  /** mirror horizontally (selfie view). */
  mirror: boolean
  /**
   * Show the bubble only during this SOURCE-time span (trimmed on the cam
   * timeline lane; anchored to footage like zoom keyframes). Absent = always.
   */
  window?: Segment
}

/**
 * A cam pose region over a SOURCE-time span (seconds) — one adjustable clip on
 * the cam-move lane (MO track: animated cam layouts, the Screen Studio
 * signature). Footage-anchored like ZoomSpan/TiltSpan: it follows its content
 * through trims/splits and speed changes (a span whose footage is fully cut
 * away renders nothing, and comes back if the trim is undone). Non-overlapping
 * (the lane clamps). While active the bubble holds this pose; outside spans it
 * rests at the doc's cam style (doc.cam IS the rest pose); spans close together
 * in output time morph pose-to-pose without returning to rest. Absent pose
 * fields inherit the rest pose, so a span may move without resizing. Expanded
 * at lowering into an OUTPUT-time [x, y, size] fraction keyframe track
 * (camTrackFromDoc) — pure f(t), no springs.
 */
export interface CamPoseSpan {
  /** The media this span's source seconds belong to; absent = the primary. */
  media?: string
  /** Stable identity for selection/editing (`m{n}` user-created). */
  id: string
  in: number
  out: number
  /**
   * Bubble CENTER as frame fractions [0..1] (the cam.x/y and zoom cx/cy
   * convention — aspect-stable). Absent = the rest pose's center.
   */
  x?: number
  y?: number
  /** Bubble diameter as a fraction of frame height. Absent = the rest size. */
  size?: number
  /** arrival ease (@vosjs/timeline EASINGS name). Absent = the house cam ease. */
  ease?: string
  /**
   * Transition speed for this span's morphs. Absent = 'smooth' (~0.65s);
   * 'instant' jump-cuts the bubble to its pose — the Screen Studio layout-cut.
   */
  transition?: TransitionSpeed
  /**
   * Reserved for a future auto planner (the wand contract: 'auto' spans are
   * disposable suggestions). Every studio gesture writes 'manual'.
   */
  source?: 'auto' | 'manual'
}

/**
 * Minimum cam-move span length in OUTPUT seconds (the lane clamps resizes).
 * Between zoom's 0.3 and tilt's 0.8: a bubble move settles faster than a card
 * pose but still needs its ~0.65s ramp to read as a move, not a jump.
 */
export const CAM_SPAN_MIN = 0.5
/** Bubble-size band for pose spans (fractions of frame height; UI + lint). */
export const CAM_SIZE_MIN = 0.08
export const CAM_SIZE_MAX = 0.6

/** Clamp + quantize a pose size for storage (3 decimals, frame fraction). */
export function clampCamSize(size: number): number {
  const v = Math.min(CAM_SIZE_MAX, Math.max(CAM_SIZE_MIN, size))
  return Math.round(v * 1000) / 1000
}

/** Clamp + quantize a pose center coordinate for storage (3 decimals, [0..1]). */
export function clampCamFrac(v: number): number {
  const c = Math.min(1, Math.max(0, v))
  return Math.round(c * 1000) / 1000
}

/**
 * Default pose for user-created cam-move spans: front-and-center, large —
 * the "talk to camera" moment that is the feature's reason to exist (the
 * DEFAULT_TILT_POSE philosophy: a new span shows a visible, editable move,
 * never a no-op).
 */
export const DEFAULT_CAM_POSE = { x: 0.5, y: 0.55, size: 0.45 }

/**
 * Mock browser chrome drawn as a strip above the video inside the frame card.
 * Drawn by the compositor (never captured) — the editor-frame pattern every
 * shot/recorder tool uses. All values travel in `ctx.data.frame` (live T2 edits).
 */
export interface BrowserBarStyle {
  kind:
    | 'none'
    | 'mac-light'
    | 'mac-dark'
    | 'windows-light'
    | 'windows-dark'
    | 'minimal'
  /**
   * address-pill text (editable; seeded from the recorded page's URL).
   * While it is still that seed the pill FOLLOWS the page: it names the
   * address the footage is at, at each moment (`barPages`). Typed as
   * anything else it is what the pill says, for the whole take.
   */
  url: string
  /**
   * The host the pill names in place of the recorded one, for a take of a
   * local or staging app shown at the product's own address
   * (`app.acme.com` for `localhost`). The path still follows the page, and
   * a page on another site keeps its own name. It says nothing once `url`
   * is typed over.
   */
  host?: string
  showUrl: boolean
  /** traffic lights (mac) / window buttons (windows). */
  showControls: boolean
  /** bar height in design px (1080-based, same space as padding/radius). */
  height: number
  /**
   * Minimal-bar color theme — RESOLVED colors (not a palette id) so ON_FRAME
   * needs no registry lookup (interpreter rule: everything in ctx.data is
   * self-contained). Absent = the built-in graphite look. Pick from
   * MINIMAL_BAR_THEMES in the inspector.
   */
  theme?: MinimalBarTheme
}

/** Resolved minimal-bar colors. `light` flips the hairline to dark-on-light. */
export interface MinimalBarTheme {
  id: string
  bar: string
  pill: string
  text: string
  light?: boolean
}

/**
 * Curated minimal-bar palette (Cursorful-style 12 swatches: 6 dark, 6 light).
 * The first entry matches the built-in default (theme absent).
 */
export const MINIMAL_BAR_THEMES: MinimalBarTheme[] = [
  { id: 'graphite', bar: '#141417', pill: '#26262b', text: '#9a9aa1' },
  { id: 'charcoal', bar: '#27272a', pill: '#3a3a3f', text: '#b0b0b6' },
  { id: 'ink', bar: '#0f172a', pill: '#1e293b', text: '#94a3b8' },
  { id: 'slate', bar: '#1e293b', pill: '#334155', text: '#a8b6c8' },
  { id: 'navy', bar: '#172033', pill: '#232e47', text: '#8fa0bd' },
  { id: 'steel', bar: '#2f3542', pill: '#414a5c', text: '#aab3c5' },
  { id: 'snow', bar: '#f8fafc', pill: '#ffffff', text: '#5f6368', light: true },
  {
    id: 'white',
    bar: '#ffffff',
    pill: '#f1f3f4',
    text: '#5f6368',
    light: true,
  },
  { id: 'mist', bar: '#e8ecf1', pill: '#f8fafc', text: '#566172', light: true },
  {
    id: 'lavender',
    bar: '#e7e9f8',
    pill: '#f6f7fe',
    text: '#5b5f79',
    light: true,
  },
  { id: 'sky', bar: '#dbe6f7', pill: '#f2f7ff', text: '#4d6079', light: true },
  {
    id: 'blush',
    bar: '#f7ecec',
    pill: '#fdf7f7',
    text: '#77595c',
    light: true,
  },
]

/**
 * A music/SFX clip. OUTPUT-anchored (`start` is final-cut seconds): music and
 * effects are authored against the cut that remains — unlike zoom keyframes /
 * cam window, they do NOT follow footage through trims. The mic track stays
 * source-anchored via the export's segment splice.
 */
export interface AudioClip {
  id: string
  /** blob URL (or asset URL) of the audio file. */
  key: string
  /** display name (file name or library track title). */
  name: string
  /** placement on the OUTPUT timeline, seconds. */
  start: number
  /** kept span within the source file, seconds (trim). */
  in: number
  out: number
  /** full source-file length, seconds — the trim ceiling (set on add). */
  duration: number
  /** linear gain 0..1 (a trim on top of `normalize`, when that applies). */
  gain: number
  /**
   * The clip's loudness as a TARGET: integrated loudness in LUFS (-30..-6,
   * e.g. -16). Applies only while `loudness` was measured for this `key`:
   * the lowering plays the clip at 10^((normalize - lufs) / 20) × gain,
   * which may exceed 1, capped so the sample peak stays under -1 dBFS.
   * Absent = `gain` alone, as always.
   */
  normalize?: number
  /**
   * What the file measures, written by tooling (`vos audio measure`), never
   * by hand: the fact `normalize` is computed from.
   */
  loudness?: AudioLoudness
  /** fade durations, seconds. */
  fadeIn: number
  fadeOut: number
  /** loop the [in,out) span to fill `loopLen` output seconds. */
  loop?: boolean
  /** placed output length when looping (≥ span; defaults to the span). */
  loopLen?: number
  /**
   * Lower this clip under a voice: while the mic speaks (where a host has
   * decoded it), and while a voice CLIP plays, which the lowering reads off
   * the document alone (a clip whose `kind` is `voice`, or the recorded
   * page's own sound that says nothing else). A clip that is itself such a
   * voice never ducks.
   */
  duck?: boolean
  /** The template that placed this clip (see the overlay clip's `from`). */
  from?: string
  /**
   * `page`: sound the recorded page itself played (a `<video>` or `<audio>`
   * heard during the take, `meta.media`), placed by the plan. A re-plan
   * replaces only these; absent = a clip someone added.
   */
  source?: 'page'
  /**
   * What the sound IS, stated: `music` (a track under the video), `effect`
   * (a short sound at a moment) or `voice` (a voice-over, narration).
   * Written by whoever placed the clip and changeable by a person; it is a
   * name, so it changes nothing about how the clip plays. Absent = read
   * from the clip's file and provenance (`soundKind`).
   */
  kind?: AudioKind
}

/** The kinds a sound clip may state (`AudioClip.kind`). */
export type AudioKind = 'music' | 'effect' | 'voice'

/**
 * A file's measured loudness (BS.1770, K-weighted, gated), stored next to
 * the clip that plays it. `src` is the key it was measured for: a clip whose
 * key moved to another file no longer matches, and its `normalize` is
 * ignored until it is measured again.
 */
export interface AudioLoudness {
  /** Integrated loudness, LUFS. */
  lufs: number
  /** Sample peak, dBFS (not oversampled); null for digital silence. */
  peakDb: number | null
  /** When it was measured (ISO date). */
  at: string
  /** The key it was measured for. */
  src: string
}

/** Effective placed length of a clip on the output timeline, seconds. */
export function clipLength(
  clip: Pick<AudioClip, 'in' | 'out' | 'loop' | 'loopLen'>,
): number {
  const span = Math.max(0, clip.out - clip.in)
  return clip.loop ? Math.max(span, clip.loopLen ?? span) : span
}

/**
 * Media layer drawn over the CSS `background` and under the card
 * The flagship option is a vos rendered
 * to a seamless loop (`vosId` provenance kept for re-bakes + a future live
 * tier). Video time is OUTPUT-anchored modulo the loop (`bgT = t % duration`)
 * — trims/speed never retime ambience. Fail-open: while the media loads (or if
 * it can't), the CSS background underneath still paints — never a black frame.
 */
export interface BackgroundMedia {
  kind: 'video' | 'image'
  /**
   * Source URL — blob URL (session), /api/assets/{id}/file (saved vos),
   * https://assets.vos.so/... (pre-baked official), or take-dir relative path
   * (CLI). Rides the same resolution plumbing as source.videoKey.
   */
  key: string
  /** Loop length in seconds (video; the bake duration). */
  duration?: number
  /** Provenance: the vos this media was rendered from. */
  vosId?: string
  versionId?: string
  /** Poster/thumbnail URL (picker display + reduced-motion; not drawn by the layer). */
  poster?: string
  /** Black scrim over the media, 0..1 — the one legibility dial. */
  dim: number
  /** Blur radius in design px — softens the media behind the card. */
  blur?: number
}

export interface FrameStyle {
  /** CSS background (gradient/color): always painted — the media underlay/fallback. */
  background: string
  /** Optional media layer (vos loop / image) drawn over the CSS background. */
  backgroundMedia?: BackgroundMedia | null
  padding: number
  radius: number
  /**
   * Ambient shadow strength 0..1: the wide, soft layer under the card
   * (blur 60, offset 24 design px). The look presets set it with
   * `shadowContact`; every existing doc keeps its single layer.
   */
  shadow: number
  /**
   * Contact shadow strength 0..1: a second, tight layer (blur 10, offset 3
   * design px) drawn over the ambient one. It is what makes a light card sit
   * on a light ground, where a wide soft shadow alone reads as haze. Absent
   * = 0 (no second layer; byte-identical to before the field existed).
   */
  shadowContact?: number
  /**
   * Shadow colour as a `#rrggbb` hex; the strengths are its alpha. Absent =
   * black. A dark look lifts it toward its accent so the card glows instead
   * of sinking.
   */
  shadowColor?: string
  /**
   * Which way the shadow is thrown, -1..1: the share of each layer's drop
   * that also goes sideways, right when positive and left when negative. At
   * 1 every layer falls as far to the right as it falls down (light from
   * the top left). It is the frame's light, so every card in the frame and
   * a layer's own card are thrown the same way. Absent = 0, straight down,
   * byte-identical to before the field existed.
   */
  shadowSide?: number
  /**
   * Per-side card placement as FRACTIONS of the frame (left/right of its
   * width, top/bottom of its height), each overriding `padding` on its side
   * when present. A negative side BLEEDS the card past the frame edge (the
   * feature-clip grammar: headroom above, the window running off the
   * bottom). Absent sides keep `padding`, so every existing doc is untouched.
   * Under contain the card centres inside the inset area; under cover the
   * inset area IS the card.
   */
  inset?: { top?: number; right?: number; bottom?: number; left?: number }
  /** stroke around the card, 0..1 alpha (0 = off). The switch AND the opacity. */
  border: number
  /**
   * Stroke width in design px (scales with the canvas, like radius), drawn
   * OUTWARD from the card's edge (a CSS outline) so it never covers footage.
   * Absent = FRAME_BORDER_WIDTH_DEFAULT, the hairline every take shipped with.
   */
  borderWidth?: number
  /**
   * Stroke colour, any CSS colour string. Absent = FRAME_BORDER_COLOR_DEFAULT.
   * `border` is the alpha it is drawn at, so an opaque colour is correct here.
   */
  borderColor?: string
  /**
   * How footage meets an off-ratio frame. 'contain' (default) fits the
   * whole card inside the padded area, letterboxing onto the background;
   * 'cover' makes the padded area the card and cover-fills it with footage,
   * cropped around `focus` — what a 9:16 cut of 16:9 footage demands
   * ("fill the region"). Absent = contain; every existing doc is
   * byte-identical.
   */
  fit?: 'contain' | 'cover'
  /**
   * Cover-crop anchor, normalized video-frame fractions (the zoom cx/cy
   * convention): which point of the footage stays visible when `fit:'cover'`
   * crops. Absent = center. Ignored under contain.
   */
  focus?: { cx: number; cy: number }
  /**
   * The zoom camera's model. `'card'` (absent; every existing document) is
   * the magnifier: the card scales about the focus point, which stays where
   * it is on screen, and the lowering clamps the focus so the zoomed card
   * always covers the canvas, which means a target near a card edge can
   * never sit near the frame's centre. `'stage'` is a camera: the card
   * scales AND slides so the focus lands at the frame's centre (blended in
   * over the first CAMERA_CENTRE_RAMP of level, so level 1 is the identity),
   * the focus is clamped only to the padding line (the frame never shows
   * more ground beside the card than its padding shows at rest:
   * `restGround`), and past the card's edge the frame shows the ground,
   * radius and shadow, the way a filmed card reads. New takes
   * open on `'stage'` (BASE_FRAME_STYLE); the layout helpers, the digest's
   * framing window and the studio's aiming rect all read this field.
   */
  camera?: 'card' | 'stage'
  aspectRatio: string
  browserBar: BrowserBarStyle
  /**
   * Background parallax 0..1: the background media counter-pans subtly
   * as the zoom camera moves (depth cue). 0/absent = static.
   */
  parallax?: number
  /**
   * How the card ENTERS at t = 0 (the feature-clip grammar: no clip opens
   * on a static, centred, flat window). `tilt-in` swings in from a
   * perspective pose while the card settles up and in; `pull-out` opens
   * zoomed in and pulls out; `rise` settles up and in flat. Lowered into
   * the tilt or zoom track's head and a card-pose track, so the card's only
   * rotation is still the tilt track. Absent = none, byte-identical.
   * @deprecated The card's `anim.enter`; migrated on read.
   */
  entrance?: FrameEntrance
  /**
   * How the card ENTERS at t = 0 and LEAVES when its footage ends (`recede`
   * settles it smaller and dimmer behind whatever plays after it; `fade`
   * takes it out). Past its footage the card holds its last frame at the
   * exit's end pose. Absent = neither, byte-identical.
   */
  anim?: Anim
  /**
   * Under `fit:'cover'`, follow the zoom track's focus with the crop
   * (`'camera'`), so a 9:16 cut of a 16:9 take keeps the affordance in
   * frame instead of the centre. Absent = `focus` (or the centre).
   */
  focusFollow?: 'camera'
}

export interface FrameEntrance {
  kind: 'tilt-in' | 'pull-out' | 'rise' | 'none'
  /** Seconds to settle (default 1.2, clamped 0.2..3). */
  seconds?: number
}

/**
 * The end card: the last frame holds for `seconds` while the card recedes
 * and the words rise over it (the house title, caption and label presets,
 * so they lower like any overlay). The clip's last frame is its poster.
 * @deprecated A card `anim.exit` plus clips placed after the footage
 * (`from: 'endcard'`); migrated on read.
 */
export interface EndCard {
  seconds?: number
  headline?: string
  sub?: string
  wordmark?: string
  /**
   * The brand's MARK as an image (a take-dir path or a URL the render page
   * can load), with its aspect (width over height), drawn above the
   * wordmark; a wide mark (a stylised wordmark asset) stands alone.
   */
  mark?: { key: string; aspect: number }
  /**
   * The words' colour (any CSS colour). The house presets are white for
   * footage; over a light plate the brand's ink is what reads. Absent =
   * the presets' own.
   */
  ink?: string
}

/**
 * Overlay clips (compositor v2: "elements-shaped data"). Screen-
 * space clips drawn on the OVERLAY layer (above the card, never tilts, outside
 * the zoom transform). **OUTPUT-anchored** — trims/speed never retime a title.
 * The first slice ships `kind: 'text'`; image/video kinds are the next slice and extend this
 * union without changing the anchoring or transform model.
 */
export type OverlayKind = 'text' | 'image' | 'video' | 'html'

/** Named house text styles — resolved to concrete font/size/color at lowering. */
export type TextOverlayPreset = 'title' | 'caption' | 'label'

/** Enter/exit transition presets — pure f(t), evaluated in ON_FRAME. */
export type OverlayTransition = 'none' | 'fade' | 'rise'

/**
 * THE animation vocabulary, one for every visual primitive. Which kinds a
 * thing accepts is its own (`anim.ts` holds the tables): the card enters by
 * `tilt-in`, `pull-out`, `rise`, `fade` or `slide` and leaves by `recede` or
 * `fade`; words enter by the block transitions or per unit (`pop`, `blur`,
 * `typewriter`, or a `fade`/`rise` that names its unit); an image or a
 * video clip enters and leaves by `fade` or `rise`; a prop idles by `spin`
 * or `float`; a FOOTAGE clip meets the clip beside it by `slide`, `fade` or
 * `scale` (a transition at the boundary). `none` is an explicit nothing;
 * absent is the house default.
 */
export type AnimKind =
  | 'none'
  | 'fade'
  | 'rise'
  | 'pop'
  | 'blur'
  | 'typewriter'
  | 'tilt-in'
  | 'pull-out'
  | 'recede'
  | 'slide'
  | 'scale'

/**
 * The side a slide comes from (an enter) or leaves to (an exit), as seen on
 * screen: `right` enters from the right edge, `left` leaves off the left.
 */
export type AnimSide = 'left' | 'right' | 'up' | 'down'

/** What a thing does while it stays. */
export type IdleKind = 'spin' | 'float'

/**
 * One step of an animation: the kind, its seconds, and for words the
 * per-unit grammar. A bare kind is the same step with the house timing.
 */
export interface AnimStep {
  kind: AnimKind
  /** Seconds the step takes (the house length when absent). */
  seconds?: number
  /** Words only: the unit the step animates by (`block` = the whole clip). */
  unit?: TextFxUnit
  /** Words only: the order units animate in. */
  direction?: TextFxDirection
  /** Words only: seconds between one unit's start and the next. */
  stagger?: number
  /**
   * A slide's side: where an enter comes FROM, where an exit goes TO.
   * Absent: an enter comes from the right, an exit leaves to the left (the
   * page turns forward).
   */
  side?: AnimSide
  /**
   * The CARD's enter only: OUTPUT seconds the card waits before it enters.
   * The ground plays alone until then (a film that opens on its title), and
   * the card arrives from nothing rather than from its softened first pose.
   * Absent = 0: the card is on screen from the first frame.
   */
  at?: number
}

export interface Anim {
  enter?: AnimKind | AnimStep
  exit?: AnimKind | AnimStep
  idle?: IdleKind | null
}

/** Text animation vocabulary — entrance presets evaluated per unit. */
export type TextFxKind = 'fade' | 'rise' | 'pop' | 'blur' | 'typewriter'
export type TextFxUnit = 'block' | 'line' | 'word' | 'char'
export type TextFxDirection = 'forward' | 'reverse' | 'center'

/**
 * Text entrance animation. When present it OWNS the entrance — the
 * clip's `enter` string is ignored (a spec with `unit: 'block'` is the
 * superset of the legacy presets); `exit` stays clip-level. Segmentation is
 * baked at lowering (deterministic doc-derived data), per-unit progress is
 * evaluated in ON_FRAME — pure f(t), so scrub/seek/chunk cold-seeks agree.
 */
export interface TextFxSpec {
  fx: TextFxKind
  /** What animates as one thing (default 'block' — the whole text). */
  unit?: TextFxUnit
  /** Unit start order (default 'forward'; 'center' ripples outward). */
  direction?: TextFxDirection
  /**
   * Seconds between unit starts. Defaults: typewriter 0.05, other kinds
   * 0.06 when unit ≠ block, else 0. Clamped at lowering so the whole
   * entrance fits the clip.
   */
  stagger?: number
  /** Per-unit seconds (default OVERLAY_TRANSITION_DUR); typewriter ignores it. */
  duration?: number
}

/**
 * A pose keyframe on an overlay/object clip (element motion).
 * `at` is CLIP-LOCAL OUTPUT seconds (0 = the clip's start), so poses ride
 * along when the clip moves. Values interpolate across the gap between poses
 * (ease-into per pose, the KeyframeTrack convention); a hold is two identical
 * poses. The clip's base transform is the value before the first pose, and
 * absent fields inherit it — a pose may move without resizing. Baked at
 * lowering into a clip-local keyframe track, sampled in ON_FRAME as pure
 * f(t): scrub, export and chunked server renders agree by construction.
 */
export interface MotionPose {
  /** Clip-local OUTPUT seconds. */
  at: number
  /** Anchor center as frame fractions (the transform.x/y convention). */
  x?: number
  y?: number
  /** Scale multiplier (the transform.scale convention). */
  scale?: number
  /** Degrees (the transform.rotation convention). */
  rotation?: number
  /** Opacity MULTIPLIER 0..1 on the clip's own alpha (default 1). */
  opacity?: number
  /** Arrival ease (@vosjs/timeline EASINGS name). Absent = the house motion ease. */
  ease?: string
}

/** Default pose-to-pose ease: a symmetric in-out (continuous motion between
 * poses, not a settle — the CapCut/keyframe convention). */
export const MOTION_EASE = 'power2.inOut'

export interface OverlayTransform {
  /**
   * Anchor CENTER as FRACTIONS of the output frame [0..1] (the zoom cx/cy
   * convention): 0.5/0.5 = frame center at ANY aspect ratio — positions
   * survive aspect switches (design px did not: the space's width changes
   * with the aspect, pushing clips off-frame).
   */
  x: number
  y: number
  /** Uniform scale multiplier on the preset size. */
  scale: number
  /** Rotation in degrees (screen-space, about the anchor). */
  rotation: number
}

/**
 * Which side of its referent a pinned layer sits on, or `over`: ON the
 * referent, centre on centre, scaled with the camera (see `OverlayPin.side`).
 */
export type PinSide = 'auto' | 'right' | 'left' | 'below' | 'above' | 'over'

/** The standing mark a pinned layer leaves on its referent. */
export type PinMark = 'none' | 'ring' | 'underline'

/**
 * A layer's REFERENT: the thing on the page it is about. A pinned layer is
 * placed beside that rect and follows it as the camera moves it on screen,
 * so the statement and its subject stay bound (proximity), optionally with
 * a hairline between them (a connector) and a standing mark on the subject.
 * One of `step`, `press` or `rect` names it. Resolved at lowering into the
 * clip's motion track through the frame's camera; `transform.x/y` stay the
 * author's fallback for a pin that cannot resolve. A pin is PLACE; a
 * layer's `anchor` (OverlayAnchor) is its TIME.
 */
export interface OverlayPin {
  /** A recorder step (`meta.steps[].id`, else its index) whose element
   *  rect is the referent. */
  step?: string | number
  /** The press nearest this SOURCE second (a human recording has no
   *  script): the referent is that click's element rect. */
  press?: number
  /** The referent itself, in normalised video fractions [0..1] (the zoom
   *  cx/cy convention — never pixels). */
  rect?: Rect
  /** Absent = 'auto': the first of right, left, below, above whose box
   *  fits inside the frame through the layer's life, else the roomiest.
   *  `over` is never chosen for you: the layer's centre sits on the
   *  referent's and the layer scales with the camera, so it stays over
   *  that element through a zoom, a pan and a drag. Size it against the
   *  frame at rest (no zoom). It is drawn at play time: the recording
   *  still holds what is under it, so it restates or dresses something
   *  on the page and never hides it (a mask at record time does). */
  side?: PinSide
  /** Design px between the referent and the layer's visible box (24).
   *  Unread when `side` is `over`. */
  gap?: number
  /** A standing mark on the referent for the layer's life (absent = none). */
  mark?: PinMark
  /** A hairline from the layer's near edge to the referent. Never drawn
   *  when `side` is `over`: there is nothing between the two. */
  leader?: boolean
  /** The mark's and the leader's ink (CSS colour; absent = white over a
   *  dark rim, legible on any ground). */
  color?: string
}

/**
 * A layer's TIME tie to a recorder step: the layer starts where that step
 * plays in the cut. Unlike a span's `StepAnchor` (re-record metadata the
 * lowering never reads), this one IS read at lowering: the step's moment
 * on its media (`meta.steps`, SOURCE seconds) is mapped through the
 * segments, speed spans and freezes exactly as a source-anchored span is,
 * and `offset` OUTPUT seconds are added. So a trim, a speed change or a
 * re-record moves the caption with its step, and nobody recomputes a
 * `start`. `start` stays the clip's fallback when the step cannot be
 * found or the cut leaves it out (validate says which), and may be left
 * out; `duration` is the clip's own either way. On a cut that replays the
 * step's seconds, the layer starts in the pass where the step plays the
 * longest (the first on a tie).
 */
export interface OverlayAnchor {
  /** The step: its `id` (`meta.steps[].id`) when it has one, else its index. */
  step: string | number
  /** Whose steps: a `media[].id`; absent = the primary's. */
  media?: string
  /** Which edge of the step is its moment. Default 'start'. */
  at?: 'start' | 'end'
  /** OUTPUT seconds after the step's moment (negative = before). Default 0. */
  offset?: number
}

interface OverlayClipBase {
  /** Stable identity for selection/editing in the timeline UI. */
  id: string
  /**
   * OUTPUT seconds the layer starts at. Required unless the layer carries
   * an `anchor`, which places it; with one, `start` is only the fallback
   * for an anchor that does not resolve, and a layer with neither plays
   * nowhere (validate refuses it, naming the step).
   */
  start?: number
  duration: number
  transform: OverlayTransform
  /**
   * The layer's referent (see OverlayPin). A pinned layer's place is
   * computed from the pin; `motion` poses keep their scale, rotation and
   * opacity, and their x/y are ignored.
   */
  pin?: OverlayPin
  /**
   * When the layer starts, as a recorder step (see OverlayAnchor): read at
   * lowering, `start` the fallback. A text layer's `{elapsed}` fills with
   * the anchored step's off-camera wait, when the recorder kept one.
   */
  anchor?: OverlayAnchor
  /**
   * How the clip enters and leaves (see Anim). Absent = the house motion:
   * a rise in, a fade out.
   */
  anim?: Anim
  /**
   * The template that placed this clip (a vos id, or a legacy marker),
   * provenance the lowering never reads: a loop drops a template's clips,
   * a re-apply replaces one template's and leaves the maker's.
   */
  from?: string
  /**
   * @deprecated `anim.enter` / `anim.exit`; migrated on read.
   */
  enter?: OverlayTransition
  exit?: OverlayTransition
  /**
   * Pose keyframes (see MotionPose): the clip's transform animated
   * over clip-local time, rendered as diamonds on the clip. Optional: absent
   * lowers byte-identically (no track in data).
   */
  motion?: MotionPose[]
}

export interface TextOverlayClip extends OverlayClipBase {
  kind: 'text'
  /**
   * The words; '\n' breaks lines. A string, or a list of RUNS when parts of
   * it are set differently: each run is a piece of text and the fields in
   * which it departs from this layer's style (`weight`, `italic`, `color`,
   * `underline`, `strike`, `highlight`). There is no markup in the words.
   */
  text: RichText
  preset: TextOverlayPreset
  /** Font size override in design px (preset default when absent). */
  size?: number
  /** CSS color override (preset default when absent). */
  color?: string
  /**
   * Font family override — a catalog family name (GET /api/fonts). Unknown
   * names fail open: used verbatim with the preset stack as fallback.
   */
  family?: string
  /** Weight override — snapped to the nearest weight the catalog hosts. */
  weight?: number
  /** Synthesized oblique (no italic files are hosted). */
  italic?: boolean
  /** Multi-line alignment within the block (default center). */
  align?: 'left' | 'center' | 'right'
  /** Letter spacing in design px at the resolved size (default 0). */
  letterSpacing?: number
  /** Line height multiplier (default OVERLAY_LINE_HEIGHT). */
  lineHeight?: number
  /**
   * Legibility shadow strength 0..1 (the preset's when absent; 0 = none).
   * Words on a plate ground carry none: the shadow exists for words over
   * footage.
   */
  shadow?: number
  /** Text outline, drawn under the fill. */
  stroke?: TextOverlayStroke
  /** Background pill behind the text block (absent = none). */
  box?: TextOverlayBox
  /**
   * @deprecated A per-unit `anim.enter` step; migrated on read.
   */
  fx?: TextFxSpec
  /**
   * Wrap width as a FRACTION of the frame width [0.1..1] (the transform.x
   * convention — aspect-stable). Absent = no wrapping (lines break only on
   * explicit \n). Wrapping is greedy over word tokens at measured widths; a
   * single token wider than the budget gets its own line (no intra-word
   * breaks). Tokens keep their trailing whitespace, so fx unit sequences
   * are IDENTICAL wrapped or not — entrances regroup, never recount.
   */
  maxWidth?: number
}

export interface TextOverlayStroke {
  /** CSS stroke color. */
  color: string
  /** Stroke width in design px at the resolved size. */
  width: number
}

/**
 * Text background pill. Paddings and radius are EMs of the resolved font
 * size, so the pill scales with the text through size overrides, transform
 * scale and output resolution alike.
 */
export interface TextOverlayBox {
  /** CSS color of the pill. */
  color: string
  /** Extra opacity multiplier on top of the clip's fade alpha (default 1). */
  opacity?: number
  /** Horizontal padding in EMs (default 0.6). */
  paddingX?: number
  /** Vertical padding in EMs (default 0.35). */
  paddingY?: number
  /** Corner radius in EMs (default 0.25); clamped to half the pill height. */
  radius?: number
}

/**
 * Image/video overlay (V1b) — a media card on the overlay layer. `key` rides
 * the same resolution plumbing as source.videoKey / backgroundMedia.key
 * (blob URL in-session, /api/assets URL saved, take-dir path in CLI takes).
 * Sized by `width` (fraction of the FRAME width, aspect from the media) ×
 * transform.scale. Video time is clip-local (t − start), muted (soundtracks
 * belong to doc.audio), looping optional.
 */
export interface MediaOverlayClip extends OverlayClipBase {
  kind: 'image' | 'video'
  /**
   * The picture: an asset URL, a take-dir file, or a DOCUMENT MEDIA by
   * reference, `media:<id>` (`media:` alone is the primary), which brings
   * the media's facts with it (its cursor track, its recorded page) and
   * follows the media's kind. The lowering resolves the reference to the
   * media's own key; the document keeps the reference.
   */
  key: string
  /**
   * The layer as a CARD: drawn by the card painter on its own plane above
   * the primary card (the layered shadow, the media clipped to its corners,
   * a browser bar, the border, a lean, and for a document media its cursor
   * dot and click rings). Absent, the layer is the flat picture it always
   * was, byte-identically.
   */
  frame?: LayerCard
  /**
   * The card shadow. Absent = 'soft' — the baked look every
   * doc predating the field renders, so absence lowers byte-identically. 'strong' is the
   * hero float, 'none' the flat cutout.
   */
  shadow?: 'none' | 'soft' | 'strong'
  /**
   * An outline stroke drawn over the clipped media edge.
   * Absent = none. `width` in design px (scales with the canvas like
   * radius); any CSS color.
   */
  border?: { width: number; color: string }
  /** Base width as a fraction of the frame width [0..1]. Absent = 0.35. */
  width?: number
  /** Corner radius in design px. Absent = 12 (the house card radius). */
  radius?: number
  /** Opacity 0..1. Absent = 1. */
  opacity?: number
  /** Video only: loop while the clip is active. Absent = hold the last frame. */
  loop?: boolean
}

/**
 * A face an HTML layer sets type in that the CATALOG does not host, named by
 * URL. A catalog family needs no entry here: the lowering finds it from the
 * family the CSS names (`htmlLayerFaces`). The bytes are never stored: an SVG
 * loaded through `<img>` may fetch nothing, so the page fetches the face by
 * ordinary `fetch` at setup and inlines it into the picture.
 */
export interface HtmlOverlayFont {
  family: string
  url: string
  weight?: number
  style?: 'normal' | 'italic'
}

/**
 * A layer authored as DOM: markup and CSS, laid out and painted by the
 * browser itself, composited over the footage like any other picture.
 *
 * WHY IT IS SOURCE AND NOT A PICTURE. A product video points at a piece of
 * UI, and the camera is the only pointing device a recording has: a zoom
 * magnifies recorded pixels, so the thing the video is about becomes the
 * blurriest thing on screen. A layer rasterized FROM SOURCE at the size each
 * frame asks for has no such ceiling.
 *
 * WHY THE SOURCE CANNOT BE BAKED INTO A KEY. An SVG carrying a
 * `<foreignObject>` is origin-clean ONLY as a `data:` URI (served from a URL
 * it taints the canvas even same-origin, and a tainted frame cannot be
 * uploaded as a WebGL texture, so every layer disappears), and a `data:` URI
 * in the document costs tens of kilobytes per face per layer. Keeping the
 * SOURCE here and building the picture in the page is small in the
 * document, inline at draw time, and vector at any export size.
 *
 * It draws its OWN chrome: shadow, radius, border and any bar are the CSS's,
 * so the compositor adds none (`shadow`, `radius`, `border`, `frame` are
 * refused by the lint). It rides every other layer gesture unchanged: the
 * timing, the fractional transform, `anim`, `motion`, z-order.
 */
export interface HtmlOverlayClip extends OverlayClipBase {
  kind: 'html'
  /** The markup. Well-formed XML: `foreignObject` is XML, not HTML. */
  html: string
  /** The CSS. Scoped by the layer's own wrapper, so plain selectors are fine. */
  css?: string
  /** The design box the markup is laid out in, in 1080p design px. */
  box: { width: number; height: number }
  /**
   * Design px of room around the box for what paints OUTSIDE it: a shadow,
   * a glow, a blur. The SVG viewport clips hard, so without room a shadow is
   * sliced square at the edge. Absent = derived from the CSS at lowering
   * (`htmlLayerBleedFor`); stated, it wins.
   */
  bleed?: number
  /** Faces the CSS names that the catalog does not host, by URL. */
  fonts?: HtmlOverlayFont[]
  /**
   * Base width as a fraction of the FRAME width. Absent = the design size,
   * the picture box (the design box plus its bleed) over 1920, so a
   * component designed at 452 px lands at 452 px in a 1080p frame.
   */
  width?: number
  /**
   * A LIVE layer: the picture is a function of clip-local time. CSS
   * `@keyframes` inside it are scrubbed to t (paused, delayed by -t), and
   * `{{t}}` / `{{data.<name>}}` placeholders in the markup and CSS fill per
   * frame, so a counter, a progress bar or a typed line come out on the
   * timeline's clock in the preview and in every export chunk alike. One
   * rasterize per frame while on screen. Absent = a still, byte-identical
   * to before the field existed.
   *
   * Move the LAYER with `motion` poses, never its text with CSS: the
   * browser places text on whole device pixels each time it rasterizes, so
   * text a keyframe drifts or scales slowly steps a pixel at a time beside
   * shapes that glide. A layer with a motion track is drawn from one raster
   * of each picture and moves by resampling it, which glides.
   */
  live?: boolean
  /** Values for a live layer's `{{data.<name>}}` placeholders. */
  data?: Record<string, string | number | boolean>
  /** Opacity 0..1. Absent = 1. */
  opacity?: number
}

export type OverlayClip = TextOverlayClip | MediaOverlayClip | HtmlOverlayClip

/**
 * Does this layer's picture come from a KEY? True for an asset, a take-dir
 * file or a document media; false for words and for an HTML layer, which
 * carry their own content.
 *
 * A predicate rather than `kind !== 'text'`, because that test silently
 * became wrong the moment a second contentful kind existed, and the way it
 * goes wrong is that a re-host tries to re-host something that has no key.
 */
export function isKeyedOverlay(c: OverlayClip): c is MediaOverlayClip {
  return c.kind === 'image' || c.kind === 'video'
}

/**
 * A layer's own card. The bar is ALLOWED on any card and opens off; its
 * address defaults to the media's recorded page when the layer shows a
 * document media. The lean is the tilt convention, in degrees.
 */
export interface LayerCard {
  browserBar?: Partial<BrowserBarStyle>
  lean?: { rx: number; ry: number }
  /** The layered shadow's strength; absent = LAYER_CARD_SHADOW. */
  shadow?: number
  shadowContact?: number
  shadowColor?: string
  /** Draw the media's cursor and clicks inside the card; absent = yes when it has a track. */
  cursor?: boolean
}
export const LAYER_CARD_SHADOW = 0.32
/** The prefix of a media overlay key that names a document media. */
export const MEDIA_KEY_PREFIX = 'media:'

/**
 * Ceiling on `transform.scale` for text overlays, shared by the canvas box
 * and the panel so the two can never disagree about where growth stops (a
 * 64px title at 8× is a 512px hero word — past that it is a poster, not a
 * caption). The floor is 0.1 in both places.
 */
export const OVERLAY_SCALE_MAX = 8
export const OVERLAY_MEDIA_DEFAULT_WIDTH = 0.35
export const OVERLAY_MEDIA_DEFAULT_RADIUS = 12

/**
 * World-space object clips (compositor v2). These shapes are
 * DRAFTED AS THE FUTURE ENGINE SPEC: field names, asset-ref shape, and transform
 * convention carry to `objects?: ObjectConfig[]` upstream unchanged — today they
 * run interpreter-side (ON_FRAME reconciles meshes from ctx.data; live
 * SET_DATA add/remove), and a later engine release swaps the construction site into the engine.
 *
 * Conventions (agent-facing units match the rest of the doc):
 *  - position x/y = FRACTIONS of the frame [0..1] (the overlay/zoom
 *    convention), z = world units TOWARD the camera from the card plane
 *    (0 = on the card's depth; 0.5 floats clearly in front).
 *  - scale = fraction of the FRAME HEIGHT the object's unit size occupies.
 *  - span (OUTPUT seconds) gates visibility with soft edge fades; absent =
 *    the whole timeline.
 */
export type ObjectPrimitiveShape = 'cube' | 'sphere' | 'torus' | 'knot'

/**
 * 3D-text material presets — fleet-audited: everything single-sided,
 * no `dispersion`, transmission only single-sided (the documented
 * SwiftShader constraints). Resolved to plain material params at lowering.
 */
export type Text3dMaterial = 'standard' | 'metal' | 'glass' | 'neon'

export type ObjectAsset =
  /** Curated primitive props — fleet-safe, no asset fetch. */
  | { kind: 'primitive'; shape: ObjectPrimitiveShape; color?: string }
  /** GLB by key — accepted in the schema for forward compat with the engine spec; loads in a later slice. */
  | { kind: 'gltf'; key: string }
  /**
   * Extruded 3D text from a hosted typeface JSON. `typeface` is a
   * catalog slug or family name (GET the list from the typeface catalog;
   * unknown names fall back to the house face). `depth` is the extrusion as
   * a fraction of the glyph height (default 0.25); `bevel` defaults on.
   */
  | {
      kind: 'text3d'
      text: string
      typeface?: string
      material?: Text3dMaterial
      color?: string
      depth?: number
      bevel?: boolean
    }

/** Curated motion presets — pure f(t), deterministic. */
export type ObjectAnimation = 'spin' | 'float'

/**
 * A pose keyframe on a 3D object clip (the MotionPose model over
 * transform3d). `at` is CLIP-LOCAL OUTPUT seconds from the clip's span start
 * (0 when the clip has no span). Absent fields inherit the base transform3d;
 * `spin`/`float` presets compose ADDITIVELY on top of the sampled pose.
 */
export interface MotionPose3D {
  at: number
  /** Frame fractions (the transform3d.x/y convention). */
  x?: number
  y?: number
  /** World units toward the camera from the card plane. */
  z?: number
  /** Euler degrees. */
  rx?: number
  ry?: number
  rz?: number
  /** Fraction of the frame height. */
  scale?: number
  /** Arrival ease (@vosjs/timeline EASINGS name). Absent = the house motion ease. */
  ease?: string
}

export interface ObjectClip {
  id: string
  asset: ObjectAsset
  /** OUTPUT-time visibility span; absent = always. */
  span?: { start: number; duration: number }
  transform3d: {
    x: number
    y: number
    /** World units toward the camera from the card plane. */
    z: number
    /** Euler degrees. */
    rx: number
    ry: number
    rz: number
    /** Fraction of the frame height. */
    scale: number
  }
  /** What the prop does while it stays (`anim.idle`), and how it comes and goes. */
  anim?: Anim
  /** The template that placed this prop (see the overlay clip's `from`). */
  from?: string
  /** @deprecated `anim.idle`; migrated on read. */
  animation?: ObjectAnimation | null
  /** Pose keyframes (see MotionPose3D). Absent lowers byte-identically. */
  motion?: MotionPose3D[]
}

export const OBJECT_DEFAULT_SCALE = 0.18

/** Enter/exit transition length in seconds (pure f(t) in ON_FRAME). */
export const OVERLAY_TRANSITION_DUR = 0.35
/** Line height multiplier for multi-line text overlays. */
export const OVERLAY_LINE_HEIGHT = 1.25
export const OVERLAY_MIN_DURATION = 0.2

/**
 * The editable project state. An app-level convention that *lowers to* a vos
 * Composition (it is NOT vos core). Fully serializable.
 */
export interface ProjectDoc {
  source: {
    videoKey: string
    cursor: CursorTrack
    meta: RecordingMeta
    /** object URL for a separately-recorded webcam track, if the take had a camera. */
    camKey?: string
    /**
     * object URL for the separately-recorded microphone sidecar (AT split).
     * When present the recording's own audio track (hasAudio) is SYSTEM/tab
     * audio and micGain governs this sidecar; absent on legacy takes, where
     * the recording's track is the old record-time mix.
     */
    micKey?: string
    /**
     * Decode strategy for the recording (vos VideoElement.frameSource):
     * 'webcodecs' (frame-accurate, MP4), 'html5' (robust, any format), 'auto'.
     * Defaults to 'auto' in lowering. Dev uploads use 'html5'; the B2 recorder
     * (known-good MP4) uses 'webcodecs'.
     */
    frameSource?: 'auto' | 'webcodecs' | 'html5'
    /**
     * 'image' = videoKey points at a still (screenshot) shown for the doc's
     * whole duration — the full editing stack (frame, browser bar, zoom, export)
     * applies unchanged. Defaults to 'video'.
     */
    sourceKind?: 'video' | 'image'
    /**
     * drawImage source rect (capture px) for window takes: the viewport's rect
     * inside the captured frame, derived once at doc build (normalizeCaptureSpace)
     * — crops the real browser chrome out of the footage so the synthetic
     * browser bar applies. When set, cursor track + meta dims are already in
     * crop space. Absent = draw the full frame.
     */
    crop?: Rect
    /**
     * The derived viewport crop + the full capture dims it was cut from — kept
     * even while the "Original" frame mode shows the uncropped window, so the
     * crop can be re-applied losslessly (docToCropSpace/docToFullSpace remap
     * cursor/zoom/meta between the two spaces; the footage itself always holds
     * the full frame). Present ⟺ crop derivation succeeded at ingest.
     */
    chromeCrop?: { rect: Rect; frameW: number; frameH: number }
    /**
     * The actions.json that recorded this take, as written (the resolved
     * url, every step with its id). It rides the document so the take can
     * be recorded again from wherever the document is: `vos push` embeds
     * it and `vos fetch --media` writes it back beside the recording. A
     * script never holds a secret by construction (a typed secret is an
     * env reference, a literal in a password field is refused), so it
     * travels as the cut does. Absent on a human recording.
     */
    script?: Record<string, unknown>
    /**
     * The files the script pastes, by the plain name it pastes them by,
     * and where their bytes are: a hosted file (`/api/assets/<id>/file`,
     * for a picture) or a `data:` address (a text file, carried in the
     * document). `vos push` writes it from the take's own files and
     * `vos fetch --media` writes each one back beside `actions.json`, so a
     * fetched take records again with every file it pastes. Absent when
     * the script pastes no file.
     */
    scriptFiles?: Record<string, string>
  }
  /**
   * Kept SOURCE-time spans (@vosjs/timeline `Segment`s); the output timeline is
   * their concatenation — trim/split/cut are all segment edits. Canonical form
   * is one full-source segment; an empty list is tolerated and means "untrimmed".
   * A segment may play seconds an earlier one already played (a cold open,
   * a replay): every source-anchored span over them plays in each
   * occurrence (see `lower/occurrences.ts`).
   */
  segments: DocSegment[]
  /**
   * The OTHER media this take carries (concat, a layer's source): each the
   * `source` shape with an `id`, named by a segment's or a span's `media`.
   * The primary stays `source` (the sequence, the camera and the cut are
   * its). Absent = one media; a document with none lowers byte-identically.
   */
  media?: Media[]
  /**
   * The frame that stands for this document (OUTPUT seconds): the cover the
   * shelf shows. Absent, `docStillTime` derives it: the document's own
   * last freeze (the rest a closing hold ends on), else the hero
   * moment after the opening has entered. A template never sets it.
   */
  still?: number
  /**
   * Speed-change spans (SOURCE time, footage-anchored — see SpeedSpan).
   * Optional for backward compatibility with persisted docs; absent = all 1×.
   */
  speed?: SpeedSpan[]
  /**
   * Freezes (SOURCE moments, footage-anchored — see FreezeSpan), the
   * other retime primitive. Absent = none; a legacy segment `hold` migrates
   * here on read.
   */
  freeze?: FreezeSpan[]
  /** Zoom regions (SOURCE time, footage-anchored, non-overlapping — see ZoomSpan). */
  zoom: ZoomSpan[]
  /**
   * Camera style — one named strategy preset driving BOTH the auto-zoom
   * planner and the camera motion (ramps/eases/pans/follow; see zoomStyle.ts).
   * Absent = DEFAULT_ZOOM_STYLE.
   */
  zoomStyle?: ZoomStyleName
  /**
   * Per-doc overrides on top of the named style — the "Custom" seam for
   * agents/doc.json (the studio shows Custom while any override is present;
   * picking a named style clears them). Span edits do NOT set this: the style
   * describes camera dynamics, spans are content.
   */
  zoomParams?: Partial<ZoomStyleParams>
  /**
   * Motion blur: the shutter, in seconds. While the camera moves (a zoom's
   * ramp, a pan, a follow) the card is smeared along its path across that
   * long, and so is the cursor while it travels; a frame where neither moves
   * is the picture it always was. Absent or 0 = none. A host offers it as a
   * switch that writes MOTION_BLUR_SHUTTER (1/60 s), and a new take opens
   * with it on (NEW_TAKE_MOTION_BLUR); the frame program caps it at
   * MOTION_BLUR_MAX_SHUTTER. Tilt, the card's pose and layers on the
   * overlay plane are not smeared.
   */
  motionBlur?: number
  /**
   * Per-doc overrides for the auto-speed planner: idle/typing/scroll
   * thresholds and rates. Absent = DEFAULT_SPEED_PARAMS.
   */
  speedParams?: Partial<SpeedParams>
  /**
   * Tilt regions (SOURCE time, footage-anchored, non-overlapping — see
   * TiltSpan). Optional: absent lowers byte-identically (no tiltTrack in data).
   */
  tilt?: TiltSpan[]
  /**
   * Dynamic-tilt wand intensity (planAutoTilt — the auto-zoom wand contract:
   * regenerate replaces only `source:'auto'` spans). 'off'/absent = the wand
   * is off; manual tilt spans work either way.
   */
  tiltStyle?: TiltStyleName
  /**
   * Deleted planner proposals (SOURCE time, one lane each — see
   * RejectedSpan): a re-plan never proposes a span that lands on one. Absent
   * = nothing rejected; lowers byte-identically (the renderer never reads it).
   */
  rejected?: RejectedSpan[]
  /** music/SFX clips on the output timeline (see AudioClip anchoring note). */
  audio: AudioClip[]
  /**
   * Master gain for the VOICE, 0..1. Absent = 1. With a mic sidecar
   * (source.micKey) this governs the sidecar; on legacy takes it governs the
   * recording's own (mixed) track.
   */
  micGain?: number
  /**
   * Master gain for the recording's own SYSTEM/tab audio track, 0..1. Absent
   * = 1. Only meaningful on split takes (source.micKey present) — legacy
   * takes have one track and one fader (micGain).
   */
  systemGain?: number
  cursor: CursorStyle
  cam: CamStyle
  /**
   * Cam pose regions (SOURCE time, footage-anchored, non-overlapping — see
   * CamPoseSpan). The bubble morphs to a span's pose and back to the rest
   * pose (doc.cam). Optional: absent lowers byte-identically (no camTrack
   * in data). Only renders when the take has a cam track (source.camKey).
   */
  camMotion?: CamPoseSpan[]
  frame: FrameStyle
  /**
   * Card presentation (tilt / entrance) — compositor v2. Optional: absent
   * lowers byte-identically to a pre-v2 doc and renders pixel-identically.
   */
  /**
   * The end card the clip closes on: a hold on the last frame, the card
   * receding, the words rising. Absent = the clip ends where the footage
   * ends.
   */
  endCard?: EndCard
  /**
   * Screen-space overlay clips (text; later image/video) — compositor v2.
   * OUTPUT-anchored spans on the overlay layer. Optional: absent lowers
   * byte-identically to a doc predating overlays.
   */
  overlays?: OverlayClip[]
  /**
   * World-space object clips (interpreter-side; the drafted engine spec).
   * Optional: absent lowers byte-identically.
   */
  objects?: ObjectClip[]
  export: {
    resolution: ExportResolution
    fps: 30 | 60
    format: 'mp4'
  }
}

/** Export quality presets — each names the SHORT edge of the output (see resolveExportSize). */
export type ExportResolution = '720p' | '1080p' | '2k' | '4k'

export const EXPORT_SHORT_EDGE: Record<ExportResolution, number> = {
  '720p': 720,
  '1080p': 1080,
  '2k': 1440,
  '4k': 2160,
}

/** Presets in ascending quality order (picker order; recommendedExportResolution walks it). */
export const EXPORT_RESOLUTION_OPTIONS: ExportResolution[] = [
  '720p',
  '1080p',
  '2k',
  '4k',
]

/**
 * Default ON (ripple + press, medium, neutral): click emphasis is the point of
 * the product, and the wrong-window/coverage gates already drop the cursor
 * track (and with it every click) on takes where effects would misfire.
 */
export const DEFAULT_CLICK_FX: ClickFxStyle = {
  style: 'ripple',
  press: true,
  intensity: 'medium',
  color: 'auto',
}

/**
 * The size a NEW take's pointer opens at. At 42 the arrow stands 4% of the
 * frame's height at rest, which is where a pointer reads at a glance on a
 * phone-sized player; at 24 (every earlier take, which stores its own
 * number and keeps it) it is 2.3%.
 */
export const NEW_TAKE_CURSOR_SIZE = 42

/**
 * The shutter a NEW take opens with, in seconds: motion blur on, at the
 * shutter a host's switch writes (MOTION_BLUR_SHUTTER; a test holds the two
 * to one number). A take that stores no shutter keeps none: absent is still
 * no blur, so every earlier take renders as it was cut, and switching it
 * off removes the field.
 */
export const NEW_TAKE_MOTION_BLUR = 1 / 60

export const DEFAULT_CURSOR_STYLE: CursorStyle = {
  visible: true,
  smoothing: 0.15,
  size: 24,
  // The dot every earlier take was cut with; a NEW take opens on the
  // arrow (projectFromArtifact sets it), so a document that stores
  // 'default' keeps its dot.
  style: 'default',
  hideWhenIdle: true,
  clickFx: DEFAULT_CLICK_FX,
}

export const DEFAULT_CAM_STYLE: CamStyle = {
  visible: true,
  position: 'bottom-left',
  size: 0.25,
  shape: 'circle',
  mirror: true,
}

export const DEFAULT_BROWSER_BAR: BrowserBarStyle = {
  kind: 'none',
  url: '',
  showUrl: true,
  showControls: true,
  height: 44,
}

/** The padding a new take opens with (`BASE_FRAME_STYLE`), design px. */
export const NEW_TAKE_PADDING = 90

/**
 * The frame with no backdrop: the card, its chrome and a flat ground. A
 * host that opens new takes on a backdrop builds its own opening frame
 * with `withBackdrop` (backdrop.ts) and hands it to `projectFromArtifact`,
 * so the pick never lives in the document model.
 */
export const BASE_FRAME_STYLE: FrameStyle = {
  // Brand default: signal red → amber (sunset warmth; deliberately not AI-purple).
  background: 'linear-gradient(135deg, #ff5148, #ffb03a)',
  // The room a new take opens with, design px at 1080 high: the card at
  // 83% of the frame's height, a little more room than the house looks
  // give theirs (84 to 86% of the frame's width). A document stores its
  // own number.
  padding: NEW_TAKE_PADDING,
  radius: 12,
  shadow: 0.4,
  border: 0,
  // The stage camera: a new take's zoom centres its target and shows the
  // ground past the card's edge. A document without the field keeps the
  // clamped magnifier it was cut with (see FrameStyle.camera).
  camera: 'stage',
  // 'native' = the recording's own aspect ratio (meta.width/height). See ASPECT_RATIOS.
  aspectRatio: 'native',
  browserBar: DEFAULT_BROWSER_BAR,
}

/**
 * The frame a NEW take opens on when the host names none: the bare frame.
 * Every ingest path spreads the frame it is handed (or this one), so a
 * host's pick reaches the extension handoff, the in-page recorder, a
 * dropped file and `vos record` through one argument; a doc that already
 * carries a frame keeps it.
 */
export const DEFAULT_FRAME_STYLE: FrameStyle = BASE_FRAME_STYLE

/**
 * The frame FINISHED footage opens on: nothing around it. A render from
 * another tool, a film, a clip with no cursor trace behind it is already the
 * picture, so it gets no card, no ground, no browser bar. It keeps the
 * clamped magnifier (no `camera`), so a zoom added later stays inside the
 * footage instead of showing past its edge.
 */
export const FOOTAGE_FRAME_STYLE: FrameStyle = (() => {
  const { camera: _stage, ...base } = BASE_FRAME_STYLE
  return {
    ...base,
    background: '#000000',
    padding: 0,
    radius: 0,
    shadow: 0,
    border: 0,
    browserBar: { ...DEFAULT_BROWSER_BAR, kind: 'none' },
  }
})()

/** Border alpha applied when the Frame-border toggle turns on. */
export const FRAME_BORDER_DEFAULT = 0.35

/**
 * The border a doc that names no width/colour is drawn with: the hairline
 * white stroke that was hard-coded in ON_FRAME before the two knobs existed,
 * so every take made before them renders byte-identically after.
 */
export const FRAME_BORDER_WIDTH_DEFAULT = 1.5
export const FRAME_BORDER_COLOR_DEFAULT = '#ffffff'

/**
 * How far past the card's rounded clip the footage and the browser-bar fill
 * are drawn, in device pixels, so the clip is the ONE edge the eye sees.
 * A clipped drawImage whose destination rect lands exactly on the clip path
 * anti-aliases that edge twice wherever it falls on a fractional device
 * pixel (the studio canvas is the fitted box at device pixel ratio, and any
 * zoom rescales everything about its focus), leaving a partially covered
 * seam pixel along every straight edge that the arc, drawn by the clip
 * alone, never has. One pixel covers the seam and changes the footage scale
 * by less than a part in a thousand. Read by ON_FRAME; the layout tests
 * expect the destination rect to be the mirror's grown by this much.
 */
export const CARD_EDGE_OVERDRAW = 1

/**
 * The realistic browser-bar kind matching the recorder's OS — seeds Default
 * mode so the synthetic chrome looks native to where the take was recorded
 * (light variants: browsers default light). Windows/Linux get the windows
 * chrome; when the platform is unknown — a direct upload with no browser
 * information — we default to macOS.
 */
export function platformBarKind(
  platform: RecordingMeta['platform'],
): BrowserBarStyle['kind'] {
  return platform === 'windows' || platform === 'linux'
    ? 'windows-light'
    : 'mac-light'
}

/**
 * Address-pill display text for a recorded page URL: hostname (www. stripped)
 * plus a non-root path. Empty for non-http(s) or unparsable URLs. A `host`
 * stands in for the recorded hostname (`browserBar.host`), written as a
 * person types an address: a scheme and a trailing slash are dropped.
 */
export function pageDisplayUrl(
  pageUrl: string | undefined,
  host?: string,
): string {
  if (!pageUrl) return ''
  try {
    const u = new URL(pageUrl)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return ''
    const shown = barHost(host) || u.hostname.replace(/^www\./, '')
    return u.pathname && u.pathname !== '/' ? shown + u.pathname : shown
  } catch {
    return ''
  }
}

/** A typed host as the pill writes it: no scheme, no trailing slash. */
export function barHost(host: string | undefined): string {
  if (typeof host !== 'string') return ''
  return host
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/\/+$/, '')
}

function urlOrigin(url: string | undefined): string {
  if (!url) return ''
  try {
    return new URL(url).origin
  } catch {
    return ''
  }
}

/**
 * The addresses a recording's page was at, in order, the first at second 0.
 * Read from `meta.pages` when the recorder kept them; a take from before
 * that is read from its steps, each of which says where the page stood
 * when the step ended. Empty when the take names no page.
 */
export function pageVisits(
  meta: Pick<RecordingMeta, 'pageUrl' | 'pages' | 'steps'>,
): PageVisit[] {
  const raw: PageVisit[] = []
  if (Array.isArray(meta.pages) && meta.pages.length) {
    for (const p of meta.pages)
      if (p && typeof p.url === 'string' && Number.isFinite(p.t))
        raw.push({ t: Math.max(0, p.t), url: p.url })
    raw.sort((a, b) => a.t - b.t)
  } else {
    for (const s of meta.steps ?? [])
      if (s.url && !s.skipped && Number.isFinite(s.tEnd))
        raw.push({ t: Math.max(0, s.tEnd), url: s.url })
  }
  const out: PageVisit[] = []
  // The take opens on a page whatever the first record says: the address
  // it was asked for stands until the first one that was seen.
  if (meta.pageUrl && (!raw.length || raw[0].t > 0))
    out.push({ t: 0, url: meta.pageUrl })
  for (const p of raw) {
    const last = out[out.length - 1]
    if (last && last.url === p.url) continue
    // Two addresses at one moment (a redirect): the later one is the page.
    if (last && last.t === p.t) last.url = p.url
    else out.push({ t: p.t, url: p.url })
  }
  return out
}

/**
 * What the browser bar's address says over a recording, as `[source second,
 * text]` pairs the card painter reads, or null when one string says it all
 * (`bar.url`). The pill follows the page only while `url` is still the seed
 * the ingest wrote: an address a person typed is what they want read, for
 * the whole take. A bar that shows no address has no track either.
 *
 * `bar.host` stands in for ONE recorded origin, the app's (`appUrl`: the
 * recording's own first page unless the host was set for another
 * recording's app): a page on any other site, a link out to someone's
 * docs, keeps its own name.
 */
export function barPages(
  bar: Pick<BrowserBarStyle, 'kind' | 'url' | 'showUrl' | 'host'>,
  meta: Pick<RecordingMeta, 'pageUrl' | 'pages' | 'steps'>,
  appUrl: string | undefined = meta.pageUrl,
): [number, string][] | null {
  if (bar.kind === 'none' || bar.showUrl === false) return null
  const seed = pageDisplayUrl(meta.pageUrl)
  if (!seed || bar.url !== seed) return null
  const app = urlOrigin(appUrl)
  const out: [number, string][] = []
  for (const p of pageVisits(meta)) {
    const text = pageDisplayUrl(
      p.url,
      app && urlOrigin(p.url) === app ? bar.host : undefined,
    )
    // A page with no address to show (about:blank mid-redirect) keeps
    // the one before it.
    if (!text) continue
    if (out.length && out[out.length - 1][1] === text) continue
    out.push([Math.round(p.t * 1000) / 1000, text])
  }
  if (!out.length) return null
  out[0][0] = 0
  return out.length === 1 && out[0][1] === bar.url ? null : out
}

/** Output aspect-ratio presets (id used as FrameStyle.aspectRatio). Ordered for the picker. */
export interface AspectRatioOption {
  id: string
  label: string
}

export const ASPECT_RATIOS: AspectRatioOption[] = [
  { id: 'native', label: 'Native' },
  { id: '21:9', label: '21:9' },
  { id: '16:9', label: '16:9' },
  { id: '16:10', label: '16:10' },
  { id: '3:2', label: '3:2' },
  { id: '4:3', label: '4:3' },
  { id: '1:1', label: '1:1' },
  { id: '3:4', label: '3:4' },
  { id: '2:3', label: '2:3' },
  { id: '10:16', label: '10:16' },
  { id: '9:16', label: '9:16' },
]

/** Numeric width/height ratio for an aspect-ratio id; 'native' resolves from the source meta. */
export function aspectRatioValue(
  id: string,
  meta: { width: number; height: number },
): number {
  const nativeRatio = (meta.width || 16) / (meta.height || 9)
  if (!id || id === 'native') return nativeRatio
  const [w, h] = id.split(':').map(Number)
  return w > 0 && h > 0 ? w / h : nativeRatio
}

/**
 * Resolve the export pixel dimensions from the chosen aspect ratio + quality. The quality
 * (`export.resolution`) is the SHORT edge (720/1080/1440/2160), so 16:9 @ 1080p→1920×1080,
 * 9:16 @ 4k→2160×3840, 1:1 @ 1080p→1080×1080. Dimensions are rounded to even numbers
 * (H.264 requires it). Unknown values (hand-edited doc.json) fall back to 1080p.
 */
export function resolveExportSize(
  doc: Pick<ProjectDoc, 'frame' | 'source' | 'export'>,
  resolution: ExportResolution = doc.export.resolution,
): { width: number; height: number } {
  return exportSizeFor(
    aspectRatioValue(doc.frame.aspectRatio, doc.source.meta),
    resolution,
  )
}

/**
 * The quality-preset → pixels math, free of any document. Every product's
 * export UI resolves its dimensions through this one function (the shared
 * ExportDialog included), so a preset name means the same thing everywhere:
 * before it existed the web app carried three private resolution tables that
 * disagreed about what "2K" was.
 */
export function exportSizeFor(
  ratio: number,
  resolution: ExportResolution,
): { width: number; height: number } {
  // Widened index: hand-edited doc.json can carry values outside the union.
  const short =
    (EXPORT_SHORT_EDGE as Record<string, number | undefined>)[resolution] ??
    1080
  const even = (n: number) => {
    const r = Math.round(n)
    return r % 2 ? r + 1 : r
  }
  const safe = ratio > 0 && Number.isFinite(ratio) ? ratio : 16 / 9
  return safe >= 1
    ? { width: even(short * safe), height: even(short) }
    : { width: even(short), height: even(short / safe) }
}

/**
 * One of a take's OTHER media (`doc.media`): the `source` shape (a media
 * plus the facts only a capture has) with the `id` a segment or a span
 * names. The primary media has no id; it is `doc.source`.
 */
/**
 * The CARD-owned frame fields, what a media may carry of its own: its
 * placement and size (`inset`, per-side fractions of the frame), the bar,
 * the corner, the shadow, the border, the cover fit and its focus. The
 * frame-wide fields (the aspect, the padding, the ground, the backdrop, the
 * card's animation) stay the take's: one frame, many cards.
 */
export const MEDIA_FRAME_KEYS = [
  'browserBar',
  'radius',
  'shadow',
  'shadowContact',
  'shadowColor',
  'inset',
  'border',
  'borderWidth',
  'borderColor',
  'fit',
  'focus',
  'focusFollow',
] as const
export type MediaFrameKey = (typeof MEDIA_FRAME_KEYS)[number]
/** What a media says about its own card; absent fields fall to the take's frame. */
export type MediaFrame = Partial<
  Omit<Pick<FrameStyle, MediaFrameKey>, 'browserBar'>
> & { browserBar?: Partial<BrowserBarStyle> }
export type Media = ProjectDoc['source'] & { id: string; frame?: MediaFrame }
