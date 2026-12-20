import type { RecorderLocator } from './driver'
import { planReach } from './pace'

type Point = { x: number; y: number }
type Box = Point & { w: number; h: number }

/** Only for single primary clicks on large, unambiguous controls. Keep
 * the aim inside the central third. Approach a little short along the
 * incoming axis, with less bias across a narrow control. Reuse an
 * already acquired point on repeated clicks. No per-frame randomness. */
export function landingPoint(from: Point, r: Box) {
  if (Math.min(r.w, r.h) < 24 || r.w > 320 || r.h > 128) return
  const cx = r.x + r.w / 2,
    cy = r.y + r.h / 2
  const dx = cx - from.x,
    dy = cy - from.y
  const d = Math.hypot(dx, dy)
  if (Math.abs(dx) <= r.w / 6 && Math.abs(dy) <= r.h / 6) {
    if (d < 0.5) return
    return { ...from }
  }
  if (d < 36) return
  const side = Math.min(1, d / 450)
  const horizontal = (dx - dy * 0.38) / d
  const vertical = (dy + dx * 0.38) / d
  return {
    x: Math.round(cx - horizontal * Math.min(14, r.w * (0.09 + 0.05 * side))),
    y: Math.round(cy - vertical * Math.min(10, r.h * (0.08 + 0.05 * side))),
  }
}

/** A short memory per performer, in source coordinates only. Never learn
 * from a miss, or let one browser's gestures change another's timing. */
type Visit = { from: Point; to: Point; box: Box; choice: boolean }
export class ReachHistory {
  private visits: Visit[] = []

  remember(from: Point, to: Point, box: Box, choice: boolean) {
    if (Math.hypot(to.x - from.x, to.y - from.y) < 1) return
    this.visits.push({
      from: { ...from },
      to: { ...to },
      box: { ...box },
      choice,
    })
    if (this.visits.length > 6) this.visits.shift()
  }

  context(from: Point, to: Point, box: Box, choice: boolean) {
    const last = this.visits.at(-1)
    const near = (v: Visit) =>
      v.choice === choice &&
      Math.max(v.box.h, box.h) <= 1.35 * Math.min(v.box.h, box.h) &&
      Math.max(v.box.w, box.w) <= 1.65 * Math.min(v.box.w, box.w) &&
      Math.hypot((v.to.x - to.x) / box.w, (v.to.y - to.y) / box.h) < 2.8
    const familiar = this.visits.some(near)
    const adjacent =
      !!last &&
      near(last) &&
      Math.hypot(from.x - last.to.x, from.y - last.to.y) < 8
    // A drag or an explicit reveal can change the departure direction.
    const prev =
      last && Math.hypot(from.x - last.to.x, from.y - last.to.y) < 8
        ? last.from
        : last?.to
    const ax = from.x - (prev?.x ?? from.x),
      ay = from.y - (prev?.y ?? from.y)
    const dx = to.x - from.x,
      dy = to.y - from.y
    const scale = Math.hypot(ax, ay) * Math.hypot(dx, dy)
    return {
      familiar,
      adjacent,
      inspect: choice && !familiar,
      turn: scale ? (ax * dy - ay * dx) / scale : 0,
      along: scale ? (ax * dx + ay * dy) / scale : 0,
    }
  }
}

/** A straight projected reach with one bounded lateral bend. The preceding
 * direction sets the initial tangent. A first choice takes a little time
 * before departing, and reserves the end of the move for fine adjustment.
 * Familiar neighboring targets can be acquired in one shorter motion. */
export function planLanding(
  from: Point,
  to: Point,
  box: Box,
  viewport?: { width: number; height: number },
  history = new ReachHistory(),
  choice = false,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const d = Math.hypot(dx, dy)
  const base = planReach(dx, dy, box)
  const ux = dx / (d || 1),
    uy = dy / (d || 1)
  const { familiar, adjacent, inspect, turn, along } = history.context(
    from,
    to,
    box,
    choice,
  )
  const reversal = Math.max(0, -along)
  const depth = Math.min(1, d / 600)
  const fine = Math.min(1, 24 / Math.min(box.w, box.h))
  const direct = adjacent || (familiar && along > 0.65)
  const aspect = Math.abs(ux) - Math.abs(uy)
  // The bend is strongest after a turn. A reversal can retrace a path.
  const amount = adjacent
    ? 0.016
    : 0.06 + 0.044 * Math.abs(turn) + (inspect ? 0.015 : 0)
  const side = Math.abs(turn) > 0.18 ? -Math.sign(turn) : ux >= 0 ? 1 : -1
  let bend = side * Math.min(60, amount * d) * (1 - 0.33 * reversal)
  const skew = 0.48 * turn - 0.23 * along
  // Keep the cubic's control polygon inside the viewport. A curve whose
  // controls would cross an edge takes the direct route.
  if (viewport) {
    for (const k of [1, 2]) {
      const reach = (4 / 3) * bend * (1 + (k === 1 ? skew : -skew))
      const x = from.x + (dx * k) / 3 - uy * reach,
        y = from.y + (dy * k) / 3 + ux * reach
      if (x < 0 || x >= viewport.width || y < 0 || y >= viewport.height)
        bend = 0
    }
  }
  const power = Math.max(
    3,
    5.8 -
      0.85 * depth +
      0.72 * aspect +
      1.28 * turn +
      (inspect ? 2.45 : direct ? -1.45 : 0),
  )
  const trim = inspect ? 0.135 : direct ? 0 : 0.032 + fine * 0.098 * (1 + turn)
  const stage = inspect ? 0.44 : 0.19 + 0.12 * (1 + turn)
  const effort =
    (direct ? 0.93 : inspect ? 1.1 : 1) + 0.08 * reversal + 0.045 * turn
  // Budget observation separately from final target acquisition. Do not
  // add another pause when the pointer is already in the safe region.
  const observe = inspect
    ? 85 + 68 * fine + 35 * depth
    : familiar
      ? 0
      : 44 * reversal
  const settle =
    1.42 * base.lead +
    32 +
    35 * depth +
    (inspect ? 70 : direct ? -28 : 18 * turn + 6 * reversal)
  return {
    before: d ? Math.round(observe) : 0,
    ms: d ? Math.min(950, Math.round((30 + base.ms * 1.11) * effort)) : 0,
    lead: d ? Math.max(45, Math.round(settle)) : 0,
    progress(t: number) {
      // Both components are monotone, with zero velocity at their
      // endpoints. Blend a late correction without overshoot or drift.
      if (t <= 0 || t >= 1) return t
      const gross = 1 - (1 - t) ** power * (1 + power * t)
      const a = Math.max(0, (t - stage) / (1 - stage))
      return gross + (a * a * (3 - 2 * a) - gross) * trim
    },
    point(u: number) {
      const offset = 4 * u * (1 - u) * bend * (1 + skew * (1 - 2 * u))
      return {
        x: from.x + dx * u - uy * offset,
        y: from.y + dy * u + ux * offset,
      }
    },
  }
}

// Both checks happen in the locator's document. A transformed frame can
// change coordinate systems, so leave framed controls at their normal aim.
async function hit(locator: RecorderLocator, point: Point) {
  return locator
    .evaluate(
      (node, p) => {
        const el = node as unknown as Element
        if (
          window !== window.top ||
          !el.matches(
            'button, a[href], [role="button"], [role="tab"], [role="radio"]',
          ) ||
          el.matches(
            ':disabled, [aria-disabled="true"], canvas, input, textarea, select, [role="slider"]',
          ) ||
          el.closest('[contenteditable]') ||
          el.querySelector(
            'button, a[href], input, select, textarea, [contenteditable], [role="button"], [role="link"], [role="slider"]',
          )
        )
          return false
        const rect = el.getBoundingClientRect()
        if (
          Math.abs(p.x - rect.left - rect.width / 2) > rect.width / 4 ||
          Math.abs(p.y - rect.top - rect.height / 2) > rect.height / 4
        )
          return null
        let root = el.getRootNode()
        const surface = root instanceof ShadowRoot ? root : el.ownerDocument
        if (!el.contains(surface.elementFromPoint(p.x, p.y))) return null
        while (root instanceof ShadowRoot) {
          const parent = root.host.getRootNode()
          const outer = parent instanceof ShadowRoot ? parent : el.ownerDocument
          if (outer.elementFromPoint(p.x, p.y) !== root.host) return null
          root = parent
        }
        return {
          width: window.innerWidth,
          height: window.innerHeight,
          choice: el.matches(
            '[aria-pressed], [aria-checked], [aria-selected], [role="radio"], [role="tab"]',
          ),
        }
      },
      point,
      { timeout: 800 },
    )
    .catch(() => false)
}

export async function buttonLanding(
  locator: RecorderLocator,
  from: Point,
  box: Box,
  history: ReachHistory,
) {
  const start = { ...from }
  let to = landingPoint(from, box)
  if (!to) return
  let viewport = await hit(locator, to)
  // Unsupported elements keep the original exact-point action. A real
  // button that failed the hit test gets one check at the nominal centre.
  if (viewport === null) {
    to = { x: box.x + box.w / 2, y: box.y + box.h / 2 }
    viewport = await hit(locator, to)
    if (!viewport) return null
  }
  if (!viewport || typeof viewport !== 'object') return
  const aim = to,
    choice = viewport.choice
  return {
    ...planLanding(start, aim, box, viewport, history, choice),
    committed: () => history.remember(start, aim, box, choice),
    stillOnTarget: async () => !!(await hit(locator, aim)),
  }
}
export type Landing = NonNullable<Awaited<ReturnType<typeof buttonLanding>>>
