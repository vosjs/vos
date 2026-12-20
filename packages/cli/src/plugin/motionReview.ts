import {
  cursorOffAlpha,
  ratedSegments,
  smoothCursor,
  type ProjectDoc,
  type CursorEvent,
} from '@vosjs/studio-core'

/** Review the final edit, including repeated passes and split speed spans.
 * This is advice about pointer travel in the footage's coordinates. Camera
 * framing, occlusion and whether a hold teaches something need visual review. */
export function motionReview(doc: ProjectDoc): string[] {
  if (!doc.cursor?.visible) return []
  let t = 0
  const pieces = ratedSegments(doc).map((seg) => {
    const start = t,
      rate = seg.rate ?? 1
    t += (seg.out - seg.in) / rate
    return { ...seg, media: (seg as { media?: string }).media, start, rate }
  })
  const findings: {
    press: number
    travel: number
    near: number
    frames: number
  }[] = []
  for (const [media, src] of [
    [undefined, doc.source] as const,
    ...(doc.media ?? []).map((m) => [m.id, m] as const),
  ]) {
    if (
      !Array.isArray(src?.cursor) ||
      !src.cursor.some((e) => e?.type === 'down')
    )
      continue
    const ev: CursorEvent[] = src.cursor.filter(
      (e) =>
        e &&
        ['move', 'down', 'up'].includes(e.type) &&
        Number.isFinite(e.t) &&
        Number.isFinite(e.x) &&
        Number.isFinite(e.y),
    )
    const path = smoothCursor(ev, {
      factor: doc.cursor.smoothing,
      contact: doc.cursor.contact,
      preserveTiming: doc.cursor.preserveTiming,
      dragDelayMs: doc.cursor.dragDelayMs,
      precision: doc.cursor.precision?.filter((r) => r.media === media),
      clickSnap:
        doc.cursor.clickFx?.style !== 'none' || doc.cursor.clickFx?.press,
    })
    // Walk backwards within this showing only. A cut invalidates an
    // approach crossing the seam, a change of rate does not.
    function output(i: number, source: number): number | undefined {
      while (
        i > 0 &&
        source < pieces[i].in &&
        pieces[i - 1].media === media &&
        Math.abs(pieces[i - 1].out - pieces[i].in) < 1e-6
      )
        i--
      const p = pieces[i]
      if (source >= p.in && source <= p.out)
        return p.start + (source - p.in) / p.rate
    }
    let end = 0
    for (const [j, down] of ev.entries()) {
      if (down.type !== 'down') continue
      const at = down.t / 1000
      while (end < path.length && path[end].t <= at) end++
      let k = j - 1
      while (
        k >= 0 &&
        ev[k].type === 'move' &&
        Math.hypot(ev[k].x - down.x, ev[k].y - down.y) <= 3
      )
        k--
      if (k < 0 || ev[k].type !== 'move') continue
      while (k > 0 && ev[k - 1].type === 'move' && ev[k].t - ev[k - 1].t <= 90)
        k--
      const a = ev[k],
        dx = down.x - a.x,
        dy = down.y - a.y,
        len = dx * dx + dy * dy
      if (len < 400) continue
      let start: number | undefined, arrival: number | undefined
      let y = 1,
        time = at
      for (let h = end - 1; h >= 0 && path[h].t >= a.t / 1000 - 0.25; h--) {
        const p = path[h],
          x = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len
        const cross = (v: number) => p.t + ((time - p.t) * (v - x)) / (y - x)
        if (x < 0.95 && y >= 0.95 && arrival === undefined)
          arrival = cross(0.95)
        if (x < 0.05 && y >= 0.05) {
          start = cross(0.05)
          break
        }
        y = x
        time = p.t
      }
      if (start === undefined || arrival === undefined) continue
      for (const [i, p] of pieces.entries()) {
        if (p.media !== media || at < p.in || at >= p.out) continue
        const press = p.start + (at - p.in) / p.rate
        if (cursorOffAlpha(doc.cursor.off, press) < 0.5) continue
        const begin = output(i, start),
          arrive = output(i, arrival)
        if (begin === undefined || arrive === undefined) continue
        const travel = arrive - begin
        findings.push({
          press,
          travel,
          near: press - arrive,
          frames: travel * (doc.export?.fps || 30),
        })
      }
    }
  }
  findings.sort((a, b) => a.press - b.press)
  const notes: string[] = []
  let long = 0,
    short = 0
  for (const f of findings) {
    const stamp = f.press.toFixed(2) + 's'
    long = f.near > 0.6 ? long + 1 : 0
    short = f.travel < 0.12 ? short + 1 : 0
    if (long === 3)
      notes.push(
        'Motion near ' +
          stamp +
          ' — three consecutive approaches reach 95% more than 600 ms before pressing. Keep real previews, review repeated hover then click.',
      )
    if (short === 3)
      notes.push(
        'Motion near ' +
          stamp +
          ' — three consecutive approaches under 120 ms. Protect the gesture and compress the gaps instead.',
      )
    if (f.frames < 4)
      notes.push(
        'Motion at ' +
          stamp +
          ' — approach takes about ' +
          f.frames.toFixed(1) +
          ' export frames. Check at 1× and review the playback rate around contact.',
      )
  }
  return notes.length > 6
    ? [...notes.slice(0, 6), String(notes.length - 6) + ' more motion notes.']
    : notes
}
