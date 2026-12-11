/**
 * The backdrop LIBRARY: the loops the platform publishes at
 * `GET /api/backdrops` (public, no credential). A row is one COLOUR of a
 * DESIGN (`orchid`, `orchid-coral`, …), grouped under a COLLECTION, with its
 * 1080p loop, poster, period, ground (the loop's average colour) and tone.
 *
 * Three readers: `vos backdrops` lists it; `--background <name|url|none>`
 * names one on every verb that takes the flag, through ONE resolver; and the
 * frame a FRESH take opens on is the library's first ready loop, so a take
 * made here opens on what a take made in the studio opens on. That pick is
 * the platform's ordering of its library, never a constant in this package.
 */
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { withBackdrop } from '@vosjs/studio-core'
import { editDistance } from '../flagUse'
import { UsageError } from './args'
import { readPlatform } from './platform'
import type { Backdrop, ProjectDoc } from '@vosjs/studio-core'

/** How light a loop is. The platform says it; nothing here derives it. */
export type BackdropTone = 'dark' | 'mid' | 'light'
export const BACKDROP_TONES: readonly BackdropTone[] = ['dark', 'mid', 'light']

export interface BackdropRow {
  slug: string
  title?: string
  /** The design this row is a colour of (its slug), and the design's name. */
  design?: string
  designTitle?: string
  /** The word the design is filed under (`Gradients`, `Print`, …). */
  collection?: string
  /** This row's colour within its design; empty on the design's first. */
  colour?: string
  duration: number
  width?: number
  height?: number
  /** The loop's average colour, a hex. */
  ground?: string
  /** Absent on a library that does not say tones yet. */
  tone?: string
  urls: {
    '1080p': string | null
    '2k'?: string | null
    poster?: string | null
  }
}

/** A backdrop from the library, with the row it came from in words. */
export interface NamedBackdrop extends Backdrop {
  slug: string
  title?: string
  tone?: BackdropTone
}

/** A row's tone, when the library says one this CLI knows. */
export function toneOf(row: Pick<BackdropRow, 'tone'>): BackdropTone | null {
  return (BACKDROP_TONES as readonly string[]).includes(row.tone ?? '')
    ? (row.tone as BackdropTone)
    : null
}

/** Reads the library. Throws when the origin cannot be reached or answers badly. */
export async function fetchBackdropSet(origin: string): Promise<BackdropRow[]> {
  const res = await readPlatform(origin, '/api/backdrops')
  const body = (await res.json()) as { backdrops?: unknown }
  return Array.isArray(body.backdrops) ? (body.backdrops as BackdropRow[]) : []
}

function rowBackdrop(row: BackdropRow): NamedBackdrop | null {
  const key = row.urls['1080p']
  if (!key) return null
  const tone = toneOf(row)
  return {
    slug: row.slug,
    ...(row.title ? { title: row.title } : {}),
    ...(tone ? { tone } : {}),
    key,
    kind: 'video',
    duration: row.duration,
    ...(row.urls.poster ? { poster: row.urls.poster } : {}),
    ...(row.ground ? { ground: row.ground } : {}),
  }
}

/** The house backdrop: the first row of the library with a loop, or null. */
export function houseBackdrop(
  rows: readonly BackdropRow[],
): NamedBackdrop | null {
  for (const row of rows) {
    const b = rowBackdrop(row)
    if (b) return b
  }
  return null
}

/** One row of the library by slug; null when it is absent or has no loop yet. */
export function backdropBySlug(
  rows: readonly BackdropRow[],
  slug: string,
): NamedBackdrop | null {
  const row = rows.find((r) => r.slug === slug)
  return row ? rowBackdrop(row) : null
}

const VIDEO_EXT = /\.(webm|mp4|mov|m4v)(\?|#|$)/i
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i

/**
 * The media kind a URL or take-dir path implies. Video when the extension
 * says nothing (the flagship case is a loop); `--set` gives precise control
 * when the URL is opaque.
 */
export function inferBackgroundKind(url: string): 'video' | 'image' {
  if (IMAGE_EXT.test(url)) return 'image'
  if (VIDEO_EXT.test(url)) return 'video'
  return 'video'
}

/** Default loop length assumed for a --background video with no explicit duration. */
export const BACKGROUND_DEFAULT_DURATION = 10

/** A backdrop for a URL or take-dir path handed to `--background`. */
export function backdropFromKey(key: string, duration?: number): Backdrop {
  const kind = inferBackgroundKind(key)
  return kind === 'video'
    ? { key, kind, duration: duration ?? BACKGROUND_DEFAULT_DURATION }
    : { key, kind }
}

// ---------------------------------------------------------------------------
// The ONE reading of `--background <name|url|none>`
// ---------------------------------------------------------------------------

/** What a `--background` value is, before the library is read. */
export type BackgroundAsk =
  | { kind: 'none' }
  /** A URL, or a file: used as it is given. */
  | { kind: 'media'; key: string }
  /** A name to look up in the library. */
  | { kind: 'name'; name: string }

const isFile = (path: string): boolean => {
  try {
    return existsSync(path) && statSync(path).isFile()
  } catch {
    return false
  }
}

/**
 * Sorts a value into `none`, a URL or file, or a library name. A URL has a
 * scheme; a file starts with `/` or `.`, or exists in the take directory.
 * Everything else is a NAME, so a mistyped one is looked up and refused, never
 * requested as an address. An EMPTY value is refused: it is what an unset
 * shell variable leaves (`--background "$BG"`), and reading it as `none`
 * would take a take's loop away without a word.
 */
export function readBackgroundAsk(
  value: string,
  takeDir?: string,
): BackgroundAsk {
  const v = value.trim()
  if (v === '')
    throw new UsageError(
      "--background is empty: give a backdrop's name (vos backdrops lists them), a URL, a file, or none to remove the loop",
    )
  if (v.toLowerCase() === 'none') return { kind: 'none' }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(data|blob):/i.test(v))
    return { kind: 'media', key: v }
  if (v.startsWith('/') || v.startsWith('.') || /^[a-z]:[\\/]/i.test(v))
    return { kind: 'media', key: v }
  if (takeDir && isFile(join(takeDir, v))) return { kind: 'media', key: v }
  return { kind: 'name', name: v }
}

/** A name as a slug would spell it: `Linen Sky` and `LINEN_SKY` are `linen-sky`. */
export function slugOf(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The row a name means: its slug or its title, in any case. Null when none. */
export function findBackdropRow(
  rows: readonly BackdropRow[],
  name: string,
): BackdropRow | null {
  const want = slugOf(name)
  if (!want) return null
  return (
    rows.find((r) => r.slug.toLowerCase() === want) ??
    rows.find((r) => r.title !== undefined && slugOf(r.title) === want) ??
    null
  )
}

const sharedPrefix = (a: string, b: string): number => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** Whether two slugs hold one whole word (three letters or more) in common. */
const sharesWord = (a: string, b: string): boolean => {
  const words = new Set(b.split('-').filter((w) => w.length >= 3))
  return a.split('-').some((w) => w.length >= 3 && words.has(w))
}

/** Up to `most` of `names` that a name which matched none most likely meant, nearest first. */
export function nearestNames(
  names: readonly string[],
  name: string,
  most = 5,
): string[] {
  const want = slugOf(name)
  if (!want) return []
  const limit = Math.max(2, Math.floor(want.length / 3))
  return names
    .map((given, i) => {
      const slug = given.toLowerCase()
      const d = Math.min(
        editDistance(want, slug),
        // A name inside the other (`linen` for `linen-sky`) is nearer than
        // two slips and farther than one.
        slug.includes(want) || want.includes(slug) ? 1.5 : Infinity,
        // One design's colours share its name: `orchid-blue` is near every
        // `orchid-…`.
        sharedPrefix(want, slug) >= 4 ? limit : Infinity,
        // A colour's name is shared across designs: `sky-blue` is near every
        // `…-sky`.
        sharesWord(want, slug) ? limit : Infinity,
      )
      return { given, d, i }
    })
    .filter((x) => x.d <= limit)
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .slice(0, most)
    .map((x) => x.given)
}

/** Up to five slugs a name the library does not hold most likely meant. */
export function nearestBackdrops(
  rows: readonly BackdropRow[],
  name: string,
  most = 5,
): string[] {
  return nearestNames(
    rows.map((r) => r.slug),
    name,
    most,
  )
}

/** A `--background` value, resolved: what a frame is to be given. */
export type ResolvedBackground =
  | { kind: 'none' }
  /** A URL or a file of the person's own. */
  | { kind: 'media'; backdrop: Backdrop }
  /** A row of the library. */
  | { kind: 'library'; backdrop: NamedBackdrop }

/** `none`, a URL or a file need no library; a name does (null). */
export function backgroundWithoutLibrary(
  ask: BackgroundAsk,
): ResolvedBackground | null {
  if (ask.kind === 'none') return { kind: 'none' }
  if (ask.kind === 'media')
    return { kind: 'media', backdrop: backdropFromKey(ask.key) }
  return null
}

export interface ResolveBackgroundOptions {
  /** The platform origin whose library a name is looked up in. */
  origin: string
  /** The take the value is for: a file inside it is a file, not a name. */
  takeDir?: string
  /** How the refusal names what was asked (`--background "x"` by default). */
  what?: string
}

/** The refusal for a name the library does not hold. */
export function unknownBackdropMessage(
  what: string,
  rows: readonly BackdropRow[],
  name: string,
  takeDir?: string,
): string {
  const near = nearestBackdrops(rows, name)
  const file = takeDir ? `, a URL or a file in ${takeDir}` : ' or a URL'
  return (
    `${what} is not a backdrop in the library${file}.` +
    (near.length ? ` Nearest: ${near.join(', ')}.` : '') +
    ` vos backdrops lists the ${rows.length} there ${rows.length === 1 ? 'is' : 'are'}.`
  )
}

/**
 * THE resolver, for every verb that takes `--background`: `none`; a URL or a
 * file, used as given; else a library name, matched on slug or title in any
 * case. A name the library does not hold is refused in words with the
 * nearest slugs, and so is a library that cannot be read: a name is never
 * handed on as an address.
 */
export async function resolveBackground(
  value: string,
  opts: ResolveBackgroundOptions,
): Promise<ResolvedBackground> {
  const ask = readBackgroundAsk(value, opts.takeDir)
  const plain = backgroundWithoutLibrary(ask)
  if (plain) return plain
  const name = ask.kind === 'name' ? ask.name : value
  const what = opts.what ?? `--background "${name}"`
  const origin = opts.origin.replace(/\/+$/, '')
  let rows: BackdropRow[]
  try {
    rows = await fetchBackdropSet(origin)
  } catch (err) {
    throw new UsageError(
      `${what} names a backdrop, and the library could not be read from ${origin}/api/backdrops (${(err as Error).message}). A URL or a file needs no library.`,
    )
  }
  const row = findBackdropRow(rows, name)
  if (!row)
    throw new UsageError(unknownBackdropMessage(what, rows, name, opts.takeDir))
  const backdrop = rowBackdrop(row)
  if (!backdrop)
    throw new UsageError(
      `${what} (${row.slug}) has no loop yet: it is still being made. vos backdrops lists the ones that are ready.`,
    )
  return { kind: 'library', backdrop }
}

/**
 * A resolved background written into a document's frame, in place: what
 * `--background` means wherever it is applied. A backdrop is its loop as
 * `frame.backgroundMedia` (kind, key, period, poster) and, when it has one,
 * its ground as `frame.background`; the scrim the frame already had (`dim`)
 * is kept. `none` removes the loop and leaves `frame.background` alone, so
 * the frame keeps its own colour.
 */
export function applyBackground(doc: ProjectDoc, bg: ResolvedBackground): void {
  if (bg.kind === 'none') {
    doc.frame = { ...doc.frame, backgroundMedia: null }
    return
  }
  const dim = doc.frame?.backgroundMedia?.dim
  const frame = withBackdrop(doc.frame, bg.backdrop)
  if (frame.backgroundMedia && typeof dim === 'number')
    frame.backgroundMedia.dim = dim
  doc.frame = frame
}

// ---------------------------------------------------------------------------
// What a frame is on, in words
// ---------------------------------------------------------------------------

/**
 * The library slug a loop's address names, read off the address's own shape
 * (`…/backdrops/<slug>/1080p.webm` on the asset host), so naming a take's
 * backdrop needs no network. Null for any other address.
 */
export function librarySlugOfKey(key: string): string | null {
  const m =
    /^https:\/\/assets\.vos\.so\/backdrops\/([a-z0-9][a-z0-9-]*)\/(?:1080p|2k)\.(?:webm|mp4)(?:[?#].*)?$/i.exec(
      key,
    )
  return m ? m[1].toLowerCase() : null
}

/** The last two segments of an address or path, without its query. */
export function keyTail(key: string): string {
  if (/^(data|blob):/i.test(key)) return key.slice(0, 5).toLowerCase()
  const parts = key
    .replace(/[?#].*$/, '')
    .split('/')
    .filter(Boolean)
  return parts.slice(-2).join('/') || key
}

/** What stands behind a take's card, as facts. */
export interface FrameBackdrop {
  /** A library row, a loop or image of the person's own, or nothing. */
  kind: 'library' | 'loop' | 'image' | 'none'
  /** The library slug, read off the key's shape. */
  slug?: string
  key?: string
  /** `frame.background`: the colour under the loop, or the whole ground. */
  ground?: string
}

export function frameBackdrop(
  frame: ProjectDoc['frame'] | undefined,
): FrameBackdrop {
  const ground =
    typeof frame?.background === 'string' ? frame.background : undefined
  const media = frame?.backgroundMedia
  if (!media || typeof media.key !== 'string' || !media.key)
    return { kind: 'none', ...(ground ? { ground } : {}) }
  const slug = librarySlugOfKey(media.key)
  return {
    kind: slug ? 'library' : media.kind === 'image' ? 'image' : 'loop',
    ...(slug ? { slug } : {}),
    key: media.key,
    ...(ground ? { ground } : {}),
  }
}

/**
 * The same, in words. `known` is a library row this command resolved: when
 * the frame's loop is that row's, it is named by its title and tone.
 */
export function frameBackdropWords(
  frame: ProjectDoc['frame'] | undefined,
  known?: Backdrop | NamedBackdrop | null,
): string {
  const b = frameBackdrop(frame)
  if (b.kind === 'none')
    return `none (the frame is on ${b.ground ?? 'its own colour'})`
  const named =
    known && 'slug' in known && known.key === b.key
      ? (known as NamedBackdrop)
      : null
  if (named)
    return `${named.title ?? named.slug} (${named.slug}${named.tone ? `, ${named.tone}` : ''})`
  if (b.kind === 'library') return `${b.slug} (a loop from the library)`
  return `a custom ${b.kind} (${keyTail(b.key ?? '')})`
}

// ---------------------------------------------------------------------------
// The frame a take opens on
// ---------------------------------------------------------------------------

/** What `--background` (or its absence) gives a take, for `planTake`. */
export interface TakeBackground {
  /**
   * The backdrop a FRESH document opens on: the library's first loop, or
   * what was asked. Null is the bare frame.
   */
  backdrop: Backdrop | NamedBackdrop | null
  /**
   * What `--background` asked for, when it was given: written into the
   * frame of an existing document too, and over a reference's frame.
   */
  background?: ResolvedBackground
  /** Something to tell the person (the library could not be read). */
  note?: string
}

/**
 * The backdrop a take opens on, from `--background`: `none` is the bare
 * frame, a name is that row of the library (refused in words when it is not
 * there), a URL or file is taken as given, and ABSENT is the library's first
 * ready loop. When the library cannot be read and nothing was asked, the take
 * opens on the bare frame and `note` says so; an asked name that cannot be
 * looked up is an error.
 */
export async function openingBackdrop(
  background: string | undefined,
  origin: string,
  takeDir?: string,
): Promise<TakeBackground> {
  if (background !== undefined) {
    const asked = await resolveBackground(background, { origin, takeDir })
    return {
      backdrop: asked.kind === 'none' ? null : asked.backdrop,
      background: asked,
    }
  }
  let rows: BackdropRow[]
  try {
    rows = await fetchBackdropSet(origin)
  } catch {
    return {
      backdrop: null,
      note: `could not read the backdrop library from ${origin}/api/backdrops; the take opens on a flat ground (vos backdrops <name> --apply <take> puts one on later)`,
    }
  }
  const house = houseBackdrop(rows)
  return house
    ? { backdrop: house }
    : {
        backdrop: null,
        note: `the backdrop library at ${origin}/api/backdrops has no ready loop; the take opens on a flat ground`,
      }
}
