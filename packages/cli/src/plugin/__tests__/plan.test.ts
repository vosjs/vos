import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { planTake } from '../plan'
import { pressMargins, reviewReuse } from '../reuseReview'
import { ensureTakeDir, readJson, writeJson } from '../take'
import type { CursorEvent, ProjectDoc } from '@vosjs/studio-core'

/** A track with two clear click clusters the planner will zoom on. */
function track(): CursorEvent[] {
  const events: CursorEvent[] = []
  for (let t = 0; t <= 2000; t += 50)
    events.push({ t, x: 200 + t / 10, y: 200, type: 'move' })
  const rect = { x: 380, y: 180, w: 120, h: 40 }
  events.push({ t: 2100, x: 400, y: 200, type: 'down', button: 0, rect })
  events.push({ t: 2200, x: 400, y: 200, type: 'up', button: 0, rect })
  for (let t = 2300; t <= 6000; t += 50)
    events.push({ t, x: 400 + (t - 2300) / 8, y: 300, type: 'move' })
  const rect2 = { x: 800, y: 400, w: 200, h: 60 }
  events.push({ t: 6100, x: 860, y: 430, type: 'down', button: 0, rect: rect2 })
  events.push({ t: 6200, x: 860, y: 430, type: 'up', button: 0, rect: rect2 })
  for (let t = 6300; t <= 8000; t += 50)
    events.push({ t, x: 860, y: 430, type: 'move' })
  return events
}

async function makeTake(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'vos-take-'))
  const paths = await ensureTakeDir(dir)
  await writeJson(paths.cursor, track())
  await writeJson(paths.meta, {
    dpr: 1,
    zoom: 1,
    t0: 0,
    durationMs: 8000,
    width: 1280,
    height: 720,
    fps: 30,
    captureWidth: 1280,
    captureHeight: 720,
    captureSurface: 'tab',
    producer: 'cli',
  })
  return dir
}

describe('planTake', () => {
  it('re-aims a lost manual press only for the same uniquely identified action sequence', async () => {
    const prev = (await planTake(await makeTake())).doc
    prev.source.meta.steps = [
      { step: 0, do: 'click', id: 'play', tStart: 2, tEnd: 2.2 },
      { step: 1, do: 'click', id: 'finish', tStart: 6, tEnd: 6.2 },
    ]
    prev.zoom = [
      {
        id: 'start',
        source: 'manual',
        focusMode: 'manual',
        in: 0.5,
        out: 4.8,
        cx: 0.31,
        cy: 0.28,
        level: 3,
      },
    ]
    const moved = structuredClone(prev)
    for (const e of moved.source.cursor)
      if (e.t === 2100 || e.t === 2200) e.y += 400
    const reordered = structuredClone(moved)
    reordered.source.meta.steps!.reverse()
    expect(pressMargins(moved)[0].margin).toBeLessThan(0)
    const flags: string[] = []
    reviewReuse(prev, moved, flags)
    expect(flags.join(' ')).toContain('Reframed')
    expect(pressMargins(moved).every((p) => p.margin >= 0)).toBe(true)
    const rejected: string[] = []
    reviewReuse(prev, reordered, rejected)
    expect(reordered.zoom).toEqual(prev.zoom)
    expect(rejected.join(' ')).toContain('Press outside')
  })

  it('measures the visible press relative to the chosen on-screen focus', async () => {
    const d = (await planTake(await makeTake())).doc
    d.zoom = [
      {
        id: 'placed',
        source: 'manual',
        focusMode: 'manual',
        in: 0.5,
        out: 4.8,
        level: 3,
        cx: 400 / 1280,
        cy: 200 / 720,
        screen: { x: 0.15, y: 0.5 },
      },
    ]
    expect(pressMargins(d)[0].margin).toBeCloseTo(0.15, 1)
    delete d.zoom[0].screen
    expect(pressMargins(d)[0].margin).toBeGreaterThan(0.4)
  })

  it('keeps the same sound mix and caps fades when a stretch becomes shorter', async () => {
    const prev = (await planTake(await makeTake())).doc
    prev.audio = [
      {
        source: 'page',
        id: 'page-1',
        key: 'song.mp3',
        name: 'Song',
        start: 0,
        in: 0,
        out: 6,
        duration: 8,
        gain: 0.7,
        fadeIn: 0.2,
        fadeOut: 1.2,
      },
    ]
    const moved = structuredClone(prev)
    Object.assign(moved.audio[0], { gain: 1, fadeIn: 0, fadeOut: 0, out: 1 })
    reviewReuse(prev, moved, [])
    expect(moved.audio[0]).toMatchObject({
      gain: 0.7,
      fadeIn: 0.2,
      fadeOut: 0.8,
    })
    const flags: string[] = []
    Object.assign(moved.audio[0], { gain: 0.4, key: 'other.mp3' })
    reviewReuse(prev, moved, flags)
    expect(moved.audio[0].gain).toBe(0.4)
    expect(flags.join(' ')).toContain('Page sound changed')
  })
  it('fresh takes get an ingested doc with auto zoom spans', async () => {
    const dir = await makeTake()
    const s = await planTake(dir)
    expect(s.fresh).toBe(true)
    expect(s.cursorKept).toBe(true)
    expect(s.zoomAuto).toBeGreaterThanOrEqual(1)
    expect(s.zoomManual).toBe(0)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(doc.source.meta.producer).toBe('cli')
    expect(doc.zoom.every((z) => z.source === 'auto')).toBe(true)
  })

  it('a fresh take starts a segment at every cut an await made', async () => {
    const dir = await makeTake()
    const meta = await readJson<Record<string, unknown>>(join(dir, 'meta.json'))
    await writeJson(join(dir, 'meta.json'), {
      ...meta,
      skips: [{ step: 3, id: 'render', at: 4.25, ms: 38000 }],
    })
    const s = await planTake(dir)
    expect(s.doc.segments).toEqual([
      { in: 0, out: 4.25 },
      { in: 4.25, out: 8 },
    ])
  })

  it('a fresh take opens on the backdrop handed in, bar still derived from the footage', async () => {
    const dir = await makeTake()
    const backdrop = {
      key: 'https://example.test/backdrops/mesh/1080p.webm',
      poster: 'https://example.test/backdrops/mesh/poster.webp',
      duration: 12,
      ground: '#bab8dc',
    }
    const s = await planTake(dir, { backdrop })
    expect(s.backdrop).toBe(backdrop.key)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(doc.frame.background).toBe('#bab8dc')
    expect(doc.frame.backgroundMedia).toEqual({
      kind: 'video',
      key: backdrop.key,
      duration: 12,
      poster: backdrop.poster,
      dim: 0,
    })
    expect(doc.frame.browserBar.kind).not.toBe('none')
  })

  it("a null backdrop is the bare frame, and a --style reference's frame wins over one", async () => {
    const bare = await planTake(await makeTake(), { backdrop: null })
    expect(bare.backdrop).toBeUndefined()
    expect(bare.doc.frame.backgroundMedia).toBeUndefined()

    const ref = await planTake(await makeTake())
    ref.doc.frame = { ...ref.doc.frame, background: '#123456' }
    const s = await planTake(await makeTake(), {
      style: { from: 'ref', doc: ref.doc },
      backdrop: { key: 'https://example.test/x.webm', duration: 5 },
    })
    expect(s.doc.frame.background).toBe('#123456')
    expect(s.doc.frame.backgroundMedia).toBeUndefined()
    expect(s.backdrop).toBe('none')
  })

  it('--background on a take that has a doc.json is written into its frame and discards nothing', async () => {
    const dir = await makeTake()
    await planTake(dir, {
      backdrop: {
        key: 'https://example.test/backdrops/first/1080p.webm',
        duration: 8,
        ground: '#0f0f12',
      },
    })
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    // The maker's work: a hand-placed zoom, a layer, a scrim on the loop.
    const manual = { ...doc.zoom[0], source: 'manual' as const, level: 3 }
    doc.zoom = [manual]
    doc.overlays = [
      {
        id: 'title',
        kind: 'text',
        text: 'Hello',
        start: 1,
        end: 3,
        transform: { x: 0.5, y: 0.2 },
      },
    ] as never
    doc.frame.backgroundMedia!.dim = 0.3
    doc.frame.padding = 120
    await writeJson(join(dir, 'doc.json'), doc, true)

    const s = await planTake(dir, {
      background: {
        kind: 'library',
        backdrop: {
          slug: 'linen-sky',
          title: 'Linen Sky',
          tone: 'light',
          key: 'https://example.test/backdrops/linen-sky/1080p.webm',
          kind: 'video',
          duration: 12,
          poster: 'https://example.test/backdrops/linen-sky/poster.webp',
          ground: '#cfdcea',
        },
      },
    })
    expect(s.fresh).toBe(false)
    expect(s.backdrop).toBe(
      'https://example.test/backdrops/linen-sky/1080p.webm',
    )
    expect(s.backdropSaid).toBe('backdrop: Linen Sky (linen-sky, light)')
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.frame.background).toBe('#cfdcea')
    expect(after.frame.backgroundMedia).toEqual({
      kind: 'video',
      key: 'https://example.test/backdrops/linen-sky/1080p.webm',
      duration: 12,
      poster: 'https://example.test/backdrops/linen-sky/poster.webp',
      dim: 0.3,
    })
    // The rest of the frame, the hand-placed zoom and the layer are as they were.
    expect(after.frame.padding).toBe(120)
    expect(after.frame.browserBar).toEqual(doc.frame.browserBar)
    expect(after.zoom.find((z) => z.source === 'manual')).toEqual(manual)
    expect(after.overlays).toEqual(doc.overlays)
    expect(after.segments).toEqual(doc.segments)
  })

  it('--background none on a take that has a doc.json removes the loop and keeps the colour; with no --background the frame is left alone', async () => {
    const dir = await makeTake()
    await planTake(dir, {
      backdrop: {
        key: 'https://example.test/x.webm',
        duration: 8,
        ground: '#0f0f12',
      },
    })
    const before = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    const same = await planTake(dir)
    expect(same.doc.frame).toEqual(before.frame)
    expect(same.backdropSaid).toBeUndefined()

    const s = await planTake(dir, { background: { kind: 'none' } })
    expect(s.backdrop).toBe('none')
    expect(s.doc.frame.backgroundMedia).toBeNull()
    expect(s.doc.frame.background).toBe('#0f0f12')
    expect(s.backdropSaid).toBe(
      'backdrop: none (the frame is on #0f0f12); frame.background in doc.json changes it',
    )
  })

  it('fresh: true plans over the doc.json that is there, and none keeps the colour it had', async () => {
    const dir = await makeTake()
    await planTake(dir, {
      backdrop: {
        key: 'https://example.test/x.webm',
        duration: 8,
        ground: '#0f0f12',
      },
    })
    const edited = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    edited.zoom = [{ ...edited.zoom[0], source: 'manual' as const, level: 4 }]
    await writeJson(join(dir, 'doc.json'), edited, true)

    const s = await planTake(dir, {
      fresh: true,
      backdrop: null,
      background: { kind: 'none' },
    })
    expect(s.fresh).toBe(true)
    // From nothing: the hand-placed zoom is gone, as --fresh says.
    expect(s.zoomManual).toBe(0)
    expect(s.doc.frame.backgroundMedia).toBeNull()
    expect(s.doc.frame.background).toBe('#0f0f12')
    expect(s.backdropSaid).toBe(
      'backdrop: none (the frame is on #0f0f12), the colour the previous doc.json had; frame.background in doc.json changes it',
    )

    // With no document before it, none is the bare frame, and the line says
    // which colour that is.
    const bare = await planTake(await makeTake(), {
      backdrop: null,
      background: { kind: 'none' },
    })
    expect(bare.backdropSaid).toBe(
      "backdrop: none (the frame is on linear-gradient(135deg, #ff5148, #ffb03a)), the bare frame's own colour; frame.background in doc.json changes it",
    )
  })

  it('a new take says which backdrop it opened on, and that the library has others', async () => {
    const house = {
      slug: 'first-light',
      title: 'First Light',
      tone: 'dark' as const,
      key: 'https://example.test/backdrops/first-light/1080p.webm',
      duration: 12,
      ground: '#0f0f12',
    }
    const s = await planTake(await makeTake(), { backdrop: house })
    expect(s.backdropSaid).toBe(
      'backdrop: First Light (first-light, dark), the one a new take opens on; vos backdrops lists the others',
    )
    // An asked one is named and nothing more.
    const asked = await planTake(await makeTake(), {
      backdrop: house,
      background: { kind: 'library', backdrop: house },
    })
    expect(asked.backdropSaid).toBe('backdrop: First Light (first-light, dark)')
  })

  it("--background wins over a --style reference's frame", async () => {
    const ref = await planTake(await makeTake())
    ref.doc.frame = { ...ref.doc.frame, background: '#123456', padding: 40 }
    const backdrop = { key: 'https://example.test/x.webm', duration: 5 }
    const s = await planTake(await makeTake(), {
      style: { from: 'ref', doc: ref.doc },
      backdrop,
      background: { kind: 'media', backdrop },
    })
    // The series' frame, with the backdrop that was asked for on it.
    expect(s.doc.frame.padding).toBe(40)
    expect(s.doc.frame.background).toBe('#123456')
    expect(s.doc.frame.backgroundMedia?.key).toBe(backdrop.key)
    expect(s.backdrop).toBe(backdrop.key)
  })

  it('re-planning preserves manual spans and drops overlapping auto suggestions', async () => {
    const dir = await makeTake()
    await planTake(dir)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    // Promote the first span to manual and remember its extent.
    const manual = { ...doc.zoom[0], source: 'manual' as const, level: 3 }
    doc.zoom = [manual]
    await writeJson(join(dir, 'doc.json'), doc, true)

    const s = await planTake(dir)
    expect(s.fresh).toBe(false)
    expect(s.zoomManual).toBe(1)
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    const kept = after.zoom.find((z) => z.source === 'manual')
    expect(kept).toBeDefined()
    expect(kept?.level).toBe(3)
    // No auto span overlaps the manual one.
    const overlapping = after.zoom.filter(
      (z) => z.source !== 'manual' && z.in < manual.out && manual.in < z.out,
    )
    expect(overlapping).toEqual([])
  })

  it('re-planning a joined take keeps the manual spans of its other media', async () => {
    const dir = await makeTake()
    await planTake(dir)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    // The same recording again as the take's media m1, as `vos join` leaves
    // it, with a zoom and a speed span a person made on it.
    doc.media = [{ ...doc.source, id: 'm1' }]
    doc.segments = [...doc.segments, { in: 0, out: 8, media: 'm1' }]
    const zoom = {
      id: 'u1',
      in: 1.8,
      out: 3,
      level: 2.4,
      cx: 0.4,
      cy: 0.3,
      source: 'manual' as const,
      media: 'm1',
    }
    const speed = {
      id: 'us1',
      in: 6.5,
      out: 7.5,
      rate: 2,
      source: 'manual' as const,
      media: 'm1',
    }
    doc.zoom = [...doc.zoom, zoom]
    doc.speed = [...(doc.speed ?? []), speed]
    await writeJson(join(dir, 'doc.json'), doc, true)

    await planTake(dir)
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.zoom.find((z) => z.id === 'u1')).toEqual(zoom)
    expect((after.speed ?? []).find((x) => x.id === 'us1')).toEqual(speed)
    // The media's own proposals are still made, and none over the manual span.
    const proposed = after.zoom.filter(
      (z) => z.media === 'm1' && z.source === 'auto',
    )
    expect(proposed.length).toBeGreaterThan(0)
    expect(proposed.filter((z) => z.in < zoom.out && zoom.in < z.out)).toEqual(
      [],
    )
    // Once more: nothing piles up.
    await planTake(dir)
    const again = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(again.zoom).toEqual(after.zoom)
    expect(again.speed).toEqual(after.speed)
  })

  it('typing pings plan a typing span framed on the field (TZ)', async () => {
    // The shape the recorder's `type` verb synthesizes: click into the field,
    // then throttled `key` pings while the characters land.
    const dir = await mkdtemp(join(tmpdir(), 'vos-take-'))
    const paths = await ensureTakeDir(dir)
    const rect = { x: 400, y: 300, w: 320, h: 40 }
    const events: CursorEvent[] = [
      { t: 0, x: 100, y: 100, type: 'move' },
      { t: 500, x: 560, y: 320, type: 'down', button: 0, rect },
      { t: 600, x: 560, y: 320, type: 'up', button: 0, rect },
      { t: 800, x: 560, y: 320, type: 'key', rect },
      { t: 1200, x: 560, y: 320, type: 'key', rect },
      { t: 1700, x: 560, y: 320, type: 'key', rect },
    ]
    await writeJson(paths.cursor, events)
    await writeJson(paths.meta, {
      dpr: 1,
      zoom: 1,
      t0: 0,
      durationMs: 4000,
      width: 1280,
      height: 720,
      fps: 30,
      captureWidth: 1280,
      captureHeight: 720,
      captureSurface: 'tab',
      producer: 'cli',
    })
    const s = await planTake(dir)
    expect(s.cursorKept).toBe(true)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    const typing = doc.zoom.filter((z) => z.id.startsWith('k'))
    expect(typing).toHaveLength(1)
    expect(typing[0].in).toBeCloseTo(0.15, 3) // absorbed click 0.5s − lead 0.35
    expect(typing[0].out).toBeCloseTo(2.8, 3) // last ping 1.7s + typingHold 1.1
    expect(typing[0].cx).toBeCloseTo(560 / 1280, 2) // the field, not the mouse
  })

  // Style is data. --style copies the seed's style fields onto the
  // take, never its cut, and the autos re-plan under the copied camera.
  it('--style copies exactly the style fields and re-plans under them', async () => {
    const seedDir = await makeTake()
    const seed = (await planTake(seedDir)).doc
    seed.zoomStyle = 'none'
    seed.frame.padding = 96
    seed.frame.background = '#123456'
    seed.zoom = [{ id: 'u1', in: 1, out: 2, level: 2, cx: 0.5, cy: 0.5 }]
    seed.overlays = [
      {
        id: 't0',
        kind: 'text',
        start: 0,
        duration: 1,
        text: 'seed',
        preset: 'caption',
        transform: { x: 0.5, y: 0.8, scale: 1, rotation: 0 },
      },
    ]

    const dir = await makeTake()
    const before = (await planTake(dir)).doc
    expect(before.zoom.length).toBeGreaterThan(0)

    const s = await planTake(dir, { style: { from: 'seed', doc: seed } })
    expect(s.styleFrom).toBe('seed')
    // The fields this seed has, of the nine a style is made of: it has no
    // zoomParams, speedParams or tiltStyle, and none is said to be copied.
    expect(s.styleFields).toEqual([
      'zoomStyle',
      'motionBlur',
      'frame',
      'cursor',
      'cam',
      'export',
    ])
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(doc.zoomStyle).toBe('none')
    expect(doc.frame.padding).toBe(96)
    expect(doc.frame.background).toBe('#123456')
    // the seed's CUT never travels
    expect(doc.overlays ?? []).toEqual([])
    expect(doc.zoom.find((z) => z.id === 'u1')).toBeUndefined()
    // and the autos re-planned under the copied camera ('none' plans nothing)
    expect(doc.zoom.filter((z) => z.source === 'auto')).toEqual([])
    expect(s.layout).toBeUndefined() // a seed with no layout carries none
  })

  // A layout is a POSTER document on a shelf: --style carries its card
  // placement, its stage clips (the release's words patched in), its rest
  // lean and its hold, and reports what it left alone.
  it('--style from a poster carries the layout, patches the words, and says what it left alone', async () => {
    const seedDir = await makeTake()
    const seed = (await planTake(seedDir)).doc
    seed.frame.inset = { left: 0.44, right: -0.06, top: 0.3, bottom: -0.12 }
    seed.tilt = [{ id: 'rest', in: 0, out: 8, rx: 3, ry: 10 }]
    seed.segments = [{ in: 0, out: 4, hold: 3 }]
    seed.overlays = [
      {
        id: 'stage-title',
        kind: 'text',
        start: 0,
        duration: 7,
        text: 'Headline goes here',
        preset: 'title',
        transform: { x: 0.25, y: 0.46, scale: 1, rotation: 0 },
      },
      {
        id: 'stage-mark',
        kind: 'image',
        key: 'brand/seed.svg',
        width: 0.08,
        radius: 0,
        shadow: 'none',
        start: 0,
        duration: 7,
        transform: { x: 0.1, y: 0.86, scale: 1, rotation: 0 },
      },
    ]
    const dir = await makeTake()
    const s = await planTake(dir, {
      style: { from: 'poster', doc: seed },
      words: { headline: 'Ship it', brand: 'vosso' },
    })
    expect(s.layout).toMatchObject({
      clips: ['stage-title', 'stage-mark'],
      lean: true,
      freeze: true,
    })
    expect(s.layout?.notes.join(' ')).toMatch(/stage-mark/)
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(doc.frame.inset).toEqual(seed.frame.inset)
    expect(doc.overlays?.map((o) => o.id)).toEqual(['stage-title'])
    expect(doc.overlays?.[0].kind === 'text' && doc.overlays[0].text).toBe(
      'Ship it',
    )
    expect(doc.tilt).toEqual([
      { id: 'rest', in: 0, out: 8, rx: 3, ry: 10, source: 'manual' },
    ])
    expect(doc.freeze?.map((f) => f.seconds)).toEqual([3])
    expect(doc.freeze?.[0].at).toBe(doc.segments.at(-1)?.out)
    // with a mark in hand the image clip comes along on that key
    const s2 = await planTake(await makeTake(), {
      style: { from: 'poster', doc: seed },
      mark: { key: 'brand/mine.svg', aspect: 1 },
    })
    const mark = s2.doc.overlays?.find((o) => o.id === 'stage-mark')
    expect(mark && mark.kind === 'image' ? mark.key : null).toBe(
      'brand/mine.svg',
    )
    expect(s2.layout?.notes).toEqual([])
  })

  // The cut's motion is proposed on a fresh plan and never on a refresh:
  // a document that carries a cut is the maker's.
  it('proposes the motion on a fresh plan, keeps a refresh’s document, and re-proposes on --motion', async () => {
    const dir = await makeTake()
    const motion = {
      words: { headline: 'Ship it', brand: 'vosso' },
      launch: {},
      captions: [],
      catalog: null,
    }
    const fresh = await planTake(dir, { motion })
    expect(fresh.motion?.notes).toEqual(['enter tilt-in', 'end card'])
    expect(fresh.doc.frame.anim).toEqual({
      enter: 'tilt-in',
      exit: { kind: 'recede', seconds: 2.5 },
    })
    const endTitle = (d: ProjectDoc) =>
      d.overlays?.find((o) => o.id === 'endcard-title') as
        | { text: string }
        | undefined
    expect(endTitle(fresh.doc)?.text).toBe('Ship it')

    // The human deletes the end card's clips in the studio: a refresh keeps
    // that; --motion proposes them again on purpose.
    const edited = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    edited.overlays = edited.overlays?.filter((o) => o.from !== 'endcard')
    await writeJson(join(dir, 'doc.json'), edited)
    const refreshed = await planTake(dir, { motion })
    expect(refreshed.motion).toBeUndefined()
    expect(endTitle(refreshed.doc)).toBeUndefined()

    const again = await planTake(dir, { motion: { ...motion, again: true } })
    expect(endTitle(again.doc)?.text).toBe('Ship it')
  })

  it('--reuse carries the previous cut’s freeze (a legacy hold too) and end card onto the new footage', async () => {
    const dir = await makeTake()
    const prev = (await planTake(dir)).doc
    prev.segments = [{ in: 0, out: 6, hold: 2 }]
    prev.endCard = { headline: 'Ship it' }
    const s = await planTake(await makeTake(), {
      reuse: { from: 'prev', doc: prev },
    })
    expect(s.doc.segments.at(-1)?.hold).toBeUndefined()
    // The hold, then the end card's own freeze under its words.
    expect(s.doc.freeze?.map((f) => [f.seconds, f.from])).toEqual([
      [2, undefined],
      [2.5, 'endcard'],
    ])
    // A legacy end card on the previous cut arrives in the vocabulary:
    // clips after the footage and the card's exit.
    expect(s.doc.endCard).toBeUndefined()
    expect(s.doc.overlays?.find((o) => o.id === 'endcard-title')).toMatchObject(
      { text: 'Ship it', from: 'endcard' },
    )
    expect(s.doc.frame.anim?.exit).toEqual({ kind: 'recede', seconds: 2.5 })
  })

  it('--reuse carries the cursor-off ranges at their output times', async () => {
    const dir = await makeTake()
    const prev = (await planTake(dir)).doc
    prev.cursor = { ...prev.cursor, off: [{ in: 1, out: 2 }, { in: 4 }] }
    const s = await planTake(await makeTake(), {
      reuse: { from: 'prev', doc: prev },
    })
    expect(s.doc.cursor.off).toEqual([{ in: 1, out: 2 }, { in: 4 }])
  })

  it('--reuse keeps the end card’s cursor-off range at the end of a longer recording', async () => {
    const dir = await makeTake()
    const prev = (await planTake(dir)).doc
    // The previous recording was 6 s, its end card frozen at the end.
    prev.source.meta.durationMs = 6000
    prev.segments = [{ in: 0, out: 6 }]
    prev.freeze = [{ id: 'f0', at: 6, seconds: 2.5, from: 'endcard' }]
    prev.cursor = {
      ...prev.cursor,
      off: [
        { in: 1, out: 2 },
        { in: 6, from: 'endcard' },
      ],
    }
    const s = await planTake(await makeTake(), {
      reuse: { from: 'prev', doc: prev },
    })
    // The new one is 8 s: the card's range moves to its end, the person's
    // range inside the footage stays at its second.
    expect(s.doc.freeze?.find((f) => f.from === 'endcard')?.at).toBeCloseTo(
      8,
      3,
    )
    expect(s.doc.cursor.off).toEqual([
      { in: 1, out: 2 },
      { in: 8, from: 'endcard' },
    ])
  })
})
