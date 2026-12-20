/**
 * Semantic lints for a take's doc.json — the agent-editable ProjectDoc surface.
 * Mirrors schema/doc.schema.json (keep the two in sync): the schema documents
 * the shape for agents/editors; these lints enforce the semantic contracts a
 * schema can't (overlap, footage bounds, the normalized-coords trap).
 *
 * The input is UNTRUSTED JSON an agent may have hand-edited — every access is
 * guarded, hence the `unknown`-based reads despite the ProjectDoc signature.
 *
 * `problems` break or visibly corrupt a render; `warnings` are honesty/taste
 * notes (footage upscaling, sub-minimum spans) that still render fine.
 */
import {
  AUDIO_KINDS,
  pageDisplayUrl,
  NORMALIZE_MAX_LUFS,
  NORMALIZE_MIN_LUFS,
  CAM_SIZE_MAX,
  CAM_SIZE_MIN,
  CAM_SPAN_MIN,
  CARD_ENTER_KINDS,
  CLICK_FX_INTENSITY,
  SEGMENT_ENTER_KINDS,
  SEGMENT_EXIT_KINDS,
  enterOf,
  exitOf,
  htmlLayerProblems,
  segmentOutputExtents,
  transitionSeconds,
  CARD_EXIT_KINDS,
  EXPORT_RESOLUTION_OPTIONS,
  FREEZE_SECONDS_MAX,
  FREEZE_SECONDS_MIN,
  IDLE_KINDS,
  MEDIA_ENTER_KINDS,
  MEDIA_EXIT_KINDS,
  MEDIA_FRAME_KEYS,
  SPEED_RATE_MAX,
  SPEED_RATE_MIN,
  TEXT_ENTER_KINDS,
  TEXT_EXIT_KINDS,
  TILT_DEG_MAX,
  MOTION_BLUR_MAX_SHUTTER,
  MOTION_BLUR_SHUTTER,
  RETIRED_ZOOM_STYLES,
  TILT_SPAN_MIN,
  ZOOM_LEVEL_MAX,
  ZOOM_LEVEL_MIN,
  ZOOM_SPAN_MIN,
  docCardLayout,
  docZoomTrack,
  findStep,
  formatElapsed,
  hasElapsed,
  outputEnd,
  layerStart,
  resolveAnchor,
  resolveOverlayAnchors,
  pinBox,
  pinCandidates,
  pinRectOnScreen,
  pinReferent,
  marksEmphasis,
  migrateTextClip,
  plainText,
  textReadingSeconds,
  wordCount,
  resolveOverlayStyle,
  snapRunWeight,
  RUN_STYLE_KEYS,
  ratedSegments,
  replayedSeconds,
  cameraSpanExtents,
  spanOutputExtents,
  clipGain,
  recommendedExportResolution,
  resolvePins,
  spanOutputExtent,
  zoomCoversRect,
  cameraModel,
  unionFitLevel,
} from '@vosjs/studio-core'
import { TYPEFACE_CATALOG, findFontFamily, findTypeface } from '@vosjs/shared'
import type { AudioClip, RichText, TextOverlayClip } from '@vosjs/studio-core'
import type {
  CardLayout,
  ExportResolution,
  ProjectDoc,
  StudioDoc,
  OverlayAnchor,
  OverlayClip,
  OverlayPin,
  ReplayedSpan,
} from '@vosjs/studio-core'

/** How close (a fraction of the frame's height) a layer's box may sit to a
 * step's element, as the camera shows it, before it reads as ABOUT it. */
const PIN_NEAR_FRACTION = 0.08

/** A step's element larger than this share of the frame is a SURFACE, which
 * every layer on it sits beside. */
const PIN_SURFACE_AREA = 0.25

const LABEL_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'your',
  'you',
  'this',
  'that',
  'from',
  'into',
  'button',
  'link',
])

function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((x) => x.length >= 3 && !LABEL_STOPWORDS.has(x))
}

/** The words a person reads on a layer: an html layer's markup without its
 * tags, a text layer's string. A media layer has none. */
function layerWords(o: Record<string, unknown>): Set<string> {
  const src =
    typeof o.html === 'string'
      ? o.html.replace(/<[^>]*>/g, ' ')
      : typeof o.text === 'string' || Array.isArray(o.text)
        ? plainText(o.text as RichText)
        : ''
  return new Set(wordsOf(src))
}

/** The words a selector says the element READS as: the text and accessible
 * names it quotes (`has-text('OHLC Bars')`, `[aria-label='Save']`), never a
 * test id or a class, which name the element for code rather than people. */
function selectorLabelWords(selector: string): string[] {
  const out: string[] = []
  const re =
    /(?:has-text\(|text=|(?:aria-label|title|alt|placeholder|name)\s*[*^$~|]?=\s*)['"]([^'"]+)['"]/g
  for (let m = re.exec(selector); m; m = re.exec(selector)) {
    out.push(...wordsOf(m[1]))
  }
  return [...new Set(out)]
}

const STEP_KINDS_ALL = [
  'none',
  'fade',
  'rise',
  'pop',
  'blur',
  'typewriter',
  'tilt-in',
  'pull-out',
  'recede',
  'slide',
  'scale',
]
const STEP_SIDES = ['left', 'right', 'up', 'down']
const STEP_UNITS = ['block', 'line', 'word', 'char']
const STEP_DIRS = ['forward', 'reverse', 'center']

/**
 * The one vocabulary, checked per primitive: which kinds a thing accepts
 * is its own (the card cannot typewrite, a word cannot tilt in), the
 * per-unit grammar belongs to words, and idle belongs to props.
 */
function lintAnim(
  name: string,
  anim: unknown,
  kinds: {
    enter: readonly string[]
    exit: readonly string[]
    idle: readonly string[] | null
    words: boolean
    /** The card's own anim: its enter may wait (`at`). */
    card?: boolean
  },
  problems: string[],
): void {
  if (anim === undefined) return
  if (typeof anim !== 'object' || anim === null || Array.isArray(anim)) {
    problems.push(`${name}.anim must be { enter?, exit?, idle? }`)
    return
  }
  const a = anim as Record<string, unknown>
  for (const side of ['enter', 'exit'] as const) {
    const step = a[side]
    if (step === undefined) continue
    const allowed = kinds[side]
    const spelled = typeof step === 'string' ? step : null
    const obj =
      typeof step === 'object' && step !== null && !Array.isArray(step)
        ? (step as Record<string, unknown>)
        : null
    const kind = spelled ?? (obj ? obj.kind : undefined)
    if (typeof kind !== 'string' || !STEP_KINDS_ALL.includes(kind)) {
      problems.push(
        `${name}.anim.${side} must be a kind or { kind, seconds?${kinds.words ? ', unit?, direction?, stagger?' : ''} } (got ${JSON.stringify(step)})`,
      )
      continue
    }
    if (!allowed.includes(kind)) {
      problems.push(
        `${name}.anim.${side} cannot be "${kind}" here; one of ${allowed.join(' | ')}`,
      )
    }
    if (!obj) continue
    const secs = obj.seconds
    if (
      secs !== undefined &&
      (typeof secs !== 'number' ||
        !Number.isFinite(secs) ||
        secs < 0.05 ||
        secs > 3)
    ) {
      problems.push(`${name}.anim.${side}.seconds must be 0.05..3`)
    }
    for (const key of ['unit', 'direction', 'stagger'] as const) {
      if (obj[key] === undefined) continue
      if (!kinds.words) {
        problems.push(`${name}.anim.${side}.${key} is for words only`)
        continue
      }
      if (
        key === 'unit' &&
        (typeof obj.unit !== 'string' || !STEP_UNITS.includes(obj.unit))
      )
        problems.push(
          `${name}.anim.${side}.unit must be ${STEP_UNITS.join('|')}`,
        )
      if (
        key === 'direction' &&
        (typeof obj.direction !== 'string' ||
          !STEP_DIRS.includes(obj.direction))
      )
        problems.push(
          `${name}.anim.${side}.direction must be ${STEP_DIRS.join('|')}`,
        )
      if (
        key === 'stagger' &&
        (typeof obj.stagger !== 'number' || obj.stagger < 0 || obj.stagger > 2)
      )
        problems.push(`${name}.anim.${side}.stagger must be seconds in 0..2`)
    }
    if (obj.at !== undefined) {
      if (!kinds.card || side !== 'enter')
        problems.push(
          `${name}.anim.${side}.at is the card's own: frame.anim.enter.at delays the card's entrance; a clip already starts at its own start`,
        )
      else if (
        typeof obj.at !== 'number' ||
        !Number.isFinite(obj.at) ||
        obj.at < 0 ||
        obj.at > 30
      )
        problems.push(
          `${name}.anim.enter.at must be OUTPUT seconds in 0..30 (when the card arrives; the ground plays alone until then)`,
        )
      else if (kind === 'none')
        problems.push(
          `${name}.anim.enter.at has nothing to delay: the enter is "none", so the card is on screen from the first frame`,
        )
    }
    if (obj.side !== undefined) {
      if (kind !== 'slide')
        problems.push(`${name}.anim.${side}.side is for a slide`)
      else if (typeof obj.side !== 'string' || !STEP_SIDES.includes(obj.side))
        problems.push(
          `${name}.anim.${side}.side must be ${STEP_SIDES.join(' | ')}`,
        )
    }
  }
  if (a.idle !== undefined && a.idle !== null) {
    if (!kinds.idle) problems.push(`${name}.anim.idle is for props only`)
    else if (typeof a.idle !== 'string' || !kinds.idle.includes(a.idle))
      problems.push(
        `${name}.anim.idle must be ${kinds.idle.join(' | ')} | null`,
      )
  }
}

function lintFrom(name: string, from: unknown, problems: string[]): void {
  if (from !== undefined && (typeof from !== 'string' || !from.length))
    problems.push(`${name}.from must be the id of the template that placed it`)
}

export interface DocLintResult {
  problems: string[]
  warnings: string[]
  /** What the document does that a reader may not expect, said once. Absent when there is nothing to say. */
  notes?: string[]
}

const EPS = 1e-3
/** A file's length and a span's end, each kept to a millisecond, may part by rounding. */
const AUDIO_FILE_SLACK = 0.05

type Json = Record<string, unknown>

const isNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v)
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null

/**
 * What an HTML layer's own face may be named by, or null when it is fine:
 * a URL, a hosted file (`/api/assets/<id>/file`), or a `.woff2` beside the
 * document, which `vos push` uploads and a local render serves. The page
 * embeds every face as woff2, so another format would be drawn in a
 * fallback face without a word; and a path stays inside the document's
 * directory, like every file a program names.
 */
export function htmlFontUrlProblem(url: string): string | null {
  // A face is fetched by the page and inlined, like the images a layer
  // names, so it is held to the same host: the hosted catalog, or a file
  // on vos.so. Any other host is refused in words.
  if (/^https:\/\/assets\.vos\.so\//.test(url)) return null
  if (/^\/api\/assets\/[^/]+\/file$/.test(url)) return null
  if (/^https?:\/\//i.test(url)) {
    return `names ${url}: a face is fetched from https://assets.vos.so (the host a layer's images are held to), a hosted file (/api/assets/<id>/file) or a .woff2 beside the document, never another host`
  }
  if (/^(data:|blob:)/.test(url) || url.startsWith('/')) {
    return `must be an https://assets.vos.so URL, a hosted file (/api/assets/<id>/file) or a .woff2 beside the document (got ${url})`
  }
  if (url.split(/[\\/]/).includes('..')) {
    return `names ${url}, outside the document's directory: copy the font beside doc.json`
  }
  if (!/\.woff2$/i.test(url)) {
    return `names ${url}: an HTML layer embeds its faces as woff2, so convert it (for example: pyftsubset or woff2_compress) and name the .woff2`
  }
  return null
}

/** Array field → object entries (non-arrays/non-objects handled by callers). */
const entries = (v: unknown): Json[] =>
  Array.isArray(v) ? v.filter(isObj) : []

const spanName = (label: string, s: Json): string =>
  `${label} ${typeof s.id === 'string' ? s.id : `@${String(s.in)}`}`

/** Per-span transition speed (zoom/tilt/camMotion). */
const TRANSITION_SPEEDS = ['instant', 'fast', 'smooth', 'slow']
function checkTransition(s: Json, name: string, problems: string[]): void {
  if (
    s.transition !== undefined &&
    !TRANSITION_SPEEDS.includes(s.transition as string)
  ) {
    problems.push(
      `${name}: transition must be ${TRANSITION_SPEEDS.join('|')} (got ${String(s.transition)})`,
    )
  }
}

/**
 * A step anchor is metadata for `vos plan --reuse` — never read by
 * lowering — but a malformed one silently loses the re-record tie, so it
 * lints like everything else: in words, at the span that carries it.
 */
function checkAnchor(s: Json, name: string, problems: string[]): void {
  if (s.anchor === undefined) return
  if (!isObj(s.anchor)) {
    problems.push(`${name}: anchor must be { step, at?, offset? }`)
    return
  }
  const a = s.anchor
  if (
    typeof a.step !== 'string' &&
    !(isNum(a.step) && Number.isInteger(a.step) && a.step >= 0)
  ) {
    problems.push(
      `${name}: anchor.step must be a step id (string) or index (integer ≥ 0)`,
    )
  }
  if (a.at !== undefined && a.at !== 'start' && a.at !== 'end') {
    problems.push(`${name}: anchor.at must be "start" or "end"`)
  }
  if (a.offset !== undefined && !isNum(a.offset)) {
    problems.push(`${name}: anchor.offset must be a number (seconds)`)
  }
}

/**
 * A loudness target and the measurement it is computed from. The target
 * is the author's; the measurement is tooling's, so a missing or stale one
 * is a warning with the verb that writes it: the clip still plays, at its
 * gain alone.
 */
function lintLoudness(
  a: Json,
  name: string,
  problems: string[],
  warnings: string[],
): void {
  if (a.normalize !== undefined) {
    if (
      !isNum(a.normalize) ||
      a.normalize < NORMALIZE_MIN_LUFS ||
      a.normalize > NORMALIZE_MAX_LUFS
    )
      problems.push(
        `${name}: normalize is a target loudness in LUFS, ${NORMALIZE_MIN_LUFS}..${NORMALIZE_MAX_LUFS} (e.g. -16; got ${String(a.normalize)})`,
      )
  }
  const l = a.loudness
  if (l !== undefined) {
    if (
      !isObj(l) ||
      !isNum(l.lufs) ||
      (l.peakDb !== null && !isNum(l.peakDb)) ||
      typeof l.at !== 'string' ||
      typeof l.src !== 'string'
    ) {
      problems.push(
        `${name}: loudness is a measurement { lufs, peakDb, at, src } written by vos audio measure, never by hand; delete it and measure again`,
      )
      return
    }
  }
  if (!isNum(a.normalize)) return
  const g = clipGain(a as unknown as AudioClip)
  if (g.basis === 'unmeasured' || g.basis === 'stale')
    warnings.push(
      `${name}: normalize ${a.normalize} is ignored until the clip is measured${g.basis === 'stale' ? ` (its loudness was measured for ${String((l as Json).src)}, not ${String(a.key)})` : ''}, so it plays at its gain alone; measure it: vos audio measure <take>`,
    )
  else if (g.capped === 'peak')
    warnings.push(
      `${name}: normalize ${a.normalize} asks for gain ${g.asked?.toFixed(2)}, held at ${g.gain.toFixed(2)} so the file's peak stays under -1 dBFS; it plays ${(20 * Math.log10((g.asked ?? g.gain) / g.gain)).toFixed(1)} dB under its target`,
    )
  else if (g.capped === 'lift')
    warnings.push(
      `${name}: normalize ${a.normalize} asks for more than +24 dB, the most a target lifts; it plays under its target`,
    )
}

function checkSpanList(
  list: Json[],
  label: string,
  duration: number,
  problems: string[],
  opts: { overlap?: boolean } = {},
): void {
  const sorted = [...list].sort(
    (a, b) => (isNum(a.in) ? a.in : 0) - (isNum(b.in) ? b.in : 0),
  )
  for (const s of sorted) {
    const name = spanName(label, s)
    checkAnchor(s, name, problems)
    if (!isNum(s.in) || !isNum(s.out)) {
      problems.push(`${name}: in/out must be finite numbers (SOURCE seconds)`)
      continue
    }
    if (s.out - s.in <= 0)
      problems.push(`${name}: out (${s.out}) must be > in (${s.in})`)
    if (s.in < -EPS || (duration > 0 && s.in > duration + EPS)) {
      problems.push(
        `${name}: in=${s.in}s is outside the footage (0..${duration.toFixed(2)}s)`,
      )
    }
    if (duration > 0 && s.out > duration + EPS) {
      problems.push(
        `${name}: out=${s.out}s exceeds the footage (${duration.toFixed(2)}s)`,
      )
    }
  }
  // Footage clips may play the same seconds more than once (a cold open,
  // a replay); every other span list is one span per second.
  if (opts.overlap) return
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]
    const curr = sorted[i]
    if (isNum(prev.out) && isNum(curr.in) && curr.in < prev.out - EPS) {
      problems.push(
        `${spanName(label, curr)} overlaps ${spanName(label, prev)} (spans must not overlap)`,
      )
    }
  }
}

export function lintDoc(docIn: StudioDoc): DocLintResult {
  const doc = docIn as unknown as Json
  const problems: string[] = []
  const warnings: string[] = []
  const notes: string[] = []
  // The anchor: a recording document carries `source` and lints its
  // footage-anchored tracks against the footage's length; a program
  // document lints the shared layers against the program's length.
  const recording = isObj(doc.source)
  const source = isObj(doc.source) ? doc.source : {}
  const meta = isObj(source.meta) ? source.meta : {}
  const program = isObj(doc.program) ? doc.program : undefined
  const programConfig =
    program && isObj(program.config) ? program.config : undefined
  const duration = recording
    ? (isNum(meta.durationMs) ? meta.durationMs : 0) / 1000
    : program && isNum(program.duration)
      ? program.duration
      : programConfig && isNum(programConfig.duration)
        ? programConfig.duration
        : 0
  // Where the take's voice speaks: stretches of SOURCE seconds, each
  // [from, to] with to after from. The lowering writes the duck curve from
  // them, so a shape it cannot read is said here.
  if (recording && meta.speech !== undefined) {
    const ok =
      Array.isArray(meta.speech) &&
      (meta.speech as unknown[]).every(
        (sp) =>
          Array.isArray(sp) &&
          sp.length === 2 &&
          isNum(sp[0]) &&
          isNum(sp[1]) &&
          sp[0] >= 0 &&
          sp[1] > sp[0],
      )
    if (!ok)
      problems.push(
        'source.meta.speech must be a list of [from, to] stretches in SOURCE seconds, each with to after from. It is measured by the studio; delete it to have it measured again',
      )
  }
  // The take's other media (concat): a span that names one is measured
  // against THAT media's length, never the primary's.
  const mediaLen = new Map<string, number>()
  if (recording && doc.media !== undefined) {
    if (!Array.isArray(doc.media)) problems.push('media must be an array')
    for (const [i, raw] of (Array.isArray(doc.media)
      ? (doc.media as unknown[])
      : []
    ).entries()) {
      const m = isObj(raw) ? raw : {}
      const id = typeof m.id === 'string' ? m.id : ''
      if (!id) problems.push(`media[${i}]: id must be a string`)
      else if (mediaLen.has(id))
        problems.push(`media[${i}] (${id}): duplicate id`)
      // A media's own card: card-owned fields only (the frame-wide ones,
      // the aspect, the padding, the ground, the backdrop, the card's
      // animation, are the take's and read wrong on a media).
      const mf = (m as { frame?: unknown }).frame
      if (mf !== undefined) {
        if (!isObj(mf)) {
          problems.push(
            `media[${i}]${id ? ` (${id})` : ''}: frame must be an object`,
          )
        } else {
          for (const k of Object.keys(mf)) {
            if (!(MEDIA_FRAME_KEYS as readonly string[]).includes(k))
              problems.push(
                `media[${i}]${id ? ` (${id})` : ''}.frame.${k}: not a card field (a media's frame carries ${MEDIA_FRAME_KEYS.join(', ')}; the rest is the take's frame)`,
              )
          }
        }
      }
      if (typeof m.videoKey !== 'string')
        problems.push(
          `media[${i}]${id ? ` (${id})` : ''}: videoKey must be a string`,
        )
      const mm = isObj(m.meta) ? m.meta : {}
      const ms = isNum(mm.durationMs) ? mm.durationMs : 0
      if (id) mediaLen.set(id, ms / 1000)
    }
  }
  // Apps follow the system's light or dark appearance, and a take says
  // which it was made under: a film cut from both changes look where it
  // changes input.
  if (recording) {
    const looks = new Map<string, string[]>()
    const seen = (name: string, m: unknown) => {
      const a = isObj(m) ? m.appearance : undefined
      if (a === 'light' || a === 'dark')
        looks.set(a, [...(looks.get(a) ?? []), name])
    }
    seen('the first input', meta)
    for (const raw of Array.isArray(doc.media)
      ? (doc.media as unknown[])
      : []) {
      const m = isObj(raw) ? raw : {}
      seen(typeof m.id === 'string' ? m.id : 'an input', m.meta)
    }
    if (looks.size === 2)
      warnings.push(
        `the inputs were recorded under two appearances (light: ${looks.get('light')!.join(', ')}; dark: ${looks.get('dark')!.join(', ')}): the film changes look where it changes input. Record them under one, or say it is meant`,
      )
  }
  /** Check a span list media by media: each against its own footage. */
  const checkByMedia = (
    list: Json[],
    label: string,
    opts: { overlap?: boolean } = {},
  ): void => {
    const groups = new Map<string, Json[]>()
    for (const s of list) {
      const m = typeof s.media === 'string' ? s.media : ''
      if (m && !mediaLen.has(m)) {
        problems.push(
          `${spanName(label, s)}: media "${m}" is not one of media[].id`,
        )
        continue
      }
      groups.set(m, [...(groups.get(m) ?? []), s])
    }
    for (const [m, group] of groups)
      checkSpanList(
        group,
        label,
        m ? (mediaLen.get(m) ?? 0) : duration,
        problems,
        opts,
      )
  }
  if (!recording) {
    if (!program)
      problems.push(
        'doc must carry `source` (a recording) or `program` (a program)',
      )
    else if (!programConfig)
      problems.push(
        'program.config must be the config object (functions as strings)',
      )
    if (
      program &&
      program.tweenEdits !== undefined &&
      !isObj(program.tweenEdits)
    )
      problems.push('program.tweenEdits must be an object keyed by spec index')
  }

  // --- zoom spans (the highest-traffic agent surface) ---
  if (recording && !Array.isArray(doc.zoom))
    problems.push('zoom must be an array of spans')
  const zoom = recording ? entries(doc.zoom) : []
  if (recording) {
    checkByMedia(zoom, 'zoom')
    for (const z of zoom) {
      const name = spanName('zoom', z)
      if (
        !isNum(z.level) ||
        z.level < ZOOM_LEVEL_MIN - EPS ||
        z.level > ZOOM_LEVEL_MAX + EPS
      ) {
        problems.push(
          `${name}: level=${String(z.level)} out of range (${ZOOM_LEVEL_MIN}..${ZOOM_LEVEL_MAX})`,
        )
      }
      for (const axis of ['cx', 'cy'] as const) {
        const v = z[axis]
        if (!isNum(v) || v < 0 || v > 1) {
          problems.push(
            `${name}: ${axis}=${String(v)} — focus coords are NORMALIZED [0..1] video-frame fractions (0.5 = center), not pixels`,
          )
        }
      }
      checkTransition(z, name, problems)
      if (
        z.focusMode !== undefined &&
        z.focusMode !== 'manual' &&
        z.focusMode !== 'auto'
      ) {
        problems.push(`${name}: focusMode must be 'manual' or 'auto'`)
      }
      if (z.screen !== undefined) {
        const sp = z.screen as Record<string, unknown> | null
        const ok =
          !!sp &&
          typeof sp === 'object' &&
          isNum(sp.x) &&
          isNum(sp.y) &&
          (sp.x as number) >= 0 &&
          (sp.x as number) <= 1 &&
          (sp.y as number) >= 0 &&
          (sp.y as number) <= 1
        if (!ok) {
          problems.push(
            `${name}: screen must be { x, y } in 0..1 — where the target lands as FRACTIONS of the frame (0.35, 0.5 = a third across, centred), not pixels`,
          )
        } else if (z.focusMode === 'auto') {
          warnings.push(
            `${name}: screen is ignored on a span that follows the cursor (focusMode 'auto'); drop one or the other`,
          )
        } else if (cameraModel(doc.frame as never) !== 'stage') {
          warnings.push(
            `${name}: screen places the target under the stage camera only (frame.camera: 'stage'); the magnifier keeps the target where it is`,
          )
        }
      }
      if (
        z.source !== undefined &&
        z.source !== 'manual' &&
        z.source !== 'auto'
      ) {
        problems.push(`${name}: source must be 'manual' or 'auto'`)
      }
      if (
        isNum(z.in) &&
        isNum(z.out) &&
        z.out - z.in > 0 &&
        z.out - z.in < ZOOM_SPAN_MIN
      ) {
        warnings.push(
          `${name}: span ${(z.out - z.in).toFixed(2)}s is under the ${ZOOM_SPAN_MIN}s minimum the studio enforces`,
        )
      }
    }

    // --- the still: the frame that stands for the take, output seconds ---
    if (recording && doc.still !== undefined) {
      const st = doc.still
      if (!isNum(st) || st < 0) {
        problems.push('still must be a number ≥ 0 (OUTPUT seconds)')
      } else {
        const rated = ratedSegments(doc as unknown as ProjectDoc)
        // The layers where they play: an anchored one at its step.
        const end = outputEnd(
          resolveOverlayAnchors(doc as unknown as ProjectDoc, rated),
          rated.reduce((a, s) => a + (s.out - s.in) / (s.rate ?? 1), 0),
        )
        if (st > end + 1e-6)
          problems.push(
            `still=${String(st)} is past the output's end (${end.toFixed(2)}s)`,
          )
      }
    }
    const cursorStyle = isObj(doc.cursor) ? doc.cursor : {}
    if (
      recording &&
      cursorStyle.contact !== undefined &&
      typeof cursorStyle.contact !== 'boolean'
    )
      problems.push('cursor.contact must be true or false')
    if (
      recording &&
      cursorStyle.preserveTiming !== undefined &&
      typeof cursorStyle.preserveTiming !== 'boolean'
    )
      problems.push('cursor.preserveTiming must be true or false')
    if (
      recording &&
      cursorStyle.dragDelayMs !== undefined &&
      (!isNum(cursorStyle.dragDelayMs) ||
        cursorStyle.dragDelayMs < 0 ||
        cursorStyle.dragDelayMs > 100 ||
        cursorStyle.contact !== true)
    )
      problems.push(
        'cursor.dragDelayMs needs cursor.contact enabled and a measured delay of 0 to 100 ms',
      )
    if (recording && cursorStyle.precision !== undefined) {
      const ranges = cursorStyle.precision
      if (!Array.isArray(ranges))
        problems.push('cursor.precision must be a list of source ranges')
      else
        ranges.forEach((r, i) => {
          const name = 'cursor.precision[' + i + ']'
          if (
            !isObj(r) ||
            !isNum(r.in) ||
            !isNum(r.out) ||
            r.in < 0 ||
            r.out <= r.in
          ) {
            problems.push(
              name + ' needs increasing in and out in source seconds',
            )
            return
          }
          const m =
            r.media === undefined
              ? source
              : Array.isArray(doc.media) &&
                doc.media.find((x) => isObj(x) && x.id === r.media)
          if (
            !isObj(m) ||
            !isObj(m.meta) ||
            !isNum(m.meta.durationMs) ||
            r.out > m.meta.durationMs / 1000 + 0.001
          )
            problems.push(name + ' must fall inside its source media')
        })
    }
    // Lowering looks up the ring strength before drawing the first frame.
    // A guessed level such as "low" would otherwise crash preview.
    if (recording && cursorStyle.clickFx !== undefined) {
      const fx = cursorStyle.clickFx
      if (!isObj(fx) || Array.isArray(fx)) {
        problems.push('cursor.clickFx must be an object')
      } else if (
        typeof fx.intensity !== 'string' ||
        !Object.prototype.hasOwnProperty.call(CLICK_FX_INTENSITY, fx.intensity)
      ) {
        problems.push(
          `cursor.clickFx.intensity must be one of ${Object.keys(CLICK_FX_INTENSITY).join(' | ')}`,
        )
      }
    }
    // --- cursor-off ranges: OUTPUT seconds, an absent out runs to the end;
    // overlapping ranges read as their union, so overlap is no finding ---
    if (recording && cursorStyle.off !== undefined) {
      const off = cursorStyle.off
      if (!Array.isArray(off)) {
        problems.push(
          'cursor.off must be an array of { in, out?, from? } ranges (OUTPUT seconds)',
        )
      } else {
        let end: number | null = null
        const filmEnd = (): number => {
          if (end === null) {
            const rated = ratedSegments(doc as unknown as ProjectDoc)
            end = outputEnd(
              resolveOverlayAnchors(doc as unknown as ProjectDoc, rated),
              rated.reduce((a, s) => a + (s.out - s.in) / (s.rate ?? 1), 0),
            )
          }
          return end
        }
        for (const [i, raw] of (off as unknown[]).entries()) {
          const name = `cursor.off[${i}]`
          if (!isObj(raw)) {
            problems.push(
              `${name} must be an object { in, out?, from? } (OUTPUT seconds)`,
            )
            continue
          }
          for (const k of Object.keys(raw))
            if (k !== 'in' && k !== 'out' && k !== 'from')
              problems.push(`${name}.${k}: not a range field (in, out, from)`)
          lintFrom(name, raw.from, problems)
          if (!isNum(raw.in) || raw.in < 0) {
            problems.push(
              `${name}.in=${String(raw.in)} must be a number ≥ 0 (OUTPUT seconds)`,
            )
            continue
          }
          if (raw.out !== undefined && (!isNum(raw.out) || raw.out <= raw.in)) {
            problems.push(
              `${name}.out=${String(raw.out)} must be a number past in (${raw.in}s); leave it out to hide the cursor to the end of the film`,
            )
            continue
          }
          if (raw.in > filmEnd() + 1e-6)
            warnings.push(
              `${name} starts at ${raw.in}s, past the film's end (${filmEnd().toFixed(2)}s): it hides nothing`,
            )
        }
      }
    }
    // --- freezes and the end card: a freeze is output seconds, never long ---
    for (const [i, seg] of (Array.isArray(doc.segments)
      ? (doc.segments as unknown[])
      : []
    ).entries()) {
      const hold = (seg as { hold?: unknown }).hold
      if (hold === undefined) continue
      if (!isNum(hold) || hold < 0 || hold > FREEZE_SECONDS_MAX) {
        problems.push(
          `segments[${i}].hold must be 0..${FREEZE_SECONDS_MAX} output seconds (got ${String(hold)})`,
        )
      } else if (hold > 0) {
        warnings.push(
          `segments[${i}].hold is a legacy spelling, read as a freeze at ${String((seg as { out?: unknown }).out)}s (doc.freeze); vos plan writes that shape`,
        )
      }
    }
    if (doc.freeze !== undefined && !Array.isArray(doc.freeze)) {
      problems.push('freeze must be an array of {id, at, seconds}')
    }
    const freezes = Array.isArray(doc.freeze) ? (doc.freeze as unknown[]) : []
    const freezeIds = new Set<string>()
    for (const [i, raw] of freezes.entries()) {
      const f = raw as { id?: unknown; at?: unknown; seconds?: unknown }
      const name = `freeze[${i}]${typeof f.id === 'string' ? ` (${f.id})` : ''}`
      if (typeof f.id !== 'string' || !f.id)
        problems.push(`${name}: id must be a string`)
      else if (freezeIds.has(f.id)) problems.push(`${name}: duplicate id`)
      else freezeIds.add(f.id)
      const fm =
        typeof (f as { media?: unknown }).media === 'string'
          ? ((f as { media?: string }).media as string)
          : ''
      const fLen = fm ? mediaLen.get(fm) : duration
      if (fm && fLen === undefined) {
        problems.push(`${name}: media "${fm}" is not one of media[].id`)
      } else if (!isNum(f.at) || f.at < 0 || f.at > (fLen ?? duration) + EPS) {
        problems.push(
          `${name}: at must be a SOURCE moment inside the recording (0..${(fLen ?? duration).toFixed(2)}s, got ${String(f.at)})`,
        )
      }
      if (
        !isNum(f.seconds) ||
        f.seconds < FREEZE_SECONDS_MIN - EPS ||
        f.seconds > FREEZE_SECONDS_MAX + EPS
      ) {
        problems.push(
          `${name}: seconds must be ${FREEZE_SECONDS_MIN}..${FREEZE_SECONDS_MAX} output seconds (got ${String(f.seconds)})`,
        )
      }
    }
    const endCard = (doc as { endCard?: unknown }).endCard
    if (endCard !== undefined) {
      warnings.push(
        'endCard is a legacy spelling, read as clips after the footage plus a card exit (frame.anim.exit); vos plan writes that shape',
      )
      if (typeof endCard !== 'object' || endCard === null) {
        problems.push(
          'endCard must be an object: {seconds?, headline?, sub?, wordmark?}',
        )
      } else {
        const ec = endCard as {
          seconds?: unknown
          headline?: unknown
          sub?: unknown
          wordmark?: unknown
        }
        if (
          ec.seconds !== undefined &&
          (!isNum(ec.seconds) || ec.seconds < 1 || ec.seconds > 8)
        ) {
          problems.push(
            `endCard.seconds must be 1..8 (got ${String(ec.seconds)}); absent = 2.5`,
          )
        }
        for (const k of ['headline', 'sub', 'wordmark'] as const) {
          if (ec[k] !== undefined && typeof ec[k] !== 'string') {
            problems.push(`endCard.${k} must be a string`)
          }
        }
        if (
          !['headline', 'sub', 'wordmark'].some(
            (k) =>
              typeof ec[k as keyof typeof ec] === 'string' &&
              (ec[k as keyof typeof ec] as string).trim(),
          )
        ) {
          warnings.push(
            'endCard carries no words: it holds the last frame and recedes the card over nothing',
          )
        }
      }
    }
    // --- segments (kept footage) ---
    if (doc.segments !== undefined && !Array.isArray(doc.segments)) {
      problems.push('segments must be an array of {in, out} spans')
    }
    checkByMedia(entries(doc.segments), 'segment', { overlap: true })
    // A segment that plays seconds an earlier one already played is a
    // replay: said once, because every source-anchored span over those
    // seconds (a zoom, a tilt, a click, a freeze, a speed span) plays in
    // each occurrence.
    {
      // Only the seconds a segment plays AGAIN: a cold open followed by
      // the trimmed recording replays the cold open's seconds once, in the
      // one segment that holds them, never every trim after it.
      const index: number[] = []
      const pieces: { in: number; out: number; media?: string }[] = []
      for (const [i, seg] of entries(doc.segments).entries()) {
        if (!isNum(seg.in) || !isNum(seg.out)) continue
        index.push(i)
        pieces.push({
          in: seg.in,
          out: seg.out,
          ...(typeof seg.media === 'string' ? { media: seg.media } : {}),
        })
      }
      const bySegment = new Map<number, ReplayedSpan[]>()
      for (const r of replayedSeconds(pieces)) {
        const list = bySegment.get(r.piece) ?? []
        list.push(r)
        bySegment.set(r.piece, list)
      }
      for (const [p, spans] of bySegment) {
        const m = spans[0].media
        const which = spans
          .map((r) => `${r.in.toFixed(2)}–${r.out.toFixed(2)}s`)
          .join(', ')
        const segs = entries(doc.segments)
        const rests = segs[index[p]]?.camera === 'rest'
        // The earlier passes over the same seconds that rest the camera: a
        // cold open at rest, replayed by the trimmed recording after it.
        const restedBefore = pieces
          .map((q, k) => ({ q, k }))
          .filter(
            ({ q, k }) =>
              k < p &&
              (q.media ?? '') === m &&
              segs[index[k]]?.camera === 'rest' &&
              spans.some((r) => Math.min(q.out, r.out) > Math.max(q.in, r.in)),
          )
          .map(({ k }) => `segments[${index[k]}]`)
        const what = `segments[${index[p]}] replays ${which} of ${m ? `media "${m}"` : 'the recording'}`
        notes.push(
          rests
            ? `${what} with its camera at rest: clicks, freezes and speed spans over those seconds play again, zooms, tilts and cam moves do not`
            : restedBefore.length
              ? `${what}, which ${restedBefore.join(' and ')} played with the camera at rest: clicks, freezes and speed spans over those seconds play in every occurrence, zooms, tilts and cam moves only in segments[${index[p]}]`
              : `${what}: zooms, tilts, clicks, freezes and speed spans over those seconds play in every occurrence`,
        )
      }
    }
    // A clip may keep the camera at rest through its pass, and a camera
    // span that plays only in such passes moves nothing.
    const segList = entries(doc.segments)
    segList.forEach((seg, i) => {
      if (seg.camera !== undefined && seg.camera !== 'rest')
        problems.push(
          `segments[${i}].camera must be "rest" (the camera rests through this clip's pass); absent = the camera plays here`,
        )
    })
    if (segList.some((s) => s.camera === 'rest')) {
      const rated = ratedSegments(doc as unknown as ProjectDoc)
      for (const [label, list] of [
        ['zoom', zoom],
        ['tilt', entries(doc.tilt)],
        ['camMotion', entries(doc.camMotion)],
      ] as const) {
        for (const s of list) {
          if (!isNum(s.in) || !isNum(s.out)) continue
          const media = typeof s.media === 'string' ? s.media : undefined
          if (
            spanOutputExtents(rated, s.in, s.out, media).length &&
            !cameraSpanExtents(rated, s.in, s.out, media).length
          )
            warnings.push(
              `${spanName(label, s)}: it plays only in segments whose camera rests (segments[].camera: "rest"), so it never moves the camera`,
            )
        }
      }
    }
    // A clip's transitions: the vocabulary a footage clip accepts, never
    // longer than half the shorter clip at its boundary (the clip must be
    // seen still before it moves), and the outer edges are the card's.
    const segs = Array.isArray(doc.segments)
      ? (doc.segments as Record<string, unknown>[]).filter(isObj)
      : []
    segs.forEach((seg, i) => {
      lintAnim(
        `segments[${i}]`,
        seg.anim,
        {
          enter: SEGMENT_ENTER_KINDS,
          exit: SEGMENT_EXIT_KINDS,
          idle: null,
          words: false,
        },
        problems,
      )
    })
    if (segs.length && segs.every((s) => isNum(s.in) && isNum(s.out))) {
      const anims = segs.map(
        (s) => s.anim as ProjectDoc['segments'][number]['anim'],
      )
      if (enterOf(anims[0]) && enterOf(anims[0])!.kind !== 'none')
        warnings.push(
          'segments[0].anim.enter is ignored: the first clip arrives with the card (frame.anim.enter)',
        )
      const last = segs.length - 1
      if (
        last > 0 &&
        exitOf(anims[last]) &&
        exitOf(anims[last])!.kind !== 'none'
      )
        warnings.push(
          `segments[${last}].anim.exit is ignored: the last clip leaves with the card (frame.anim.exit)`,
        )
      let extents: { start: number; end: number }[] = []
      try {
        extents = segmentOutputExtents(doc as unknown as ProjectDoc)
      } catch {
        extents = []
      }
      for (
        let i = 0;
        i + 1 < segs.length && extents.length === segs.length;
        i++
      ) {
        const cap =
          Math.min(
            extents[i].end - extents[i].start,
            extents[i + 1].end - extents[i + 1].start,
          ) / 2
        const exitS = transitionSeconds(exitOf(anims[i]))
        const enterS = transitionSeconds(enterOf(anims[i + 1]))
        if (exitS > cap + EPS)
          problems.push(
            `segments[${i}].anim.exit: ${exitS}s is longer than half the shorter clip at that boundary (${cap.toFixed(2)}s); the clip must be seen still before it moves`,
          )
        if (enterS > cap + EPS)
          problems.push(
            `segments[${i + 1}].anim.enter: ${enterS}s is longer than half the shorter clip at that boundary (${cap.toFixed(2)}s); the clip must be seen still before it moves`,
          )
      }
    }
  }

  // --- speed spans ---
  const speed = entries(doc.speed)
  checkByMedia(speed, 'speed')
  for (const s of speed) {
    if (
      !isNum(s.rate) ||
      s.rate < SPEED_RATE_MIN - EPS ||
      s.rate > SPEED_RATE_MAX + EPS
    ) {
      problems.push(
        `${spanName('speed', s)}: rate=${String(s.rate)} out of range (${SPEED_RATE_MIN}..${SPEED_RATE_MAX})`,
      )
    }
  }

  if (recording) {
    // --- tilt spans (card pose regions — DEGREES, footage-anchored) ---
    if (doc.tilt !== undefined && !Array.isArray(doc.tilt)) {
      problems.push('tilt must be an array of spans')
    }
    const tilt = entries(doc.tilt)
    checkByMedia(tilt, 'tilt')
    const dramatic: string[] = []
    for (const t of tilt) {
      const name = spanName('tilt', t)
      for (const ax of ['rx', 'ry'] as const) {
        const v = t[ax]
        if (!isNum(v) || v < -TILT_DEG_MAX || v > TILT_DEG_MAX) {
          problems.push(
            `${name}: ${ax}=${String(v)} — pose angles are DEGREES in -${TILT_DEG_MAX}..${TILT_DEG_MAX} (not radians, not fractions)`,
          )
        }
      }
      checkTransition(t, name, problems)
      if (isNum(t.rx) && isNum(t.ry) && Math.abs(t.rx) + Math.abs(t.ry) > 25) {
        dramatic.push(
          `${name} ${(Math.abs(t.rx) + Math.abs(t.ry)).toFixed(0)}°`,
        )
      }
      if (
        t.source !== undefined &&
        t.source !== 'manual' &&
        t.source !== 'auto'
      ) {
        problems.push(`${name}: source must be 'manual' or 'auto'`)
      }
      if (
        isNum(t.in) &&
        isNum(t.out) &&
        t.out - t.in > 0 &&
        t.out - t.in < TILT_SPAN_MIN
      ) {
        warnings.push(
          `${name}: span ${(t.out - t.in).toFixed(2)}s is under the ${TILT_SPAN_MIN}s minimum the studio enforces (a pose needs ~0.9s ramps to settle)`,
        )
      }
    }
    // Said ONCE: a strong lean is usually a choice made for the whole piece,
    // and a line per span teaches the reader to skim the list.
    if (dramatic.length) {
      warnings.push(
        `tilt: ${dramatic.length === 1 ? 'a span leans' : `${dramatic.length} spans lean`} past 25° combined (${dramatic.join(', ')}) and read${dramatic.length === 1 ? 's' : ''} dramatic — the premium band is ±5..18° per axis; keep it if the piece means it`,
      )
    }
    // A retired camera style name still reads (its live style plus the tilt
    // intensity the name carried); say so rather than refuse an old take.
    if (
      typeof doc.zoomStyle === 'string' &&
      doc.zoomStyle in RETIRED_ZOOM_STYLES
    ) {
      const r = RETIRED_ZOOM_STYLES[doc.zoomStyle]
      warnings.push(
        `zoomStyle "${doc.zoomStyle}" is retired: it reads as "${r.style}" with tiltStyle "${r.tilt}" (write those instead)`,
      )
    }
    if (
      doc.tiltStyle !== undefined &&
      !['off', 'subtle', 'medium', 'strong'].includes(doc.tiltStyle as string)
    ) {
      problems.push(
        `tiltStyle must be "off" | "subtle" | "medium" | "strong" (got ${String(doc.tiltStyle)})`,
      )
    }

    if (doc.motionBlur !== undefined) {
      const mb = doc.motionBlur
      if (typeof mb !== 'number' || !Number.isFinite(mb) || mb < 0) {
        problems.push(
          `motionBlur must be a shutter in seconds, 0 or more (got ${String(mb)}); write ${MOTION_BLUR_SHUTTER.toFixed(6)} to switch it on`,
        )
      } else if (mb > MOTION_BLUR_MAX_SHUTTER + 1e-9) {
        warnings.push(
          `motionBlur ${mb} is past the longest shutter painted (${MOTION_BLUR_MAX_SHUTTER.toFixed(4)} s) and is drawn at that; ${MOTION_BLUR_SHUTTER.toFixed(6)} is the product's`,
        )
      }
    }

    // --- rejected proposals ("not this one": a deleted auto span, kept) ---
    if (doc.rejected !== undefined && !Array.isArray(doc.rejected)) {
      problems.push('rejected must be an array of {id, lane, in, out}')
    }
    for (const r of entries(doc.rejected)) {
      const name = spanName('rejected', r)
      if (!['zoom', 'tilt', 'speed'].includes(r.lane as string)) {
        problems.push(
          `${name}: lane must be "zoom" | "tilt" | "speed" (got ${String(r.lane)})`,
        )
      }
      // A rejection is of ONE input's proposal: its seconds are that
      // input's footage, so its length is the one that bounds it. Held to
      // the first input's, a proposal late in a longer take could not be
      // rejected, and every re-plan proposed it again.
      const rm = typeof r.media === 'string' ? r.media : ''
      const own = rm ? (mediaLen.get(rm) ?? duration) : duration
      if (rm && !mediaLen.has(rm)) {
        problems.push(`${name}: media "${rm}" is not one of media[].id`)
      } else if (!isNum(r.in) || !isNum(r.out) || r.out <= r.in) {
        problems.push(`${name}: needs SOURCE seconds in < out`)
      } else if (r.in >= own) {
        problems.push(
          `${name}: starts at ${r.in}s, past the footage (${own.toFixed(2)}s) — nothing to reject there`,
        )
      }
    }

    // --- cam pose spans (MO: animated cam layouts — fractions, footage-anchored) ---
    if (doc.camMotion !== undefined && !Array.isArray(doc.camMotion)) {
      problems.push('camMotion must be an array of spans')
    }
    const camMotion = entries(doc.camMotion)
    checkByMedia(camMotion, 'camMotion')
    if (camMotion.length && typeof source.camKey !== 'string') {
      warnings.push(
        'camMotion has spans but the take has no cam track (source.camKey) — nothing renders them',
      )
    }
    for (const m of camMotion) {
      const name = spanName('camMotion', m)
      for (const axis of ['x', 'y'] as const) {
        const v = m[axis]
        if (v !== undefined && (!isNum(v) || v < 0 || v > 1)) {
          problems.push(
            `${name}: ${axis}=${String(v)} — the bubble center is FRACTIONS of the frame [0..1] (the zoom cx/cy convention), not pixels`,
          )
        }
      }
      if (
        m.size !== undefined &&
        (!isNum(m.size) ||
          m.size < CAM_SIZE_MIN - EPS ||
          m.size > CAM_SIZE_MAX + EPS)
      ) {
        problems.push(
          `${name}: size=${String(m.size)} must be a fraction of the frame height in ${CAM_SIZE_MIN}..${CAM_SIZE_MAX}`,
        )
      }
      checkTransition(m, name, problems)
      if (m.x === undefined && m.y === undefined && m.size === undefined) {
        warnings.push(
          `${name}: no pose fields (x/y/size) — the span inherits the rest pose and changes nothing`,
        )
      }
      if (
        m.source !== undefined &&
        m.source !== 'manual' &&
        m.source !== 'auto'
      ) {
        problems.push(`${name}: source must be 'manual' or 'auto'`)
      }
      if (
        isNum(m.in) &&
        isNum(m.out) &&
        m.out - m.in > 0 &&
        m.out - m.in < CAM_SPAN_MIN
      ) {
        warnings.push(
          `${name}: span ${(m.out - m.in).toFixed(2)}s is under the ${CAM_SPAN_MIN}s minimum the studio enforces (a move needs its ~0.65s ramp to settle)`,
        )
      }
    }
  }

  // --- audio clips (OUTPUT-anchored) ---
  for (const a of entries(doc.audio)) {
    const name = `audio ${typeof a.id === 'string' ? a.id : `@${String(a.start)}`}`
    if (!isNum(a.start) || a.start < -EPS)
      problems.push(`${name}: start must be ≥ 0 (OUTPUT seconds)`)
    if (!isNum(a.in) || !isNum(a.out) || a.out - a.in <= 0) {
      problems.push(
        `${name}: in/out must be a positive span within the source file`,
      )
    }
    // `duration` is the FILE's length, not the clip's. A clip plays by its
    // in and out alone, so a document that lacks it renders and plays, and
    // only an editor finds out: its trim stops at this number and its wave
    // is a share of it. So the lint is where it is said.
    if (!isNum(a.duration) || a.duration <= 0) {
      const lowered = a.len !== undefined || a.env !== undefined
      problems.push(
        `${name}: duration must be the full length of the clip's file in seconds (got ${String(a.duration)}); the clip plays without it, and an editor works its trim and its wave out from it${lowered ? '. `len` and `env` belong to the compiled player, never to the document: delete them' : ''}`,
      )
    } else if (isNum(a.out) && a.out > a.duration + AUDIO_FILE_SLACK) {
      problems.push(
        `${name}: out=${a.out}s is past the end of its file (duration ${a.duration}s); duration is the full length of the file the clip reads, not the length of the clip`,
      )
    }
    if (a.gain !== undefined && (!isNum(a.gain) || a.gain < 0 || a.gain > 1)) {
      problems.push(
        `${name}: gain must be 0..1 (to lift a quiet file, give it a loudness target: normalize, in LUFS)`,
      )
    }
    if (
      a.kind !== undefined &&
      !(AUDIO_KINDS as readonly unknown[]).includes(a.kind)
    ) {
      problems.push(
        `${name}: kind must be one of ${AUDIO_KINDS.map((k) => `"${k}"`).join(', ')} (got ${JSON.stringify(a.kind)}), or absent to let the clip's file say what it is`,
      )
    }
    lintLoudness(a, name, problems, warnings)
  }

  if (recording) {
    // --- background media (frame.backgroundMedia) ---
    const frame = isObj(doc.frame) ? doc.frame : undefined
    // --- the browser bar's address (frame.browserBar.url / host) ---
    // The pill follows the page only while url is the address the take
    // opened with, and host renames that page's site: a host beside a
    // typed url is a field that does nothing, which is said.
    const bbar = frame && isObj(frame.browserBar) ? frame.browserBar : undefined
    if (bbar && bbar.host !== undefined) {
      if (typeof bbar.host !== 'string') {
        problems.push(
          `frame.browserBar.host must be a string, the host the address pill names (got ${JSON.stringify(bbar.host)})`,
        )
      } else if (bbar.host.trim()) {
        const seed = pageDisplayUrl(
          typeof meta.pageUrl === 'string' ? meta.pageUrl : undefined,
        )
        if (!seed)
          warnings.push(
            'frame.browserBar.host does nothing: the recording names no page (source.meta.pageUrl), so there is no address to follow. Type the address as frame.browserBar.url',
          )
        else if (typeof bbar.url === 'string' && bbar.url !== seed)
          warnings.push(
            `frame.browserBar.host does nothing while frame.browserBar.url is typed over ("${bbar.url}"): the pill says that for the whole take. Set url back to "${seed}" and the pill follows the page under the host`,
          )
      }
    }
    const bgm =
      frame && isObj(frame.backgroundMedia) ? frame.backgroundMedia : undefined
    if (bgm) {
      if (bgm.kind !== 'video' && bgm.kind !== 'image') {
        problems.push(
          `frame.backgroundMedia.kind must be "video" or "image" (got ${String(bgm.kind)})`,
        )
      }
      if (typeof bgm.key !== 'string' || bgm.key.length === 0) {
        problems.push(
          'frame.backgroundMedia.key must be a non-empty URL or take-dir file (e.g. "/bg.webm")',
        )
      }
      if (
        bgm.dim !== undefined &&
        (!isNum(bgm.dim) || bgm.dim < 0 || bgm.dim > 1)
      ) {
        problems.push(
          `frame.backgroundMedia.dim must be 0..1 (got ${String(bgm.dim)})`,
        )
      }
      if (bgm.kind === 'video') {
        if (bgm.duration === undefined) {
          // A video background with no duration can't compute its modulo loop —
          // it would freeze on the first frame.
          warnings.push(
            'frame.backgroundMedia: a video background has no `duration` — the loop needs it (bgT = t % duration), else it freezes',
          )
        } else if (!isNum(bgm.duration) || bgm.duration <= 0) {
          problems.push(
            `frame.backgroundMedia.duration must be > 0 for a video background (got ${String(bgm.duration)})`,
          )
        }
      }
    }

    // --- frame depth dials (V2) ---
    if (frame) {
      for (const k of ['parallax'] as const) {
        const v = frame[k]
        if (v !== undefined && (!isNum(v) || v < 0 || v > 1)) {
          problems.push(`frame.${k} must be 0..1 (got ${String(v)})`)
        }
      }
      const cam = frame.camera
      if (cam !== undefined && cam !== 'card' && cam !== 'stage') {
        problems.push(
          `frame.camera must be "card" or "stage" (got ${String(cam)}); absent = card, the clamped magnifier every older take was cut with`,
        )
      }
    }

    // --- cover fit: fit is a closed pair, focus normalized fractions ---
    if (frame) {
      const fit = frame.fit
      if (fit !== undefined && fit !== 'contain' && fit !== 'cover') {
        problems.push(
          `frame.fit must be "contain" or "cover" (got ${String(fit)})`,
        )
      }
      const focus = frame.focus
      if (focus !== undefined) {
        if (!isObj(focus)) {
          problems.push('frame.focus must be { cx, cy } in 0..1')
        } else {
          for (const k of ['cx', 'cy'] as const) {
            const v = focus[k]
            if (v !== undefined && (!isNum(v) || v < 0 || v > 1)) {
              problems.push(
                `frame.focus.${k} must be a normalized video fraction 0..1 (got ${String(v)}) — the zoom cx/cy convention, never pixels`,
              )
            }
          }
        }
        if (fit !== 'cover') {
          warnings.push(
            'frame.focus only acts under frame.fit: "cover" (contain ignores it)',
          )
        }
      }
    }

    // --- the card stroke: a switch (alpha) with a width and a colour ---
    // ON_FRAME falls back to the 1.5px white hairline for a width it cannot
    // use, so an out-of-range number would render as the default and read as
    // "the field was ignored". Say so here instead.
    if (frame) {
      const bw = frame.borderWidth
      if (bw !== undefined && (!isNum(bw) || bw <= 0 || bw > 24)) {
        problems.push(
          `frame.borderWidth must be 0..24 design px (got ${String(bw)}); absent = the 1.5px hairline`,
        )
      }
      const bc = frame.borderColor
      if (bc !== undefined && (typeof bc !== 'string' || !bc.trim())) {
        problems.push(
          `frame.borderColor must be a CSS colour string (got ${String(bc)}); absent = #ffffff`,
        )
      }
      if ((bw !== undefined || bc !== undefined) && !frame.border) {
        problems.push(
          'frame.borderWidth/borderColor are set but frame.border is 0 — border is the switch AND the alpha, so nothing is drawn',
        )
      }
      // The border grows OUTWARD from the card's edge, into the padding ring,
      // and the frame crops whatever reaches past its own edge — so a border
      // wider than the padding renders cropped flat where the card meets the
      // frame (at padding 0, not at all on that axis). The doc still renders,
      // so this is honesty, not breakage.
      // --- the second shadow layer and its colour ---
      const sc = frame.shadowContact
      if (sc !== undefined && (!isNum(sc) || sc < 0 || sc > 1)) {
        problems.push(
          `frame.shadowContact must be 0..1 (got ${String(sc)}); absent = no contact layer`,
        )
      }
      const shs = frame.shadowSide
      if (shs !== undefined && (!isNum(shs) || shs < -1 || shs > 1)) {
        problems.push(
          `frame.shadowSide must be -1..1 (got ${String(shs)}): the share of the shadow's drop thrown sideways, right when positive; absent = straight down`,
        )
      }
      const shc = frame.shadowColor
      if (shc !== undefined && !/^#[0-9a-fA-F]{6}$/.test(String(shc))) {
        problems.push(
          `frame.shadowColor must be a #rrggbb hex (got ${String(shc)}); absent = black`,
        )
      }
      // --- the entrance and the crop that follows the camera ---
      const ent = frame.entrance
      if (ent !== undefined) {
        warnings.push(
          'frame.entrance is a legacy spelling; write frame.anim.enter',
        )
        const kinds = ['tilt-in', 'pull-out', 'rise', 'none']
        if (
          typeof ent !== 'object' ||
          ent === null ||
          !kinds.includes(String((ent as { kind?: unknown }).kind))
        ) {
          problems.push(
            `frame.entrance.kind must be one of ${kinds.join(' | ')} (got ${JSON.stringify(ent)})`,
          )
        } else {
          const secs = (ent as { seconds?: unknown }).seconds
          if (secs !== undefined && (!isNum(secs) || secs < 0.2 || secs > 3)) {
            problems.push(
              `frame.entrance.seconds must be 0.2..3 (got ${String(secs)}); absent = 1.2`,
            )
          }
        }
      }
      lintAnim(
        'frame',
        frame.anim,
        {
          enter: CARD_ENTER_KINDS,
          exit: CARD_EXIT_KINDS,
          idle: null,
          words: false,
          card: true,
        },
        problems,
      )
      if (frame.focusFollow !== undefined && frame.focusFollow !== 'camera') {
        problems.push(
          `frame.focusFollow must be "camera" (got ${String(frame.focusFollow)}); it reads under fit: cover only`,
        )
      }
      // --- per-side placement: fractions, a negative side bleeds ---
      const ins = frame.inset
      if (ins !== undefined) {
        if (typeof ins !== 'object' || ins === null || Array.isArray(ins)) {
          problems.push(
            'frame.inset must be an object of {top, right, bottom, left} fractions',
          )
        } else {
          const sides = ins as Record<string, unknown>
          for (const side of ['top', 'right', 'bottom', 'left']) {
            const v = sides[side]
            if (v !== undefined && (!isNum(v) || v < -2 || v > 0.9)) {
              problems.push(
                `frame.inset.${side} must be a fraction of the frame in -2..0.9 (got ${String(v)}); negative bleeds the card past the edge`,
              )
            }
          }
          const l = isNum(sides.left) ? sides.left : 0
          const r = isNum(sides.right) ? sides.right : 0
          const t = isNum(sides.top) ? sides.top : 0
          const b = isNum(sides.bottom) ? sides.bottom : 0
          if (l + r >= 1 || t + b >= 1) {
            problems.push(
              `frame.inset leaves no room for the card (left+right ${l + r}, top+bottom ${t + b}; each pair must stay under 1)`,
            )
          }
        }
      }
      const ebw = isNum(bw) && bw > 0 && bw <= 24 ? bw : 1.5
      const pad = isNum(frame.padding) ? frame.padding : 0
      if (frame.border && ebw > pad && ins === undefined) {
        warnings.push(
          `frame.borderWidth (${ebw}) is wider than frame.padding (${pad}) — the border grows outward from the card, so the frame edge crops it; raise the padding to at least the width to show the whole stroke`,
        )
      }
    }
    if (
      bgm &&
      bgm.blur !== undefined &&
      (!isNum(bgm.blur) || bgm.blur < 0 || bgm.blur > 100)
    ) {
      problems.push(
        `frame.backgroundMedia.blur must be 0..100 design px (got ${String(bgm.blur)})`,
      )
    }

    // --- removed fields (decided 2026-08-03) ---
    // The card's static pose and its V2 effects are gone: a lean is a tilt SPAN
    // on the timeline, nothing else poses the card. Say so instead of ignoring
    // the field, or a doc written against the old schema renders silently
    // without what it asked for.
    if (doc.card !== undefined) {
      problems.push(
        'card was removed — lean the card with tilt spans (doc.tilt); entrance/exit/float/effect are gone',
      )
    }
    if (frame && frame.vignette !== undefined) {
      problems.push('frame.vignette was removed')
    }
  }

  // --- overlays (compositor v2 V1: text clips, OUTPUT-anchored) ---
  const overlays = Array.isArray(doc.overlays) ? doc.overlays : undefined
  if (doc.overlays !== undefined && !overlays) {
    problems.push('overlays must be an array of clips')
  }
  const TRANSITIONS = ['none', 'fade', 'rise']
  const PRESETS = ['title', 'caption', 'label']
  // Where the FOOTAGE ends in output seconds, freezes included (a freeze is a
  // rated piece). A recording's output runs to the end of its last visual
  // clip, on purpose, so words can play after the footage; the same rule means
  // a layer left behind by a trim silently LENGTHENS the render, and the clip
  // ends on bare backdrop with a note floating on nothing. Never a problem
  // (that would refuse every legacy end card); always said.
  let footageEnd: number | null = null
  if (recording && Array.isArray(doc.segments)) {
    try {
      footageEnd = ratedSegments(doc as unknown as ProjectDoc).reduce(
        (a, s) => a + (s.out - s.in) / (s.rate ?? 1),
        0,
      )
    } catch {
      footageEnd = null
    }
  }
  // The rated pieces an anchored layer's step is mapped through, once.
  let anchorPieces: ReturnType<typeof ratedSegments> | null = null
  if (recording) {
    try {
      anchorPieces = ratedSegments(doc as unknown as ProjectDoc)
    } catch {
      anchorPieces = null
    }
  }
  // Captions as they play (an anchor resolved), for the overlap check.
  const captionTimes: { name: string; start: number; end: number }[] = []
  for (let i = 0; i < (overlays?.length ?? 0); i++) {
    const o = overlays![i]
    const name = `overlays[${i}]`
    if (!isObj(o)) {
      problems.push(`${name} must be an object`)
      continue
    }
    const playsAt = checkOverlayAnchor(
      o,
      name,
      docIn,
      recording,
      anchorPieces,
      problems,
      warnings,
      notes,
    )
    if (
      o.kind === 'text' &&
      o.preset === 'caption' &&
      o.pin === undefined &&
      isNum(playsAt) &&
      isNum(o.duration) &&
      o.duration > 0
    ) {
      const label = typeof o.id === 'string' ? `${name} (${o.id})` : name
      captionTimes.push({
        name: label,
        start: playsAt,
        end: playsAt + o.duration,
      })
    }
    // A caption is on screen long enough to be read: the one rule the
    // planners land captions by and the studio's check reads them against.
    if (
      o.kind === 'text' &&
      o.preset === 'caption' &&
      isNum(playsAt) &&
      isNum(o.duration) &&
      o.duration > 0 &&
      (typeof o.text === 'string' || Array.isArray(o.text))
    ) {
      const words = plainText(o.text as RichText)
      const count = wordCount(words)
      const shown =
        footageEnd !== null && footageEnd > playsAt
          ? Math.min(playsAt + o.duration, footageEnd) - playsAt
          : o.duration
      const need = textReadingSeconds(words)
      if (count > 0 && shown + 0.05 < need) {
        const flat = words.replace(/\s+/g, ' ').trim()
        warnings.push(
          `${name}${typeof o.id === 'string' ? ` (${o.id})` : ''}: “${flat.length > 36 ? `${flat.slice(0, 35)}…` : flat}” is on screen ${shown.toFixed(2)}s and its ${count} ${count === 1 ? 'word needs' : 'words need'} ${need.toFixed(2)}s to be read (about three words a second, never under 2 s); give it the time (its duration, or an earlier start: a negative anchor.offset) or use fewer words`,
        )
      }
    }
    if (
      o.kind !== 'text' &&
      o.kind !== 'image' &&
      o.kind !== 'video' &&
      o.kind !== 'html'
    ) {
      problems.push(
        `${name}.kind must be "text" | "image" | "video" | "html" (got ${String(o.kind)})`,
      )
    }
    // An anchored layer is placed by its step; its start, when it has one,
    // is only the fallback (checkOverlayAnchor refuses one that resolves
    // nowhere and has none).
    if (o.anchor === undefined || o.start !== undefined) {
      if (!isNum(o.start) || o.start < 0)
        problems.push(`${name}.start must be ≥ 0 (OUTPUT seconds)`)
    }
    if (!isNum(o.duration) || o.duration <= 0) {
      problems.push(`${name}.duration must be > 0 (seconds)`)
    }
    if (
      footageEnd !== null &&
      footageEnd > 0 &&
      isNum(playsAt) &&
      isNum(o.duration)
    ) {
      const over = playsAt + o.duration - footageEnd
      // A card that LEAVES when its footage ends is an ending on the ground,
      // made on purpose: a layer past the footage is that ending's words.
      const frameAnim =
        isObj(docIn) && isObj(docIn.frame) && isObj(docIn.frame.anim)
          ? docIn.frame.anim
          : null
      const exit = frameAnim
        ? isObj(frameAnim.exit)
          ? frameAnim.exit.kind
          : frameAnim.exit
        : undefined
      const cardLeaves = exit !== undefined && exit !== 'none'
      if (over > 0.05 && !cardLeaves) {
        warnings.push(
          playsAt >= footageEnd
            ? `${name} starts at ${playsAt.toFixed(2)}s, after the footage ends (${footageEnd.toFixed(2)}s): it plays over the card's held last frame and lengthens the output by ${over.toFixed(2)}s. A trim moves the footage, never an OUTPUT-anchored layer: re-place it (vos callout with the same --id), put a freeze under it, or, for a closing card on the ground, let the card leave (frame.anim.exit: 'fade')`
            : `${name} ends ${over.toFixed(2)}s after the footage (${footageEnd.toFixed(2)}s): the card holds its last frame under it. Shorten it, put a freeze under it, or, for a closing card on the ground, let the card leave (frame.anim.exit: 'fade')`,
        )
      }
    }
    checkPin(o, name, docIn, recording, problems, warnings)
    if (o.kind === 'text') {
      // The words: a string, or runs (a piece of text and how it departs
      // from the layer's style). An unknown run field is an ERROR that
      // names it: a typo there paints nothing and says nothing.
      if (Array.isArray(o.text)) {
        const HINTS: Record<string, string> = {
          bold: 'weight: 700',
          fontWeight: 'weight',
          strikethrough: 'strike: true',
          background: 'highlight',
          colour: 'color',
        }
        o.text.forEach((run: unknown, ri: number) => {
          const at = `${name}.text[${ri}]`
          if (!run || typeof run !== 'object' || Array.isArray(run)) {
            problems.push(
              `${at} must be a run: { text, weight?, italic?, color?, underline?, strike?, highlight? }`,
            )
            return
          }
          const r = run as Record<string, unknown>
          if (typeof r.text !== 'string')
            problems.push(`${at}.text must be a string`)
          else if (!r.text)
            warnings.push(`${at} has no text and paints nothing; drop it`)
          for (const k of Object.keys(r)) {
            if (
              k === 'text' ||
              (RUN_STYLE_KEYS as readonly string[]).includes(k)
            )
              continue
            problems.push(
              `${at}.${k} is not a run field (${RUN_STYLE_KEYS.join(', ')})${HINTS[k] ? `: write ${HINTS[k]}` : ''}`,
            )
          }
          if (
            r.weight !== undefined &&
            (!isNum(r.weight) || r.weight < 100 || r.weight > 900)
          )
            problems.push(`${at}.weight must be 100..900`)
          for (const k of ['italic', 'underline', 'strike'] as const) {
            if (r[k] !== undefined && typeof r[k] !== 'boolean')
              problems.push(`${at}.${k} must be true or false`)
          }
          for (const k of ['color', 'highlight'] as const) {
            if (r[k] !== undefined && typeof r[k] !== 'string')
              problems.push(
                isObj(r[k]) && '$data' in r[k]
                  ? `${at}.${k} must be a CSS colour: a layer has no data to read, { "$data" } binds a program's own text element`
                  : `${at}.${k} must be a CSS colour`,
              )
          }
          // A weight the family cannot offer paints as the layer's own.
          if (isNum(r.weight) && r.weight >= 100 && r.weight <= 900) {
            const layer = o as unknown as TextOverlayClip
            const own = resolveOverlayStyle({ ...layer, text: '' }).weight
            if (r.weight !== own && snapRunWeight(layer, r.weight) === own)
              warnings.push(
                `${at}.weight ${r.weight} paints no differently: the layer's family hosts no weight nearer to it than the layer's own ${own}`,
              )
          }
        })
      } else if (typeof o.text !== 'string') {
        problems.push(
          `${name}.text must be a string, or a list of runs ([{ text, weight?, italic?, color?, underline?, strike?, highlight? }])`,
        )
      }
      if (typeof o.preset === 'string' && !PRESETS.includes(o.preset)) {
        warnings.push(
          `${name}.preset "${String(o.preset)}" is not a known preset (${PRESETS.join('|')}) — falls back to "title"`,
        )
      }
      // `emphasis` and its *markers* are RETIRED. A layer that still carries
      // the field is read into runs on its way to a render, so it paints as
      // it did; say what to write instead, in full. Without the field,
      // asterisks are text as typed, and a pair of them is usually someone
      // reaching for bold.
      if (o.emphasis !== undefined && typeof o.text === 'string') {
        const runs = migrateTextClip(o as unknown as TextOverlayClip).text
        warnings.push(
          `${name}.emphasis is retired (styled words are runs now, with no markers in the text). It is still read, but write it as: "text": ${JSON.stringify(runs)} and drop "emphasis"`,
        )
      } else if (typeof o.text === 'string' && marksEmphasis(o.text)) {
        const runs = migrateTextClip({
          ...(o as unknown as TextOverlayClip),
          emphasis: {},
        } as unknown as TextOverlayClip).text
        warnings.push(
          `${name}.text has words between asterisks, which show as typed. To set them bold write runs: "text": ${JSON.stringify(runs)}`,
        )
      }
      if (
        o.size !== undefined &&
        (!isNum(o.size) || o.size < 12 || o.size > 200)
      ) {
        problems.push(`${name}.size must be design px in 12..200`)
      }
      if (o.family !== undefined) {
        if (typeof o.family !== 'string' || o.family.length === 0) {
          problems.push(`${name}.family must be a font family name`)
        } else if (!findFontFamily(o.family)) {
          warnings.push(
            `${name}.family "${String(o.family)}" is not in the hosted catalog (GET https://vos.so/api/fonts) — the render fleet falls back to the preset font`,
          )
        }
      }
      if (
        o.weight !== undefined &&
        (!isNum(o.weight) || o.weight < 100 || o.weight > 900)
      ) {
        problems.push(`${name}.weight must be a CSS weight in 100..900`)
      }
      if (
        o.align !== undefined &&
        !['left', 'center', 'right'].includes(o.align as string)
      ) {
        problems.push(`${name}.align must be left|center|right`)
      }
      if (
        o.letterSpacing !== undefined &&
        (!isNum(o.letterSpacing) ||
          o.letterSpacing < -10 ||
          o.letterSpacing > 60)
      ) {
        problems.push(`${name}.letterSpacing must be design px in -10..60`)
      }
      if (
        o.lineHeight !== undefined &&
        (!isNum(o.lineHeight) || o.lineHeight < 0.8 || o.lineHeight > 3)
      ) {
        problems.push(`${name}.lineHeight must be a multiplier in 0.8..3`)
      }
      if (o.stroke !== undefined) {
        const rawStroke: unknown = o.stroke
        if (
          typeof rawStroke !== 'object' ||
          rawStroke === null ||
          Array.isArray(rawStroke)
        ) {
          problems.push(`${name}.stroke must be an object { color, width }`)
        } else {
          const sk = rawStroke as Record<string, unknown>
          if (typeof sk.color !== 'string' || sk.color.length === 0) {
            problems.push(`${name}.stroke.color must be a CSS color string`)
          }
          if (!isNum(sk.width) || sk.width < 0.5 || sk.width > 40) {
            problems.push(`${name}.stroke.width must be design px in 0.5..40`)
          }
        }
      }
      if (o.box !== undefined) {
        const raw: unknown = o.box
        if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
          problems.push(`${name}.box must be an object { color, … }`)
        } else {
          const bx = raw as Record<string, unknown>
          if (typeof bx.color !== 'string' || bx.color.length === 0) {
            problems.push(`${name}.box.color must be a CSS color string`)
          }
          if (
            bx.opacity !== undefined &&
            (!isNum(bx.opacity) || bx.opacity < 0 || bx.opacity > 1)
          ) {
            problems.push(`${name}.box.opacity must be in 0..1`)
          }
          for (const k of ['paddingX', 'paddingY', 'radius'] as const) {
            const v = bx[k]
            if (v !== undefined && (!isNum(v) || v < 0 || v > 4)) {
              problems.push(
                `${name}.box.${k} must be EMs of the font size in 0..4`,
              )
            }
          }
        }
      }
      if (
        o.maxWidth !== undefined &&
        (!isNum(o.maxWidth) || o.maxWidth < 0.1 || o.maxWidth > 1)
      ) {
        problems.push(
          `${name}.maxWidth must be a FRACTION of the frame width in 0.1..1 (wrap budget; absent = no wrapping)`,
        )
      }
      // TX6 entrance animation: fx owns the entrance when present (`enter`
      // is ignored); exit stays clip-level. Pure f(t) — segmentation and
      // timing are baked at lowering.
      if (o.fx !== undefined) {
        if (!isObj(o.fx)) {
          problems.push(
            `${name}.fx must be { fx, unit?, direction?, stagger?, duration? }`,
          )
        } else {
          const fx = o.fx
          const FX_KINDS = ['fade', 'rise', 'pop', 'blur', 'typewriter']
          const FX_UNITS = ['block', 'line', 'word', 'char']
          const FX_DIRS = ['forward', 'reverse', 'center']
          if (typeof fx.fx !== 'string' || !FX_KINDS.includes(fx.fx)) {
            problems.push(
              `${name}.fx.fx must be ${FX_KINDS.join('|')} (got ${String(fx.fx)})`,
            )
          }
          if (
            fx.unit !== undefined &&
            (typeof fx.unit !== 'string' || !FX_UNITS.includes(fx.unit))
          ) {
            problems.push(`${name}.fx.unit must be ${FX_UNITS.join('|')}`)
          }
          if (
            fx.direction !== undefined &&
            (typeof fx.direction !== 'string' ||
              !FX_DIRS.includes(fx.direction))
          ) {
            problems.push(`${name}.fx.direction must be ${FX_DIRS.join('|')}`)
          }
          if (
            fx.stagger !== undefined &&
            (!isNum(fx.stagger) || fx.stagger < 0 || fx.stagger > 2)
          ) {
            problems.push(
              `${name}.fx.stagger must be seconds between unit starts in 0..2`,
            )
          }
          if (
            fx.duration !== undefined &&
            (!isNum(fx.duration) || fx.duration < 0.05 || fx.duration > 2)
          ) {
            problems.push(`${name}.fx.duration must be seconds in 0.05..2`)
          }
          if (
            fx.fx === 'typewriter' &&
            (fx.unit === undefined || fx.unit === 'block')
          ) {
            warnings.push(
              `${name}.fx: typewriter with unit "block" reveals everything at once — unit "char" or "word" is its nature`,
            )
          }
          if (o.enter !== undefined && o.enter !== 'none') {
            warnings.push(
              `${name}: fx owns the entrance — the "enter" transition is ignored while fx is set`,
            )
          }
        }
      }
    }
    if (o.kind === 'image' || o.kind === 'video') {
      if (o.fx !== undefined) {
        problems.push(`${name}.fx is text-only (media clips have enter/exit)`)
      }
      // A layer that shows a document media: the reference must name one
      // (`media:` alone is the primary), and its card carries card fields.
      if (typeof o.key === 'string' && o.key.startsWith('media:')) {
        const ref = o.key.slice('media:'.length)
        const ids = new Set(
          (Array.isArray((doc as { media?: unknown }).media)
            ? ((doc as { media: unknown[] }).media as { id?: unknown }[])
            : []
          ).map((m) => (typeof m.id === 'string' ? m.id : '')),
        )
        if (ref !== '' && !ids.has(ref))
          problems.push(
            `${name}.key names media "${ref}", which is not one of media[].id (media: alone is the primary)`,
          )
      }
      const lcf = (o as { frame?: unknown }).frame
      if (lcf !== undefined) {
        if (!isObj(lcf)) {
          problems.push(`${name}.frame must be an object (the layer's card)`)
        } else {
          const LCF = [
            'browserBar',
            'lean',
            'shadow',
            'shadowContact',
            'shadowColor',
            'cursor',
          ]
          for (const k of Object.keys(lcf))
            if (!LCF.includes(k))
              problems.push(
                `${name}.frame.${k}: not a layer card field (${LCF.join(', ')})`,
              )
          const lean = (lcf as { lean?: unknown }).lean
          if (
            lean !== undefined &&
            (!isObj(lean) ||
              !isNum((lean as { rx?: unknown }).rx) ||
              !isNum((lean as { ry?: unknown }).ry))
          )
            problems.push(`${name}.frame.lean must be { rx, ry } in degrees`)
        }
      }
      if (typeof o.key !== 'string' || o.key.length === 0) {
        problems.push(
          `${name}.key must be a non-empty media URL or take-dir file (e.g. "/logo.png")`,
        )
      }
      if (
        o.width !== undefined &&
        (!isNum(o.width) || o.width <= 0 || o.width > 1)
      ) {
        problems.push(
          `${name}.width must be a fraction of the frame width in (0..1] (got ${String(o.width)})`,
        )
      }
      if (o.radius !== undefined && (!isNum(o.radius) || o.radius < 0)) {
        problems.push(`${name}.radius must be ≥ 0 design px`)
      }
      if (
        o.opacity !== undefined &&
        (!isNum(o.opacity) || o.opacity < 0 || o.opacity > 1)
      ) {
        problems.push(`${name}.opacity must be 0..1`)
      }
    }
    if (o.kind === 'html') {
      // An HTML layer keeps its SOURCE: markup and CSS laid out in a design
      // box, rasterized in the page. The XML rules, the wall clock, the
      // faces and the media fields it refuses are the pure gate's
      // (`htmlLayerProblems`), the same words the studio panel shows.
      if (typeof o.html !== 'string') {
        problems.push(`${name}.html must be the layer's markup (a string)`)
      }
      if (o.css !== undefined && typeof o.css !== 'string') {
        problems.push(`${name}.css must be a string of CSS`)
      }
      const box = isObj(o.box) ? o.box : undefined
      if (
        !box ||
        !isNum(box.width) ||
        !isNum(box.height) ||
        box.width <= 0 ||
        box.height <= 0
      ) {
        problems.push(
          `${name}.box must be { width, height } in design px, both > 0 (the 1080p frame is 1920 wide)`,
        )
      }
      if (o.bleed !== undefined && (!isNum(o.bleed) || o.bleed < 0)) {
        problems.push(
          `${name}.bleed must be ≥ 0 design px (absent = derived from the CSS's shadows)`,
        )
      }
      if (o.fonts !== undefined) {
        if (!Array.isArray(o.fonts)) {
          problems.push(
            `${name}.fonts must be an array of { family, url, weight?, style? }`,
          )
        } else {
          o.fonts.forEach((f, fi) => {
            if (
              !isObj(f) ||
              typeof f.family !== 'string' ||
              typeof f.url !== 'string' ||
              !f.url
            ) {
              problems.push(
                `${name}.fonts[${fi}] must be { family, url, weight?, style? }: a face the catalog does not host. A hosted family needs no entry; name it in the CSS`,
              )
              return
            }
            const problem = htmlFontUrlProblem(f.url)
            if (problem) problems.push(`${name}.fonts[${fi}].url ${problem}`)
          })
        }
      }
      if (
        o.width !== undefined &&
        (!isNum(o.width) || o.width <= 0 || o.width > 1)
      ) {
        problems.push(
          `${name}.width must be a fraction of the frame width in (0..1] (got ${String(o.width)}; absent = the design size)`,
        )
      }
      if (o.live !== undefined && typeof o.live !== 'boolean') {
        problems.push(
          `${name}.live must be true or absent: a live layer is re-rasterized per frame at clip-local t (its @keyframes scrubbed, its {{t}} and {{data.…}} filled)`,
        )
      }
      if (o.data !== undefined) {
        const bad =
          !isObj(o.data) ||
          Object.values(o.data).some(
            (v) => !['string', 'number', 'boolean'].includes(typeof v),
          )
        if (bad)
          problems.push(
            `${name}.data must be a map of strings, numbers or booleans: the values a live layer's {{data.<name>}} placeholders read`,
          )
      }
      if (
        o.opacity !== undefined &&
        (!isNum(o.opacity) || o.opacity < 0 || o.opacity > 1)
      ) {
        problems.push(`${name}.opacity must be 0..1`)
      }
      if (typeof o.html === 'string') {
        for (const p of htmlLayerProblems(o as never)) {
          ;(p.level === 'problem' ? problems : warnings).push(
            `${name}: ${p.message}`,
          )
        }
      }
    }
    const tf = isObj(o.transform) ? o.transform : undefined
    if (!tf) {
      problems.push(
        `${name}.transform must be { x, y, scale, rotation } — x/y are FRACTIONS of the frame [0..1] (0.5/0.5 = center; the zoom cx/cy convention), aspect-stable`,
      )
    } else {
      if (!isNum(tf.x) || !isNum(tf.y)) {
        problems.push(
          `${name}.transform.x/y must be numbers (frame fractions [0..1])`,
        )
      } else {
        // The cx/cy pixel trap: coords are FRACTIONS, not pixels.
        if (Math.abs(tf.x) > 2 || Math.abs(tf.y) > 2) {
          problems.push(
            `${name}.transform.x/y look like PIXELS (${String(tf.x)}, ${String(tf.y)}) — they are FRACTIONS of the frame [0..1] (center = 0.5/0.5, lower-third y ≈ 0.82)`,
          )
        } else if (tf.x < -0.1 || tf.x > 1.1 || tf.y < -0.1 || tf.y > 1.1) {
          warnings.push(
            `${name}.transform.x/y (${String(tf.x)}, ${String(tf.y)}) sit outside the frame [0..1] — the clip may be partly or fully invisible`,
          )
        }
      }
      if (tf.scale !== undefined && (!isNum(tf.scale) || tf.scale <= 0)) {
        problems.push(`${name}.transform.scale must be > 0`)
      }
      if (tf.rotation !== undefined && !isNum(tf.rotation)) {
        problems.push(`${name}.transform.rotation must be degrees (number)`)
      }
    }
    for (const key of ['enter', 'exit'] as const) {
      const v = o[key]
      if (
        v !== undefined &&
        (typeof v !== 'string' || !TRANSITIONS.includes(v))
      ) {
        problems.push(`${name}.${key} must be one of ${TRANSITIONS.join('|')}`)
      }
    }
    if (o.enter !== undefined || o.exit !== undefined || o.fx !== undefined)
      warnings.push(
        `${name}: enter, exit and fx are legacy spellings; write anim.enter / anim.exit`,
      )
    lintAnim(
      name,
      o.anim,
      o.kind === 'text'
        ? {
            enter: TEXT_ENTER_KINDS,
            exit: TEXT_EXIT_KINDS,
            idle: null,
            words: true,
          }
        : {
            enter: MEDIA_ENTER_KINDS,
            exit: MEDIA_EXIT_KINDS,
            idle: null,
            words: false,
          },
      problems,
    )
    lintFrom(name, o.from, problems)
    // Pose keyframes: clip-local, fractions, opacity as a multiplier.
    if (o.motion !== undefined) {
      if (!Array.isArray(o.motion)) {
        problems.push(`${name}.motion must be an array of poses`)
      } else {
        const clipDur = isNum(o.duration) ? o.duration : 0
        o.motion.filter(isObj).forEach((p, pi) => {
          const pn = `${name}.motion[${pi}]`
          if (!isNum(p.at) || p.at < -EPS) {
            problems.push(
              `${pn}.at must be ≥ 0 CLIP-LOCAL seconds (0 = the clip's start; poses ride along when the clip moves)`,
            )
          } else if (clipDur > 0 && p.at > clipDur + EPS) {
            warnings.push(
              `${pn}.at=${String(p.at)}s is past the clip's ${clipDur.toFixed(2)}s duration (clamped to the end)`,
            )
          }
          for (const axis of ['x', 'y'] as const) {
            const v = p[axis]
            if (v === undefined) continue
            if (!isNum(v)) {
              problems.push(`${pn}.${axis} must be a number (frame fraction)`)
            } else if (Math.abs(v) > 2) {
              problems.push(
                `${pn}.${axis} looks like PIXELS (${String(v)}) — pose coords are FRACTIONS of the frame [0..1], the transform.x/y convention`,
              )
            }
          }
          if (p.scale !== undefined && (!isNum(p.scale) || p.scale <= 0)) {
            problems.push(`${pn}.scale must be > 0`)
          }
          if (p.rotation !== undefined && !isNum(p.rotation)) {
            problems.push(`${pn}.rotation must be degrees (number)`)
          }
          if (
            p.opacity !== undefined &&
            (!isNum(p.opacity) || p.opacity < 0 || p.opacity > 1)
          ) {
            problems.push(
              `${pn}.opacity must be 0..1 (a multiplier on the clip's alpha)`,
            )
          }
        })
      }
    }
  }

  // --- object clips (V3 — the drafted V4 spec) ---
  const objects = Array.isArray(doc.objects) ? doc.objects : undefined
  if (doc.objects !== undefined && !objects)
    problems.push('objects must be an array of clips')
  const SHAPES = ['cube', 'sphere', 'torus', 'knot']
  const T3_MATERIALS = ['standard', 'metal', 'glass', 'neon']
  for (let i = 0; i < (objects?.length ?? 0); i++) {
    const o = objects![i]
    const name = `objects[${i}]`
    if (!isObj(o)) {
      problems.push(`${name} must be an object`)
      continue
    }
    const asset = isObj(o.asset) ? o.asset : undefined
    if (!asset)
      problems.push(
        `${name}.asset must be { kind: "primitive", shape } | { kind: "gltf", key } | { kind: "text3d", text }`,
      )
    else if (asset.kind === 'primitive') {
      if (typeof asset.shape !== 'string' || !SHAPES.includes(asset.shape)) {
        problems.push(`${name}.asset.shape must be one of ${SHAPES.join('|')}`)
      }
    } else if (asset.kind === 'gltf') {
      if (typeof asset.key !== 'string' || !asset.key)
        problems.push(
          `${name}.asset.key must be a non-empty URL/file (e.g. "/model.glb")`,
        )
    } else if (asset.kind === 'text3d') {
      // TX7: extruded text from the hosted typeface catalog. Materials are
      // preset names only — the fleet-audited set (single-sided, no
      // dispersion); depth is a fraction of the glyph height.
      if (typeof asset.text !== 'string' || !asset.text.trim())
        problems.push(`${name}.asset.text must be a non-empty string`)
      if (asset.typeface !== undefined) {
        if (typeof asset.typeface !== 'string')
          problems.push(`${name}.asset.typeface must be a string`)
        else if (!findTypeface(asset.typeface))
          warnings.push(
            `${name}.asset.typeface "${asset.typeface}" is not in the 3D typeface catalog — falls back to the house face (${TYPEFACE_CATALOG.map((t) => t.family).join(', ')})`,
          )
      }
      if (
        asset.material !== undefined &&
        !T3_MATERIALS.includes(asset.material as string)
      ) {
        problems.push(
          `${name}.asset.material must be ${T3_MATERIALS.join('|')}`,
        )
      }
      if (
        asset.depth !== undefined &&
        (!isNum(asset.depth) || asset.depth < 0.02 || asset.depth > 1)
      ) {
        problems.push(
          `${name}.asset.depth must be a fraction of the glyph height in 0.02..1`,
        )
      }
      if (asset.bevel !== undefined && typeof asset.bevel !== 'boolean')
        problems.push(`${name}.asset.bevel must be a boolean`)
    } else
      problems.push(
        `${name}.asset.kind must be "primitive" | "gltf" | "text3d"`,
      )
    const tf = isObj(o.transform3d) ? o.transform3d : undefined
    if (!tf)
      problems.push(
        `${name}.transform3d must be { x, y, z, rx, ry, rz, scale } — x/y are FRACTIONS of the frame [0..1], z = world units toward the camera, scale = fraction of frame height`,
      )
    else {
      if (!isNum(tf.x) || !isNum(tf.y))
        problems.push(
          `${name}.transform3d.x/y must be numbers (frame fractions [0..1])`,
        )
      else if (Math.abs(tf.x) > 2 || Math.abs(tf.y) > 2) {
        problems.push(
          `${name}.transform3d.x/y look like PIXELS (${String(tf.x)}, ${String(tf.y)}) — they are FRACTIONS of the frame (center = 0.5/0.5)`,
        )
      }
      if (tf.z !== undefined && (!isNum(tf.z) || tf.z < -2 || tf.z > 2.5))
        problems.push(
          `${name}.transform3d.z must be -2..2.5 world units (0 = the card plane; + toward camera)`,
        )
      if (
        tf.scale !== undefined &&
        (!isNum(tf.scale) || tf.scale <= 0 || tf.scale > 1)
      )
        problems.push(
          `${name}.transform3d.scale must be a fraction of the frame height in (0..1]`,
        )
    }
    const span = o.span
    if (span !== undefined) {
      if (
        !isObj(span) ||
        !isNum(span.start) ||
        span.start < 0 ||
        !isNum(span.duration) ||
        span.duration <= 0
      ) {
        problems.push(
          `${name}.span must be { start ≥ 0, duration > 0 } (OUTPUT seconds)`,
        )
      }
    }
    if (
      o.animation !== undefined &&
      o.animation !== null &&
      o.animation !== 'spin' &&
      o.animation !== 'float'
    ) {
      problems.push(`${name}.animation must be "spin" | "float" | null`)
    }
    if (o.animation !== undefined)
      warnings.push(`${name}.animation is a legacy spelling; write anim.idle`)
    lintAnim(
      name,
      o.anim,
      {
        enter: MEDIA_ENTER_KINDS,
        exit: MEDIA_EXIT_KINDS,
        idle: IDLE_KINDS,
        words: false,
      },
      problems,
    )
    lintFrom(name, o.from, problems)
    // Pose keyframes: clip-local over transform3d; presets compose.
    if (o.motion !== undefined) {
      if (!Array.isArray(o.motion)) {
        problems.push(`${name}.motion must be an array of poses`)
      } else {
        o.motion.filter(isObj).forEach((p, pi) => {
          const pn = `${name}.motion[${pi}]`
          if (!isNum(p.at) || p.at < -EPS) {
            problems.push(
              `${pn}.at must be ≥ 0 CLIP-LOCAL seconds (from the clip's span start)`,
            )
          }
          for (const axis of ['x', 'y'] as const) {
            const v = p[axis]
            if (v === undefined) continue
            if (!isNum(v)) {
              problems.push(`${pn}.${axis} must be a number (frame fraction)`)
            } else if (Math.abs(v) > 2) {
              problems.push(
                `${pn}.${axis} looks like PIXELS (${String(v)}) — pose coords are FRACTIONS of the frame [0..1]`,
              )
            }
          }
          if (p.z !== undefined && (!isNum(p.z) || p.z < -2 || p.z > 2.5)) {
            problems.push(`${pn}.z must be -2..2.5 world units`)
          }
          for (const ax of ['rx', 'ry', 'rz'] as const) {
            if (p[ax] !== undefined && !isNum(p[ax])) {
              problems.push(`${pn}.${ax} must be degrees (number)`)
            }
          }
          if (
            p.scale !== undefined &&
            (!isNum(p.scale) || p.scale <= 0 || p.scale > 1)
          ) {
            problems.push(
              `${pn}.scale must be a fraction of the frame height in (0..1]`,
            )
          }
        })
      }
    }
  }

  // Two captions on screen at once read as one jumble in the margin they
  // share: said by name, once the anchors have placed them.
  captionTimes.sort((a, b) => a.start - b.start || a.end - b.end)
  for (let i = 0; i < captionTimes.length; i++) {
    for (let j = i + 1; j < captionTimes.length; j++) {
      const a = captionTimes[i]
      const b = captionTimes[j]
      if (b.start >= a.end - EPS) break
      warnings.push(
        `${a.name} (${a.start.toFixed(2)}–${a.end.toFixed(2)}s) and ${b.name} (${b.start.toFixed(2)}–${b.end.toFixed(2)}s) are captions on screen at the same time; shorten the first, move one (an anchor's offset), or drop one`,
      )
    }
  }

  // --- export block ---
  if (isObj(doc.export)) {
    const resolution = doc.export.resolution as ExportResolution
    const validResolution = EXPORT_RESOLUTION_OPTIONS.includes(resolution)
    if (!validResolution) {
      problems.push(
        `export.resolution "${String(doc.export.resolution)}" invalid — one of: ${EXPORT_RESOLUTION_OPTIONS.join(' | ')}`,
      )
    }
    if (doc.export.fps !== 30 && doc.export.fps !== 60) {
      problems.push(
        `export.fps must be 30 or 60 (got ${String(doc.export.fps)})`,
      )
    }
    if (validResolution && isNum(meta.durationMs)) {
      const recommended = recommendedExportResolution(docIn as ProjectDoc)
      const want = EXPORT_RESOLUTION_OPTIONS.indexOf(resolution)
      const rec = EXPORT_RESOLUTION_OPTIONS.indexOf(recommended)
      if (want > rec) {
        const capW = isNum(meta.captureWidth) ? meta.captureWidth : meta.width
        warnings.push(
          `export.resolution "${resolution}" upscales the footage (capture is ${String(capW)}px wide — "${recommended}" matches the recording)`,
        )
      }
    }
  }

  if (recording)
    framingWarnings(docIn as ProjectDoc, doc, zoom, overlays ?? [], warnings)
  return { problems, warnings, ...(notes.length ? { notes } : {}) }
}

/** The footage seconds of a take's `type` steps: a press inside one focused a field. */
function typedSpans(meta: Json): [number, number][] {
  const steps = Array.isArray(meta.steps) ? meta.steps : []
  return steps.flatMap((st) =>
    isObj(st) && st.do === 'type' && isNum(st.tStart) && isNum(st.tEnd)
      ? [[st.tStart, st.tEnd] as [number, number]]
      : [],
  )
}

/** How tall one typed line is taken to be, in the take's points. */
const TYPED_LINE = 44
/** A press focused a field when typing follows it within this many seconds. */
const TYPED_WITHIN = 4

interface KeyPing {
  t: number
  x: number
  y: number
  rect?: { x: number; y: number; w: number; h: number }
}

/** `key` events in seconds: that typing happened, and the line it happened on. */
function keyPings(source: Json): KeyPing[] {
  const cursor = Array.isArray(source.cursor) ? source.cursor : []
  const out: KeyPing[] = []
  for (const e of cursor) {
    if (!isObj(e) || e.type !== 'key' || !isNum(e.t)) continue
    if (!isNum(e.x) || !isNum(e.y)) continue
    const r = isObj(e.rect) ? e.rect : null
    out.push({
      t: e.t / 1000,
      x: e.x,
      y: e.y,
      ...(r && isNum(r.x) && isNum(r.y) && isNum(r.w) && isNum(r.h)
        ? { rect: { x: r.x, y: r.y, w: r.w, h: r.h } }
        : {}),
    })
  }
  return out
}

/**
 * The presses of a take as the framing checks read them: a press that
 * focused a field to type into it counts as the LINE that was typed, not
 * the field. A field is as wide as its window (an address bar, a
 * terminal), its words start at its left edge, and the line is where the
 * caret was, which is not where the field was pressed: a terminal is
 * pressed at its middle and typed into at its top. Held to the whole
 * field, a zoom that frames the words was told it points beside them, and
 * a caption anywhere was told it sits on what was clicked.
 *
 * The line is read from the take's own `key` events (the typing that
 * followed the press, before the next one); on a take without them, a
 * press inside a `type` step counts as the line at the press.
 */
function withTypedLines(
  clicks: DownEvent[],
  keys: KeyPing[],
  typed: [number, number][],
): DownEvent[] {
  return clicks.map((c, i) => {
    const until = clicks[i + 1]?.t ?? Infinity
    const after = keys.filter((k) => k.t > c.t && k.t < until)
    const r = c.rect
    const h = Math.min(r.h, TYPED_LINE)
    if (after.length && after[0].t - c.t <= TYPED_WITHIN) {
      const ys = after.map((k) => k.y).sort((p, q) => p - q)
      const cy = ys[ys.length >> 1]
      const left = Math.min(r.x, ...after.map((k) => k.rect?.x ?? r.x))
      const right = Math.max(left + 40, ...after.map((k) => k.x))
      return { ...c, rect: { x: left, y: cy - h / 2, w: right - left, h } }
    }
    if (typed.some(([a, b]) => c.t >= a && c.t <= b)) {
      const px = Math.min(Math.max(c.x, r.x), r.x + r.w)
      const py = Math.min(Math.max(c.y, r.y), r.y + r.h)
      const y = Math.min(Math.max(py - h / 2, r.y), r.y + r.h - h)
      return { ...c, rect: { x: r.x, y, w: Math.max(1, px - r.x), h } }
    }
    return c
  })
}

/**
 * Where a layer anchored to a step of one media starts over ANOTHER
 * media's footage: the segment it lands in and where its own media's
 * footage ended just before, or null when it starts over its own media
 * (or past the footage, an ending on the ground). A step-anchored caption
 * lands after its gesture; trim the footage after that step and the
 * caption runs into the next scene with nothing saying so.
 */
function otherSceneAt(
  doc: ProjectDoc,
  start: number,
  anchorMedia: unknown,
): { index: number; media: string; ownEnd: number | null } | null {
  const segs = Array.isArray(doc.segments) ? doc.segments : []
  if (!segs.length) return null
  const own = typeof anchorMedia === 'string' ? anchorMedia : ''
  const mediaOf = (i: number): string =>
    (segs[i] as { media?: unknown })?.media === undefined
      ? ''
      : String((segs[i] as { media?: unknown }).media)
  const ext = segmentOutputExtents(doc)
  const EPS = 1e-3
  const at = (i: number) =>
    start >= ext[i].start - EPS && start < ext[i].end - EPS
  if (ext.some((_, i) => mediaOf(i) === own && at(i))) return null
  const index = ext.findIndex((_, i) => mediaOf(i) !== own && at(i))
  if (index < 0) return null
  const before = ext
    .filter((e, i) => mediaOf(i) === own && e.end <= start + EPS)
    .map((e) => e.end)
  return {
    index,
    media: mediaOf(index),
    ownEnd: before.length ? Math.max(...before) : null,
  }
}

/**
 * A layer's `anchor`: when it starts, as a recorder step. Checked for its
 * shape, then resolved against the steps and the cut the way the lowering
 * resolves it; one that cannot resolve plays at its `start`, which is said.
 * Answers the OUTPUT second the layer plays at (its `start` when it has no
 * anchor or the anchor cannot resolve), null when neither is a number.
 */
function checkOverlayAnchor(
  o: Json,
  name: string,
  docIn: StudioDoc,
  recording: boolean,
  pieces: ReturnType<typeof ratedSegments> | null,
  problems: string[],
  warnings: string[],
  notes: string[],
): number | null {
  const fallback = isNum(o.start) ? o.start : null
  const words = o.kind === 'text' ? (o.text as RichText | undefined) : undefined
  const elapsed = o.kind === 'text' && hasElapsed(words)
  if (o.anchor === undefined) {
    if (elapsed)
      warnings.push(
        `${name}: its words carry {elapsed}, which fills only from an anchored step's off-camera wait; anchor it (anchor: { step }) or write the duration`,
      )
    return fallback
  }
  const a = o.anchor
  if (!isObj(a)) {
    problems.push(`${name}.anchor must be { step, media?, at?, offset? }`)
    return fallback
  }
  let shaped = true
  if (
    typeof a.step !== 'string' &&
    !(isNum(a.step) && Number.isInteger(a.step) && a.step >= 0)
  ) {
    problems.push(
      `${name}.anchor.step must be a step id (string) or its index (integer ≥ 0)`,
    )
    shaped = false
  }
  if (a.media !== undefined && typeof a.media !== 'string') {
    problems.push(`${name}.anchor.media must be a media[].id (string)`)
    shaped = false
  }
  if (a.at !== undefined && a.at !== 'start' && a.at !== 'end') {
    problems.push(`${name}.anchor.at must be "start" or "end"`)
    shaped = false
  }
  if (a.offset !== undefined && !isNum(a.offset)) {
    problems.push(`${name}.anchor.offset must be a number (OUTPUT seconds)`)
    shaped = false
  }
  if (!shaped) return fallback
  if (!recording || !pieces) {
    if (fallback === null)
      problems.push(
        recording
          ? `${name}.anchor: the cut could not be read to place step ${JSON.stringify(a.step)}, and the layer has no start to fall back to`
          : `${name}.anchor: names step ${JSON.stringify(a.step)}, but a program document has no recorder steps, and the layer has no start to fall back to; give it a start`,
      )
    return fallback
  }
  const r = resolveAnchor(
    docIn as ProjectDoc,
    a as unknown as OverlayAnchor,
    pieces,
  )
  const step = `step ${JSON.stringify(a.step)}${typeof a.media === 'string' ? ` of media ${a.media}` : ''}`
  const at = fallback === null ? 'nowhere' : `${fallback.toFixed(2)}s`
  if (r.start === null) {
    const why =
      r.miss === 'media'
        ? `media "${String(a.media)}" is not one of media[].id`
        : r.miss === 'step'
          ? `${step} is not in its meta.steps`
          : r.miss === 'skipped'
            ? `${step} was skipped by the recorder`
            : `the cut leaves ${step} out`
    if (fallback === null)
      problems.push(
        `${name}.anchor: ${why}, and the layer has no start to fall back to, so it would play nowhere; re-anchor it, keep the footage that step plays in, or give it a start`,
      )
    else
      warnings.push(
        `${name}.anchor: ${why}, so it plays at its fallback start (${at}); re-anchor it, or keep the footage that step plays in`,
      )
  }
  if (r.start !== null) {
    const over = otherSceneAt(docIn as ProjectDoc, r.start, a.media)
    if (over)
      warnings.push(
        `${name}${typeof o.id === 'string' ? ` (${o.id})` : ''}: anchored to ${step}, it starts at ${r.start.toFixed(2)}s, ${over.ownEnd === null ? 'where' : `after that media's footage there ends (${over.ownEnd.toFixed(2)}s), where`} segments[${over.index}] plays ${over.media ? `media "${over.media}"` : 'the recording'}: it speaks over another scene. Anchor it to the step's start (anchor.at: "start"), lower anchor.offset, or keep more of the footage it is about`,
      )
  }
  if (elapsed && r.elapsedFrom && r.elapsedMs !== undefined)
    notes.push(
      `${name}: {elapsed} reads the off-camera wait of step ${JSON.stringify(r.elapsedFrom.id ?? r.elapsedFrom.step)} (${formatElapsed(r.elapsedMs)}), the nearest one before ${step}, which waited for nothing itself`,
    )
  if (
    elapsed &&
    r.elapsedMs === undefined &&
    r.miss !== 'media' &&
    r.miss !== 'step'
  )
    warnings.push(
      `${name}: {elapsed} stays as written, because neither ${step} nor any step before it recorded an off-camera wait (no meta.skips entry names one, and none has an offCameraMs)`,
    )
  return r.start ?? fallback
}

interface DownEvent {
  t: number
  /** Where it was pressed, in the take's points. */
  x: number
  y: number
  rect: { x: number; y: number; w: number; h: number }
}

/** The subjects a take's steps named (`meta.steps[].frame`), each over its step. */
function stepFrames(
  meta: Json,
): { in: number; out: number; rect: DownEvent['rect'] }[] {
  const out: { in: number; out: number; rect: DownEvent['rect'] }[] = []
  for (const st of Array.isArray(meta.steps) ? meta.steps : []) {
    if (!isObj(st) || st.skipped === true || !isObj(st.frame)) continue
    const r = st.frame
    if (!isNum(st.tStart) || !isNum(st.tEnd)) continue
    if (!isNum(r.x) || !isNum(r.y) || !isNum(r.w) || !isNum(r.h)) continue
    if (!(r.w > 0) || !(r.h > 0)) continue
    out.push({
      in: st.tStart,
      out: st.tEnd,
      rect: { x: r.x, y: r.y, w: r.w, h: r.h },
    })
  }
  return out
}

/** `down` events carrying a target rect, in seconds — the evidence. */
function clicksWithRects(source: Json): DownEvent[] {
  const cursor = Array.isArray(source.cursor) ? source.cursor : []
  const out: DownEvent[] = []
  for (const e of cursor) {
    if (!isObj(e) || e.type !== 'down' || !isNum(e.t) || !isObj(e.rect))
      continue
    const r = e.rect
    if (!isNum(r.x) || !isNum(r.y) || !isNum(r.w) || !isNum(r.h)) continue
    out.push({
      t: e.t / 1000,
      x: isNum(e.x) ? e.x : r.x + r.w / 2,
      y: isNum(e.y) ? e.y : r.y + r.h / 2,
      rect: { x: r.x, y: r.y, w: r.w, h: r.h },
    })
  }
  return out
}

/**
 * The framing checks — advisory, never a problem, never a
 * throw: a zoom must contain what was clicked under it (the planner solves
 * this from the rect; a hand- or agent-written span is re-checked against
 * the same evidence), and a caption must not sit over the thing being
 * clicked. Both need a cursor track with rects; a browser-recorder take
 * has none and warns nothing.
 */
const PIN_SIDES = ['auto', 'right', 'left', 'below', 'above', 'over']
const PIN_MARKS = ['none', 'ring', 'underline']

/**
 * A layer's pin names its referent, and a pin that names nothing is a
 * problem said in words (a silently ignored pin is a layer that claims to
 * be a callout and is placed like a caption). A pin whose referent may
 * have moved under the layer (a later scroll or navigation inside the
 * layer's window) is a warning.
 */
function checkPin(
  o: Json,
  name: string,
  docIn: StudioDoc,
  recording: boolean,
  problems: string[],
  warnings: string[],
): void {
  if (o.pin === undefined) return
  if (!isObj(o.pin)) {
    problems.push(
      `${name}.pin must be { step | press | rect, side?, gap?, mark?, leader?, color? }`,
    )
    return
  }
  const p = o.pin
  const named = ['step', 'press', 'rect'].filter((k) => p[k] !== undefined)
  if (named.length !== 1) {
    problems.push(
      `${name}.pin names its referent by exactly one of step (a recorder step id or index), press (a source second) or rect (video fractions)${named.length ? ` — got ${named.join(' and ')}` : ''}`,
    )
    return
  }
  if (
    p.step !== undefined &&
    typeof p.step !== 'string' &&
    !(isNum(p.step) && Number.isInteger(p.step) && p.step >= 0)
  ) {
    problems.push(
      `${name}.pin.step must be a step id (string) or index (integer ≥ 0)`,
    )
  }
  if (p.press !== undefined && !isNum(p.press))
    problems.push(`${name}.pin.press must be a source second (number)`)
  if (p.rect !== undefined) {
    const r = isObj(p.rect) ? p.rect : null
    if (!r || !isNum(r.x) || !isNum(r.y) || !isNum(r.w) || !isNum(r.h)) {
      problems.push(`${name}.pin.rect must be { x, y, w, h }`)
    } else if (Math.abs(r.x) > 2 || Math.abs(r.y) > 2 || r.w > 2 || r.h > 2) {
      problems.push(
        `${name}.pin.rect looks like PIXELS (${String(r.x)}, ${String(r.y)}, ${String(r.w)}×${String(r.h)}) — it is FRACTIONS of the video frame [0..1] (the zoom cx/cy convention)`,
      )
    } else if (r.w <= 0 || r.h <= 0) {
      problems.push(`${name}.pin.rect must have w > 0 and h > 0`)
    }
  }
  if (p.side !== undefined && !PIN_SIDES.includes(p.side as string))
    problems.push(`${name}.pin.side must be one of ${PIN_SIDES.join(' | ')}`)
  if (p.gap !== undefined && (!isNum(p.gap) || p.gap < 0))
    problems.push(`${name}.pin.gap must be design px ≥ 0`)
  if (p.mark !== undefined && !PIN_MARKS.includes(p.mark as string))
    problems.push(`${name}.pin.mark must be one of ${PIN_MARKS.join(' | ')}`)
  if (p.leader !== undefined && typeof p.leader !== 'boolean')
    problems.push(`${name}.pin.leader must be true or false`)
  if (p.color !== undefined && typeof p.color !== 'string')
    problems.push(`${name}.pin.color must be a CSS colour string`)
  if (problems.some((m) => m.startsWith(`${name}.pin`))) return
  // Over its referent a layer has no near edge and no gap: say what is
  // not read, so a leader that never draws is not a mystery.
  if (p.side === 'over') {
    const unread = [
      p.leader === true ? 'leader' : '',
      p.gap !== undefined ? 'gap' : '',
    ].filter(Boolean)
    if (unread.length)
      warnings.push(
        `${name}.pin.side is "over", so its ${unread.join(' and ')} ${unread.length > 1 ? 'are' : 'is'} not read: the layer sits ON its referent, centre on centre, with nothing between them to draw`,
      )
  }
  if (!recording) {
    problems.push(
      `${name}.pin names something on a recording's page; a program has no referents — place the layer with transform`,
    )
    return
  }
  const doc = docIn as ProjectDoc
  const steps = doc.source.meta.steps ?? []
  if (p.step !== undefined) {
    const step = findStep(steps, p.step as string | number)
    if (!step) {
      const known = steps
        .filter((s) => s.selector)
        .map((s) => (s.id !== undefined ? s.id : String(s.step)))
      problems.push(
        `${name}.pin.step "${String(p.step)}" is not a step of this take${known.length ? ` — steps with an element: ${known.join(', ')}` : ' — the take has no step timeline (a human recording); pin by press or rect'}`,
      )
      return
    }
    if (step.skipped) {
      problems.push(
        `${name}.pin.step "${String(p.step)}" was skipped at record time (its selector never became visible), so it has no element to point at`,
      )
      return
    }
  }
  let ref
  try {
    ref = pinReferent(doc, p as unknown as OverlayPin)
  } catch {
    ref = null
  }
  if (!ref) {
    problems.push(
      p.step !== undefined
        ? `${name}.pin.step "${String(p.step)}" has no element rect and no press inside its window (a wait, scroll or move step touches nothing) — pin a hover, click, type or drag step, or a press`
        : p.press !== undefined
          ? `${name}.pin.press ${String(p.press)}s has no press with an element rect within half a second — the presses are the cursor track's down events`
          : `${name}.pin.rect could not be read`,
    )
    return
  }
  // The referent was measured at one moment; a later scroll or navigation
  // inside the layer's window moves what was under it.
  if (ref.at !== null && isNum(o.start) && isNum(o.duration)) {
    const rated = ratedSegments(doc)
    for (const s of steps) {
      if (s.tStart <= ref.at) continue
      if (s.do !== 'scroll' && !s.navigated) continue
      const out = spanOutputExtent(rated, s.tStart, s.tEnd)
      if (!out) continue
      if (out.start < o.start + o.duration && out.end > o.start) {
        warnings.push(
          `${name} is pinned to something measured at ${ref.at.toFixed(1)}s, but ${s.do === 'scroll' ? 'a scroll' : 'a navigation'} at ${s.tStart.toFixed(1)}s (output ${out.start.toFixed(1)}s) falls inside the layer's window — the referent may have moved; end the layer before it`,
        )
        break
      }
    }
  }
}

function framingWarnings(
  docIn: ProjectDoc,
  doc: Json,
  zoom: Json[],
  overlays: unknown[],
  warnings: string[],
): void {
  try {
    // Every media's own evidence: a span's seconds are its media's, and so
    // are the clicks and the capture space they are measured in. A span on
    // a second media judged against the primary's clicks points "beside"
    // something that media never showed.
    const evidence = new Map<
      string,
      {
        w: number
        h: number
        clicks: DownEvent[]
        layout: CardLayout
        frames: ReturnType<typeof stepFrames>
      }
    >()
    const others = Array.isArray(doc.media) ? doc.media : []
    for (const [key, src] of [
      ['', doc.source],
      ...others.map((m) => [isObj(m) ? m.id : undefined, m] as const),
    ] as const) {
      if (typeof key !== 'string' || !isObj(src)) continue
      const meta = isObj(src.meta) ? src.meta : {}
      const w = isNum(meta.width) ? meta.width : 0
      const h = isNum(meta.height) ? meta.height : 0
      if (!(w > 0) || !(h > 0)) continue
      const clicks = withTypedLines(
        clicksWithRects(src),
        keyPings(src),
        typedSpans(meta),
      )
      if (!clicks.length) continue
      let layout: CardLayout
      try {
        layout = docCardLayout(docIn, key || null)
      } catch {
        continue
      }
      evidence.set(key, { w, h, clicks, layout, frames: stepFrames(meta) })
    }
    if (!evidence.size) return
    const layout = docCardLayout(docIn)

    for (const z of zoom) {
      const ev = evidence.get(typeof z.media === 'string' ? z.media : '')
      if (!ev) continue
      const { w, h, clicks, frames } = ev
      if (
        !isNum(z.in) ||
        !isNum(z.out) ||
        !isNum(z.level) ||
        !isNum(z.cx) ||
        !isNum(z.cy) ||
        z.level <= 1.001
      )
        continue
      const zin = z.in
      const zout = z.out
      // A press in a step that named its subject (`frame`) is held to the
      // subject: that, not the control, is what the span is there to show.
      let framed = false
      const under = clicks
        .filter((c) => c.t >= zin && c.t <= zout)
        .map((c) => {
          const f = frames.find((q) => c.t >= q.in && c.t <= q.out)
          if (!f) return c
          framed = true
          return { ...c, rect: f.rect }
        })
      if (!under.length) continue
      let x0 = Infinity
      let y0 = Infinity
      let x1 = -Infinity
      let y1 = -Infinity
      for (const c of under) {
        const r = c.rect
        x0 = Math.min(x0, r.x / w)
        y0 = Math.min(y0, r.y / h)
        x1 = Math.max(x1, (r.x + r.w) / w)
        y1 = Math.max(y1, (r.y + r.h) / h)
      }
      const rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
      if (
        !zoomCoversRect(
          {
            level: z.level,
            cx: z.cx,
            cy: z.cy,
            screen: z.screen as { x: number; y: number } | undefined,
            focusMode: z.focusMode as string | undefined,
          },
          rect,
          ev.layout,
          0.02,
          cameraModel(docIn.frame),
        )
      ) {
        // The presses under a span must share its window. When they cannot
        // at any level worth zooming to, no cx/cy helps: the span is two
        // beats, and the advice is the split (the planner now makes it).
        const together = unionFitLevel(
          { x: x0 * w, y: y0 * h, w: rect.w * w, h: rect.h * h },
          w,
          h,
        )
        const fix =
          together < 1.2
            ? `the ${under.length} presses under it do not share one window at any zoom, so split it, one span per press (vos plan replans auto spans)`
            : together < z.level
              ? `lower the level to ${together.toFixed(2)}× or below, or split the span`
              : `move cx/cy toward it`
        warnings.push(
          `${spanName('zoom', z)}: points beside ${framed ? 'what its step frames' : 'what was clicked'} at ${under[0].t.toFixed(1)}s — the target (center ${((x0 + x1) / 2).toFixed(2)}, ${((y0 + y1) / 2).toFixed(2)}) sits outside the visible window; ${fix}`,
        )
      }
    }

    // A layer's BOX against the clicked element as the CAMERA shows it at
    // the click's output moment, for every kind: the old check read a
    // caption's anchor point against the rect at rest, so a card beside its
    // anchor point covered the target under a zoom and warned nothing.
    // A pinned layer sits beside its referent by construction; it reports
    // only when the frame had no room for it there.
    const rated = ratedSegments(docIn)
    const camera = cameraModel(docIn.frame)
    const zoomTrack = docZoomTrack(docIn)
    const pins = resolvePins(docIn, layout, camera, zoomTrack)
    overlays.forEach((o, i) => {
      if (!isObj(o) || !isNum(o.duration)) return
      // Where the layer PLAYS: an anchored one at its step (its `start` is
      // only the fallback, stale after a trim, or absent), else its start.
      const start = o.anchor
        ? layerStart(o as unknown as OverlayClip, docIn, rated)
        : isNum(o.start)
          ? o.start
          : null
      if (start === null) return
      const tf = isObj(o.transform) ? o.transform : null
      if (!tf || !isNum(tf.x) || !isNum(tf.y)) return
      const pinned = pins.get(String(o.id))
      // An unpinned callout-shaped layer (html or media) that is ABOUT a
      // step: its words name the step's element, or its box sits beside the
      // element as the camera shows it then. Sharing the step's window is not
      // enough: every caption in a product video shares one with something.
      if (
        !pinned &&
        o.pin === undefined &&
        (o.kind === 'html' || o.kind === 'image' || o.kind === 'video')
      ) {
        const words = layerWords(o)
        let layerBox: { x: number; y: number; w: number; h: number } | null =
          null
        try {
          const b = pinBox(o as unknown as OverlayClip, layout)
          layerBox = {
            x: tf.x * layout.W - b.w / 2,
            y: tf.y * layout.H - b.h / 2,
            w: b.w,
            h: b.h,
          }
        } catch {
          layerBox = null
        }
        const about: { step: string; why: string }[] = []
        for (const c of pinCandidates(docIn, {
          start,
          duration: o.duration,
        })) {
          const named = c.selector
            ? selectorLabelWords(c.selector).filter((x) => words.has(x))
            : []
          if (named.length) {
            about.push({
              step: String(c.step),
              why: `its words name ${c.step}'s element ("${named.join(' ')}")`,
            })
            continue
          }
          if (!layerBox) continue
          let ref
          try {
            ref = pinReferent(docIn, { step: c.step } as OverlayPin)
          } catch {
            ref = null
          }
          // A SURFACE (a chart, a canvas, a panel) is beside everything on
          // it, so nearness says nothing about what a layer is about; only
          // its words can.
          if (!ref || ref.rect.w * ref.rect.h > PIN_SURFACE_AREA) continue
          const target = pinRectOnScreen(
            ref.rect,
            c.output.start,
            layout,
            camera,
            zoomTrack,
          )
          const dx = Math.max(
            0,
            target.x - (layerBox.x + layerBox.w),
            layerBox.x - (target.x + target.w),
          )
          const dy = Math.max(
            0,
            target.y - (layerBox.y + layerBox.h),
            layerBox.y - (target.y + target.h),
          )
          if (Math.hypot(dx, dy) <= PIN_NEAR_FRACTION * layout.H) {
            about.push({
              step: String(c.step),
              why: `it sits beside ${c.step}'s element`,
            })
          }
        }
        if (about.length) {
          warnings.push(
            `overlays[${i}] is not pinned, but ${about[0].why} — a callout about it says so, and follows it through the camera: pin: { step: "${about[0].step}" }`,
          )
        }
      }
      if (pinned) {
        if (pinned.clamped > 4) {
          warnings.push(
            `overlays[${i}] is pinned ${pinned.side} of its referent but the frame has no room there — it sits ${Math.round(pinned.clamped)} design px off; a smaller box, another side, or a lower zoom level keeps it beside what it names. A pin resolves THROUGH the camera, so author the zoom first: a callout composed before it is measured against a frame the viewer never sees`,
          )
        }
        return
      }
      let box: { w: number; h: number }
      try {
        box = pinBox(o as unknown as OverlayClip, layout)
      } catch {
        return
      }
      const presses = [...evidence.entries()].flatMap(([key, ev]) =>
        ev.clicks.map((c) => ({ c, key, ev })),
      )
      for (const { c, key, ev } of presses) {
        const out = spanOutputExtent(rated, c.t, c.t + 0.001, key || undefined)
        if (!out || out.start < start || out.start > start + o.duration)
          continue
        const target = pinRectOnScreen(
          {
            x: c.rect.x / ev.w,
            y: c.rect.y / ev.h,
            w: c.rect.w / ev.w,
            h: c.rect.h / ev.h,
          },
          out.start,
          ev.layout,
          camera,
          zoomTrack,
        )
        const L = {
          x: tf.x * layout.W - box.w / 2,
          y: tf.y * layout.H - box.h / 2,
          w: box.w,
          h: box.h,
        }
        const overlaps =
          L.x < target.x + target.w &&
          L.x + L.w > target.x &&
          L.y < target.y + target.h &&
          L.y + L.h > target.y
        if (overlaps) {
          warnings.push(
            `overlays[${i}] sits over the thing being clicked at ${c.t.toFixed(1)}s (output ${out.start.toFixed(1)}s) — pin it to that step (pin: { step }) so it sits beside the target and follows it, or move it off`,
          )
          break
        }
      }
    })
  } catch {
    // Framing is advisory: a malformed doc is reported by the checks above.
  }
}
