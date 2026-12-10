/**
 * The FRESH plan of a take: what `vos record` writes as doc.json the moment
 * a recording lands, and what a hosted take gets on the fleet. One
 * composition, so a take recorded anywhere opens on the same camera: the
 * artifact becomes a document (`projectFromArtifact`), the zooms are
 * planned from the cursor track, the speed spans from the same track. The
 * backdrop is a host's PICK (vosso's house set, the CLI's `--background`),
 * handed in as a wire row; studio-core carries only the mechanism.
 *
 * The CLI's `vos plan` is the fuller verb (reuse, style, motion, a still);
 * this is its fresh branch, byte-identical to it.
 */
import {
  DEFAULT_FRAME_STYLE,
  EXPORT_RESOLUTION_OPTIONS,
  mediaKey,
  planAutoSpeed,
  planAutoZoom,
  planView,
  projectFromArtifact,
  ratedSegments,
  recommendedExportResolution,
  withBackdrop,
} from '@vosjs/studio-core'
import type {
  AudioClip,
  Backdrop,
  ProjectDoc,
  RecordingArtifact,
  RecordingPageMedia,
} from '@vosjs/studio-core'

export interface FreshPlanOptions {
  /** The backdrop the document opens on; absent keeps the bare frame. */
  backdrop?: Backdrop | null
  /** A digest's activity bins, when one exists (the speed planner's witness). */
  activity?: readonly number[] | null
}

export function planFreshTake(
  artifact: RecordingArtifact,
  recordingName: string,
  opts: FreshPlanOptions = {},
): ProjectDoc {
  const ingest = opts.backdrop
    ? { frame: withBackdrop(DEFAULT_FRAME_STYLE, opts.backdrop) }
    : {}
  const doc = projectFromArtifact(artifact, recordingName, ingest).doc
  doc.segments = splitSegmentsAtSkips(doc.segments, artifact.meta.skips)
  doc.zoom = planAutoZoom(doc.source.cursor, {
    width: doc.source.meta.width,
    height: doc.source.meta.height,
    duration: doc.source.meta.durationMs / 1000,
    style: doc.zoomStyle,
    params: doc.zoomParams,
    // The step timeline and a stage's windows, as the CLI's own fresh
    // plan hands them: presses in one step are one beat, a step's `frame`
    // is what its zoom holds, and a stage is planned window by window.
    steps: doc.source.meta.steps,
    windows: doc.source.meta.windows,
    view: planView(doc),
  })
  doc.speed = planAutoSpeed(doc.source.cursor, {
    durationMs: doc.source.meta.durationMs,
    params: doc.speedParams,
    activity: opts.activity,
  })
  return withFittingExport(withPageSound(doc, artifact.meta.media))
}

/**
 * The export a FRESH document opens on, sized to what the footage holds:
 * the ingest's default resolution, or the largest the recording supports
 * without upscaling when that is less (a 1280×720 take exports 720p, not a
 * 1080p that `vos validate` then warns upscales). Never raised. In place,
 * and returned.
 */
export function withFittingExport(doc: ProjectDoc): ProjectDoc {
  if (!doc.export) return doc
  const fits = recommendedExportResolution(doc)
  const order = EXPORT_RESOLUTION_OPTIONS as readonly string[]
  if (order.indexOf(fits) < order.indexOf(doc.export.resolution))
    doc.export = { ...doc.export, resolution: fits }
  return doc
}

type RatedPiece = { in: number; out: number; rate?: number; media?: string }

const pieceLength = (p: RatedPiece): number =>
  Math.max(0, p.out - p.in) / (p.rate && p.rate > 0 ? p.rate : 1)

/**
 * OUTPUT seconds of a moment of ONE media's footage (`''` = the primary)
 * through a rated piece list; a moment in cut footage snaps to the next
 * kept piece of that media, and a piece of another media only adds its
 * length. A moment past the primary's last piece lands at the end of the
 * film, as it always has; past another media's last piece it has no place
 * (null), since the film goes on with someone else's footage.
 */
function sourceToOutput(
  pieces: readonly RatedPiece[],
  s: number,
  media = '',
): number | null {
  let acc = 0
  for (const p of pieces) {
    const rate = p.rate && p.rate > 0 ? p.rate : 1
    if (mediaKey(p.media) !== media) {
      acc += pieceLength(p)
      continue
    }
    if (s < p.in) return acc
    if (s <= p.out) return acc + (s - p.in) / rate
    acc += pieceLength(p)
  }
  return media === '' ? acc : null
}

/** The fade a page sound gets where it is cut short, seconds. */
export const PAGE_SOUND_FADE = 0.15

/**
 * The media whose page a `source: 'page'` clip was heard on: `''` for the
 * primary (`page-1-1`), a media's id for one of its own (`m1-page-1-1`).
 * Null for a clip that is not page sound. The id is the tie, as it is for
 * a joined file's own sound (`m1-sound`).
 */
export function pageSoundMedia(
  clip: Pick<AudioClip, 'id' | 'source'>,
  doc: Pick<ProjectDoc, 'media'>,
): string | null {
  if (clip.source !== 'page') return null
  for (const m of doc.media ?? [])
    if (clip.id.startsWith(`${m.id}-page-`)) return m.id
  return ''
}

/**
 * A page's sound stops where the footage it was heard over gives way to
 * ANOTHER recording. In a film of several takes, a clip that would play on
 * past the last of its own take's consecutive pieces is cut there with a
 * short fade (and dropped when nothing audible is left), or one take's
 * music runs under the next take's scene. A clip over the film's last
 * footage is left alone, so it rings into an ending as it does in a take of
 * one recording, and so is one that does not start over its own footage
 * (someone moved it). In place; answers the ids it cut and the ids it
 * dropped. A take of one recording is never touched.
 */
export function holdPageSoundToItsFootage(doc: ProjectDoc): {
  cut: string[]
  dropped: string[]
} {
  const report = { cut: [] as string[], dropped: [] as string[] }
  if (!doc.media?.length || !doc.audio?.length) return report
  const pieces = ratedSegments(doc) as RatedPiece[]
  const ends: number[] = []
  let acc = 0
  for (const p of pieces) ends.push((acc += pieceLength(p)))
  const next: AudioClip[] = []
  for (const clip of doc.audio) {
    const owner = pageSoundMedia(clip, doc)
    const at =
      owner === null
        ? -1
        : ends.findIndex(
            (end, i) =>
              clip.start >= end - pieceLength(pieces[i]) - 1e-6 &&
              clip.start < end - 1e-6,
          )
    if (owner === null || at < 0 || mediaKey(pieces[at].media) !== owner) {
      next.push(clip)
      continue
    }
    let last = at
    while (
      last + 1 < pieces.length &&
      mediaKey(pieces[last + 1].media) === owner
    )
      last++
    const room = ends[last] - clip.start
    if (last === pieces.length - 1 || clip.out - clip.in <= room + 1e-3) {
      next.push(clip)
      continue
    }
    if (room < 0.05) {
      report.dropped.push(clip.id)
      continue
    }
    report.cut.push(clip.id)
    next.push({
      ...clip,
      out: +(clip.in + room).toFixed(3),
      fadeOut: +Math.max(
        clip.fadeOut ?? 0,
        Math.min(PAGE_SOUND_FADE, room / 4),
      ).toFixed(3),
    })
  }
  doc.audio = next
  return report
}

/**
 * Is this the path a take's OWN recorder gives a page's sound
 * (`page-sound/voice.mp3`)? On the primary that is where the file is. On
 * any other media of a film it means the film was joined before a page's
 * sound came along with its take: the file was never copied, and the path
 * names the primary's file of that name, or none. Such a stretch is never
 * placed; joining again brings it.
 */
export const isUncarriedPageSound = (file: string | undefined): boolean =>
  typeof file === 'string' && /^\/?page-sound\//.test(file)

/** What a page played that can be placed: a fetched file, heard somewhere. */
const heardOf = (
  list: readonly RecordingPageMedia[] | undefined,
): RecordingPageMedia[] =>
  (list ?? []).filter((m) => m.file && m.intervals.length)

/**
 * The clips for what ONE media's page played (`''` = the primary), placed
 * through the document's cut as it stands: one per heard stretch, at the
 * output time of the footage moment it was heard, under that media's ids
 * (`page-1-1`, or `m1-page-1-1`). A stretch heard over footage the cut no
 * longer holds places nothing. Pure: the document is only read.
 */
export function pageSoundClips(
  doc: ProjectDoc,
  media: string,
  played: readonly RecordingPageMedia[] | undefined,
): AudioClip[] {
  const heard = heardOf(played).filter(
    (m) => media === '' || !isUncarriedPageSound(m.file),
  )
  if (!heard.length) return []
  const pieces = ratedSegments(doc)
  const clips: AudioClip[] = []
  heard.forEach((m, i) => {
    const file = m.file as string
    const name = file.split('/').pop() || file
    const length = Math.max(m.duration ?? 0, ...m.intervals.map((iv) => iv.to))
    m.intervals.forEach((iv, j) => {
      const start = sourceToOutput(pieces, iv.at, media)
      if (start === null) return
      clips.push({
        id: `${media ? `${media}-` : ''}page-${i + 1}-${j + 1}`,
        key: file,
        name,
        start: +start.toFixed(3),
        in: iv.from,
        out: iv.to,
        duration: +length.toFixed(3),
        gain: m.volume ?? 1,
        fadeIn: 0,
        fadeOut: 0,
        source: 'page',
      })
    })
  })
  return clips
}

/**
 * The sound the page played (`meta.media`) as the document's audio: one
 * clip per heard stretch, keyed to the fetched file, placed at the OUTPUT
 * time of the footage moment it was heard (through the segments, the speed
 * spans and the freezes), stamped `source: 'page'`. A re-plan replaces only
 * those clips, so a clip someone added stays, and a `kind` someone gave one
 * of them is kept on the clip that takes its place. An auto speed span over a
 * heard stretch is dropped first, or the footage would race ahead of what
 * the page was saying. A stretch with no fetched file (a hosted take, a
 * fetch that failed) places nothing. In place, and returned.
 *
 * `media` is what the PRIMARY's page played. Every other media of the
 * document (a film of several takes) carries its own in its `meta.media`,
 * and its clips are placed over ITS footage under ids of its own
 * (`m1-page-1-1`); a clip never plays on into another take's scene
 * (`holdPageSoundToItsFootage`).
 */
export function withPageSound(
  doc: ProjectDoc,
  media: readonly RecordingPageMedia[] | undefined,
): ProjectDoc {
  const kept = (doc.audio ?? []).filter((a) => a.source !== 'page')
  // What someone SAID a page's sound is (`kind`) is theirs, and outlives the
  // clip the plan replaces: it is carried to the clip placed for the same
  // stretch of the same file.
  const said = new Map(
    (doc.audio ?? [])
      .filter((a) => a.source === 'page' && a.kind)
      .map((a) => [`${a.id}\t${a.key}`, a.kind]),
  )
  const sources = [
    { id: '', played: media },
    ...(doc.media ?? []).map((m) => ({ id: m.id, played: m.meta?.media })),
  ]
  for (const src of sources) {
    const placed = heardOf(src.played).filter(
      (m) => src.id === '' || !isUncarriedPageSound(m.file),
    )
    const spans = placed.flatMap((m) =>
      m.intervals.map((iv) => ({ in: iv.at, out: iv.at + (iv.to - iv.from) })),
    )
    if (!spans.length) continue
    doc.speed = (doc.speed ?? []).filter(
      (sp) =>
        sp.source !== 'auto' ||
        mediaKey(sp.media) !== src.id ||
        !spans.some((h) => sp.in < h.out && h.in < sp.out),
    )
  }
  doc.audio = [
    ...kept,
    ...sources
      .flatMap((src) => pageSoundClips(doc, src.id, src.played))
      .map((c) => {
        const kind = said.get(`${c.id}\t${c.key}`)
        return kind ? { ...c, kind } : c
      }),
  ]
  holdPageSoundToItsFootage(doc)
  return doc
}

/** How far a page-sound clip may sit from its moment before it is said, seconds. */
export const PAGE_SOUND_DRIFT = 0.05

/** A page-sound clip that is not where the cut plays the moment it was heard. */
export interface StalePageSound {
  id: string
  /** where the clip starts, output seconds */
  start: number
  /** where the cut now plays its moment; null when the cut leaves it out */
  want: number | null
}

/**
 * The page-sound clips of a document that are NOT where its cut, as it
 * stands, plays the footage moment they were heard at. A clip is placed in
 * output seconds when the take is planned, and a later edit to the cut (a
 * speed span, a trim, a segment moved) moves that moment and leaves the
 * clip behind: the sound then lands early or late, and nothing else says
 * so. Placing again (`withPageSound`) is the fix; this is the read that
 * tells a person to. `media` is what the PRIMARY's page played, as for
 * `withPageSound`. Pure: the document is only read, and the answer is
 * judged by the same placement the placer runs.
 *
 * A clip that was never placed (left out with `--mute`, or deleted) is not
 * named: that is a choice, where a clip in the wrong place is a fault.
 */
export function stalePageSound(
  doc: ProjectDoc,
  media: readonly RecordingPageMedia[] | undefined,
): StalePageSound[] {
  const sources = [
    { id: '', played: media },
    ...(doc.media ?? []).map((m) => ({ id: m.id, played: m.meta?.media })),
  ]
  const want = new Map<string, number>()
  const known = new Set<string>()
  for (const src of sources) {
    // A media with nothing heard on file has no placement to hold a clip to.
    if (!heardOf(src.played).length) continue
    known.add(src.id)
    for (const c of pageSoundClips(doc, src.id, src.played))
      want.set(c.id, c.start)
  }
  const stale: StalePageSound[] = []
  for (const a of doc.audio ?? []) {
    const of = pageSoundMedia(a, doc)
    if (of === null || !known.has(of)) continue
    const at = want.get(a.id)
    if (at === undefined) stale.push({ id: a.id, start: a.start, want: null })
    else if (Math.abs(a.start - at) > PAGE_SOUND_DRIFT)
      stale.push({ id: a.id, start: a.start, want: at })
  }
  return stale
}

/**
 * The footage's segments split at every cut an `await` made
 * (`meta.skips[].at`, source seconds), so each cut is a real segment
 * boundary: the timeline shows it, a transition can sit on it, a trim can
 * take either side. A cut at an edge or outside a segment splits nothing,
 * and a segment of another media is left alone. A split segment keeps its
 * arrival on its first piece and its leaving on its last.
 */
export function splitSegmentsAtSkips(
  segments: ProjectDoc['segments'],
  skips: readonly { at: number }[] | undefined,
): ProjectDoc['segments'] {
  if (!skips?.length) return segments
  const cuts = [...new Set(skips.map((s) => s.at))].sort((a, b) => a - b)
  const out: ProjectDoc['segments'] = []
  for (const seg of segments) {
    const inside = seg.media
      ? []
      : cuts.filter((at) => at > seg.in + 1e-3 && at < seg.out - 1e-3)
    if (!inside.length) {
      out.push(seg)
      continue
    }
    const { anim, hold, ...plain } = seg
    const edges = [seg.in, ...inside, seg.out]
    for (let i = 0; i < edges.length - 1; i++) {
      const first = i === 0
      const last = i === edges.length - 2
      const pieceAnim =
        anim && (first || last)
          ? {
              ...(first && anim.enter ? { enter: anim.enter } : {}),
              ...(last && anim.exit ? { exit: anim.exit } : {}),
            }
          : null
      out.push({
        ...plain,
        in: edges[i],
        out: edges[i + 1],
        ...(pieceAnim && Object.keys(pieceAnim).length
          ? { anim: pieceAnim }
          : {}),
        ...(last && hold !== undefined ? { hold } : {}),
      })
    }
  }
  return out
}
