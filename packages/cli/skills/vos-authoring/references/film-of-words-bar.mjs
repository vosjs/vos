// A film of words, a second shape: ONE BAR carries the whole film.
// It is the old figure, shrinks to the new one, and ends as the ground of
// the closing card. Left-aligned, 12 seconds.
//   npx vos build film/program.mjs --out film/config.json
// Every word, colour, figure and timing is in `data`.

function createContent(ctx) {
  // A drawn shape is a mesh in the scene, coloured from data. Under the
  // fullscreen camera the frame is 2 units wide and 2 tall, centre at 0,
  // y UP: a 1 x 1 plane is half the frame each way until it is scaled.
  const { THREE, scene } = ctx
  scene.background = new THREE.Color(ctx.data.ground)
  const bar = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: ctx.data.accent }),
  )
  scene.add(bar)
  return {
    objects: [bar],
    refs: { bar },
    dispose: () => {
      bar.geometry.dispose()
      bar.material.dispose()
    },
  }
}

function createTimeline(ctx, content, duration) {
  const { gsap, elements } = ctx
  const T = ctx.data.t
  // Element props are render pixels from the centre, y down; design numbers
  // are for a 1080-high frame, so they are scaled once.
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
  const lift = (p, at) =>
    tl.to(
      p,
      { opacity: 0, y: p.y - T.lift * k, duration: T.leave, ease: 'power2.in' },
      at,
    )

  // 1. Before. The name, the bar at full length and its label are there
  //    from the first frame; only the figure arrives.
  rise(el('figure'), T.figureAt)

  // 2. After. The label is answered while the bar shrinks under it. Two
  //    lines that share a place never share a moment: the first has left
  //    when the second arrives, and the bar holds the frame between them.
  lift(el('before'), T.shrinkAt - T.leave)
  rise(el('after'), T.shrinkAt)

  // 3. The claim takes the label's place. The short bar and its figure stay.
  lift(el('after'), T.claimAt - T.leave)
  rise(el('claim'), T.claimAt)

  // 4. The close. Everything leaves but the bar, which becomes the ground.
  for (const id of ['head', 'claim', 'figure']) lift(el(id), T.closeAt - T.overlap)
  rise(el('name'), T.closeAt + T.fillFor * 0.6)
  rise(el('closing'), T.closeAt + T.fillFor * 0.6 + T.stagger * 4)

  // THE CARRY, derived from the clock so any frame can be asked for alone:
  // the bar's four edges and the figure are functions of the time.
  const bar = content.refs.bar
  const figure = el('figure')
  const inOut = (v) => {
    const x = Math.max(0, Math.min(1, v))
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  }
  const mix = (a, b, f) => a + (b - a) * f
  const left0 = -halfW * (1 - 2 * T.margin)
  const full = -2 * left0
  const draw = (t) => {
    const before = Number(ctx.data.before) || 1
    const after = Number(ctx.data.after) || 0
    const shrink = inOut((t - T.shrinkAt) / T.shrinkFor)
    const fill = inOut((t - T.closeAt) / T.fillFor)
    // Design pixels from the centre, y down.
    const right0 = left0 + full * mix(1, Math.min(1, after / before), shrink)
    const l = mix(left0, -halfW, fill)
    const r = mix(right0, halfW, fill)
    const top = mix(T.barY - T.barH / 2, -540, fill)
    const bottom = mix(T.barY + T.barH / 2, 540, fill)
    // One scene unit is half the frame: halfW pixels across, 540 down.
    bar.scale.set((r - l) / halfW, (bottom - top) / 540, 1)
    bar.position.set((l + r) / 2 / halfW, -(top + bottom) / 2 / 540, 0)
    const next = Math.round(mix(before, after, shrink)) + ' ' + ctx.data.unit
    if (figure.content !== next) figure.content = next
  }
  draw(0)
  const clock = { t: 0 }
  tl.to(
    clock,
    { t: duration, duration, ease: 'none', onUpdate: () => draw(clock.t) },
    0,
  )
  return tl
}

const FACE = 'Inter, system-ui, sans-serif'
// Left-aligned: every line starts on the same margin as the bar (`t.margin`).
const line = (id, content, y, size, weight, colour, more = {}) => ({
  id,
  type: 'text',
  content,
  position: { x: '10%', y },
  anchor: 'center-left',
  font: { family: FACE, size, weight, color: { $data: colour } },
  opacity: 0,
  ...more,
})

export default {
  version: 2,
  duration: 12,
  size: { width: 1920, height: 1080 },
  scene: { background: '#0e1512' },
  camera: { preset: 'fullscreen' },
  fonts: [
    { family: 'Inter', weight: 500, url: 'https://assets.vos.so/fonts/inter/500.woff2' },
    { family: 'Inter', weight: 700, url: 'https://assets.vos.so/fonts/inter/700.woff2' },
  ],
  elements: [
    line('head', { $data: 'name' }, '11%', 48, 700, 'ink', { opacity: 1 }),
    line('before', { $data: 'beforeSays' }, '29%', 72, 500, 'ink', { opacity: 1 }),
    line('after', { $data: 'afterSays' }, '29%', 72, 500, 'accent'),
    // One word of a claim in the accent: content is runs, each bound.
    line(
      'claim',
      [{ text: { $data: 'claim' } }, { text: { $data: 'claimKey' }, color: { $data: 'accent' } }],
      '29%',
      100,
      700,
      'ink',
    ),
    line('figure', '0', '70%', 260, 700, 'ink'),
    // Over the bar once it is the ground, so these are in the ground's colour.
    line('name', { $data: 'name' }, '44%', 200, 700, 'ground'),
    line('closing', { $data: 'closing' }, '62%', 72, 500, 'ground'),
  ],
  data: {
    name: 'Sieve',
    beforeSays: 'A test run, before.',
    afterSays: 'The same run, with Sieve.',
    claim: 'It runs only ',
    claimKey: 'what changed.',
    before: 14,
    after: 2,
    unit: 'min',
    closing: 'Ship on green, sooner.',
    ground: '#0e1512',
    ink: '#eef3ee',
    accent: '#3ddc84',
    t: {
      lift: 30, rise: 0.6, leave: 0.4, stagger: 0.06, overlap: 0.25,
      margin: 0.1, barY: -60, barH: 150,
      figureAt: 0.3, shrinkAt: 3.0, shrinkFor: 1.3,
      claimAt: 6.2, closeAt: 9.0, fillFor: 0.9,
    },
  },
  params: [
    { key: 'name', label: 'Name', kind: 'text', default: 'Sieve', hint: 'The name at the top and on the closing card', group: 'Words', order: 1 },
    { key: 'claim', label: 'Claim', kind: 'text', default: 'It runs only ', hint: 'The claim, up to its last words', group: 'Words', order: 2 },
    { key: 'claimKey', label: 'Claim, in the accent', kind: 'text', default: 'what changed.', hint: 'The words of the claim set in the accent', group: 'Words', order: 3 },
    { key: 'closing', label: 'Closing line', kind: 'text', default: 'Ship on green, sooner.', hint: 'Under the name on the closing card', group: 'Words', order: 4 },
    { key: 'before', label: 'Before', kind: 'number', min: 1, max: 999, step: 1, default: 14, hint: 'The figure the bar starts at', group: 'Figures', order: 1 },
    { key: 'after', label: 'After', kind: 'number', min: 0, max: 999, step: 1, default: 2, hint: 'The figure the bar shrinks to', group: 'Figures', order: 2 },
    { key: 'unit', label: 'Unit', kind: 'text', default: 'min', hint: 'What both figures count', group: 'Figures', order: 3 },
    { key: 'accent', label: 'Accent', kind: 'color', default: '#3ddc84', hint: 'The bar, the answer and the closing ground', group: 'Colour', order: 1 },
  ],
  createContent,
  createTimeline,
}
