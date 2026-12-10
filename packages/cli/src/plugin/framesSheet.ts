/**
 * `vos frames --sheet`: the stills of one run tiled into a single picture,
 * each with its OUTPUT time written under it.
 *
 * The stills are frames of the CUT (the composed film at an output time),
 * so the sheet is the cut at a glance: one file to open, or to hand a
 * model, where a folder of stills is many. The labels are drawn by the
 * browser that made the stills, so nothing depends on what the machine's
 * ffmpeg was built with. `vos digest` writes the other sheet, of the raw
 * FOOTAGE at the moments its cursor track says mattered.
 *
 * The layout and the labels are pure and tested; the drawing runs in a page.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Browser } from 'playwright'
import { UsageError } from './args'
import type { CapturedFrame, FramesTakeResult } from './framesTake'

export const SHEET_FILE = 'sheet.png'
/** Tiles of a sheet asked for with no times of its own. */
export const SHEET_DEFAULT_TILES = 12
export const SHEET_MAX_TILES = 60

/** A tile's long side, px. Four across stay readable at a model's size. */
const TILE_LONG = 320
const GAP = 8
const LABEL = 24
const HEAD = 30

/**
 * How many evenly spaced tiles `--sheet` asked for: the default for a bare
 * `--sheet`, the number of `--sheet=N`, null when the flag is absent.
 */
export function sheetCount(flag: string | true | undefined): number | null {
  if (flag === undefined) return null
  if (flag === true) return SHEET_DEFAULT_TILES
  const n = Number(flag)
  if (!Number.isInteger(n) || n < 2 || n > SHEET_MAX_TILES)
    throw new UsageError(
      `--sheet=${flag}: expects how many frames to tile, a whole number from 2 to ${SHEET_MAX_TILES} (a bare --sheet tiles ${SHEET_DEFAULT_TILES})`,
    )
  return n
}

/** `count` output times from the cut's first frame to its last, evenly. */
export function sheetTimes(duration: number, count: number): number[] {
  const n = Math.max(2, Math.floor(count))
  const end = Math.max(0, duration)
  return Array.from(
    { length: n },
    (_, i) => Math.round(((end * i) / (n - 1)) * 1000) / 1000,
  )
}

/** What is written under a tile: its output time, and what kind of frame. */
export function sheetLabel(f: CapturedFrame): string {
  const t = `${f.time.toFixed(2)}s`
  if (f.kind === 'zoom')
    return `${t} zoom ${f.zoomId ?? ''}${f.media ? ` on ${f.media}` : ''}${f.rendered === false ? ' NOT RENDERED' : ''}`.replace(
      /\s+/g,
      ' ',
    )
  if (f.kind === 'moment') return `${t} ${f.momentId ?? 'moment'}`
  if (f.kind === 'still') return `${t} the still`
  return t
}

export interface SheetLayout {
  cols: number
  rows: number
  tileW: number
  tileH: number
  width: number
  height: number
  /** Each tile's top-left corner, in order. */
  cells: { x: number; y: number }[]
}

/**
 * Where `count` tiles of a `frameW` x `frameH` frame go. Wide frames run
 * four across (six for a long sheet), tall ones more, so a sheet keeps a
 * shape a screen can show.
 */
export function sheetLayout(
  count: number,
  frameW: number,
  frameH: number,
): SheetLayout {
  const k = TILE_LONG / Math.max(frameW, frameH, 1)
  const tileW = Math.max(1, Math.round(frameW * k))
  const tileH = Math.max(1, Math.round(frameH * k))
  const wide = frameW >= frameH
  const most = wide ? (count > 16 ? 6 : 4) : count > 16 ? 8 : 6
  const cols = Math.max(1, Math.min(most, count))
  const rows = Math.max(1, Math.ceil(count / cols))
  const cells = Array.from({ length: count }, (_, i) => ({
    x: GAP + (i % cols) * (tileW + GAP),
    y: HEAD + Math.floor(i / cols) * (tileH + LABEL + GAP),
  }))
  return {
    cols,
    rows,
    tileW,
    tileH,
    width: GAP + cols * (tileW + GAP),
    height: HEAD + rows * (tileH + LABEL + GAP),
    cells,
  }
}

/** The line across the sheet's top: whose cut, how long, and the clock. */
export function sheetHead(
  take: string,
  duration: number,
  count: number,
): string {
  return `${take} · ${count} frame${count === 1 ? '' : 's'} of the cut (${duration.toFixed(2)}s) · times are output seconds`
}

export interface SheetResult {
  file: string
  tiles: number
  cols: number
  rows: number
  width: number
  height: number
}

/** A page of our own, at an address nothing else answers. */
const SHEET_ORIGIN = 'https://sheet.vos.invalid'

interface SheetJob {
  layout: SheetLayout
  head: string
  tiles: { src: string; label: string }[]
  headH: number
  labelH: number
}

/** Runs in the page: draws every tile and its label, answers the PNG. */
async function drawSheetInPage(job: SheetJob): Promise<string> {
  const { layout } = job
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#111'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'middle'
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace'
  ctx.fillStyle = '#9a9a9a'
  ctx.fillText(job.head, 8, job.headH / 2, layout.width - 16)
  for (let i = 0; i < job.tiles.length; i++) {
    const t = job.tiles[i]
    const cell = layout.cells[i]
    const img = new Image()
    img.src = t.src
    await img.decode()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, cell.x, cell.y, layout.tileW, layout.tileH)
    ctx.fillStyle = '#eee'
    ctx.fillText(
      t.label,
      cell.x,
      cell.y + layout.tileH + job.labelH / 2,
      layout.tileW,
    )
  }
  return canvas.toDataURL('image/png')
}

/** One picture of a sheet: its bytes, what they are, and the words under it. */
export interface SheetTile {
  label: string
  contentType: string
  bytes: () => Promise<Uint8Array>
}

/**
 * Draws tiles and their labels into one PNG, in a page of the browser the
 * CLI already drives, and answers its bytes. The page is answered from the
 * tiles handed in and nothing else, so it reads no network. Both sheets are
 * drawn here: a run's stills (`writeSheet`) and the backdrop library's
 * posters (`vos backdrops --sheet`).
 */
export async function drawSheet(
  browser: Browser,
  layout: SheetLayout,
  head: string,
  tiles: readonly SheetTile[],
): Promise<Uint8Array> {
  const context = await browser.newContext({
    viewport: { width: 800, height: 600 },
  })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      ;(globalThis as unknown as Record<string, unknown>).__name = (
        f: unknown,
      ) => f
    })
    // The page and its pictures are answered from the tiles; nothing else is.
    await page.route(`${SHEET_ORIGIN}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname
      const m = /^\/f\/(\d+)$/.exec(path)
      if (path === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta charset="utf-8"><title>sheet</title>',
        })
      const tile = m ? tiles[Number(m[1])] : undefined
      if (!tile) return route.fulfill({ status: 404, body: '' })
      return route.fulfill({
        contentType: tile.contentType,
        body: Buffer.from(await tile.bytes()),
      })
    })
    await page.goto(`${SHEET_ORIGIN}/`)
    const dataUrl = await page.evaluate(drawSheetInPage, {
      layout,
      head,
      tiles: tiles.map((t, i) => ({ src: `/f/${i}`, label: t.label })),
      headH: HEAD,
      labelH: LABEL,
    })
    return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64')
  } finally {
    await context.close()
  }
}

/**
 * Tiles a run's stills, in time order, into `<outDir>/sheet.png`. A zoom's
 * zoom-off twin is evidence beside its still and is not a tile.
 */
export async function writeSheet(
  browser: Browser,
  result: FramesTakeResult,
  take: string,
): Promise<SheetResult> {
  const frames = [...result.frames].sort((a, b) => a.time - b.time)
  if (!frames.length)
    throw new UsageError('no stills to tile: the run wrote none')
  const layout = sheetLayout(frames.length, result.width, result.height)
  const png = await drawSheet(
    browser,
    layout,
    sheetHead(basename(take) || take, result.duration, frames.length),
    frames.map((f) => ({
      label: sheetLabel(f),
      contentType: 'image/png',
      bytes: () => readFile(f.file),
    })),
  )
  const file = join(result.outDir, SHEET_FILE)
  await writeFile(file, png)
  return {
    file,
    tiles: frames.length,
    cols: layout.cols,
    rows: layout.rows,
    width: layout.width,
    height: layout.height,
  }
}
