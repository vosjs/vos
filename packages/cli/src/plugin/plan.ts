/**
 * Plan — build or refresh the take's ProjectDoc (doc.json), the agent-editable
 * surface. Fresh takes run the real studio ingest + auto-zoom planner. Reruns
 * honor the wand contract: `source:'manual'` zoom spans (and every other doc
 * edit) are preserved; only `source:'auto'` spans are regenerated, and new
 * suggestions overlapping a manual span are dropped.
 *
 * Two more things a plan writes, both DATA on the document so the studio
 * shows what the kit will render: a LAYOUT copied from a poster document
 * (`--style` carries the seed's card placement, its stage clips by id, its
 * rest lean and its trailing hold, with the release's words patched into
 * the stage clips), and the cut's MOTION as planner proposals (the card's
 * entrance, the end card, a caption per beat, a music bed and click
 * sounds, from LAUNCH.md's roles). Motion is proposed on a FRESH plan and
 * on `--motion`, never on a refresh: a document that carries a cut is the
 * maker's, and a deleted end card stays deleted.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  DEFAULT_FRAME_STYLE,
  STYLE_FIELDS,
  copyLayout,
  copyStyle,
  filmSummaryOf,
  isRejected,
  isStageClip,
  layoutOf,
  planAutoSpeed,
  planAutoZoom,
  planView,
  projectFromArtifact,
  withBackdrop,
  migrateMotion,
} from '@vosjs/studio-core'
import {
  splitSegmentsAtSkips,
  withFittingExport,
  withPageSound,
} from '@vosjs/render-core/record'
import { loadTake, writeJson } from './take'
import { applyBackground, frameBackdropWords } from './backdrops'
import type { ResolvedBackground } from './backdrops'
import { footageOutputEnd, retimeCut, retimeOverlays } from './reuse'
import { reviewReuse } from './reuseReview'
import { proposeMotion } from './motionPlan'
import type { MotionProposalInput, ReleaseWords } from './motionPlan'
import type { ReuseReport } from './reuse'
import type {
  Backdrop,
  LayoutParts,
  ProjectDoc,
  RecordingArtifact,
  SpeedSpan,
  ZoomSpan,
} from '@vosjs/studio-core'

export interface PlanSummary {
  doc: ProjectDoc
  zoomAuto: number
  zoomManual: number
  cursorKept: boolean
  fresh: boolean
  /** The loop the fresh doc opened on when one was handed in (`none` if a reference's frame won without one), or what `--background` left on the frame. */
  backdrop?: string
  /**
   * What stands behind the card, in one line, when this plan decided it (a
   * fresh document, or `--background`): the backdrop by name, or `none` and
   * the colour the frame is on.
   */
  backdropSaid?: string
  /** The style fields copied from `--style`'s reference, when given. */
  styleFrom?: string
  styleFields?: readonly string[]
  /** The layout the reference carried and what the copy left alone. */
  layout?: LayoutParts & { notes: string[] }
  /** The motion proposed onto the document, and what could not be. */
  motion?: {
    notes: string[]
    skipped: string[]
    held: string[]
    led: string[]
  }
  /** `--reuse`: what the re-anchor did and what it could not. */
  reuse?: ReuseReport & { from: string }
}

export interface PlanOptions {
  /**
   * Style transfer at the data layer: a signed-off take whose
   * zoomStyle/zoomParams/motionBlur/speedParams/tiltStyle/frame/cursor/cam/export are
   * copied onto this take BEFORE the planners run, so the auto spans are
   * proposed under the series' camera. The cut (spans, overlays, audio) is
   * never touched; a field absent on the reference is removed here too.
   * A reference that is a POSTER carries its layout too: the stage clips
   * by id, the rest lean where this take has no spans, the trailing hold.
   */
  style?: { from: string; doc: ProjectDoc }
  /**
   * The re-render loop: a PREVIOUS cut of the same script (a
   * re-record's doc.prev.json) applied to this take's NEW footage. Style
   * fields copy over like --style; the human's camera spans and trims
   * re-time through the step map / explicit anchors; output-anchored work
   * (overlays, audio, objects) carries at its output times; auto spans
   * re-plan on the new cursor. The report NAMES whatever could not follow.
   */
  reuse?: { from: string; doc: ProjectDoc }
  /**
   * The backdrop a FRESH doc opens on (the library's first loop, or what
   * `--background` named), written under a `--style`/`--reuse` reference's
   * frame, which wins over a backdrop nobody asked for. Null or absent: the
   * bare frame.
   */
  backdrop?: Backdrop | null
  /**
   * What `--background` ASKED for, when it was given: written into the
   * frame last, on a fresh document, a refresh and a `--reuse` alike, over a
   * reference's frame too. `none` removes the loop and leaves
   * `frame.background`, so the frame keeps its own colour. Absent: an
   * existing document's frame is left exactly as it is.
   */
  background?: ResolvedBackground
  /**
   * Plan from nothing though a doc.json is there (`--fresh`). The file is
   * never removed first: the new document is written over it at the end, so
   * a plan that fails leaves the old one in place.
   */
  fresh?: boolean
  /**
   * The take is FINISHED footage (a render from another tool): a fresh doc
   * opens bare, with no drawn cursor or webcam, at the footage's own rate.
   * `backdrop` is ignored for it.
   */
  footage?: boolean
  /**
   * The release's words, patched into the stage clips a layout carries
   * (`stage-title` ← headline, `stage-kicker` ← kicker, `stage-brand` ←
   * the wordmark) and read by the end card.
   */
  words?: ReleaseWords
  /** The brand's mark (a take-dir key + aspect): the layout's `stage-mark` and the end card's mark. */
  mark?: { key: string; aspect: number } | null
  /**
   * Propose the cut's motion (the card's enter, the templates the recipe
   * names, the end card, captions, bed, clicks) from these roles. Applied
   * on a fresh plan; `again` re-proposes onto an existing document
   * (replacing only the proposals' own ids and `from`s).
   */
  motion?: MotionProposalInput & { again?: boolean }
  /** The frame that stands for the take (output seconds): --still, LAUNCH.md still:. */
  still?: number | null
}

const overlaps = (a: ZoomSpan, b: ZoomSpan) => a.in < b.out && b.in < a.out

/** `<take>/digest/digest.json`'s activity bins, when a digest exists. */
async function readDigestActivity(
  dir: string,
): Promise<readonly number[] | null> {
  const file = join(dir, 'digest', 'digest.json')
  if (!existsSync(file)) return null
  try {
    const d = JSON.parse(await readFile(file, 'utf8')) as {
      activity?: unknown
    }
    return Array.isArray(d.activity) &&
      d.activity.every((v) => typeof v === 'number')
      ? d.activity
      : null
  } catch {
    return null
  }
}

/**
 * The release's words into the stage clips a layout carries: a headline
 * into `stage-title`, a kicker into `stage-kicker`, the wordmark into
 * `stage-brand`. A word that is absent leaves the clip's own words (the
 * exemplar's placeholder, or what the maker typed). In place.
 */
export function patchStageWords(doc: ProjectDoc, words: ReleaseWords): void {
  const map: Record<string, string | null | undefined> = {
    'stage-title': words.headline,
    'stage-kicker': words.kicker,
    'stage-brand': words.brand,
  }
  for (const clip of doc.overlays ?? []) {
    if (clip.kind !== 'text' || !isStageClip(clip)) continue
    const v = map[clip.id]
    if (typeof v === 'string' && v.trim()) clip.text = v.trim()
  }
}

/** `copyStyle` with the layout, the words and the mark applied. */
function applyStyle(
  seed: ProjectDoc,
  doc: ProjectDoc,
  opts: PlanOptions,
): { doc: ProjectDoc; layout: PlanSummary['layout'] } {
  const parts = layoutOf(seed)
  const carries = parts.clips.length > 0 || parts.lean || parts.freeze
  if (!carries) return { doc: copyStyle(seed, doc), layout: undefined }
  const keys = opts.mark ? { 'stage-mark': opts.mark.key } : undefined
  const { doc: next, notes } = copyLayout(seed, copyStyle(seed, doc), { keys })
  if (opts.words) patchStageWords(next, opts.words)
  return { doc: next, layout: { ...parts, notes } }
}

/**
 * The planners over the take's OTHER media (concat): each media's own
 * cursor track, in its own capture space, proposes zoom and speed spans
 * stamped with its id; the manual spans and the rejections of that media
 * hold them off exactly as the primary's do.
 */
function planOtherMedia(
  doc: ProjectDoc,
  activity: Awaited<ReturnType<typeof readDigestActivity>>,
): { zoom: ZoomSpan[]; speed: SpeedSpan[] } {
  const zoom: ZoomSpan[] = []
  const speed: SpeedSpan[] = []
  for (const m of doc.media ?? []) {
    const manualZoom = doc.zoom.filter(
      (z) => z.media === m.id && z.source === 'manual',
    )
    const rejected = (doc.rejected ?? []).filter((r) => r.media === m.id)
    zoom.push(
      ...planAutoZoom(m.cursor, {
        width: m.meta.width,
        height: m.meta.height,
        duration: m.meta.durationMs / 1000,
        style: doc.zoomStyle,
        params: doc.zoomParams,
        steps: m.meta.steps,
        windows: m.meta.windows,
        view: planView(doc, m.id),
      })
        .filter((z) => !manualZoom.some((x) => overlaps(z, x)))
        .filter((z) => !isRejected('zoom', z, rejected))
        .map((z) => ({ ...z, id: `${z.id}-${m.id}`, media: m.id })),
    )
    const manualSpeed = (doc.speed ?? []).filter(
      (x) => x.media === m.id && x.source !== 'auto',
    )
    speed.push(
      ...planAutoSpeed(m.cursor, {
        durationMs: m.meta.durationMs,
        params: doc.speedParams,
        activity,
        steps: m.meta.steps,
      })
        .filter((x) => !manualSpeed.some((y) => x.in < y.out && x.out > y.in))
        .filter((x) => !isRejected('speed', x, rejected))
        .map((x) => ({ ...x, id: `${x.id}-${m.id}`, media: m.id })),
    )
  }
  return { zoom, speed }
}

/**
 * What stands behind the card once a plan has decided it, in one line: the
 * backdrop by name (and that it is the one every new take opens on, when
 * nobody asked for another), or `none` and the colour the frame is on.
 */
function backdropSaid(
  doc: ProjectDoc,
  opts: PlanOptions,
  fresh: boolean,
  keptGround = false,
): string {
  const picked =
    opts.background && opts.background.kind !== 'none'
      ? opts.background.backdrop
      : (opts.backdrop ?? null)
  const words = frameBackdropWords(doc.frame, picked)
  const media = doc.frame.backgroundMedia
  if (!media) {
    const why = keptGround
      ? ', the colour the previous doc.json had'
      : fresh && !opts.style && !opts.reuse
        ? ", the bare frame's own colour"
        : ''
    return `backdrop: ${words}${why}; frame.background in doc.json changes it`
  }
  if (opts.background) return `backdrop: ${words}`
  // Nobody asked: the library's first loop, unless a reference's frame won.
  return picked && picked.key === media.key
    ? `backdrop: ${words}, the one a new take opens on; vos backdrops lists the others`
    : `backdrop: ${words}, from the ${opts.reuse ? '--reuse' : '--style'} reference's frame`
}

export async function planTake(
  dir: string,
  opts: PlanOptions = {},
): Promise<PlanSummary> {
  const take = await loadTake(dir)
  const { meta, cursor } = take
  // `--fresh` plans as if no document were there; the one on disk is only
  // replaced when the new one is written.
  const existing = opts.fresh ? null : take.doc
  // A digest's activity bins, when one exists: the speed planner then tells
  // playback from idle (the studio's ingest has no such witness).
  const activity = await readDigestActivity(dir)
  // The frame a fresh doc opens on: the house backdrop on the bare frame
  // when one was handed in. The ingest still derives the browser bar from
  // the footage on top of it.
  const ingest = opts.footage
    ? { footage: true }
    : opts.backdrop
      ? { frame: withBackdrop(DEFAULT_FRAME_STYLE, opts.backdrop) }
      : {}

  let doc: ProjectDoc
  let fresh: boolean
  let layout: PlanSummary['layout']
  let keptGround = false
  if (opts.reuse) {
    // The re-render loop: fresh ingest of the NEW footage, the
    // previous cut's style + human work re-timed onto it, autos re-planned.
    // The previous cut in the one vocabulary (a legacy end card becomes
    // clips and a card exit, which ride along like the other overlays).
    const prev = migrateMotion(opts.reuse.doc)
    const artifact: RecordingArtifact = {
      videoKey: take.paths.recordingName,
      cursor,
      meta,
    }
    doc = projectFromArtifact(artifact, take.paths.recordingName, ingest).doc
    doc = copyStyle(prev, doc)
    const rt = retimeCut(prev, meta.steps ?? [], meta.durationMs)
    // Every cut an `await` made in the NEW footage is a segment boundary.
    doc.segments = splitSegmentsAtSkips(rt.segments, meta.skips)
    // The previous cut's freezes survive the re-record, re-timed onto the
    // new footage (the trailing one is the poster's still).
    if (rt.freeze.length) doc.freeze = rt.freeze
    // The previous cut's deletions come along too: a proposal the human
    // rejected stays rejected on the new footage.
    if (rt.rejected.length) doc.rejected = rt.rejected
    const manualZoom = rt.zoom
    const autoZoom = planAutoZoom(doc.source.cursor, {
      width: doc.source.meta.width,
      height: doc.source.meta.height,
      duration: doc.source.meta.durationMs / 1000,
      style: doc.zoomStyle,
      params: doc.zoomParams,
      steps: doc.source.meta.steps,
      windows: doc.source.meta.windows,
      view: planView(doc),
    })
      .filter((z) => !manualZoom.some((m) => overlaps(z, m)))
      .filter((z) => !isRejected('zoom', z, doc.rejected))
    doc.zoom = [...manualZoom, ...autoZoom].sort((a, b) => a.in - b.in)
    const manualSpeed = rt.speed
    const autoSpeed = planAutoSpeed(doc.source.cursor, {
      durationMs: doc.source.meta.durationMs,
      params: doc.speedParams,
      activity,
      steps: doc.source.meta.steps,
    })
      .filter((s) => !manualSpeed.some((m) => s.in < m.out && s.out > m.in))
      .filter((s) => !isRejected('speed', s, doc.rejected))
    doc.speed = [...manualSpeed, ...autoSpeed].sort((a, b) => a.in - b.in)
    {
      const others = planOtherMedia(doc, activity)
      doc.zoom = [
        ...doc.zoom.filter((z) => !z.media || z.source === 'manual'),
        ...others.zoom,
      ].sort((a, b) => a.in - b.in)
      doc.speed = [
        ...(doc.speed ?? []).filter((x) => !x.media || x.source !== 'auto'),
        ...others.speed,
      ].sort((a, b) => a.in - b.in)
    }
    if (rt.tilt.length) doc.tilt = rt.tilt
    // Output-anchored work carries at its output times — a title at 1s is
    // still a title at 1s (the constant-perceived-position contract). A
    // layer pinned to a step is about that step and follows its new
    // output time, now that the cut's rate is final; an unpinned layer
    // over a step that moved is named in the report.
    if (prev.overlays?.length) {
      doc.overlays = retimeOverlays(prev, doc, rt.report)
    }
    if (prev.objects?.length) doc.objects = prev.objects
    if (prev.audio.length) doc.audio = prev.audio
    if (prev.camMotion?.length) doc.camMotion = prev.camMotion
    // The page's own sound is the NEW recording's: the previous take's
    // page clips go, the ones this take heard are placed.
    withPageSound(doc, meta.media)
    // The frame that stands for the take is an output moment too, and the
    // author's choice: it carries as it is.
    if (prev.still !== undefined) doc.still = prev.still
    if (opts.still != null) doc.still = opts.still
    // So are the ranges the cursor is off: they carry at their output
    // times, like an unpinned layer (a style copy never carries them), and
    // one that began after the footage (the end card's) keeps its distance
    // from the footage's end, which moves with the new recording's length.
    if (prev.cursor?.off?.length) {
      const oldEnd = footageOutputEnd(prev)
      const shift = footageOutputEnd(doc) - oldEnd
      doc.cursor = {
        ...doc.cursor,
        off: prev.cursor.off.map((r) =>
          r.in >= oldEnd - 1e-6 && Math.abs(shift) > 1e-6
            ? {
                ...r,
                in: +Math.max(0, r.in + shift).toFixed(3),
                ...(r.out !== undefined
                  ? { out: +Math.max(0, r.out + shift).toFixed(3) }
                  : {}),
              }
            : { ...r },
        ),
      }
    }
    if (opts.background) applyBackground(doc, opts.background)
    reviewReuse(prev, doc, rt.report.flagged)
    await writeJson(take.paths.doc, doc, true)
    return {
      doc,
      zoomAuto: doc.zoom.filter((z) => z.source !== 'manual').length,
      zoomManual: doc.zoom.filter((z) => z.source === 'manual').length,
      cursorKept: doc.source.cursor.length > 0,
      fresh: false,
      ...(opts.background
        ? {
            backdrop: doc.frame.backgroundMedia?.key ?? 'none',
            backdropSaid: backdropSaid(doc, opts, false),
          }
        : {}),
      reuse: { ...rt.report, from: opts.reuse.from },
    }
  }
  if (existing) {
    if (opts.style) {
      const applied = applyStyle(opts.style.doc, existing, opts)
      doc = applied.doc
      layout = applied.layout
    } else {
      doc = existing
    }
    fresh = false
    // The other media's proposals are read off the document as it stands:
    // their manual spans and rejections hold their own proposals off, so
    // they are planned BEFORE the primary's lists are rebuilt below (which
    // dropped every span that was another media's, the manual ones with
    // them, and then proposed over the hole).
    const others = planOtherMedia(doc, activity)
    const otherZoom = doc.zoom.filter((z) => z.media && z.source === 'manual')
    const otherSpeed = (doc.speed ?? []).filter(
      (x) => x.media && x.source !== 'auto',
    )
    const manual = doc.zoom.filter((z) => z.source === 'manual' && !z.media)
    const auto = planAutoZoom(doc.source.cursor, {
      width: doc.source.meta.width,
      height: doc.source.meta.height,
      duration: doc.source.meta.durationMs / 1000,
      style: doc.zoomStyle,
      params: doc.zoomParams,
      steps: doc.source.meta.steps,
      windows: doc.source.meta.windows,
      view: planView(doc),
    })
      .filter((z) => !manual.some((m) => overlaps(z, m)))
      .filter((z) => !isRejected('zoom', z, doc.rejected))
    doc.zoom = [...manual, ...auto].sort((a, b) => a.in - b.in)
    // The speed wand: absent `source` counts as manual — spans from before
    // the wand are user work and always survive a re-plan.
    const manualSpeed = (doc.speed ?? []).filter(
      (s) => s.source !== 'auto' && !s.media,
    )
    const autoSpeed = planAutoSpeed(doc.source.cursor, {
      durationMs: doc.source.meta.durationMs,
      params: doc.speedParams,
      activity,
      steps: doc.source.meta.steps,
    })
      .filter((s) => !manualSpeed.some((m) => s.in < m.out && s.out > m.in))
      .filter((s) => !isRejected('speed', s, doc.rejected))
    doc.speed = [...manualSpeed, ...autoSpeed].sort((a, b) => a.in - b.in)
    doc.zoom = [...doc.zoom, ...otherZoom, ...others.zoom].sort(
      (a, b) => a.in - b.in,
    )
    doc.speed = [...doc.speed, ...otherSpeed, ...others.speed].sort(
      (a, b) => a.in - b.in,
    )
  } else {
    const artifact: RecordingArtifact = {
      videoKey: take.paths.recordingName,
      cursor,
      meta,
    }
    doc = projectFromArtifact(artifact, take.paths.recordingName, ingest).doc
    // An `await` waited off camera: the footage runs straight across the
    // wait, and the cut is a real segment boundary.
    doc.segments = splitSegmentsAtSkips(doc.segments, meta.skips)
    if (opts.style) {
      const applied = applyStyle(opts.style.doc, doc, opts)
      doc = applied.doc
      layout = applied.layout
    }
    doc.zoom = planAutoZoom(doc.source.cursor, {
      width: doc.source.meta.width,
      height: doc.source.meta.height,
      duration: doc.source.meta.durationMs / 1000,
      style: doc.zoomStyle,
      params: doc.zoomParams,
      steps: doc.source.meta.steps,
      windows: doc.source.meta.windows,
      view: planView(doc),
    })
    doc.speed = planAutoSpeed(doc.source.cursor, {
      durationMs: doc.source.meta.durationMs,
      params: doc.speedParams,
      activity,
      steps: doc.source.meta.steps,
    })
    // The footage decides the export a fresh doc opens on; a --style
    // reference's export is the series' choice and stays.
    if (!opts.style) withFittingExport(doc)
    // `--fresh --background none` over a document that had a colour of its
    // own: the frame keeps that colour rather than falling back to the bare
    // frame's. A reference's frame, when there is one, is the series' choice.
    const priorGround = take.doc?.frame?.background
    if (
      opts.background?.kind === 'none' &&
      !opts.style &&
      !opts.footage &&
      typeof priorGround === 'string' &&
      priorGround
    ) {
      doc.frame = { ...doc.frame, background: priorGround }
      keptGround = true
    }
    fresh = true
  }

  // What `--background` asked for goes on last, whatever the path: over a
  // reference's frame, and onto a document that already had a frame.
  if (opts.background) applyBackground(doc, opts.background)

  // The sound the page played, placed under the footage it was heard over;
  // a re-plan replaces only those clips.
  withPageSound(doc, meta.media)

  // The motion proposals ride a fresh document, or an explicit re-ask.
  let motion: PlanSummary['motion']
  if (opts.motion && (fresh || opts.motion.again)) {
    // The bed is ranked against THIS film: its length, its beats,
    // its voice, under the take's own name as the seed, so two takes
    // asking for the same mood get different beds and one take keeps its.
    const proposed = proposeMotion(doc, {
      ...opts.motion,
      film: filmSummaryOf(doc, { seed: basename(join(dir)) }),
    })
    doc = proposed.doc
    motion = {
      notes: proposed.notes,
      skipped: proposed.skipped,
      held: proposed.held,
      led: proposed.led,
    }
  }

  // The frame that stands for the take: named, never proposed. A plan
  // never moves a still the author set.
  if (opts.still != null) doc.still = opts.still
  await writeJson(take.paths.doc, doc, true)
  return {
    doc,
    zoomAuto: doc.zoom.filter((z) => z.source !== 'manual').length,
    zoomManual: doc.zoom.filter((z) => z.source === 'manual').length,
    cursorKept: doc.source.cursor.length > 0,
    fresh,
    ...(opts.backdrop || opts.background
      ? { backdrop: doc.frame.backgroundMedia?.key ?? 'none' }
      : {}),
    ...((fresh && !opts.footage) || opts.background
      ? { backdropSaid: backdropSaid(doc, opts, fresh, keptGround) }
      : {}),
    ...(opts.style
      ? {
          styleFrom: opts.style.from,
          styleFields: STYLE_FIELDS.filter(
            (k) => opts.style!.doc[k] !== undefined,
          ),
        }
      : {}),
    ...(layout ? { layout } : {}),
    ...(motion ? { motion } : {}),
  }
}
