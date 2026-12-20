/**
 * Artifact → ProjectDoc ingest — the seam every recorder (extension, CLI)
 * funnels through. Moved from the web app so non-browser producers (the vos
 * CLI) run the exact same ingest as the studio.
 */
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
  FOOTAGE_FRAME_STYLE,
  NEW_TAKE_CURSOR_SIZE,
  NEW_TAKE_MOTION_BLUR,
  pageDisplayUrl,
  platformBarKind,
} from './types'
import {
  CAPTURE_COVERAGE_MIN,
  WINDOW_FOCUS_MIN,
  normalizeCaptureSpace,
} from './capture'
import type { FrameStyle, ProjectDoc, RecordingArtifact } from './types'

export interface IngestOptions {
  /**
   * The frame the take opens on: a host's house backdrop on the bare frame,
   * say (`withBackdrop`). Its browser bar is still derived from the footage
   * below. Absent, `DEFAULT_FRAME_STYLE`.
   */
  frame?: FrameStyle
  /**
   * The artifact is FINISHED footage (a render from another tool, a film):
   * it opens bare (`FOOTAGE_FRAME_STYLE`, whatever `frame` says), with no
   * drawn cursor or webcam and the export at the footage's own frame rate.
   * A host decides it; no field on the document records it.
   */
  footage?: boolean
}

/** Build a ProjectDoc from a RecordingArtifact handed off by a recorder. */
export function projectFromArtifact(
  artifact: RecordingArtifact,
  videoUrl: string,
  opts: IngestOptions = {},
): { doc: ProjectDoc; videoUrl: string } {
  const baseFrame = opts.frame ?? DEFAULT_FRAME_STYLE
  // Window/monitor takes: map cursor events into capture px (normalizeCaptureSpace);
  // low coverage means the user shared a surface other than the one hosting the
  // recorded tab (or the mapping anchors are unusable) — drop the track rather
  // than draw the cursor at wrong positions. A window that moved mid-take
  // invalidates its anchor the same way.
  const surface = artifact.meta.captureSurface ?? 'tab'
  const norm = normalizeCaptureSpace(artifact.cursor, artifact.meta)
  const { cursor, meta } = norm
  // Entire-screen takes: the cursor is only trackable INSIDE browser pages —
  // the moment the pointer leaves the browser (other apps, desktop, dock) the
  // track goes blind while the video keeps showing the real cursor, so the
  // synthetic cursor/zoom would be wrong for exactly the footage people record
  // screens for. Policy: no cursor effects for monitor takes (the record page
  // says so up front).
  // Wrong-window tell: cursor events come from the recorded tab, so their
  // geometry is self-consistent even when a DIFFERENT window was shared —
  // coverage can't catch it. A browser window that was unfocused for most of
  // the take means the user was driving another window (the one they shared).
  const unfocused =
    surface === 'window' &&
    (artifact.meta.windowFocusedFrac ?? 1) < WINDOW_FOCUS_MIN
  // An app take's producer follows its window sample by sample, so its track
  // stays the window's wherever the window went: the moved-window anchor rule
  // is a browser capture's, and never drops an app take's cursor.
  const movedAnchor =
    surface !== 'app' &&
    surface !== 'desktop' &&
    artifact.meta.windowMovedDuringTake === true
  const coverage =
    surface === 'monitor' || movedAnchor || unfocused ? 0 : norm.coverage
  if (artifact.cursor.length > 0 && coverage < CAPTURE_COVERAGE_MIN) {
    console.warn(
      '[studio] dropping cursor track —',
      surface === 'monitor'
        ? 'entire-screen takes have no cursor effects (untrackable outside browser pages)'
        : movedAnchor
          ? 'window moved/resized during the take'
          : unfocused
            ? `browser window focused only ${Math.round((artifact.meta.windowFocusedFrac ?? 0) * 100)}% of the take — a different window was likely shared`
            : `coverage ${norm.coverage.toFixed(2)} (wrong surface shared, or unusable capture geometry)`,
    )
  }
  const doc: ProjectDoc = {
    source: {
      videoKey: videoUrl,
      cursor: coverage >= CAPTURE_COVERAGE_MIN ? cursor : [],
      meta,
      camKey: artifact.camKey,
      micKey: artifact.audioKey,
      // Tab takes are known-good MP4 → frame-accurate WebCodecs. Display takes
      // encode WebM (surface resizes break MP4) → robust HTMLVideoElement path.
      // CLI takes encode WebM too — same robust path.
      frameSource:
        surface === 'tab' && artifact.meta.producer !== 'cli'
          ? 'webcodecs'
          : 'html5',
      // Window takes with clean geometry: crop the real browser chrome out of the
      // footage (cursor/meta are already in crop space — see normalizeCaptureSpace).
      crop: norm.crop,
      // Keep the derivation + full capture dims so the "Original" frame mode can
      // remap the doc between crop/full space losslessly (docToFullSpace).
      chromeCrop: norm.crop
        ? {
            rect: norm.crop,
            frameW: artifact.meta.captureWidth ?? artifact.meta.width,
            frameH: artifact.meta.captureHeight ?? artifact.meta.height,
          }
        : undefined,
    },
    segments: [{ in: 0, out: artifact.meta.durationMs / 1000 }], // canonical full-source span
    zoom: [], // planner runs once the doc is loaded (editor) or planned (CLI)
    // A new take's camera moves are smeared across the shutter; a frame
    // where nothing moves is the picture it always was.
    motionBlur: NEW_TAKE_MOTION_BLUR,
    audio: [],
    // A new take wears the OS pointer, at the size a new take opens at;
    // DEFAULT_CURSOR_STYLE keeps the dot and its size so a document that
    // stores them renders as it was cut.
    cursor: {
      ...DEFAULT_CURSOR_STYLE,
      contact: true,
      preserveTiming: true,
      style: 'arrow',
      size: NEW_TAKE_CURSOR_SIZE,
    },
    cam: { ...DEFAULT_CAM_STYLE },
    frame: {
      ...baseFrame,
      browserBar: {
        ...baseFrame.browserBar,
        // Chrome-free footage (tab takes, cropped window takes) opens with the
        // OS-matched realistic frame — the Screen-Studio first render; Hidden is
        // one click away. Footage that still contains real chrome gets none.
        kind:
          surface === 'tab' || norm.crop
            ? platformBarKind(artifact.meta.platform)
            : 'none',
        // Pre-fill the address pill from the recorded page.
        url: pageDisplayUrl(artifact.meta.pageUrl),
      },
    },
    // 60 fps: the footage duplicates frames, the camera does not, and a
    // 0.5 s glide at 30 fps is fifteen visible steps.
    export: { resolution: '1080p', fps: 60, format: 'mp4' },
  }
  if (opts.footage) {
    doc.frame = { ...FOOTAGE_FRAME_STYLE }
    // A finished film has no card, and the blur is the card's: it stores
    // no shutter.
    delete doc.motionBlur
    doc.cursor = { ...doc.cursor, visible: false }
    doc.cam = { ...doc.cam, visible: false }
    // The footage's own rate: a 30 fps film exported at 60 is every frame
    // twice. The export enum holds 30 and 60.
    doc.export = {
      ...doc.export,
      fps: (artifact.meta.fps ?? 30) > 30 ? 60 : 30,
    }
  }
  return { doc, videoUrl }
}
