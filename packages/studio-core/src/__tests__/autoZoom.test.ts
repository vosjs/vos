import { describe, expect, it } from 'vitest'
import { groupTrack, planAutoZoom } from '../planner/autoZoom'
import { CURSOR_IDLE_HOLD } from '../lower/cursorIdle'
import { SETTLE_EPS, SETTLE_MAX, smoothCursor } from '../planner/smoothing'
import type { CursorTrack } from '../types'

const W = 1920
const H = 1080

describe('planAutoZoom', () => {
  it('returns no spans when there are no clicks', () => {
    const track: CursorTrack = [{ t: 0, x: 1, y: 1, type: 'move' }]
    expect(planAutoZoom(track, { width: W, height: H })).toEqual([])
  })

  it('emits one auto-tagged span per click cluster (lead before, hold after)', () => {
    const track: CursorTrack = [
      {
        t: 1000,
        x: 960,
        y: 540,
        type: 'down',
        rect: { x: 900, y: 500, w: 120, h: 80 },
      },
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(spans).toHaveLength(1)
    expect(spans[0].id).toBe('z0')
    expect(spans[0].level).toBeGreaterThan(1)
    expect(spans[0].in).toBeCloseTo(0.75, 3) // click 1.0s − lead 0.25
    expect(spans[0].out).toBeCloseTo(2.2, 3) // click 1.0s + hold 1.2
    expect(spans[0].source).toBe('auto')
  })

  it('focuses the clicked element (rect center → normalized cx/cy)', () => {
    const track: CursorTrack = [
      {
        t: 500,
        x: 0,
        y: 0,
        type: 'down',
        rect: { x: 0, y: 0, w: 200, h: 100 },
      },
    ]
    const [span] = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(span.cx).toBeCloseTo(100 / W, 3) // rect center x = 100
    expect(span.cy).toBeCloseTo(50 / H, 3)
  })

  it('zooms more for a small element than a large one (element-aware level)', () => {
    const small = planAutoZoom(
      [
        {
          t: 500,
          x: 10,
          y: 10,
          type: 'down',
          rect: { x: 0, y: 0, w: 40, h: 20 },
        },
      ],
      { width: W, height: H, style: 'snappy' },
    )[0]
    const large = planAutoZoom(
      [
        {
          t: 500,
          x: 10,
          y: 10,
          type: 'down',
          rect: { x: 0, y: 0, w: 600, h: 350 },
        },
      ],
      { width: W, height: H, style: 'snappy' },
    )[0]
    expect(small.level).toBeGreaterThanOrEqual(large.level)
  })

  it('a cluster on a frame-sized element (a drag, a canvas) plans NO zoom', () => {
    // DRAG_FIT_LEVEL: the element fits the frame under 1.15×, so a zoom on
    // it says nothing — five real takes each carried a few of these.
    const canvas = { x: 40, y: 20, w: W - 80, h: H - 40 }
    const track: CursorTrack = []
    for (let t = 1000; t < 9000; t += 700) {
      track.push({ t, x: 300 + t / 10, y: 400, type: 'down', rect: canvas })
      // the cursor parks between drags — a pause, not a dwell to zoom on
      track.push({ t: t + 100, x: 300 + t / 10, y: 400, type: 'move' })
      track.push({ t: t + 650, x: 302 + t / 10, y: 400, type: 'move' })
    }
    track.push({ t: 9500, x: 1700, y: 900, type: 'move' })
    expect(
      planAutoZoom(track, { width: W, height: H, style: 'snappy' }),
    ).toEqual([])
    // A typing session on a wide field is still a target (the field is the
    // moment), never subject to the drag rule.
    const field = { x: 40, y: 300, w: W - 80, h: 40 }
    const typing: CursorTrack = [
      { t: 1000, x: 500, y: 320, type: 'down', rect: field },
      { t: 1400, x: 500, y: 320, type: 'key', rect: field },
      { t: 1900, x: 500, y: 320, type: 'key', rect: field },
      { t: 2500, x: 500, y: 320, type: 'key', rect: field },
    ]
    expect(planAutoZoom(typing, { width: W, height: H })).toHaveLength(1)
  })

  it('merges clustered clicks into a single sustained span', () => {
    const track: CursorTrack = [
      {
        t: 1000,
        x: 960,
        y: 540,
        type: 'down',
        rect: { x: 900, y: 500, w: 100, h: 80 },
      },
      {
        t: 1500,
        x: 970,
        y: 545,
        type: 'down',
        rect: { x: 900, y: 500, w: 100, h: 80 },
      },
      {
        t: 1900,
        x: 965,
        y: 542,
        type: 'down',
        rect: { x: 900, y: 500, w: 100, h: 80 },
      },
    ]
    const spans = planAutoZoom(track, {
      width: W,
      height: H,
      style: 'snappy',
      clusterGap: 1.2,
    })
    expect(spans).toHaveLength(1) // one cluster → one span, not 3 separate zooms
    expect(spans[0].out).toBeCloseTo(3.1, 3) // last click 1.9s + hold 1.2
  })

  it('is deterministic (same track → identical spans)', () => {
    const track: CursorTrack = [
      {
        t: 800,
        x: 100,
        y: 100,
        type: 'down',
        rect: { x: 50, y: 50, w: 100, h: 100 },
      },
    ]
    expect(
      planAutoZoom(track, { width: W, height: H, style: 'snappy' }),
    ).toEqual(planAutoZoom(track, { width: W, height: H, style: 'snappy' }))
  })

  it('suggests a point zoom for a click-less dwell (parked cursor = sample gap)', () => {
    // The recorder's distance gate means a parked cursor emits no samples: the
    // dwell is the 2s gap between the tiny drift at t=1..2s and the break at
    // 3s; the sample at t=0 is the cursor arriving (the opening run, which
    // never dwells).
    const track: CursorTrack = [
      { t: 0, x: 0.1 * W, y: 0.1 * H, type: 'move' },
      { t: 1000, x: 0.5 * W, y: 0.5 * H, type: 'move' },
      { t: 2000, x: 0.5 * W + 2, y: 0.5 * H, type: 'move' },
      { t: 3000, x: 0.9 * W, y: 0.9 * H, type: 'move' },
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(spans).toHaveLength(1)
    expect(spans[0].id).toBe('d0')
    expect(spans[0].source).toBe('auto')
    expect(spans[0].cx).toBeCloseTo(0.5, 2)
    expect(spans[0].level).toBeCloseTo(2.2, 2) // no rect → planner ceiling
  })

  it('two presses in one step are one beat: they join past the gap while they fit', () => {
    const btn = { x: 900, y: 500, w: 120, h: 80 }
    const near = { x: 1000, y: 520, w: 120, h: 80 }
    const track: CursorTrack = [
      { t: 1000, x: 960, y: 540, type: 'down', rect: btn },
      { t: 1080, x: 960, y: 540, type: 'up', rect: btn },
      // 2.6 s later, past the glide gap, the dialog the click opened is
      // pressed: the same step, one window.
      { t: 3600, x: 1060, y: 560, type: 'down', rect: near },
      { t: 3680, x: 1060, y: 560, type: 'up', rect: near },
    ]
    const opts = {
      width: W,
      height: H,
      clusterGap: 1.5,
      typingGap: 1.5,
      typingZoom: true,
      targetFill: 0.6,
    }
    expect(groupTrack(track, opts).clusters).toHaveLength(2)
    const together = groupTrack(track, {
      ...opts,
      steps: [
        {
          step: 0,
          id: 'open',
          do: 'click',
          selector: '#open',
          tStart: 0.9,
          tEnd: 4.0,
        },
      ],
    })
    expect(together.clusters).toHaveLength(1)
    expect(together.clusters[0]).toHaveLength(2)
  })

  it('on a scripted take, a park before the first step is the cursor arriving, never a dwell', () => {
    const track: CursorTrack = [
      { t: 0, x: 10, y: 10, type: 'move' },
      { t: 200, x: 120, y: 60, type: 'move' },
      { t: 1400, x: 122, y: 61, type: 'move' },
      { t: 1500, x: 900, y: 600, type: 'move' },
      { t: 3800, x: 905, y: 602, type: 'move' },
      { t: 3900, x: 300, y: 300, type: 'move' },
    ]
    const bare = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(bare.filter((z) => z.id.startsWith('d'))).toHaveLength(2)
    const scripted = planAutoZoom(track, {
      width: W,
      height: H,
      style: 'glide',
      steps: [{ step: 0, do: 'hover', selector: '#a', tStart: 1.5, tEnd: 4.1 }],
    })
    const dwells = scripted.filter((z) => z.id.startsWith('d'))
    expect(dwells).toHaveLength(1)
    expect(dwells[0].in).toBeGreaterThanOrEqual(1.4)
  })

  it('proposes nothing over a stretch a program marked as play, and no span reaches into it', () => {
    const btn = { x: 900, y: 500, w: 120, h: 80 }
    const press = (t: number, x = 960, y = 540) =>
      [
        { t, x, y, type: 'down', rect: btn },
        { t: t + 80, x, y, type: 'up', rect: btn },
      ] as CursorTrack
    const track: CursorTrack = [
      { t: 0, x: 10, y: 10, type: 'move' },
      // Two presses that start the thing.
      ...press(1000),
      ...press(1600),
      // Play, 3 s to 12 s: presses all over, and a long rest mid-flight.
      ...press(4000, 300, 200),
      ...press(4600, 1500, 800),
      { t: 6000, x: 700, y: 400, type: 'move' },
      { t: 9000, x: 702, y: 401, type: 'move' },
      { t: 9100, x: 200, y: 900, type: 'move' },
      ...press(11000, 1200, 300),
      // Two presses after it.
      ...press(13000),
      ...press(13600),
      { t: 16000, x: 960, y: 540, type: 'move' },
    ]
    const opts = { width: W, height: H, style: 'glide' as const }
    const fly = { step: 1, id: 'fly', do: 'play', tStart: 3, tEnd: 12 }
    const unmarked = planAutoZoom(track, { ...opts, steps: [fly] })
    expect(unmarked.some((z) => z.in < 12 && z.out > 3.01)).toBe(true)

    const marked = planAutoZoom(track, {
      ...opts,
      steps: [{ ...fly, zoom: false }],
    })
    // Nothing shares a moment with the play; what frames the presses on
    // either side is still there, ending where the play begins.
    for (const z of marked) expect(z.out <= 3 || z.in >= 12).toBe(true)
    expect(marked.some((z) => z.out <= 3)).toBe(true)
    expect(marked.some((z) => z.in >= 12)).toBe(true)
    // A scripted wait marked the same is watched whole too: a long task,
    // whatever the pointer does meanwhile.
    const waited = planAutoZoom(track, {
      ...opts,
      steps: [{ ...fly, do: 'expect', zoom: false }],
    })
    expect(waited).toEqual(marked)
    // On a gesture the mark is still the plan verb's to reject, said in
    // its report.
    const scripted = planAutoZoom(track, {
      ...opts,
      steps: [{ ...fly, do: 'click', zoom: false }],
    })
    expect(scripted).toEqual(unmarked)
  })

  it('never dwells on the opening run (the parked cursor before the first move)', () => {
    // A CLI take's synthetic cursor rests at the corner until the first
    // step; six of eight real takes opened on a corner zoom at the ceiling.
    const track: CursorTrack = [
      { t: 0, x: 0.04 * W, y: 0.06 * H, type: 'move' },
      { t: 1500, x: 0.5 * W, y: 0.5 * H, type: 'move' },
      { t: 1600, x: 0.9 * W, y: 0.9 * H, type: 'move' },
    ]
    expect(
      planAutoZoom(track, { width: W, height: H, style: 'glide' }),
    ).toEqual([])
  })

  it('drops dwells that would overlap a click span', () => {
    const track: CursorTrack = [
      { t: 0, x: 0.5 * W, y: 0.5 * H, type: 'move' },
      { t: 900, x: 0.5 * W + 2, y: 0.5 * H, type: 'move' },
      {
        t: 1000,
        x: 0.5 * W,
        y: 0.5 * H,
        type: 'down',
        rect: { x: 900, y: 500, w: 100, h: 80 },
      },
      { t: 2000, x: 0.9 * W, y: 0.9 * H, type: 'move' },
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(spans).toHaveLength(1) // the click span only — the dwell overlaps it
    expect(spans[0].id).toBe('z0')
  })

  it('glide: merges an activity session into ONE span and rides the cursor', () => {
    // Three clicks ~1.5s apart — separate clusters under snappy (gap 1.2) but
    // ONE session under glide (gap 3.0, the Cursorful window).
    const rect = { x: 900, y: 500, w: 120, h: 80 }
    const track: CursorTrack = [
      { t: 1000, x: 960, y: 540, type: 'down', rect },
      { t: 2500, x: 400, y: 300, type: 'down', rect },
      { t: 4000, x: 1500, y: 800, type: 'down', rect },
    ]
    const glide = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(glide).toHaveLength(1)
    expect(glide[0].in).toBeCloseTo(0.65, 3) // click 1.0s − lead 0.35
    expect(glide[0].out).toBeCloseTo(5.2, 3) // last click 4.0s + hold 1.2
    expect(glide[0].focusMode).toBe('auto') // camera follows the cursor
    expect(glide[0].level).toBeLessThanOrEqual(1.8) // modest ceiling
    const snappy = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(snappy.length).toBeGreaterThan(1)
    expect(snappy[0].focusMode).toBeUndefined()
  })

  it('glide: a lone click earns a zoom (the button press people miss when it goes)', () => {
    // The ≥2-click rule glide carried was never in effect on a recorded
    // take: the recorder counted each press twice. Every style is 1 now.
    const track: CursorTrack = [
      {
        t: 1000,
        x: 960,
        y: 540,
        type: 'down',
        rect: { x: 900, y: 500, w: 120, h: 80 },
      },
      { t: 8000, x: 100, y: 100, type: 'move' },
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans).toHaveLength(1)
    expect(spans[0].in).toBeCloseTo(0.65, 3)
    expect(spans[0].out).toBeCloseTo(2.2, 3)
  })

  it('a surface press inside a target chain sets aside only itself', () => {
    // The first five seconds of a real take (2026-09-11): four presses on
    // buttons around ONE press on an 826×630 panel of a 1684×908 frame. The
    // cluster-wide drag test read the chain's largest element and threw all
    // five away; the per-press test keeps the four and reserves the one.
    const w = 1684
    const h = 908
    const track: CursorTrack = [
      {
        t: 1025,
        x: 443,
        y: 416,
        type: 'down',
        rect: { x: 414, y: 390, w: 40, h: 40 },
      },
      {
        t: 2195,
        x: 783,
        y: 310,
        type: 'down',
        rect: { x: 593, y: 167, w: 826, h: 630 },
      },
      {
        t: 3161,
        x: 783,
        y: 286,
        type: 'down',
        rect: { x: 765, y: 273, w: 36, h: 31 },
      },
      {
        t: 3786,
        x: 835,
        y: 371,
        type: 'down',
        rect: { x: 814, y: 357, w: 162, h: 33 },
      },
      {
        t: 4494,
        x: 463,
        y: 320,
        type: 'down',
        rect: { x: 281, y: 305, w: 278, h: 40 },
      },
      { t: 9000, x: 100, y: 100, type: 'move' },
    ]
    const spans = planAutoZoom(track, { width: w, height: h, style: 'glide' })
    expect(spans).toHaveLength(1)
    expect(spans[0].id).toBe('z0')
    expect(spans[0].in).toBeCloseTo(0.675, 3) // first button 1.025 − lead 0.35
    expect(spans[0].out).toBeCloseTo(5.694, 3) // last button 4.494 + hold 1.2
    expect(spans[0].level).toBe(1.8) // the buttons' level, never the panel's
    const g = groupTrack(track, {
      width: w,
      height: h,
      clusterGap: 3,
      typingGap: 2.5,
      typingZoom: true,
      targetFill: 0.42,
    })
    expect(g.clusters.map((c) => c.length)).toEqual([4])
    expect(g.surfaces.map((c) => c.length)).toEqual([1])
    expect(g.surfaces[0][0].t).toBe(2.195)
  })

  it('presses that cannot share one window are separate beats, however close in time', () => {
    // The real take: an avatar in the bottom-left corner, a heading at the
    // top, a tile in the middle, 2 s apart. Time alone merged them into one
    // span aimed at their midpoint, which framed none of them.
    const w = 1280
    const h = 720
    const track: CursorTrack = [
      {
        t: 2096,
        x: 36,
        y: 688,
        type: 'down',
        rect: { x: 20, y: 672, w: 32, h: 32 },
      },
      {
        t: 4181,
        x: 256,
        y: 52,
        type: 'down',
        rect: { x: 224, y: 41.6, w: 63.3, h: 20.8 },
      },
      {
        t: 5450,
        x: 341,
        y: 360,
        type: 'down',
        rect: { x: 224, y: 294.1, w: 234, h: 131.6 },
      },
      { t: 8000, x: 341, y: 360, type: 'move' },
    ]
    const g = groupTrack(track, {
      width: w,
      height: h,
      clusterGap: 3,
      typingGap: 2.5,
      typingZoom: true,
      targetFill: 0.42,
      minLevel: 1.3,
    })
    // The corner press stands alone; the heading and the tile are 53% of
    // the frame apart, which one window holds at 1.59×, so they are one beat.
    expect(g.clusters.map((c) => c.length)).toEqual([1, 2])
    const spans = planAutoZoom(track, { width: w, height: h, style: 'glide' })
    expect(spans.map((z) => z.id)).toEqual(['z0', 'z1'])
    // the corner span is aimed at its own press, never a midpoint
    expect(spans[0].cx).toBeCloseTo(36 / w, 2)
    expect(spans[0].cy).toBeCloseTo(688 / h, 2)
    // the pair's level comes down to what holds both
    expect(spans[1].level).toBeLessThanOrEqual(1.6)
    expect(spans[1].level).toBeGreaterThanOrEqual(1.3)
    // the same three presses on one row still chain into one span
    const row: CursorTrack = track.map((e, i) =>
      e.type === 'down'
        ? { ...e, y: 360, rect: { x: 300 + i * 120, y: 344, w: 80, h: 32 } }
        : e,
    )
    expect(
      planAutoZoom(row, { width: w, height: h, style: 'glide' }),
    ).toHaveLength(1)
  })

  it('two beats that cannot share a window but sit a second apart never overlap', () => {
    // The corner avatar and the heading pressed 1.3 s apart: two spans by
    // the cluster rule, and the first ends where the second enters.
    const w = 1280
    const h = 720
    const track: CursorTrack = [
      {
        t: 7900,
        x: 36,
        y: 688,
        type: 'down',
        rect: { x: 20, y: 672, w: 32, h: 32 },
      },
      {
        t: 9200,
        x: 256,
        y: 52,
        type: 'down',
        rect: { x: 224, y: 41.6, w: 63.3, h: 20.8 },
      },
      { t: 12000, x: 256, y: 52, type: 'move' },
    ]
    const spans = planAutoZoom(track, { width: w, height: h, style: 'glide' })
    expect(spans).toHaveLength(2)
    expect(spans[0].out).toBeLessThanOrEqual(spans[1].in)
    expect(spans[0].out).toBe(spans[1].in)
  })

  it('no span runs past the footage', () => {
    // The last press 0.7 s before the footage ends: its hold would run
    // past the end, and the cursor track cannot say where the end is.
    const track: CursorTrack = [
      {
        t: 8900,
        x: 256,
        y: 52,
        type: 'down',
        rect: { x: 224, y: 41.6, w: 63.3, h: 20.8 },
      },
      { t: 9000, x: 256, y: 52, type: 'up' },
    ]
    const free = planAutoZoom(track, {
      width: 1280,
      height: 720,
      style: 'glide',
    })
    expect(free[0].out).toBeGreaterThan(9.676)
    const held = planAutoZoom(track, {
      width: 1280,
      height: 720,
      style: 'glide',
      duration: 9.676,
    })
    expect(held).toHaveLength(1)
    expect(held[0].out).toBe(9.676)
  })

  it('two targets that share a window only at a lower level get that level', () => {
    // Two buttons 40% of the frame apart: one beat, but 1.8× would show one
    // of them at the edge, so the level comes down to what holds both.
    const w = 1280
    const h = 720
    const track: CursorTrack = [
      {
        t: 1000,
        x: 300,
        y: 360,
        type: 'down',
        rect: { x: 280, y: 344, w: 40, h: 32 },
      },
      {
        t: 2000,
        x: 900,
        y: 360,
        type: 'down',
        rect: { x: 880, y: 344, w: 40, h: 32 },
      },
      { t: 6000, x: 900, y: 360, type: 'move' },
    ]
    const [span, ...rest] = planAutoZoom(track, {
      width: w,
      height: h,
      style: 'glide',
    })
    expect(rest).toHaveLength(0)
    // union 640 px wide of 1280: fits within 0.85 of the window at ≤ 1.7×
    expect(span.level).toBeCloseTo(1.7, 2)
    expect(span.cx).toBeCloseTo(600 / w, 2)
  })

  it('a press seen twice (a pointer and its mouse echo) is one press', () => {
    // The extension recorded every click as a pair 0-1 ms apart, ≤1 px
    // apart. A real double-click, 200 ms apart, stays two presses.
    const rect = { x: 900, y: 500, w: 120, h: 80 }
    const echo: CursorTrack = [
      { t: 1025, x: 443, y: 416, type: 'down', rect },
      { t: 1026, x: 442, y: 416, type: 'down', rect },
      { t: 8000, x: 100, y: 100, type: 'move' },
    ]
    const dbl: CursorTrack = [
      { t: 1025, x: 443, y: 416, type: 'down', rect },
      { t: 1225, x: 443, y: 416, type: 'down', rect },
      { t: 8000, x: 100, y: 100, type: 'move' },
    ]
    const opts = {
      width: W,
      height: H,
      clusterGap: 3,
      typingGap: 2.5,
      typingZoom: true,
      targetFill: 0.42,
    }
    expect(groupTrack(echo, opts).clusters.map((c) => c.length)).toEqual([1])
    expect(groupTrack(dbl, opts).clusters.map((c) => c.length)).toEqual([2])
    // and the zoom is the same either way
    expect(planAutoZoom(echo, { width: W, height: H, style: 'glide' })).toEqual(
      planAutoZoom(
        echo.filter((_, i) => i !== 1),
        { width: W, height: H, style: 'glide' },
      ),
    )
  })

  it('none: the planner emits nothing (manual zooms only)', () => {
    const rect = { x: 900, y: 500, w: 120, h: 80 }
    const track: CursorTrack = [
      { t: 1000, x: 960, y: 540, type: 'down', rect },
      { t: 1500, x: 970, y: 545, type: 'down', rect },
    ]
    expect(planAutoZoom(track, { width: W, height: H, style: 'none' })).toEqual(
      [],
    )
  })

  it('params overrides win over the named style (the Custom seam)', () => {
    const track: CursorTrack = [
      {
        t: 1000,
        x: 960,
        y: 540,
        type: 'down',
        rect: { x: 900, y: 500, w: 120, h: 80 },
      },
      { t: 8000, x: 100, y: 100, type: 'move' },
    ]
    // glide zooms the lone click…
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans).toHaveLength(1)
    expect(spans[0].focusMode).toBe('auto')
    // …unless a doc.zoomParams override asks for a cluster (the rest of
    // glide still applies to what survives)
    expect(
      planAutoZoom(track, {
        width: W,
        height: H,
        style: 'glide',
        params: { minClusterClicks: 2 },
      }),
    ).toEqual([])
  })

  it('emits nothing for continuous motion (no clicks, no rests)', () => {
    const track: CursorTrack = Array.from({ length: 20 }, (_, i) => ({
      t: i * 200,
      x: (i / 20) * W,
      y: (i / 20) * H,
      type: 'move' as const,
    }))
    expect(planAutoZoom(track, { width: W, height: H })).toEqual([])
  })
})

describe('planAutoZoom — typing sessions (TZ)', () => {
  // A text field and its center, the shape the extension's `key` pings carry.
  const FIELD = { x: 800, y: 500, w: 320, h: 40 }
  const FX = 960
  const FY = 520
  const ping = (t: number, rect = FIELD): CursorTrack[number] => ({
    t,
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    type: 'key',
    rect,
  })

  it('ignores a burst of scripted shortcuts at the parked cursor (Flowboard)', () => {
    const track: CursorTrack = [32382, 32563, 33136].map((t) => ({
      t,
      x: 650,
      y: 470,
      type: 'key',
    }))
    const steps = [
      { step: 0, do: 'press', tStart: 32.382, tEnd: 33.13 },
      { step: 1, do: 'press', tStart: 33.136, tEnd: 34.124 },
    ]
    const opts = { width: W, height: H, steps }
    expect(planAutoZoom(track, opts)).toEqual([])
    expect(planAutoZoom(track, { ...opts, steps: null })).toHaveLength(1)
    for (const change of [
      { do: 'type' },
      { skipped: true },
      { frame: FIELD },
    ]) {
      expect(
        planAutoZoom(track, {
          ...opts,
          steps: [{ ...steps[0], ...change }, steps[1]],
        }),
      ).toHaveLength(1)
    }
    expect(
      planAutoZoom(
        track.map((e) => ping(e.t)),
        opts,
      ),
    ).toHaveLength(1)
  })

  it('keeps a short scripted label on the field, away from the Escape keys', () => {
    const track: CursorTrack = [ping(12520), ping(12872), ping(12957)]
    const opts = { width: W, height: H }
    const label = { step: 11, do: 'type', tStart: 12.476, tEnd: 13.427 }
    expect(planAutoZoom(track, opts)).toEqual([])
    expect(planAutoZoom(track, { ...opts, steps: [label] })).toHaveLength(1)
    for (const change of [
      { do: 'press' },
      { skipped: true },
      { tEnd: 12.96 },
    ]) {
      expect(
        planAutoZoom(track, {
          ...opts,
          steps: [{ ...label, ...change }],
        }),
      ).toEqual([])
    }
  })

  it('click into a field then type = ONE span entering at the click (glide)', () => {
    // glide's ≥2-click rule would drop this lone click, and the keystrokes
    // emit no cursor motion — the exact moment that used to get no camera.
    const track: CursorTrack = [
      { t: 1000, x: FX, y: FY, type: 'down', rect: FIELD },
      ping(1300),
      ping(1700),
      ping(2100),
      ping(2600),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans).toHaveLength(1)
    expect(spans[0].id).toBe('k0')
    expect(spans[0].in).toBeCloseTo(0.65, 3) // absorbed click 1.0s − lead 0.35
    expect(spans[0].out).toBeCloseTo(3.7, 3) // last ping 2.6s + typingHold 1.1
    expect(spans[0].cx).toBeCloseTo(FX / W, 3) // frames the FIELD
    expect(spans[0].cy).toBeCloseTo(FY / H, 3)
    expect(spans[0].focusMode).toBeUndefined() // never follows a parked cursor
    expect(spans[0].source).toBe('auto')
  })

  it('holds through a thinking pause shorter than typingGap', () => {
    const track: CursorTrack = [
      ping(1000),
      ping(1400),
      ping(3800), // 2.4s of silence — under glide's 2.5s gap
      ping(4300),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans).toHaveLength(1)
    expect(spans[0].out).toBeCloseTo(5.4, 3)
  })

  it('splits on a pause longer than typingGap — two chained beats', () => {
    const track: CursorTrack = [
      ping(1000),
      ping(1600),
      ping(5000), // 3.4s of silence — past glide's 2.5s gap
      ping(5700),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans.map((s) => s.id)).toEqual(['k0', 'k1'])
  })

  it('a lone Enter or a sub-half-second burst earns nothing', () => {
    const track: CursorTrack = [ping(1000), ping(5000), ping(5300)]
    expect(
      planAutoZoom(track, { width: W, height: H, style: 'glide' }),
    ).toEqual([])
    // …and 'none' still silences everything.
    const typed: CursorTrack = [ping(1000), ping(1600), ping(2400)]
    expect(planAutoZoom(typed, { width: W, height: H, style: 'none' })).toEqual(
      [],
    )
  })

  it('frames the field element-aware: wide bar → gentle, small box → tight', () => {
    const wide = { x: 160, y: 40, w: 1600, h: 60 }
    const small = { x: 860, y: 40, w: 200, h: 40 }
    const wideSpan = planAutoZoom([ping(1000, wide), ping(1700, wide)], {
      width: W,
      height: H,
      style: 'glide',
    })[0]
    const smallSpan = planAutoZoom([ping(1000, small), ping(1700, small)], {
      width: W,
      height: H,
      style: 'glide',
    })[0]
    // Wide fields clamp to the TYPING floor (1.4), above glide's click
    // minLevel (1.3) — the field being typed into reads a notch punchier.
    expect(wideSpan.level).toBeCloseTo(1.4, 2)
    expect(smallSpan.level).toBeCloseTo(1.8, 2) // capped at glide's maxLevel
  })

  it('typingMinLevel is a zoomParams knob like the rest (the Custom seam)', () => {
    const wide = { x: 160, y: 40, w: 1600, h: 60 }
    const span = planAutoZoom([ping(1000, wide), ping(1700, wide)], {
      width: W,
      height: H,
      style: 'glide',
      params: { typingMinLevel: 1.6 },
    })[0]
    expect(span.level).toBeCloseTo(1.6, 2)
  })

  it('switching fields splits the session and the spans chain edge-to-edge', () => {
    const fieldA = { x: 100, y: 280, w: 200, h: 40 }
    const fieldB = { x: 100, y: 680, w: 200, h: 40 }
    const track: CursorTrack = [
      ping(1000, fieldA),
      ping(1600, fieldA),
      ping(1900, fieldB), // tab to the next form field
      ping(2600, fieldB),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'glide' })
    expect(spans.map((s) => s.id)).toEqual(['k0', 'k1'])
    // The earlier span cedes its hold to the next field's entry — adjacency,
    // which the lowering's chainGap turns into a field-to-field pan.
    expect(spans[0].out).toBeCloseTo(spans[1].in, 3)
    expect(spans[0].cy).toBeLessThan(spans[1].cy)
  })

  it('reserves its window against the parked-cursor dwell (wrong-target fix)', () => {
    // The mouse parks at (300,300) while typing happens in the field — the
    // dwell detector would zoom the parked DOT, not the field.
    const parked: CursorTrack = [
      { t: 0, x: 1200, y: 800, type: 'move' }, // arriving (the opening run)
      { t: 100, x: 300, y: 300, type: 'move' },
      { t: 500, x: 302, y: 300, type: 'move' },
      { t: 2500, x: 1700, y: 900, type: 'move' },
    ]
    const typed: CursorTrack = [
      ...parked.slice(0, 3),
      ping(800),
      ping(1300),
      ping(1900),
      parked[3],
    ]
    const without = planAutoZoom(typed, {
      width: W,
      height: H,
      style: 'glide',
      params: { typingZoom: false },
    })
    expect(without.map((s) => s.id)).toEqual(['d0']) // the wrong-target dwell
    const spans = planAutoZoom(typed, { width: W, height: H, style: 'glide' })
    expect(spans.map((s) => s.id)).toEqual(['k0']) // the field wins
    expect(spans[0].cx).toBeCloseTo(FX / W, 3)
  })

  it('merges with a same-field click span (union extents, typing focus)', () => {
    const track: CursorTrack = [
      { t: 800, x: FX, y: FY, type: 'down', rect: FIELD },
      { t: 1200, x: FX, y: FY, type: 'down', rect: FIELD },
      ping(1500),
      ping(2200),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(spans).toHaveLength(1)
    expect(spans[0].id).toBe('k0')
    expect(spans[0].in).toBeCloseTo(0.55, 3) // first click 0.8s − lead 0.25
    expect(spans[0].out).toBeCloseTo(3.1, 3) // last ping 2.2s + typingHold 0.9
  })

  it('cedes the overlap to a different-field click beat (travel by pan)', () => {
    const button = { x: 1500, y: 900, w: 120, h: 40 }
    const track: CursorTrack = [
      ping(1000),
      ping(1600),
      { t: 2000, x: 1560, y: 920, type: 'down', rect: button },
      ping(2400),
      ping(3200),
    ]
    const spans = planAutoZoom(track, { width: W, height: H, style: 'snappy' })
    expect(spans.map((s) => s.id)).toEqual(['k0', 'z0'])
    expect(spans[0].out).toBeCloseTo(spans[1].in, 3) // typing cedes at the click span
  })

  it('is deterministic with typing in the track', () => {
    const track: CursorTrack = [
      { t: 1000, x: FX, y: FY, type: 'down', rect: FIELD },
      ping(1300),
      ping(1900),
      { t: 4000, x: 100, y: 100, type: 'move' },
    ]
    expect(
      planAutoZoom(track, { width: W, height: H, style: 'glide' }),
    ).toEqual(planAutoZoom(track, { width: W, height: H, style: 'glide' }))
  })
})

describe('smoothCursor', () => {
  it('produces a fixed-cadence path bounded by the input range', () => {
    const track: CursorTrack = [
      { t: 0, x: 0, y: 0, type: 'move' },
      { t: 1000, x: 100, y: 0, type: 'move' },
    ]
    const pts = smoothCursor(track, { factor: 0.2, fps: 30 })
    expect(pts.length).toBeGreaterThan(20)
    expect(pts[0].t).toBeCloseTo(0, 3)
    // the response never passes the endpoint
    expect(Math.max(...pts.map((p) => p.x))).toBeLessThanOrEqual(100)
    expect(pts[pts.length - 1].x).toBeGreaterThan(50)
  })

  it('is deterministic', () => {
    const track: CursorTrack = [
      { t: 0, x: 0, y: 0, type: 'move' },
      { t: 500, x: 50, y: 50, type: 'move' },
    ]
    expect(smoothCursor(track)).toEqual(smoothCursor(track))
  })

  it('returns [] for an empty/position-less track', () => {
    expect(smoothCursor([{ t: 0, x: 0, y: 0, type: 'scroll' }])).toEqual([])
  })

  it('ignores typing pings — synthesized element centers never enter the path', () => {
    const withKeys: CursorTrack = [
      { t: 0, x: 0, y: 0, type: 'move' },
      { t: 500, x: 50, y: 50, type: 'move' },
      {
        t: 700,
        x: 900,
        y: 20,
        type: 'key',
        rect: { x: 800, y: 4, w: 200, h: 32 },
      },
    ]
    expect(smoothCursor(withKeys)).toEqual(smoothCursor(withKeys.slice(0, 2)))
  })

  // A travel that ends the track, as a take's last hover does: a move per
  // tick onto the target, and then nothing.
  const travel = (px: number, ms: number): CursorTrack => {
    const track: CursorTrack = []
    for (let t = 0; t <= ms; t += 16)
      track.push({ t, x: (px * t) / ms, y: 300, type: 'move' })
    track.push({ t: ms, x: px, y: 300, type: 'move' })
    return track
  }

  it('comes to rest on the last sample, with no later one to pull it there', () => {
    for (const [px, ms] of [
      [150, 250],
      [300, 250],
      [800, 560],
      [1400, 800],
    ]) {
      const pts = smoothCursor(travel(px, ms))
      const last = pts[pts.length - 1]
      expect(Math.hypot(px - last.x, 300 - last.y)).toBeLessThanOrEqual(
        SETTLE_EPS,
      )
      // it never passes where the pointer stopped
      expect(Math.max(...pts.map((p) => p.x))).toBeLessThanOrEqual(px)
    }
  })

  it('settles the same with a click to snap to, and stays on the click', () => {
    const track: CursorTrack = [
      ...travel(600, 420),
      { t: 430, x: 600, y: 300, type: 'down' },
      { t: 500, x: 600, y: 300, type: 'up' },
    ]
    const pts = smoothCursor(track, { clickSnap: true })
    const last = pts[pts.length - 1]
    expect(Math.hypot(600 - last.x, 300 - last.y)).toBeLessThanOrEqual(
      SETTLE_EPS,
    )
  })

  it('bounds the settle under the idle hold, however laggy the factor', () => {
    expect(SETTLE_MAX).toBeLessThan(CURSOR_IDLE_HOLD)
    const pts = smoothCursor(travel(1400, 800), { factor: 0.01 })
    expect(pts[pts.length - 1].t).toBeLessThanOrEqual(0.8 + SETTLE_MAX + 1e-6)
    // the default factor is home long before the bound
    const home = smoothCursor(travel(1400, 800))
    expect(home[home.length - 1].t).toBeLessThan(0.8 + SETTLE_MAX - 0.1)
  })

  it('adds nothing to a path already at rest when the track ends', () => {
    const parked: CursorTrack = [
      ...travel(300, 250),
      { t: 3000, x: 300, y: 300, type: 'move' },
    ]
    const pts = smoothCursor(parked)
    expect(pts[pts.length - 1].t).toBeCloseTo(3, 1)
    expect(pts[pts.length - 1].t).toBeLessThanOrEqual(3 + 1e-6)
    // and a lone sample is still one point
    expect(smoothCursor([{ t: 400, x: 5, y: 5, type: 'move' }])).toHaveLength(1)
  })
})
