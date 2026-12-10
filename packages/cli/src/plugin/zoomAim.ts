/**
 * `vos zoom` — a zoom aimed at a thing, computed.
 *
 * A zoom span stores a level and a focus in fractions of the VIDEO, which
 * sits inside the frame's padding, and the camera then holds that focus to
 * its bounds. So the numbers in a span do not say where a target lands on
 * the frame, and aiming one by hand is a render, a look and another try.
 * Here the agent names WHEN (a span, a step, or source seconds) and WHAT
 * (a recorded step's element, a press, or a rect), and the verb works out
 * the level and the focus through the functions the lowering renders with,
 * writes the span, and says what the frame will show.
 *
 * A selector cannot be read at cut time: the page is gone. What a take
 * holds is what the recorder measured, the box of every step that named a
 * selector and of every press, and that is what a target is named by.
 */
import {
  ZOOM_SPAN_MIN,
  aimZoom,
  cameraModel,
  clampZoomLevel,
  docCardLayout,
  docMediaList,
  findStep,
  mediaDuration,
  pinReferent,
  resolveZoomStyle,
} from '@vosjs/studio-core'
import { UsageError } from './args'
import type {
  ProjectDoc,
  StepSpan,
  ZoomAim,
  ZoomSpan,
} from '@vosjs/studio-core'

/** A rect in normalized video fractions. */
export interface AimRect {
  x: number
  y: number
  w: number
  h: number
}

export interface ZoomAsk {
  /** WHEN: an existing span to re-aim. */
  span?: string
  /** WHEN: the step the zoom plays over (and, by default, WHAT it frames). */
  step?: string
  /** WHEN: source seconds of a new span. */
  in?: number
  out?: number
  /** WHAT: another step's element. */
  on?: string
  /** WHAT: the press nearest this source second. */
  press?: number
  /** WHAT: a rect, in video fractions, or in the recording's px with `px`. */
  rect?: AimRect
  px?: boolean
  /** The media a rect or a press belongs to, when no span or step says. */
  media?: string
  level?: number
  fill?: number
  screen?: { x: number; y: number }
}

export interface ZoomComposed {
  next: ProjectDoc
  span: ZoomSpan
  /** The span before the verb touched it, when it re-aimed one. */
  was: ZoomSpan | null
  aim: ZoomAim
  /** What was framed, in words. */
  target: string
  /** The target's rect, normalized video fractions. */
  rect: AimRect
  /** The media the span belongs to ('' = the primary). */
  media: string
  /** What a person should know that the numbers do not say. */
  notes: string[]
}

type Media = { id: string; source: ProjectDoc['source'] }

/** Every step a flag can name, in the form that works. */
export function stepNames(doc: ProjectDoc, most = 12): string {
  const names: string[] = []
  for (const { id, source } of docMediaList(doc))
    for (const s of source.meta.steps ?? []) {
      const n = s.id ?? String(s.step)
      names.push(id ? `${id}:${n}` : n)
    }
  if (!names.length) return 'this take records no steps'
  const shown = names.slice(0, most).join(', ')
  return names.length > most
    ? `${shown} and ${names.length - most} more (vos info lists them)`
    : shown
}

/**
 * The step a flag names: its id or index in whichever media holds it,
 * `<media>:<step>` for one media's, `primary:<step>` for the first input's.
 * A join names everything of a later input `m1-…`, so `m1-<step>` is read
 * as `m1:<step>` when no step carries the whole name.
 */
export function namedStep(
  doc: ProjectDoc,
  raw: string,
  flag: string,
): { media: Media; step: StepSpan } {
  const v = raw.trim().startsWith('step:') ? raw.trim().slice(5) : raw.trim()
  const media = docMediaList(doc)
  const stepIn = (m: Media, name: string) =>
    findStep(m.source.meta.steps ?? [], name)
  const colon = v.indexOf(':')
  if (colon > 0) {
    const id = v.slice(0, colon) === 'primary' ? '' : v.slice(0, colon)
    const name = v.slice(colon + 1)
    const m = media.find((x) => x.id === id)
    if (!m)
      throw new UsageError(
        `${flag} ${raw}: no media ${id} in this take. Steps here: ${stepNames(doc)}`,
      )
    const step = stepIn(m, name)
    if (!step)
      throw new UsageError(
        `${flag} ${raw}: ${id || 'the first input'} has no step ${name}. Steps here: ${stepNames(doc)}`,
      )
    return { media: m, step }
  }
  let found = media
    .map((m) => ({ media: m, step: stepIn(m, v) }))
    .filter((x): x is { media: Media; step: StepSpan } => !!x.step)
  if (!found.length) {
    const dashed = media.find((m) => m.id && v.startsWith(`${m.id}-`))
    const step = dashed ? stepIn(dashed, v.slice(dashed.id.length + 1)) : null
    if (dashed && step) found = [{ media: dashed, step }]
  }
  if (!found.length)
    throw new UsageError(
      `${flag} ${raw}: no step by that id or index in this take. Steps here: ${stepNames(doc)}`,
    )
  if (found.length > 1)
    throw new UsageError(
      `${flag} ${raw}: steps of several inputs carry it; say which: ${found.map((c) => `${c.media.id || 'primary'}:${raw}`).join(', ')}`,
    )
  return found[0]
}

/** `x,y,w,h` as four numbers; the units are the caller's to hold it to. */
export function parseRect(raw: string, flag = '--rect'): AimRect {
  const p = raw.split(',').map((s) => Number(s.trim()))
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n)))
    throw new UsageError(
      `${flag} ${raw}: give x,y,w,h as four numbers (fractions of the video, or the recording's px with --px)`,
    )
  return { x: p[0], y: p[1], w: p[2], h: p[3] }
}

/** `x,y` as two frame fractions. */
export function parsePoint(
  raw: string,
  flag: string,
): { x: number; y: number } {
  const p = raw.split(',').map((s) => Number(s.trim()))
  if (p.length !== 2 || p.some((n) => !Number.isFinite(n) || n < 0 || n > 1))
    throw new UsageError(
      `${flag} ${raw}: give x,y as two fractions of the frame, 0 to 1 (0.5,0.5 is the centre)`,
    )
  return { x: p[0], y: p[1] }
}

const round3 = (v: number) => Math.round(v * 1000) / 1000
const sameMedia = (z: ZoomSpan, id: string) => (z.media ?? '') === id
const nameOf = (m: Media, s: StepSpan) =>
  `${m.id ? `${m.id}:` : ''}${s.id ?? s.step}`

/** Did the step name a subject the recorder found (`frame`)? */
const namesSubject = (s: StepSpan): boolean =>
  !s.skipped && !!s.frame && s.frame.w > 0 && s.frame.h > 0

/** What `elementOf` read off a step, in words. */
const aboutOf = (m: Media, s: StepSpan): string =>
  namesSubject(s)
    ? `what step ${nameOf(m, s)} frames`
    : `step ${nameOf(m, s)}’s element${s.selector ? ` (${s.selector})` : ''}`

/**
 * What a step is about, as the recorder measured it: the subject it named
 * (`frame`), else its element, else the presses inside it.
 */
function elementOf(doc: ProjectDoc, m: Media, s: StepSpan): AimRect | null {
  const { width: w, height: h } = m.source.meta
  if (namesSubject(s) && s.frame && w > 0 && h > 0)
    return {
      x: s.frame.x / w,
      y: s.frame.y / h,
      w: s.frame.w / w,
      h: s.frame.h / h,
    }
  const r = pinReferent({ ...doc, source: m.source }, { step: s.id ?? s.step })
  return r ? r.rect : null
}

/** The rect a `--rect` names, normalized, held to the video. */
function rectOf(ask: ZoomAsk, m: Media): AimRect {
  const r = ask.rect!
  const w = m.source.meta.width
  const h = m.source.meta.height
  let n = r
  if (ask.px) {
    if (!(w > 0) || !(h > 0))
      throw new UsageError(
        '--px: this take records no width and height to read px against; give --rect in fractions of the video',
      )
    n = { x: r.x / w, y: r.y / h, w: r.w / w, h: r.h / h }
  } else if (r.x > 1 || r.y > 1 || r.w > 1 || r.h > 1) {
    throw new UsageError(
      `--rect ${r.x},${r.y},${r.w},${r.h}: a rect is fractions of the video, 0 to 1. These look like px of the recording (${w}×${h}): add --px`,
    )
  }
  if (!(n.w > 0) || !(n.h > 0))
    throw new UsageError('--rect: the width and the height must be above 0')
  const eps = 1e-6
  if (n.x < -eps || n.y < -eps || n.x + n.w > 1 + eps || n.y + n.h > 1 + eps)
    throw new UsageError(
      `--rect: the rect leaves the video (${ask.px ? `${w}×${h} px` : '0 to 1 on each axis'})`,
    )
  return {
    x: Math.max(0, n.x),
    y: Math.max(0, n.y),
    w: Math.min(1, n.w),
    h: Math.min(1, n.h),
  }
}

/** A fresh `u{n}` id no span of the take carries. */
function mintId(zoom: readonly ZoomSpan[]): string {
  const used = new Set(zoom.map((z) => z.id))
  let n = 0
  while (used.has(`u${n}`)) n++
  return `u${n}`
}

const pct = (v: number) => `${Math.round(v * 100)}%`
const at2 = (v: number) => v.toFixed(2)

/**
 * The span `vos zoom` writes, the document with it, and what the frame
 * shows. Pure: nothing is read from disk or written.
 */
export function composeZoom(doc: ProjectDoc, ask: ZoomAsk): ZoomComposed {
  const zoom = doc.zoom ?? []
  const media = docMediaList(doc)
  const notes: string[] = []

  // ── WHEN ────────────────────────────────────────────────────────────────
  const whens = [
    ask.span !== undefined,
    ask.step !== undefined,
    ask.in !== undefined || ask.out !== undefined,
  ].filter(Boolean).length
  if (whens === 0)
    throw new UsageError(
      'say when the zoom plays: --span <id> (an existing span to re-aim), --step <id> (the step it plays over), or --in <s> --out <s> (source seconds of a new one)',
    )
  if (whens > 1)
    throw new UsageError(
      'say when ONCE: --span, --step or --in/--out. To frame one step’s element while another step plays, name the time with --step and the element with --on',
    )

  let existing: ZoomSpan | null = null
  let m: Media | null = null
  let timeStep: { media: Media; step: StepSpan } | null = null
  let window: { in: number; out: number } | null = null

  if (ask.span !== undefined) {
    existing = zoom.find((z) => z.id === ask.span) ?? null
    if (!existing)
      throw new UsageError(
        `--span ${ask.span}: no zoom span by that id. Spans here: ${zoom.length ? zoom.map((z) => z.id).join(', ') : 'none (name the time with --step or --in/--out)'}`,
      )
    m = media.find((x) => x.id === (existing!.media ?? '')) ?? null
    if (!m)
      throw new UsageError(
        `--span ${ask.span}: its media ${existing.media} is not in this take`,
      )
  } else if (ask.step !== undefined) {
    timeStep = namedStep(doc, ask.step, '--step')
    m = timeStep.media
    const s = timeStep.step
    if (s.skipped)
      throw new UsageError(
        `--step ${ask.step}: the recorder skipped that step, so nothing played there`,
      )
    // The span already playing over the step is the one to re-aim.
    let best = 0
    for (const z of zoom) {
      if (!sameMedia(z, m.id)) continue
      const over =
        Math.min(z.out, s.tEnd + 0.001) - Math.max(z.in, s.tStart - 0.001)
      if (over > best) {
        best = over
        existing = z
      }
    }
    if (!existing) {
      const style = resolveZoomStyle(doc.zoomStyle, doc.zoomParams)
      // The press is at a click's start and at a hover's or a type's end.
      const press = s.do === 'click' || s.do === 'drag' ? s.tStart : s.tEnd
      window = {
        in: Math.min(s.tStart, press - style.lead),
        out: Math.max(s.tEnd, press + style.hold),
      }
    }
  } else {
    if (ask.in === undefined || ask.out === undefined)
      throw new UsageError(
        '--in and --out go together: the source seconds the new span covers',
      )
    const id =
      ask.media === undefined || ask.media === 'primary' ? '' : ask.media
    m = media.find((x) => x.id === id) ?? null
    if (!m)
      throw new UsageError(
        `--media ${ask.media}: no media by that id. Media here: ${media.map((x) => x.id || 'primary').join(', ')}`,
      )
    window = { in: ask.in, out: ask.out }
  }

  // ── WHAT ────────────────────────────────────────────────────────────────
  const whats = [
    ask.on !== undefined,
    ask.press !== undefined,
    ask.rect !== undefined,
  ].filter(Boolean).length
  if (whats > 1)
    throw new UsageError('say what to frame ONCE: --on, --press or --rect')
  let rect: AimRect
  let target: string
  if (ask.rect !== undefined) {
    rect = rectOf(ask, m)
    target = 'the rect given'
  } else if (ask.on !== undefined) {
    const on = namedStep(doc, ask.on, '--on')
    if (on.media.id !== m.id)
      throw new UsageError(
        `--on ${ask.on}: that step is ${on.media.id || 'the first input'}’s and the zoom plays over ${m.id || 'the first input'}. A zoom frames the recording it plays over`,
      )
    const el = elementOf(doc, on.media, on.step)
    if (!el)
      throw new UsageError(
        `--on ${ask.on}: that step measured no element (it names no selector and no press fell inside it). Give --rect, or name a step that has one`,
      )
    rect = el
    target = aboutOf(on.media, on.step)
  } else if (ask.press !== undefined) {
    const r = pinReferent({ ...doc, source: m.source }, { press: ask.press })
    if (!r)
      throw new UsageError(
        `--press ${ask.press}: no press with a measured element within half a second of that source second${m.id ? ` in ${m.id}` : ''}`,
      )
    rect = r.rect
    target = `the element pressed at ${at2(r.at ?? ask.press)}s`
  } else if (timeStep) {
    const el = elementOf(doc, timeStep.media, timeStep.step)
    if (!el)
      throw new UsageError(
        `--step ${ask.step}: that step measured no element to frame (it names no selector and no press fell inside it). Say what to frame: --on <step>, --press <s> or --rect x,y,w,h`,
      )
    rect = el
    target = aboutOf(timeStep.media, timeStep.step)
  } else {
    throw new UsageError(
      'say what to frame: --on <step> (a recorded step’s element), --press <source s> (the element pressed then) or --rect x,y,w,h',
    )
  }

  // ── HOW ─────────────────────────────────────────────────────────────────
  if (ask.level !== undefined && ask.fill !== undefined)
    throw new UsageError(
      '--level and --fill are two ways to say one thing: give one',
    )
  if (ask.level !== undefined && !(ask.level >= 1 && ask.level <= 5))
    throw new UsageError(`--level ${ask.level}: a level is 1 to 5`)
  if (ask.fill !== undefined && !(ask.fill > 0 && ask.fill < 1))
    throw new UsageError(
      `--fill ${ask.fill}: the share of the frame the target fills, above 0 and under 1 (0.5 is half)`,
    )
  const camera = cameraModel(doc.frame)
  if (ask.screen && camera !== 'stage')
    throw new UsageError(
      '--screen places a target under the stage camera, and this take’s is the magnifier (frame.camera), whose focus stays where it is on screen',
    )
  const layout = docCardLayout(doc, m.id)
  const style = resolveZoomStyle(doc.zoomStyle, doc.zoomParams)
  // A fit keeps to the camera style's own range, which is the film's
  // taste; a level or a fill given outright is the author's to choose.
  const aim = aimZoom(rect, layout, camera, {
    level: ask.level,
    fill: ask.fill ?? style.targetFill,
    ...(ask.level === undefined && ask.fill === undefined
      ? { minLevel: style.minLevel, maxLevel: style.maxLevel }
      : {}),
    screen: ask.screen,
  })
  if (aim.level <= 1.001)
    throw new UsageError(
      `${target} already fills ${pct(Math.max((rect.w * layout.dw) / layout.W, (rect.h * layout.dh) / layout.H))} of the frame at rest: there is nothing to zoom to${ask.level === undefined ? ' (name a smaller target, or give --level)' : ''}`,
    )

  // ── THE SPAN ────────────────────────────────────────────────────────────
  let span: ZoomSpan
  if (existing) {
    span = {
      ...existing,
      level: aim.level,
      cx: aim.cx,
      cy: aim.cy,
      source: 'manual',
    }
    // A held focus: the span no longer follows, and its place on screen is
    // this aim's or none.
    delete span.focusMode
    delete span.screen
    if (ask.screen) span.screen = ask.screen
    if (existing.focusMode === 'auto')
      notes.push(
        `${existing.id} followed the cursor; it now holds this focus (a span that follows ignores cx/cy)`,
      )
    if (existing.screen && !ask.screen)
      notes.push(
        `${existing.id} was placed on screen at ${at2(existing.screen.x)}, ${at2(existing.screen.y)}; that is gone (give --screen to place this target)`,
      )
    if (timeStep)
      notes.push(
        `${existing.id} already plays over step ${nameOf(timeStep.media, timeStep.step)}, so it was re-aimed and its ${at2(existing.in)}s to ${at2(existing.out)}s kept`,
      )
  } else {
    const len = mediaDuration(m.source)
    let a = Math.max(0, window!.in)
    let b = len > 0 ? Math.min(len, window!.out) : window!.out
    const mine = zoom.filter((z) => sameMedia(z, m!.id))
    if (ask.in !== undefined) {
      // Seconds given outright are kept or refused, never moved.
      if (!(b - a >= ZOOM_SPAN_MIN))
        throw new UsageError(
          `--in ${ask.in} --out ${ask.out}: a zoom span is at least ${ZOOM_SPAN_MIN}s of the recording${len > 0 ? ` (which is ${at2(len)}s long)` : ''}`,
        )
      const hit = mine.find((z) => z.in < b - 1e-6 && z.out > a + 1e-6)
      if (hit)
        throw new UsageError(
          `--in ${ask.in} --out ${ask.out}: zoom ${hit.id} already plays ${at2(hit.in)}s to ${at2(hit.out)}s, and spans never overlap. Re-aim it (--span ${hit.id}), or pick seconds beside it`,
        )
    } else {
      // A step's default window gives way to the spans beside it.
      const s = timeStep!.step
      for (const z of mine) {
        if (z.out <= s.tStart + 1e-6) a = Math.max(a, z.out)
        if (z.in >= s.tEnd - 1e-6) b = Math.min(b, z.in)
      }
      if (!(b - a >= ZOOM_SPAN_MIN))
        throw new UsageError(
          `--step ${ask.step}: no room for a zoom there, the spans beside it leave under ${ZOOM_SPAN_MIN}s. Re-aim one (--span <id>): ${mine.map((z) => `${z.id} ${at2(z.in)}–${at2(z.out)}s`).join(', ')}`,
        )
    }
    span = {
      id: mintId(zoom),
      ...(m.id ? { media: m.id } : {}),
      in: round3(a),
      out: round3(b),
      level: aim.level,
      cx: aim.cx,
      cy: aim.cy,
      ...(ask.screen ? { screen: ask.screen } : {}),
      source: 'manual',
    }
  }
  span.level = clampZoomLevel(span.level)

  // ── WHAT THE FRAME SHOWS ────────────────────────────────────────────────
  const styled = ask.fill === undefined
  if (aim.held === 'max')
    notes.push(
      styled
        ? `the level stops at ${aim.level}×, the ${doc.zoomStyle ?? 'default'} style’s ceiling; ${aim.fit}× would fill ${pct(style.targetFill)} of the frame (--level or --fill goes past the style)`
        : `the level stops at ${aim.level}×, the most a zoom goes; ${aim.fit}× would fill ${pct(ask.fill!)} of the frame`,
    )
  if (aim.held === 'min')
    notes.push(
      styled
        ? `the target is large: fitting it to ${pct(style.targetFill)} of the frame is ${aim.fit}×, so the level is the style’s floor, ${aim.level}× (--level or --fill goes under it)`
        : `the target is large: fitting it to ${pct(ask.fill!)} of the frame is ${aim.fit}×, under the least a zoom is worth, so the level is ${aim.level}×`,
    )
  if (aim.held === 'frame')
    notes.push(
      `the level came down to ${aim.level}× so the whole target stays in the frame (the camera holds its focus off the video’s edge)`,
    )
  if (!aim.inFrame)
    notes.push(
      `at ${aim.level}× part of the target is outside the frame (it spans ${at2(aim.onScreen.x)} to ${at2(aim.onScreen.x + aim.onScreen.w)} across, ${at2(aim.onScreen.y)} to ${at2(aim.onScreen.y + aim.onScreen.h)} down): lower --level, or leave it out and the verb fits one`,
    )
  if (Math.abs(aim.off.x) > 0.01 || Math.abs(aim.off.y) > 0.01)
    notes.push(
      ask.screen
        ? `the target stands ${at2(Math.abs(aim.off.x))}, ${at2(Math.abs(aim.off.y))} of the frame off the place asked`
        : `the target stands off-centre: at ${aim.level}× the camera cannot bring it to the middle without showing more backdrop beside the card than the frame’s padding does at rest (the padding line). A higher level reaches further; --screen 0.5,0.5 centres it and shows that ground`,
    )

  const others = zoom.filter((z) => z.id !== span.id)
  const next: ProjectDoc = {
    ...doc,
    zoom: [...others, span].sort(
      (x, y) =>
        media.findIndex((q) => q.id === (x.media ?? '')) -
          media.findIndex((q) => q.id === (y.media ?? '')) || x.in - y.in,
    ),
  }
  return {
    next,
    span,
    was: existing,
    aim,
    target,
    rect: {
      x: round3(rect.x),
      y: round3(rect.y),
      w: round3(rect.w),
      h: round3(rect.h),
    },
    media: m.id,
    notes,
  }
}

/** The done line: what was written and what the frame shows. */
export function zoomLine(c: ZoomComposed, wrote: string | null): string {
  const s = c.span
  const o = c.aim.onScreen
  const head = `${c.was ? 're-aimed' : 'added'} zoom ${s.id}${c.media ? ` (${c.media})` : ''}, ${at2(s.in)}s to ${at2(s.out)}s of the recording, at ${s.level}× on ${c.target}`
  const shows = `the frame shows it ${pct(o.w)} wide and ${pct(o.h)} tall, centred at ${at2(o.x + o.w / 2)}, ${at2(o.y + o.h / 2)} of the frame`
  const stored = `stored as cx ${s.cx}, cy ${s.cy} (fractions of the video, not of the frame)`
  const tail = wrote ? `written to ${wrote}` : 'nothing written (--dry-run)'
  return [
    `${head}: ${shows}; ${stored}; ${tail}`,
    ...c.notes.map((n) => `  ${n}`),
  ].join('\n')
}
