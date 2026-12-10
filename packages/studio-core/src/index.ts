/**
 * @vosjs/studio-core — the studio's app-level editing opinions.
 *
 * The generic editing mechanisms (patch store, edit classifier, editor-bridge
 * client, element-edit helpers, timeline view-model) were extracted to the
 * open-source `@vosjs/editor` — import them from there. What remains here is
 * the studio's product IP: the ProjectDoc schema, the element-aware auto-zoom
 * planner + cursor smoothing, the ProjectDoc→composition lowering, and the
 * studio lane adapters. Pure logic — no DOM/UI, no vos-render dependency.
 */
export * from './types'
export {
  READ_FIND_SECONDS,
  READ_MIN_SECONDS,
  READ_SECONDS_PER_WORD,
  readingSeconds,
  textReadingSeconds,
  wordCount,
} from './reading'
export {
  CALLOUT_DEFAULT_BODY_PX,
  CALLOUT_SHAPES,
  CALLOUT_TYPE_RATIO,
  HOUSE_REGISTER,
  calloutBox,
  calloutClip,
  calloutGroundOf,
  calloutLook,
  calloutSource,
  deltaE,
  hexToRgb,
  parseCssColour,
  relativeLuminance,
  rgbToHex,
} from './callout'
export type {
  CalloutBox,
  CalloutClipOptions,
  CalloutLook,
  CalloutRegister,
  CalloutShape,
  CalloutWords,
  Rgb,
} from './callout'
export {
  CAPTURE_COVERAGE_MIN,
  WINDOW_FOCUS_MIN,
  deriveViewportCrop,
  docToCropSpace,
  docToFullSpace,
  normalizeCaptureSpace,
} from './capture'
export type { CaptureNormalization } from './capture'
export { projectFromArtifact } from './ingest'
export type { IngestOptions } from './ingest'
export {
  CLICK_HOLD_MS,
  cursorFromCsv,
  cursorFromPlaywrightTrace,
  cursorFromRecords,
  cursorFromTrace,
  traceKindOf,
} from './ingest/traces'
export type { TraceFileKind, TraceOptions, TraceResult } from './ingest/traces'
export { playwrightTraceEntry, zipEntries, zipEntryBytes } from './ingest/zip'
export type { ZipEntry } from './ingest/zip'
export {
  DOC_SCHEMA_VERSION,
  migrateHostedDoc,
  migrateZoomStyle,
} from './docVersion'
export { anchorKindOf, isProgramDoc, isRecordingDoc } from './doc/studioDoc'
export type {
  AnchorKind,
  ProgramAnchorDoc,
  ProgramTweenEdit,
  StudioDoc,
} from './doc/studioDoc'
export {
  CURSOR_OMEGA,
  CURSOR_SMOOTHING,
  smoothCursor,
  smoothingLead,
} from './planner/smoothing'
export type { SmoothPoint, SmoothOptions } from './planner/smoothing'
export {
  FRAME_MIN_LEVEL,
  frameFocus,
  planAutoZoom,
  planView,
  stepFrameAt,
} from './planner/autoZoom'
export type { PlanOptions, PlanView } from './planner/autoZoom'
export { stageVisits, windowAtPoint, windowsAt } from './planner/stage'
export type { StageVisit } from './planner/stage'
export {
  TILT_AUTO_DEAD_ZONE,
  TILT_AUTO_MIN,
  planAutoTilt,
} from './planner/autoTilt'
export type { PlanTiltOptions } from './planner/autoTilt'
export {
  DEFAULT_SPEED_PARAMS,
  PLAYBACK_ACTIVITY,
  idleGaps,
  isPlayback,
  planAutoSpeed,
  scrollRuns,
} from './planner/autoSpeed'
export {
  CLUSTER_FILL,
  DRAG_FIT_LEVEL,
  DRAG_MIN_S,
  DRAG_MIN_TRAVEL_FRAC,
  dragsFromTrack,
  unionFitLevel,
  unionRect,
} from './planner/autoZoom'
export type { Drag } from './planner/autoZoom'
export type { SpeedParams } from './planner/autoSpeed'
export {
  GLANCE_CHANGE,
  GLANCE_IDLE_MIN,
  GLANCE_MAX,
  idleGlances,
  momentsFromDoc,
  planForDigest,
} from './digest/moments'
export {
  CHANGE_FLOOR,
  CHANGE_GRID,
  CHANGE_LEAD,
  CHANGE_OFFSETS,
  ambientDrift,
  changedRegion,
  pickChange,
} from './digest/changes'
export type {
  ChangeSample,
  ChangeWitness,
  ChangedRegion,
  LumaGrid,
} from './digest/changes'
export type {
  DigestPlan,
  Moment,
  MomentKind,
  MomentsOptions,
  NormRect,
  TranscriptSegment,
} from './digest/moments'
export { SCENE_MOTION, SCENE_QUIET, sceneChanges } from './digest/scenes'
export { aimZoom, zoomCoversRect, zoomWindow } from './digest/framing'
export type { ZoomAim, ZoomAimOptions, ZoomWindow } from './digest/framing'
export {
  LAYOUT_FRAME_FIELDS,
  REST_TILT_ID,
  STAGE_CLIP_PREFIX,
  STYLE_FIELDS,
  copyLayout,
  copyStyle,
  isStageClip,
  layoutOf,
  pickStyle,
  restLeanOf,
} from './digest/style'
export type {
  CopiedLayout,
  CopyLayoutOptions,
  CopyStyleOptions,
  LayoutParts,
  StyleField,
} from './digest/style'
export { applyTemplate, clipsFrom, dropTemplate } from './digest/style'
export type {
  AppliedTemplate,
  ApplyTemplateOptions,
  TemplateAnchor,
} from './digest/style'
export {
  CARD_ENTER_KINDS,
  CARD_EXIT_KINDS,
  IDLE_KINDS,
  SEGMENT_ENTER_KINDS,
  SEGMENT_EXIT_KINDS,
  TRANSITION_SECONDS,
  TRANSITION_SECONDS_MAX,
  TRANSITION_SECONDS_MIN,
  slideSide,
  transitionSeconds,
  MEDIA_ENTER_KINDS,
  MEDIA_EXIT_KINDS,
  TEXT_ENTER_KINDS,
  TEXT_EXIT_KINDS,
  animStep,
  enterKey,
  enterOf,
  exitKey,
  exitOf,
  idleKey,
  isUnitStep,
  lastLayerEnd,
  overlayFxSpec,
} from './anim'
export {
  CROP_MAX_PX,
  CROP_MIN_FRAC,
  CROP_MIN_PX,
  CROP_PAD,
  DIGEST_CROP_MAX,
  DIGEST_FULL_MAX,
  MOTION_DELTA,
  cropBox,
  expectedFrameSize,
  frameGeometry,
} from './digest/geometry'
export type { FrameGeometry, PxRect } from './digest/geometry'
export { DIGEST_VERSION, buildDigest, outputDurationOf } from './digest/build'
export type {
  BuildDigestInput,
  Digest,
  DigestImageRef,
  DigestTakeFacts,
} from './digest/build'
export {
  outputRangeToSource,
  removeSourceRange,
  removeSpeedInRange,
  setSpeedInRange,
  zoomSpanForRange,
} from './timeline/rangeActions'
export {
  DEFAULT_ZOOM_STYLE,
  PUMP_REST,
  HOLD_DRIFT_MAX,
  RETIRED_ZOOM_STYLES,
  ZOOM_STYLES,
  ZOOM_STYLE_OPTIONS,
  liveZoomStyleName,
  pumpFreeChainGap,
  resolveZoomStyle,
} from './zoomStyle'
export type {
  TiltPersonality,
  ZoomStyleName,
  ZoomStyleParams,
} from './zoomStyle'
export {
  CAM_CHAIN_GAP,
  CAM_EASE,
  CAM_PAN,
  CAM_PAN_EASE,
  CAM_RAMP_IN,
  CAM_RAMP_OUT,
  MOTION_BLUR_MAX_SHUTTER,
  MOTION_BLUR_SHUTTER,
  SWING_EASE,
  motionBlurShutter,
  TILT_CHAIN_GAP,
  TILT_EASE,
  TILT_PAN,
  TILT_PAN_EASE,
  TILT_RAMP_IN,
  TILT_RAMP_OUT,
  ZOOM_CHAIN_GAP,
  ZOOM_EASE,
  ZOOM_PAN,
  ZOOM_PAN_EASE,
  ZOOM_RAMP_IN,
  ZOOM_RAMP_IN_OVERLAP,
  ZOOM_RAMP_OUT,
  camBubbleRectAt,
  camRectFromPose,
  camRestPose,
  camTrackFromDoc,
  motionTrack,
  objectMotionBase,
  objectMotionPoseAt,
  overlayMotionBase,
  overlayMotionPoseAt,
  overlayPinPoseAt,
  docZoomTrack,
  pinCandidates,
  resolvePins,
  isLoweredRecording,
  lowerToComposition,
  micDuckCurve,
  ratedSegments,
  spanOutputExtent,
  tiltTrackFromDoc,
  zoomTrackFromDoc,
} from './lower/lowerToComposition'
export type { LoweredComposition } from './lower/lowerToComposition'
export {
  REPLAY_EPS,
  cameraRestWindows,
  cameraRests,
  cameraSpanExtents,
  hasReplay,
  longestOutputExtent,
  momentOutputs,
  replayFlags,
  replayedSeconds,
  spanOutputExtents,
} from './lower/occurrences'
export type { OutputExtent, ReplayedSpan } from './lower/occurrences'
export { studioLayerData } from './lower/lowerToComposition'
export {
  PROGRAM_RETIME,
  lowerProgramDoc,
  programStillTime,
  lowerStudioDoc,
  programDuration,
  wrapProgramLength,
} from './lower/lowerStudioDoc'
export { anchorSourceDuration } from './doc/studioDoc'
export {
  CHANNEL_SPECS_HASH,
  CHANNEL_SPECS_VERIFIED,
  DESTINATIONS,
  destinationById,
  destinationsForChannel,
} from './destinations'
export type { Destination } from './destinations'
export type { LowerProgramOptions } from './lower/lowerStudioDoc'
export {
  HTML_LAYER_SVG_CODE,
  STUDIO_ENTRY_ID,
  studioEntry,
} from './lower/studioEntry'
export {
  DESIGN_FRAME_WIDTH,
  HTML_LAYER_FOREIGN_FIELDS,
  HTML_LAYER_MAX_BYTES,
  HTML_LAYER_WARN_BYTES,
  cssFamilies,
  cssWeights,
  htmlLayerBleed,
  htmlLayerBleedFor,
  htmlLayerFaces,
  htmlLayerKey,
  htmlLayerLabel,
  htmlLayerPayload,
  htmlLayerPictureBox,
  htmlLayerProblems,
  htmlLayerSvg,
  htmlLayerText,
  htmlLayerUnhostedFamilies,
  htmlLayerWidth,
  wellFormedXml,
} from './htmlLayer'
export type {
  HtmlLayerFace,
  HtmlLayerInlineFace,
  HtmlLayerPayload,
  HtmlLayerProblem,
  HtmlLayerProblemCode,
  HtmlLayerSource,
} from './htmlLayer'
export { HTML_STARTERS, htmlStarterClip } from './htmlStarters'
export type { HtmlStarter } from './htmlStarters'
export { AUDIO_PLAN_STEP, envelopeAt, studioAudioPlan } from './lower/audioPlan'
export type {
  AudioPlanPoint,
  AudioPlanTrack,
  LoweredAudioClip,
  StudioAudioPlan,
} from './lower/audioPlan'
export type { StudioEntry } from './lower/studioEntry'
export type {
  LoweredTiltSpan,
  LoweredZoomSpan,
} from './lower/lowerToComposition'
export type { MotionKey } from './lower/lowerToComposition'
export {
  PIN_GAP,
  PIN_MARGIN,
  findStep,
  pinBox,
  pinPlacement,
  pinRectOnScreen,
  pinReferent,
  pinReferentAt,
} from './lower/pin'
export type {
  PinCandidate,
  PinCarry,
  PinPlacement,
  PinPlacementInput,
  PinReferent,
  PinSideResolved,
} from './lower/pin'
export {
  CAMERA_CENTRE_RAMP,
  CAMERA_COVER_MIN,
  camBubbleRect,
  cameraCentring,
  cameraModel,
  clampFocus,
  computeCardLayout,
  docCardLayout,
  focusBounds,
  focusForViewportCentre,
  levelForFocusFraction,
  recommendedExportResolution,
  restGround,
  zoomView,
  zoomViewport,
} from './layout'
export type {
  CamBubbleRect,
  CameraModel,
  CardLayout,
  FocusBounds,
  ZoomScreen,
  ZoomView,
} from './layout'
export {
  DARK_GROUND,
  HOUSE_GRADIENT,
  LOOK_KINDS,
  PLATE_GROUND,
  applyLook,
  cardInset,
  houseLook,
  isLookKind,
  lookFromBrand,
  lookKindForGround,
} from './look'
export type { Look, LookBrand, LookKind, LookPlacement } from './look'
export {
  CARD_FADE_SECONDS,
  END_CARD_FROM,
  END_CARD_RECEDE,
  END_CARD_SECONDS,
  ENTRANCE_SECONDS,
  cardEnter,
  cardExit,
  cardPoseTrack,
  docFreezes,
  docRestTime,
  docStillTime,
  ownFreezes,
  STILL_DEFAULT,
  endCardClips,
  entranceSeconds,
  entranceAt,
  entranceEnd,
  exitSeconds,
  expandEndCard,
  freezeOutputExtents,
  migrateMotion,
  outputEnd,
  placeFreezes,
  withFreezes,
  withHolds,
} from './lower/motion'
export type { FreezeExtent } from './lower/motion'
export {
  docTransitions,
  restSpansThroughTransitions,
} from './lower/transitions'
export type {
  Transition,
  TransitionKind,
  TransitionMove,
  TransitionOut,
} from './lower/transitions'
export {
  segmentOutputExtents,
  segmentStarts,
  outputLen as segmentOutputLen,
} from './lower/segmentStarts'
export type { SegmentExtent } from './lower/segmentStarts'
export {
  ELAPSED_PLACEHOLDER,
  anchoredClip,
  elapsedFor,
  formatElapsed,
  hasElapsed,
  layerStart,
  resolveAnchor,
  stepMomentToOutput,
  resolveOverlayAnchors,
  sourceMomentToOutput,
  stepElapsedMs,
} from './lower/anchor'
export type { AnchorMiss, AnchorResolution } from './lower/anchor'
export {
  PRIMARY_MEDIA,
  cardFields,
  docMediaList,
  layerMedia,
  mediaRef,
  mediaRefId,
  mediaAtOutput,
  mediaDuration,
  mediaFrame,
  mediaKey,
  mediaSource,
  nextMediaId,
  sameMedia,
} from './media'
export type { MediaSegment } from './media'
export {
  BACKGROUND_Z,
  CAMERA_FAR,
  CAMERA_NEAR,
  CARD_FOV,
  CARD_Z,
  OVERLAY_Z,
  cardPointToScreen,
  planeSizeAtDepth,
} from './stage'
export type { PlaneSize } from './stage'
export {
  OVERLAY_FONT_FACES,
  OVERLAY_SIZE_MAX,
  OVERLAY_SIZE_MIN,
  TEXT_PRESETS,
  overlayFaceFor,
  overlayFontFaces,
  overlayFontString,
  overlayHit,
  overlayLines,
  overlayPlainText,
  boldWeightFor,
  snapRunWeight,
  styledTextOf,
  textRunsOf,
  overlayRect,
  resolveOverlayBox,
  resolveOverlayStyle,
} from './overlayText'
// Styled text is the engine's (`@vosjs/elements/text`): the runs, the
// layout and the caret a text layer and an engine text element share. They
// are re-exported from the copy this package was BUILT with, the one its
// own painter is generated from, so a host that picks a layer measures with
// exactly what painted it.
export {
  layoutText,
  decorationRect,
  tokenRanges,
  UNDERLINE_OFFSET_EM,
  STRIKE_OFFSET_EM,
  DECORATION_THICKNESS_EM,
  HIGHLIGHT_HALF_EM,
  caretAt,
  caretStops,
  lineOfOffset,
  offsetAtX,
  rangeRects,
  MIXED,
  RUN_STYLE_KEYS,
  clearStyle,
  commonStyle,
  diffInput,
  isDataRef,
  normalizeRuns,
  plainText,
  replaceRange,
  resolveRunColors,
  runsOf,
  setStyle,
  sliceRuns,
  snapOffset,
  styleAt,
  styleOf,
  toggleStyle,
} from '@vosjs/elements/text'
export type {
  CaretStop,
  DataRef,
  Fragment,
  LayoutInput,
  LayoutLine,
  LayoutRun,
  LayoutUnit,
  Measure as TextMeasure,
  RichText,
  RunColor,
  RunStyle,
  RunStyleKey,
  TextLayout,
  TextRun,
  TextRunStyle,
  Unit as LayoutUnitBox,
} from '@vosjs/elements/text'
export {
  marksEmphasis,
  migrateText,
  migrateTextClip,
} from './richText/migrateEmphasis'
export type { StyledText } from './overlayText'
export type {
  OverlayFontFace,
  OverlayPresetStyle,
  OverlayRect,
  ResolvedOverlayBox,
  ResolvedOverlayStyle,
} from './overlayText'
export {
  TEXT3D_DEPTH_DEFAULT,
  TEXT3D_DEPTH_MAX,
  TEXT3D_DEPTH_MIN,
  resolveText3dAsset,
} from './text3d'
export type { BakedText3dAsset, BakedText3dMaterial } from './text3d'
export {
  FOLLOW_PATH_LAG,
  FOLLOW_RECENTER,
  FOLLOW_SAFE_RATIO,
  followFocusEvents,
} from './lower/cursorFollow'
export type { FollowEvent, FollowOptions } from './lower/cursorFollow'
export {
  CURSOR_IDLE_EPS_FRAC,
  CURSOR_IDLE_FADE_IN,
  CURSOR_IDLE_FADE_OUT,
  CURSOR_IDLE_HOLD,
  cursorIdleFade,
} from './lower/cursorIdle'
export type { CursorFadeKey, CursorIdleOptions } from './lower/cursorIdle'
export { cursorSpot, cursorTrip, TRIP_REST_MIN } from './lower/cursorTrip'
export type { CursorTrip } from './lower/cursorTrip'
export { CURSOR_OFF_FADE, cursorOffAlpha } from './lower/cursorOff'
export {
  CLICK_FX_PRE,
  CLICK_HIGHLIGHT_FADE,
  CLICK_PAIR_MAX,
  CLICK_PULSE_DUR,
  CLICK_RECT_MAX_FRAC,
  CLICK_RIPPLE_DUR,
  CLICK_SYNTH_RELEASE,
  extractClicks,
  hexToRgbTriplet,
} from './lower/extractClicks'
export type { ExtractClickOptions, LoweredClick } from './lower/extractClicks'
export {
  audioLane,
  camLane,
  camMoveLane,
  effectiveSegments,
  freezeLane,
  micLane,
  objectsLane,
  overlaysLane,
  parsePoseId,
  speedLane,
  tiltLane,
  videoLane,
  zoomLane,
} from './timeline/lanes'
export { computePeaks } from './waveform'
export {
  DEFAULT_DUCK,
  SPEECH_RATE,
  computeMicRms,
  duckCurve,
  speechDuckCurve,
  speechSpans,
} from './lower/duckCurve'
export type { DuckOptions, MicRms, SpeechSpan } from './lower/duckCurve'
export {
  isVoiceSound,
  mergeDuckCurves,
  voiceDuckCurve,
  voiceStretches,
} from './lower/duckUnder'
export type { VoiceStretch } from './lower/duckUnder'
export { clipEnvelope, envelopeValueAt } from './lower/audioEnvelope'
export type { EnvelopePoint } from './lower/audioEnvelope'
export {
  NORMALIZE_MAX_LIFT_DB,
  NORMALIZE_MAX_LUFS,
  NORMALIZE_MIN_LUFS,
  NORMALIZE_PEAK_CEILING_DB,
  clipGain,
  loudnessMatches,
} from './lower/loudness'
export type { ClipGain, ClipGainBasis } from './lower/loudness'
export {
  DOC_FEATURES,
  bakeDocFeatures,
  compareVersions,
  docFeatures,
  featuresNewerThan,
} from './docFeatures'
export type { BakeResult, DocFeature, UsedFeature } from './docFeatures'
export {
  docOutputDuration,
  hasVoice,
  isMusicBed,
  musicBedClip,
  refillAudioBeds,
  voiceKey,
} from './audioBeds'
export type { MusicBedInput } from './audioBeds'
export {
  AUDIO_KINDS,
  SCORE_CLIP_ID,
  isBuiltInEffectKey,
  isLibraryMusicKey,
  soundKind,
} from './soundKind'
export type { SoundKind } from './soundKind'

export { backdropMedia, withBackdrop } from './backdrop'
export type { Backdrop } from './backdrop'

export {
  REJECT_OVERLAP,
  isRejected,
  overlapFraction,
  rejectSpan,
  withoutRejected,
} from './rejected'
export type { RejectedLane, RejectedSpan } from './types'

export {
  filmSummaryOf,
  musicSlugsOfDoc,
  programSceneTimes,
} from './filmSummary'
export type { FilmSummary, FilmSummaryOptions } from './filmSummary'
