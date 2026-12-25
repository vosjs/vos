import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UsageError } from '../args'
import {
  BACKDROP_SHEET_TILES,
  backdropJson,
  backdropList,
  backdropTable,
  cmdBackdrops,
  filterBackdrops,
  groupBackdrops,
  sheetRows,
  sheetShortLine,
} from '../backdropsCmd'
import { planTake } from '../plan'
import { ensureTakeDir, readJson, writeJson } from '../take'
import type { BackdropRow } from '../backdrops'
import type { ProjectDoc } from '@vosjs/studio-core'

// `vos backdrops` is how an agent finds a backdrop: the library grouped the
// way the platform files it, filtered by tone, and one verb that keeps a
// choice on a take that is already cut. Nothing here reads the network.

const row = (slug: string, over: Partial<BackdropRow> = {}): BackdropRow => ({
  slug,
  title: slug
    .split('-')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' '),
  duration: 12,
  width: 1920,
  height: 1080,
  urls: {
    '1080p': `https://assets.example/backdrops/${slug}/1080p.webm`,
    '2k': `https://assets.example/backdrops/${slug}/2k.webm`,
    poster: `https://assets.example/backdrops/${slug}/poster.webp`,
  },
  ...over,
})

const house = { design: 'first-light', designTitle: 'First Light' }
const linen = { design: 'linen', designTitle: 'Linen', collection: 'Forms' }
const arcs = { design: 'arcs', designTitle: 'Arcs', collection: 'Print' }

const LIBRARY: BackdropRow[] = [
  row('first-light', {
    ...house,
    collection: 'House Light',
    ground: '#0f0f12',
    tone: 'dark',
  }),
  row('arcs', { ...arcs, ground: '#dd8069', tone: 'mid' }),
  row('arcs-night', {
    ...arcs,
    colour: 'Night',
    ground: '#1e2541',
    tone: 'dark',
  }),
  // A row the platform has not toned: it is listed, and says nothing.
  row('arcs-new', { ...arcs, colour: 'New', ground: '#808080' }),
  row('linen', { ...linen, ground: '#e9e4da', tone: 'light' }),
  row('linen-sky', {
    ...linen,
    colour: 'Sky',
    ground: '#cfdcea',
    tone: 'light',
  }),
  // Filed after another collection began: it still joins its own.
  row('arcs-sky', { ...arcs, colour: 'Sky', ground: '#6381b5', tone: 'mid' }),
]

/** The same library as an older platform answers it: no tone anywhere. */
const UNTONED = LIBRARY.map(({ tone: _tone, ...rest }) => rest)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function libraryAnswers(rows: BackdropRow[] = LIBRARY) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        String(url).endsWith('/api/backdrops')
          ? { ok: true, status: 200, json: () => ({ backdrops: rows }) }
          : { ok: false, status: 404, json: () => ({}) },
      ),
    ),
  )
}

describe('the listing', () => {
  it('groups by collection then design, each in the order the library first names it', () => {
    expect(
      groupBackdrops(LIBRARY).map((g) => [
        g.collection,
        g.designs.map((d) => [d.title, d.rows.map((r) => r.slug)]),
      ]),
    ).toEqual([
      ['House Light', [['First Light', ['first-light']]]],
      ['Print', [['Arcs', ['arcs', 'arcs-night', 'arcs-new', 'arcs-sky']]]],
      ['Forms', [['Linen', ['linen', 'linen-sky']]]],
    ])
  })

  it('is one line a design, each colour with its tone, the default marked, and ends on how to preview and keep one', () => {
    const text = backdropList(LIBRARY, LIBRARY, { origin: 'https://vos.test' })
    const lines = text.split('\n')
    expect(lines[0]).toBe(
      '7 backdrops in 3 designs, from https://vos.test/api/backdrops',
    )
    expect(lines[1]).toBe(
      'A new take opens on First Light (first-light, dark), marked *.',
    )
    expect(text).toContain(
      '\nHouse Light\n  First Light  first-light* (dark)\n',
    )
    // A row with no tone shows its slug and nothing else.
    expect(text).toContain(
      '\nPrint\n  Arcs         arcs (mid), arcs-night (dark), arcs-new, arcs-sky (mid)\n',
    )
    expect(text).toContain(
      '\nForms\n  Linen        linen (light), linen-sky (light)\n',
    )
    expect(lines.at(-1)).toBe(
      'Preview one: vos frames <take> --frame <t> --background <slug>. Keep one: vos backdrops <slug> --apply <take>.',
    )
  })

  it('--tone keeps the rows of that tone; a row with no tone matches none', () => {
    expect(
      filterBackdrops(LIBRARY, { tone: 'light' }).map((r) => r.slug),
    ).toEqual(['linen', 'linen-sky'])
    expect(
      filterBackdrops(LIBRARY, { tone: 'mid' }).map((r) => r.slug),
    ).toEqual(['arcs', 'arcs-sky'])
    const shown = filterBackdrops(LIBRARY, { tone: 'light' })
    const text = backdropList(LIBRARY, shown, {
      origin: 'https://vos.test',
      filters: { tone: 'light' },
    })
    expect(text.split('\n')[0]).toBe(
      '2 backdrops in 1 design (--tone light; the library holds 7), from https://vos.test/api/backdrops',
    )
    // The default is still named, though the filter left it out.
    expect(text).toContain(
      'A new take opens on First Light (first-light, dark).',
    )
    expect(text).not.toContain('Print')
  })

  it('--collection and --design read any case, a design by slug or name', () => {
    expect(
      filterBackdrops(LIBRARY, { collection: 'forms' }).map((r) => r.slug),
    ).toEqual(['linen', 'linen-sky'])
    expect(
      filterBackdrops(LIBRARY, { design: 'ARCS', tone: 'dark' }).map(
        (r) => r.slug,
      ),
    ).toEqual(['arcs-night'])
    expect(
      filterBackdrops(LIBRARY, { design: 'First Light' }).map((r) => r.slug),
    ).toEqual(['first-light'])
  })

  it('a library that says no tones lists bare slugs, and says why --tone leaves nothing', () => {
    const text = backdropList(UNTONED, UNTONED, { origin: 'https://vos.test' })
    expect(text).toContain('A new take opens on First Light (first-light)')
    expect(text).toContain('  Linen        linen, linen-sky\n')
    expect(text).not.toMatch(/\((dark|mid|light)\)/)
    const none = backdropList(
      UNTONED,
      filterBackdrops(UNTONED, { tone: 'light' }),
      {
        origin: 'https://vos.test',
        filters: { tone: 'light' },
      },
    )
    expect(none).toMatch(/does not say a tone for its loops/)
  })

  it('one design in full: slug, title, tone, ground, loop length, poster', () => {
    const rows = filterBackdrops(LIBRARY, { design: 'linen' })
    expect(backdropTable(LIBRARY, rows).split('\n').slice(0, 4)).toEqual([
      'Linen, 2 colours (Forms)',
      '  slug       title      tone   ground   loop  poster',
      '  linen      Linen      light  #e9e4da  12 s  https://assets.example/backdrops/linen/poster.webp',
      '  linen-sky  Linen Sky  light  #cfdcea  12 s  https://assets.example/backdrops/linen-sky/poster.webp',
    ])
    // No tone anywhere: no tone column.
    const bare = backdropTable(
      UNTONED,
      filterBackdrops(UNTONED, { design: 'linen' }),
    )
    expect(bare.split('\n')[1]).toBe(
      '  slug       title      ground   loop  poster',
    )
  })

  it('--json answers a row with its poster and 1080p addresses, and marks the default', () => {
    expect(backdropJson(LIBRARY[5], 'first-light')).toEqual({
      slug: 'linen-sky',
      title: 'Linen Sky',
      design: 'linen',
      designTitle: 'Linen',
      collection: 'Forms',
      colour: 'Sky',
      tone: 'light',
      ground: '#cfdcea',
      duration: 12,
      width: 1920,
      height: 1080,
      urls: {
        '1080p': 'https://assets.example/backdrops/linen-sky/1080p.webm',
        '2k': 'https://assets.example/backdrops/linen-sky/2k.webm',
        poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
      },
    })
    expect(backdropJson(LIBRARY[0], 'first-light').default).toBe(true)
    expect('tone' in backdropJson(UNTONED[5], 'first-light')).toBe(false)
  })
})

describe('the contact sheet', () => {
  it('holds every row up to its cap', () => {
    const picked = sheetRows(LIBRARY)
    expect(picked.rows).toHaveLength(7)
    expect(picked.left).toBe(0)
    expect(sheetShortLine(7, picked)).toBe('')
  })

  it('past the cap it shows the first colour of each design, and says how to narrow', () => {
    const many: BackdropRow[] = Array.from({ length: 30 }, (_, d) =>
      ['', '-sky', '-ink'].map((c) => row(`d${d}${c}`, { design: `d${d}` })),
    ).flat()
    const picked = sheetRows(many)
    expect(picked.rows).toHaveLength(BACKDROP_SHEET_TILES)
    expect(picked.rows.map((r) => r.slug).slice(0, 3)).toEqual([
      'd0',
      'd1',
      'd2',
    ])
    expect(picked.left).toBe(66)
    expect(sheetShortLine(many.length, picked)).toBe(
      "90 backdrops match and a sheet holds 24: it shows the first colour of 24 of the 30 designs. Narrow it with --tone, --collection or --design <slug> (one design's colours).",
    )
  })

  it('a set just over the cap keeps every design and loses only last colours, in the library order', () => {
    // Ten designs: nine of three colours, one of one. 28 rows.
    const rows: BackdropRow[] = [
      ...Array.from({ length: 9 }, (_, d) =>
        ['', '-sky', '-ink'].map((c) => row(`d${d}${c}`, { design: `d${d}` })),
      ).flat(),
      row('solo', { design: 'solo' }),
    ]
    const picked = sheetRows(rows)
    expect(picked.rows).toHaveLength(24)
    expect(picked.designsShown).toBe(10)
    // Every first and second colour, the third of the first five, and solo.
    expect(picked.rows.map((r) => r.slug).slice(0, 4)).toEqual([
      'd0',
      'd0-sky',
      'd0-ink',
      'd1',
    ])
    expect(picked.rows.map((r) => r.slug)).not.toContain('d5-ink')
    expect(picked.rows.at(-1)?.slug).toBe('solo')
    expect(sheetShortLine(rows.length, picked)).toMatch(
      /28 backdrops match and a sheet holds 24: it shows 24 of them, every design's first colours\./,
    )
  })

  it('a row with no poster is not a tile', () => {
    const rows = [
      row('a'),
      row('b', { urls: { '1080p': 'https://x/b.webm', poster: null } }),
    ]
    expect(sheetRows(rows).rows.map((r) => r.slug)).toEqual(['a'])
  })
})

/** A take with a planned doc.json the maker then worked on. */
async function cutTake(): Promise<{ dir: string; before: ProjectDoc }> {
  const dir = await mkdtemp(join(tmpdir(), 'vos-backdrop-'))
  const paths = await ensureTakeDir(dir)
  await writeJson(paths.cursor, [
    { t: 0, x: 100, y: 100, type: 'move' },
    { t: 2000, x: 400, y: 200, type: 'down', button: 0 },
    { t: 2100, x: 400, y: 200, type: 'up', button: 0 },
    { t: 4000, x: 500, y: 300, type: 'move' },
  ])
  await writeJson(paths.meta, {
    dpr: 1,
    zoom: 1,
    t0: 0,
    durationMs: 6000,
    width: 1280,
    height: 720,
    fps: 30,
    captureWidth: 1280,
    captureHeight: 720,
    captureSurface: 'tab',
    producer: 'cli',
  })
  const { doc } = await planTake(dir, {
    backdrop: {
      key: 'https://assets.example/backdrops/first-light/1080p.webm',
      duration: 12,
      ground: '#0f0f12',
    },
  })
  // The maker's work: a hand-placed zoom, a scrim on the loop.
  doc.zoom = [
    { id: 'mine', in: 1, out: 3, level: 2, cx: 0.4, cy: 0.3, source: 'manual' },
  ] as never
  doc.frame.backgroundMedia!.dim = 0.25
  await writeJson(paths.doc, doc, true)
  return { dir, before: await readJson<ProjectDoc>(paths.doc) }
}

describe('vos backdrops <name> --apply <take>', () => {
  it('writes the ground and the loop into the frame and changes nothing else', async () => {
    const { dir, before } = await cutTake()
    libraryAnswers()
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    expect(await cmdBackdrops(['Linen Sky', '--apply', dir])).toBe(0)
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.frame.background).toBe('#cfdcea')
    expect(after.frame.backgroundMedia).toEqual({
      kind: 'video',
      key: 'https://assets.example/backdrops/linen-sky/1080p.webm',
      duration: 12,
      poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
      dim: 0.25,
    })
    // Everything but those two fields is the document as it was.
    const strip = (d: ProjectDoc) => {
      const { background: _b, backgroundMedia: _m, ...frame } = d.frame
      return { ...d, frame }
    }
    expect(strip(after)).toEqual(strip(before))
    expect(after.zoom).toEqual(before.zoom)
  })

  it('none removes the loop and the frame keeps its own colour', async () => {
    const { dir, before } = await cutTake()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    expect(await cmdBackdrops(['none', '--apply', dir])).toBe(0)
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.frame.backgroundMedia).toBeNull()
    expect(after.frame.background).toBe(before.frame.background)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('a name the library does not hold is refused and doc.json is not touched', async () => {
    const { dir } = await cutTake()
    const bytes = await readFile(join(dir, 'doc.json'), 'utf8')
    libraryAnswers()
    const err = await cmdBackdrops(['linen-skyy', '--apply', dir]).catch(
      (e) => e,
    )
    expect(err).toBeInstanceOf(UsageError)
    expect(err.message).toMatch(/"linen-skyy" is not a backdrop in the library/)
    expect(err.message).toMatch(/Nearest: linen-sky, linen\./)
    expect(await readFile(join(dir, 'doc.json'), 'utf8')).toBe(bytes)
  })

  it('a take with no doc.json is sent to plan, and --apply alone names what it lacks', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'vos-backdrop-'))
    const paths = await ensureTakeDir(dir)
    await writeFile(paths.meta, '{"durationMs":1000,"width":1,"height":1}')
    await expect(cmdBackdrops(['linen-sky', '--apply', dir])).rejects.toThrow(
      /has no doc\.json yet\. vos plan .* --background linen-sky/,
    )
    await expect(cmdBackdrops(['--apply', dir])).rejects.toThrow(
      /--apply expects the backdrop to keep/,
    )
  })
})

describe('vos backdrops, read from the platform', () => {
  it('--json answers the rows the filters leave', async () => {
    libraryAnswers()
    const out: string[] = []
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      out.push(String(chunk))
      return true
    })
    expect(await cmdBackdrops(['--tone', 'light', '--json'])).toBe(0)
    const done = JSON.parse(out.join('').trim().split('\n').at(-1) ?? '{}')
    expect(done.event).toBe('done')
    expect(done.total).toBe(7)
    expect(done.default).toBe('first-light')
    expect(done.backdrops.map((b: { slug: string }) => b.slug)).toEqual([
      'linen',
      'linen-sky',
    ])
    expect(done.backdrops[1].urls.poster).toMatch(/linen-sky\/poster\.webp$/)
  })

  it('a tone, a collection or a design the library does not have is a usage error', async () => {
    libraryAnswers()
    await expect(cmdBackdrops(['--tone', 'bright'])).rejects.toThrow(
      /--tone expects dark, mid, light/,
    )
    await expect(cmdBackdrops(['--collection', 'Prints'])).rejects.toThrow(
      /is not one of the library's: House Light, Print, Forms/,
    )
    await expect(cmdBackdrops(['--design', 'linenn'])).rejects.toThrow(
      /is not a design in the library\. Nearest: linen\./,
    )
  })

  it('a library out of reach fails in words', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('getaddrinfo ENOTFOUND vos.test'))),
    )
    // The read waits once before it asks again: a fake clock runs the wait.
    vi.useFakeTimers()
    try {
      const refused = expect(
        cmdBackdrops(['--origin', 'https://vos.test']),
      ).rejects.toThrow(/vos\.test/)
      await vi.runAllTimersAsync()
      await refused
    } finally {
      vi.useRealTimers()
    }
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
