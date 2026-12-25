// A film of words, whole: three claims and a close, 12 seconds.
//   npx vos build film/program.mjs --out film/config.json
// Every word, colour and timing is in `data`. The functions read it from
// `ctx.data` and close over nothing outside themselves.

function createContent() {
  // Words and a mark are elements. Nothing is built in the 3D scene.
  return { objects: [], refs: {}, dispose: () => {} }
}

function createTimeline(ctx, content, duration) {
  const { gsap, elements } = ctx
  const T = ctx.data.t
  // props.x / props.y are render pixels from the frame's centre, y down.
  // Design numbers are for a 1080-high frame, so scale them once.
  const k = ctx.resolution.height / 1080
  const halfW = (ctx.resolution.width / ctx.resolution.height) * 540
  const tl = gsap.timeline({ paused: true })
  const el = (id) => elements.get(id).props

  const rise = (p, at) =>
    tl.fromTo(
      p,
      { opacity: 0, y: p.y + T.lift * k },
      { opacity: 1, y: p.y, duration: T.rise, ease: 'power3.out' },
      at,
    )
  // A line leaves upward while the next one is already arriving.
  const lift = (p, at) =>
    tl.to(
      p,
      { opacity: 0, y: p.y - T.lift * k, duration: T.leave, ease: 'power2.in' },
      at,
    )

  // 1. The mark and the name. The mark is on screen from the first frame.
  const mark = el('mark')
  const home = { x: mark.x, y: mark.y }
  tl.fromTo(
    mark,
    { scale: 0.9 },
    { scale: 1, duration: T.rise, ease: 'power3.out' },
    0,
  )
  const name = elements.get('name')
  name.segments.forEach((s, i) =>
    tl.fromTo(
      s,
      { opacity: 0, y: s.y + T.lift * k },
      { opacity: 1, y: s.y, duration: T.rise, ease: 'power3.out' },
      T.nameAt + i * T.stagger,
    ),
  )
  // THE CARRY: the mark does not leave. It travels to the corner and stays
  // there through the middle of the film, then comes home for the close.
  const corner = { x: (-halfW + T.cornerX) * k, y: (-540 + T.cornerY) * k }
  tl.to(
    mark,
    { ...corner, scale: T.cornerScale, duration: T.travel, ease: 'power3.inOut' },
    T.claimsAt - T.overlap,
  )
  lift(name.props, T.claimsAt - T.overlap)

  // 2. Two claims. The first steps back when the second arrives; it stays.
  const one = el('one')
  const two = el('two')
  rise(one, T.claimsAt)
  tl.to(one, { opacity: T.dim, duration: T.rise, ease: 'power2.out' }, T.twoAt)
  rise(two, T.twoAt)
  lift(one, T.numberAt - T.overlap)
  lift(two, T.numberAt - T.overlap + T.stagger)

  // 3. The number, counted from the clock so any frame can be asked for alone.
  const num = el('num')
  const unit = el('unit')
  tl.fromTo(
    num,
    { opacity: 0, scale: 0.94 },
    { opacity: 1, scale: 1, duration: T.rise, ease: 'power3.out' },
    T.numberAt,
  )
  rise(unit, T.numberAt + T.stagger * 4)
  const clock = { t: 0 }
  const out3 = (v) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3)
  tl.to(
    clock,
    {
      t: duration,
      duration,
      ease: 'none',
      onUpdate: () => {
        const to = Number(ctx.data.count) || 0
        const next = String(
          Math.round(out3((clock.t - T.numberAt) / T.countFor) * to),
        )
        if (num.content !== next) num.content = next
      },
    },
    0,
  )
  lift(num, T.closeAt - T.overlap)
  lift(unit, T.closeAt - T.overlap)

  // 4. The close: the mark comes home, and the last frame holds.
  tl.to(
    mark,
    { ...home, scale: 1, duration: T.travel, ease: 'power3.inOut' },
    T.closeAt - T.overlap,
  )
  rise(el('name2'), T.closeAt + T.stagger * 2)
  rise(el('closing'), T.closeAt + T.stagger * 6)
  return tl
}

const FACE = 'Inter, system-ui, sans-serif'
const text = (id, key, y, size, weight, colour, more = {}) => ({
  id,
  type: 'text',
  content: { $data: key },
  position: { x: '50%', y },
  anchor: 'center',
  font: { family: FACE, size, weight, color: { $data: colour } },
  opacity: 0,
  ...more,
})

export default {
  version: 2,
  duration: 12,
  size: { width: 1920, height: 1080 },
  scene: { background: '#17120f' },
  camera: { preset: 'fullscreen' },
  // One entry per weight used. A wrong address falls back without a word.
  fonts: [
    { family: 'Inter', weight: 500, url: 'https://assets.vos.so/fonts/inter/500.woff2' },
    { family: 'Inter', weight: 700, url: 'https://assets.vos.so/fonts/inter/700.woff2' },
  ],
  // A file the film uses sits beside the program and is declared by name.
  // Here it is the product's own logo, copied into film/ (this example's is
  // film-of-words-mark.svg, beside this file).
  assets: { mark: { ref: './mark.svg', kind: 'image' } },
  elements: [
    {
      id: 'mark',
      type: 'image',
      src: '$assets.mark',
      position: { x: '50%', y: '40%' },
      anchor: 'center',
      size: { width: 200, height: 200 },
    },
    text('name', 'name', '62%', 140, 700, 'ink', {
      opacity: 1,
      split: { type: 'chars' },
    }),
    text('one', 'one', '43%', 84, 700, 'ink'),
    text('two', 'two', '57%', 84, 700, 'accent'),
    { ...text('num', 'count', '47%', 380, 700, 'accent'), content: '0' },
    text('unit', 'unit', '71%', 44, 500, 'ink'),
    text('name2', 'name', '60%', 120, 700, 'ink'),
    text('closing', 'closing', '72%', 48, 500, 'accent'),
  ],
  data: {
    name: 'Kiln',
    one: 'Push a change.',
    two: 'Kiln builds the docs.',
    count: 40,
    unit: 'seconds until they are live',
    closing: 'Docs that ship with the code.',
    ink: '#f6efe6',
    accent: '#ff6a3d',
    t: {
      lift: 30, rise: 0.6, leave: 0.4, stagger: 0.06, overlap: 0.3, travel: 0.9,
      nameAt: 0.3, claimsAt: 2.6, twoAt: 4.1, dim: 0.35,
      numberAt: 6.0, countFor: 1.4, closeAt: 9.0,
      cornerX: 110, cornerY: 100, cornerScale: 0.36,
    },
  },
  // Knobs go over the few things a person reaches for first.
  params: [
    { key: 'name', label: 'Name', kind: 'text', default: 'Kiln', hint: 'The name at the open and the close', group: 'Words', order: 1 },
    { key: 'one', label: 'First claim', kind: 'text', default: 'Push a change.', hint: 'The first line of the middle', group: 'Words', order: 2 },
    { key: 'two', label: 'Second claim', kind: 'text', default: 'Kiln builds the docs.', hint: 'The line that answers the first', group: 'Words', order: 3 },
    { key: 'count', label: 'The number', kind: 'number', min: 1, max: 999, step: 1, default: 40, hint: 'What the big figure counts up to', group: 'Words', order: 4 },
    { key: 'accent', label: 'Accent', kind: 'color', default: '#ff6a3d', hint: 'The second claim, the number and the closing line', group: 'Colour', order: 1 },
    { key: 'mark', label: 'Mark', kind: 'asset', hint: 'The logo that opens, rides the corner and closes' },
  ],
  createContent,
  createTimeline,
}
