/**
 * `vos backdrops`: the backdrop library as a list an agent can choose from,
 * and the one way to keep a choice on a take that is already cut.
 *
 *   vos backdrops [--tone dark|mid|light] [--collection <name>]
 *                 [--design <slug>] [--sheet <out.png>] [--json]
 *   vos backdrops <name|url|none> [--apply <take>] [--json]
 *
 * The list is the platform's (`GET /api/backdrops`, no credential): designs
 * under their collections, each a line of its colours' slugs with their
 * tones. An agent cannot look at a loop, so `--sheet` tiles the posters into
 * one picture it can. `--apply` writes the choice into the take's frame and
 * nothing else; `vos frames --background <name>` previews it first.
 *
 * The grouping, the filters and the lines are pure and tested; only the
 * read, the sheet and the write touch anything.
 */
import { resolve } from 'node:path'
import { launchBrowser } from '../browser'
import { UsageError, parseArgs, strFlag } from './args'
import {
  BACKDROP_TONES,
  applyBackground,
  fetchBackdropSet,
  findBackdropRow,
  frameBackdropWords,
  houseBackdrop,
  nearestNames,
  readBackgroundAsk,
  resolveBackground,
  toneOf,
  unknownBackdropMessage,
} from './backdrops'
import { drawSheet, sheetLayout } from './framesSheet'
import { EXIT_OK, createReporter } from './output'
import { fetchRead, platformOrigin } from './platform'
import { writeOutput } from './safeWrite'
import { loadTake, writeJson } from './take'
import { lintDoc } from './validateDoc'
import type { BackdropRow, BackdropTone } from './backdrops'
import type { SheetTile } from './framesSheet'

const BOOLEAN_FLAGS = new Set(['json', 'help'])

const USAGE =
  'vos backdrops [--tone dark|mid|light] [--collection <name>] [--design <slug>] [--sheet <out.png>] [--json]\n' +
  'vos backdrops <name|url|none> [--apply <take>] [--json]'

/** The most posters one sheet holds: past it, one colour per design. */
export const BACKDROP_SHEET_TILES = 24

/** How a choice is previewed and how it is kept, said wherever one is offered. */
export const BACKDROP_PREVIEW = 'vos frames <take> --frame <t> --background'
export const backdropNext = (slug = '<slug>'): string =>
  `Preview one: ${BACKDROP_PREVIEW} ${slug}. Keep one: vos backdrops ${slug} --apply <take>.`

const designOf = (r: BackdropRow): string => r.design || r.slug
const designTitleOf = (r: BackdropRow): string =>
  r.designTitle || r.title || designOf(r)
const collectionOf = (r: BackdropRow): string => r.collection || 'Library'

export interface BackdropFilters {
  tone?: BackdropTone
  /** A collection's name, in any case. */
  collection?: string
  /** A design's slug or name, in any case. */
  design?: string
}

/** The rows the filters leave, in the library's own order. */
export function filterBackdrops(
  rows: readonly BackdropRow[],
  f: BackdropFilters,
): BackdropRow[] {
  const collection = f.collection?.trim().toLowerCase()
  const design = f.design?.trim().toLowerCase()
  return rows.filter((r) => {
    if (f.tone && toneOf(r) !== f.tone) return false
    if (collection && collectionOf(r).toLowerCase() !== collection) return false
    if (
      design &&
      designOf(r).toLowerCase() !== design &&
      designTitleOf(r).toLowerCase() !== design
    )
      return false
    return true
  })
}

export interface BackdropDesign {
  design: string
  title: string
  rows: BackdropRow[]
}
export interface BackdropCollection {
  collection: string
  designs: BackdropDesign[]
}

/** Rows as collections of designs, each in the order the library first names it. */
export function groupBackdrops(
  rows: readonly BackdropRow[],
): BackdropCollection[] {
  const out: BackdropCollection[] = []
  for (const row of rows) {
    const name = collectionOf(row)
    let group = out.find((g) => g.collection === name)
    if (!group) out.push((group = { collection: name, designs: [] }))
    const id = designOf(row)
    let design = group.designs.find((d) => d.design === id)
    if (!design)
      group.designs.push(
        (design = { design: id, title: designTitleOf(row), rows: [] }),
      )
    design.rows.push(row)
  }
  return out
}

/** A row in a line: its slug, a star on the one a new take opens on, its tone when the library says one. */
function slugWord(row: BackdropRow, house: string | null): string {
  const tone = toneOf(row)
  return `${row.slug}${row.slug === house ? '*' : ''}${tone ? ` (${tone})` : ''}`
}

const filterWords = (f: BackdropFilters): string =>
  [
    f.tone ? `--tone ${f.tone}` : '',
    f.collection ? `--collection ${f.collection}` : '',
    f.design ? `--design ${f.design}` : '',
  ]
    .filter(Boolean)
    .join(' ')

/** The row a new take opens on, in words. */
function houseWords(rows: readonly BackdropRow[]): string | null {
  const house = houseBackdrop(rows)
  if (!house) return null
  return `${house.title ?? house.slug} (${house.slug}${house.tone ? `, ${house.tone}` : ''})`
}

/**
 * The library as a person or an agent reads it in a terminal: a collection a
 * heading, a design a line of its colours' slugs with their tones.
 */
export function backdropList(
  all: readonly BackdropRow[],
  shown: readonly BackdropRow[],
  opts: { origin: string; filters?: BackdropFilters } = { origin: '' },
): string {
  const filters = filterWords(opts.filters ?? {})
  const house = houseBackdrop(all)?.slug ?? null
  const groups = groupBackdrops(shown)
  const designs = groups.reduce((n, g) => n + g.designs.length, 0)
  const lines: string[] = []
  lines.push(
    `${shown.length} backdrop${shown.length === 1 ? '' : 's'} in ${designs} design${designs === 1 ? '' : 's'}` +
      (filters ? ` (${filters}; the library holds ${all.length})` : '') +
      (opts.origin ? `, from ${opts.origin}/api/backdrops` : ''),
  )
  const opens = houseWords(all)
  if (opens)
    lines.push(
      `A new take opens on ${opens}${shown.some((r) => r.slug === house) ? ', marked *' : ''}.`,
    )
  if (!shown.length) {
    lines.push('')
    lines.push(
      opts.filters?.tone && !all.some((r) => toneOf(r))
        ? `No backdrop matches: this library does not say a tone for its loops, so --tone has nothing to filter on. vos backdrops --json carries each loop's ground, its average colour.`
        : 'No backdrop matches.',
    )
    return lines.join('\n')
  }
  const pad = Math.min(
    16,
    Math.max(...groups.flatMap((g) => g.designs.map((d) => d.title.length))),
  )
  for (const g of groups) {
    lines.push('')
    lines.push(g.collection)
    for (const d of g.designs)
      lines.push(
        `  ${d.title.padEnd(pad)}  ${d.rows.map((r) => slugWord(r, house)).join(', ')}`,
      )
  }
  lines.push('')
  lines.push(backdropNext())
  return lines.join('\n')
}

/** Rows in full, one a line: slug, title, tone, ground, loop length, poster. */
export function backdropTable(
  all: readonly BackdropRow[],
  rows: readonly BackdropRow[],
): string {
  const house = houseBackdrop(all)?.slug ?? null
  const toned = rows.some((r) => toneOf(r))
  const cells = rows.map((r) => [
    `${r.slug}${r.slug === house ? '*' : ''}`,
    r.title ?? '',
    ...(toned ? [toneOf(r) ?? ''] : []),
    r.ground ?? '',
    `${r.duration} s`,
    r.urls.poster ?? '',
  ])
  const head = [
    'slug',
    'title',
    ...(toned ? ['tone'] : []),
    'ground',
    'loop',
    'poster',
  ]
  const widths = head.map((h, i) =>
    Math.max(h.length, ...cells.map((c) => c[i].length)),
  )
  const line = (c: string[]) =>
    `  ${c.map((v, i) => (i === c.length - 1 ? v : v.padEnd(widths[i]))).join('  ')}`.trimEnd()
  const first = rows[0]
  const designs = new Set(rows.map(designOf))
  // A design shown in part says how much of it this is: one row of Linen
  // is not a design of one colour.
  const whole = all.filter((r) => designOf(r) === designOf(first)).length
  const colours = `colour${whole === 1 ? '' : 's'}`
  const title =
    designs.size === 1
      ? `${designTitleOf(first)}, ${rows.length < whole ? `${rows.length} of its ${whole} ${colours}` : `${whole} ${colours}`} (${collectionOf(first)})`
      : `${rows.length} backdrops`
  return [
    title,
    line(head),
    ...cells.map(line),
    ...(rows.some((r) => r.slug === house)
      ? ['  * the one a new take opens on']
      : []),
    '',
    backdropNext(rows.length === 1 ? first.slug : undefined),
  ].join('\n')
}

/** A row as `--json` answers it. */
export function backdropJson(
  row: BackdropRow,
  house: string | null,
): Record<string, unknown> {
  const tone = toneOf(row)
  return {
    slug: row.slug,
    title: row.title ?? null,
    design: designOf(row),
    designTitle: designTitleOf(row),
    collection: row.collection ?? null,
    colour: row.colour ?? '',
    ...(tone ? { tone } : {}),
    ground: row.ground ?? null,
    duration: row.duration,
    width: row.width ?? null,
    height: row.height ?? null,
    urls: {
      '1080p': row.urls['1080p'] ?? null,
      '2k': row.urls['2k'] ?? null,
      poster: row.urls.poster ?? null,
    },
    ...(row.slug === house ? { default: true } : {}),
  }
}

/** What one sheet shows of the rows the filters left. */
export interface SheetPick {
  rows: BackdropRow[]
  /** Rows with a poster that the sheet has no room for. */
  left: number
  /** Designs among the rows, and how many of them the sheet shows. */
  designs: number
  designsShown: number
}

/**
 * The rows one sheet shows. Up to the cap, every row; past it, a colour of
 * each design in turn (every design's first, then every design's second, …)
 * until the sheet is full, laid out in the library's order. So a sheet of a
 * whole library is one picture of its designs rather than the first few
 * designs' every colour, and a set just over the cap loses only its last
 * colours.
 */
export function sheetRows(
  rows: readonly BackdropRow[],
  cap = BACKDROP_SHEET_TILES,
): SheetPick {
  const ready = rows.filter((r) => r.urls.poster)
  const byDesign = new Map<string, number[]>()
  ready.forEach((r, i) => {
    const id = designOf(r)
    byDesign.set(id, [...(byDesign.get(id) ?? []), i])
  })
  const designs = byDesign.size
  if (ready.length <= cap)
    return { rows: ready, left: 0, designs, designsShown: designs }
  const picked: number[] = []
  for (let round = 0; picked.length < cap; round++) {
    for (const indexes of byDesign.values()) {
      if (picked.length >= cap) break
      if (round < indexes.length) picked.push(indexes[round])
    }
  }
  const shown = picked.sort((x, y) => x - y).map((i) => ready[i])
  return {
    rows: shown,
    left: ready.length - shown.length,
    designs,
    designsShown: new Set(shown.map(designOf)).size,
  }
}

/** What a sheet that could not hold every row says, and how to narrow. */
export function sheetShortLine(matched: number, shown: SheetPick): string {
  if (!shown.left) return ''
  const what =
    shown.designsShown < shown.designs
      ? `the first colour of ${shown.designsShown} of the ${shown.designs} designs`
      : `${shown.rows.length} of them, every design's first colours`
  return `${matched} backdrops match and a sheet holds ${BACKDROP_SHEET_TILES}: it shows ${what}. Narrow it with --tone, --collection or --design <slug> (one design's colours).`
}

const POSTER_TYPES: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
  gif: 'image/gif',
}

function posterTile(row: BackdropRow): SheetTile {
  const url = row.urls.poster ?? ''
  const ext = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(url)?.[1]?.toLowerCase() ?? ''
  const tone = toneOf(row)
  return {
    label: `${row.slug}${tone ? ` · ${tone}` : ''}`,
    contentType: POSTER_TYPES[ext] ?? 'image/webp',
    bytes: async () => {
      if (!/^https?:\/\//i.test(url))
        throw new Error(`the poster of ${row.slug} is not a web address`)
      let res: Response
      try {
        res = await fetchRead(url)
      } catch (e) {
        throw new Error(
          `could not read the poster of ${row.slug} (${e instanceof Error ? e.message : String(e)})`,
        )
      }
      if (!res.ok)
        throw new Error(
          `the poster of ${row.slug} answered ${res.status} (${url})`,
        )
      return new Uint8Array(await res.arrayBuffer())
    },
  }
}

interface SheetReport {
  file: string
  tiles: number
  cols: number
  rows: number
  width: number
  height: number
  slugs: string[]
}

async function writePosterSheet(
  out: string,
  rows: readonly BackdropRow[],
  head: string,
): Promise<SheetReport> {
  const first = rows[0]
  const layout = sheetLayout(
    rows.length,
    first.width && first.width > 0 ? first.width : 1920,
    first.height && first.height > 0 ? first.height : 1080,
  )
  const browser = await launchBrowser()
  try {
    const png = await drawSheet(browser, layout, head, rows.map(posterTile))
    await writeOutput(out, png)
  } finally {
    await browser.close()
  }
  return {
    file: out,
    tiles: rows.length,
    cols: layout.cols,
    rows: layout.rows,
    width: layout.width,
    height: layout.height,
    slugs: rows.map((r) => r.slug),
  }
}

/** `--apply <take>`: the choice written into the take's frame, and nothing else. */
async function applyToTake(
  name: string,
  dir: string,
  origin: string,
  r: ReturnType<typeof createReporter>,
): Promise<number> {
  const take = await loadTake(dir)
  if (!take.doc)
    throw new UsageError(
      `${dir} has no doc.json yet. vos plan ${dir} --background ${name} plans it on that backdrop`,
    )
  const doc = take.doc
  const bg = await resolveBackground(name, {
    origin,
    takeDir: dir,
    what: `"${name}"`,
  })
  // Problems the document already had are its own; only what this write
  // would add refuses it.
  const before = new Set(lintDoc(doc).problems)
  const was = frameBackdropWords(doc.frame)
  applyBackground(doc, bg)
  const added = lintDoc(doc).problems.filter((p) => !before.has(p))
  if (added.length)
    throw new UsageError(
      `that backdrop would leave doc.json invalid, so nothing was written:\n  ${added.join('\n  ')}`,
    )
  await writeJson(take.paths.doc, doc, true)
  const now = frameBackdropWords(
    doc.frame,
    bg.kind === 'none' ? null : bg.backdrop,
  )
  const media = doc.frame.backgroundMedia
  const fields = media
    ? `frame.backgroundMedia is its ${media.kind === 'image' ? 'picture' : `${media.duration ?? '?'} s loop`}${media.dim ? `, the dim kept at ${media.dim}` : ''}; frame.background is ${doc.frame.background}`
    : `frame.backgroundMedia is null (no loop); frame.background stays ${doc.frame.background}`
  r.done(
    {
      take: resolve(dir),
      doc: take.paths.doc,
      backdrop: media?.key ?? 'none',
      ...(bg.kind === 'library' ? { slug: bg.backdrop.slug } : {}),
      background: doc.frame.background,
      was,
    },
    `Backdrop of ${take.paths.doc}: ${now}\n  before: ${was}\n  ${fields}\n  Nothing else in the document changed. See it: vos frames ${dir} --frame <t>`,
  )
  return EXIT_OK
}

export async function cmdBackdrops(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  if (flags.help === true || positionals.length > 1) throw new UsageError(USAGE)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const name = positionals[0]
  const applyTo = strFlag(flags, 'apply')
  if (applyTo !== undefined) {
    if (!name)
      throw new UsageError(
        `--apply expects the backdrop to keep: vos backdrops <name|url|none> --apply ${applyTo}`,
      )
    return applyToTake(name, applyTo, origin, r)
  }

  const toneRaw = strFlag(flags, 'tone')?.toLowerCase()
  if (
    toneRaw !== undefined &&
    !(BACKDROP_TONES as readonly string[]).includes(toneRaw)
  )
    throw new UsageError(`--tone expects ${BACKDROP_TONES.join(', ')}`)
  const filters: BackdropFilters = {
    ...(toneRaw ? { tone: toneRaw as BackdropTone } : {}),
    ...(strFlag(flags, 'collection')
      ? { collection: strFlag(flags, 'collection') }
      : {}),
    ...(strFlag(flags, 'design') ? { design: strFlag(flags, 'design') } : {}),
  }

  const all = await fetchBackdropSet(origin)
  const house = houseBackdrop(all)?.slug ?? null

  // What the filters name must be there: a mistyped collection or design is
  // said, never answered with an empty list.
  if (filters.collection) {
    const names = [...new Set(all.map(collectionOf))]
    if (
      !names.some((n) => n.toLowerCase() === filters.collection!.toLowerCase())
    )
      throw new UsageError(
        `--collection "${filters.collection}" is not one of the library's: ${names.join(', ')}`,
      )
  }
  if (
    filters.design &&
    !filterBackdrops(all, { design: filters.design }).length
  ) {
    const near = nearestNames([...new Set(all.map(designOf))], filters.design)
    throw new UsageError(
      `--design "${filters.design}" is not a design in the library.${near.length ? ` Nearest: ${near.join(', ')}.` : ''} vos backdrops lists them.`,
    )
  }

  let shown = filterBackdrops(all, filters)
  // One backdrop by name: its row in full.
  let one: BackdropRow | null = null
  if (name !== undefined) {
    const ask = readBackgroundAsk(name)
    if (ask.kind !== 'name')
      throw new UsageError(
        `"${name}" is ${ask.kind === 'none' ? 'no backdrop' : 'a URL or a file'}: with --apply <take> it is written into that take; alone, vos backdrops <name> shows one backdrop of the library`,
      )
    one = findBackdropRow(all, name)
    if (!one)
      throw new UsageError(unknownBackdropMessage(`"${name}"`, all, name))
    shown = [one]
  }

  const sheetOut = strFlag(flags, 'sheet')
  let sheet: SheetReport | null = null
  let sheetNote = ''
  if (sheetOut !== undefined) {
    const picked = sheetRows(shown)
    if (!picked.rows.length)
      throw new UsageError(
        'no posters to tile: no backdrop with a poster matches',
      )
    sheetNote = sheetShortLine(shown.length, picked)
    const words = filterWords(filters)
    sheet = await writePosterSheet(
      resolve(sheetOut),
      picked.rows,
      `vos backdrops${words ? ` ${words}` : ''} · ${picked.rows.length} of ${shown.length} · each tile is a loop's poster, with its slug${picked.rows.some((x) => toneOf(x)) ? ' and tone' : ''}`,
    )
  }

  const full = one !== null || filters.design !== undefined
  const text =
    full && shown.length
      ? backdropTable(all, shown)
      : backdropList(all, shown, { origin, filters })
  const sheetLines = sheet
    ? `\n\nWrote ${sheet.file} (${sheet.tiles} poster${sheet.tiles === 1 ? '' : 's'}, ${sheet.width}x${sheet.height})${sheetNote ? `\n${sheetNote}` : ''}`
    : ''
  r.done(
    {
      origin,
      total: all.length,
      default: house,
      backdrops: shown.map((row) => backdropJson(row, house)),
      ...(sheet
        ? { sheet: { ...sheet, ...(sheetNote ? { note: sheetNote } : {}) } }
        : {}),
    },
    `${text}${sheetLines}`,
  )
  return EXIT_OK
}
