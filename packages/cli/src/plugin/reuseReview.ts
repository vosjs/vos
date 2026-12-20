import {
  cameraModel,
  docCardLayout,
  docZoomTrack,
  lowerToComposition,
  zoomViewport,
} from '@vosjs/studio-core'
import { sample, lerpArray } from '@vosjs/timeline'
import { withFittingExport } from '@vosjs/render-core/record'
import type { ProjectDoc } from '@vosjs/studio-core'

/** Use actual output time, including trims, speed changes and the camera's eased approach.
 * This is a flat projection of the press. Tilt and occlusion still need a visual check. */
export function pressMargins(doc: ProjectDoc) {
  const layout = docCardLayout(doc)
  const track = docZoomTrack(doc)
  const camera = cameraModel(doc.frame)
  const { data } = lowerToComposition(doc)
  type Space = { w: number; h: number }
  const presses = (data.clicks ?? []) as {
    ot: number
    st: number
    x: number
    y: number
    sp?: Space
  }[]
  const primary = data.cursorSpace as Space
  return presses.map((p) => {
    const [level, x, y, c, sx, sy] = track?.keyframes.length
      ? sample(track, p.ot, lerpArray)
      : [1, 0.5, 0.5, 0]
    const screen = sx == null || sy == null ? undefined : { x: sx, y: sy }
    const v = zoomViewport(level, x, y, layout, camera, c, screen)
    const sp = p.sp ?? primary
    const nx = ((layout.dx + (p.x / sp.w) * layout.dw) / layout.W - v.x) / v.w
    const ny = ((layout.dy + (p.y / sp.h) * layout.dh) / layout.H - v.y) / v.h
    return { at: p.ot, source: p.st, margin: Math.min(nx, ny, 1 - nx, 1 - ny) }
  })
}

function orderedClicks(doc: ProjectDoc) {
  const { meta, cursor } = doc.source
  const steps = meta.steps?.filter((s) => s.do === 'click') ?? []
  const downs = cursor.filter((e) => e.type === 'down')
  if (
    !steps.length ||
    steps.length !== downs.length ||
    steps.some((s) => !s.id) ||
    new Set(steps.map((s) => s.id)).size !== steps.length
  )
    return []
  return downs.map((e, i) => ({
    id: steps[i].id,
    t: e.t / 1000,
    x: e.x / meta.width,
    y: e.y / meta.height,
  }))
}

/** Only repair a demonstrably lost target on identical, unambiguous runs. Never
 * disturb a good crop or automatically move a multi-source / re-ordered edit. */
export function reviewReuse(
  prev: ProjectDoc,
  doc: ProjectDoc,
  flags: string[],
) {
  const old = orderedClicks(prev),
    next = orderedClicks(doc)
  const same =
    old.length > 0 &&
    old.length === next.length &&
    old.every((p, i) => p.id === next[i].id)
  if (!same && old.length && next.length && prev.overlays?.length)
    flags.push(
      'Click order or identity changed. Check each caption against the visible result, even when its output time stayed fixed.',
    )
  let presses = pressMargins(doc)
  if (
    same &&
    !doc.media?.length &&
    !prev.media?.length &&
    !doc.tilt?.length &&
    presses.some((p) => p.margin < 0)
  ) {
    const clamp = (n: number) => Math.min(1, Math.max(0, n))
    const changed: string[] = []
    const zoom = doc.zoom.map((z) => {
      if (
        z.source !== 'manual' ||
        z.media ||
        !presses.some(
          (p) => p.margin < 0 && p.source >= z.in && p.source <= z.out,
        )
      )
        return z
      const i = next.findIndex((p) => p.t >= z.in && p.t <= z.out)
      if (i < 0) return z
      const a = old[i],
        b = next[i]
      changed.push(z.id)
      return { ...z, cx: clamp(z.cx + b.x - a.x), cy: clamp(z.cy + b.y - a.y) }
    })
    if (changed.length) {
      const check = pressMargins({ ...doc, zoom })
      if (
        check.length === presses.length &&
        check.every((p, i) => p.margin >= Math.min(0, presses[i].margin)) &&
        check.some((p, i) => p.margin >= 0 && presses[i].margin < 0)
      ) {
        doc.zoom = zoom
        presses = check
        flags.push(
          'Reframed ' +
            changed.join(', ') +
            ' after controls moved. Inspect the whole control group and result with vos frames.',
        )
      }
    }
  }
  for (const p of presses)
    if (p.margin < 0)
      flags.push(
        'Press outside the camera at ' +
          p.at.toFixed(3) +
          's output. Widen the shot or re-aim the zoom.',
      )
  // A new recording owns the timing and files. Keep the mix only for the
  // same stretch of the same page source, never by array index or title.
  const prior = prev.audio.filter((a) => a.source === 'page')
  let matched = 0
  for (const a of doc.audio) {
    if (a.source !== 'page') continue
    const saved = prior.find(
      (p) => p.id === a.id && p.key === a.key && p.in === a.in,
    )
    if (!saved) continue
    matched++
    a.gain = saved.gain

    const length = Math.max(0, a.out - a.in)
    a.fadeIn = Math.min(length, saved.fadeIn ?? 0)
    a.fadeOut = Math.min(length - a.fadeIn, saved.fadeOut ?? 0)
  }
  if (
    matched !== prior.length ||
    matched !== doc.audio.filter((a) => a.source === 'page').length
  )
    flags.push(
      'Page sound changed. Check the replacement, gain and fades against the new ending.',
    )
  if (prev.export && doc.export) {
    doc.export.resolution = prev.export.resolution
    withFittingExport(doc)
    if (doc.export.resolution !== prev.export.resolution)
      flags.push(
        'Fitted export to the new footage at ' + doc.export.resolution + '.',
      )
  }
}
