/**
 * `vos music`: the library read as a list an agent can filter, the ranking
 * of every track against THIS film, and music written for the film as code.
 *
 *   vos music ls [--mood <slug>] [--vocals none|chops|lead] [--loops]
 *                [--bpm 90-120] [--min-length <s>] [--q <words>] [--json]
 *   vos music pick <take|config.json> [--at <step id|m1:step id|seconds>] [--mood <slug|tag>]
 *                [--words "…"] [--voice|--no-voice] [--like <vos id|slug>]...
 *                [--top 3] [--json]
 *   vos music make <take|config.json> [--at <step id|m1:step id|seconds>] [--bpm 96-128]
 *                [--prefer <bpm>] [--genre "…"] [--mood "a, b"] [--voice|--no-voice]
 *                [--cc-by] [--out <dir>] [--dry-run] [--json]
 *   vos music render|check|tempo|cards|reference|sounds|… : the engine's own
 *                commands (`@vosjs/music`), hosted here under this name
 *
 * `make` writes the BRIEF a piece is composed from: the film's length, its
 * payoff and its cuts, and the tempo at which the payoff is a bar line, with
 * the bar each cut opens. A piece keeps one tempo and starts with the film,
 * so that tempo is what puts the music's entries on the film's moments.
 *
 * `pick` builds the film's summary from the take's doc.json (or a
 * program's config.json): its length, its cuts (layers, joins, page
 * changes, zoom marks), its payoff, whether a voice plays, and hands it
 * with the catalog to `rankBeds` (`@vosjs/shared/music`, pure). The top
 * picks come back with reasons and the exact `vos score` line that places
 * each; `--json` carries every track, the refused ones with their reason.
 * When nothing fits it says so and points to composing a score.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { rankBeds, trackBySlug } from '@vosjs/shared/music'
import { filmSummaryOf, musicSlugsOfDoc } from '@vosjs/studio-core'
import { UsageError, numFlag, parseArgs, strFlag } from './args'
import {
  BRIEF_BPM,
  BRIEF_FILE,
  briefFilm,
  briefFor,
  briefMarkdown,
  cueLine,
  cuesOf,
} from './madeMusic'
import { privateMusicVerbs, workspaceMusic } from './musicWorkspace'
import { fetchMusicCatalog } from './music'
import { EXIT_OK, createReporter } from './output'
import {
  fetchRead,
  parseVosId,
  platformOrigin,
  readSyncState,
} from './platform'
import { resolveAt } from './score'
import { loadTake, writeJson } from './take'
import type { BedTrack, FilmSummary, RankedBed } from '@vosjs/shared/music'
import type { ProgramAnchorDoc, StudioDoc } from '@vosjs/studio-core'

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'loops',
  'voice',
  'no-voice',
  'fade-in',
  'cc-by',
  'dry-run',
])
const MULTI_FLAGS = new Set(['like'])

const USAGE =
  'vos music ls --mine | push <dir> | pull <id> | versions <id> | diff <id|dir> | notes [<dir|id>] | note reply <note-id> "<words>" (vos music --help for options)\n' +
  'vos music ls [--mood <slug>] [--vocals none|chops|lead] [--loops] [--bpm <lo>-<hi>] [--min-length <s>] [--q <words>] [--json]\n' +
  'vos music pick <take|config.json> [--at <step id|m1:step id|seconds>] [--mood <slug|tag>] [--words "…"] [--voice|--no-voice] [--like <vos id|slug>]... [--top <n>] [--json]\n' +
  'vos music make <take|config.json> [--at <step id|m1:step id|seconds>] [--bpm <lo>-<hi>] [--prefer <bpm>] [--genre "…"] [--mood "a, b"] [--voice|--no-voice] [--cc-by] [--out <dir>] [--dry-run] [--json]\n' +
  "vos music render|check|tempo|cards|reference|sounds|notes-check|arrangement-check|clarity-check …  (the music engine's commands; vos music <command> --help)"

/** The verbs that are this file's own; any other is the engine's, if it has one by that name. */
const localVerbs = ['ls', 'pick', 'make']
export const MUSIC_VERBS = [...localVerbs, ...privateMusicVerbs]

/** The music engine's command line, hosted under `vos music`. */
async function engineCli(): Promise<typeof import('@vosjs/music/cli')> {
  try {
    return await import('@vosjs/music/cli')
  } catch (err) {
    throw new Error(
      `the music engine (@vosjs/music) could not be loaded: ${(err as Error).message}`,
    )
  }
}

const mmss = (s: number) => {
  const whole = Math.round(s)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

const VOCAL_WORDS: Record<string, string> = {
  none: 'no vocals',
  chops: 'vocal chops',
  lead: 'sung lead',
}

/** One line of the list: what an agent reads to choose without listening. */
export function trackLine(t: BedTrack): string {
  const bpm =
    t.bpm === null || t.bpm === undefined
      ? '—'
      : `${t.bpm} bpm${t.beatConfidence === 'low' ? '?' : t.beatConfidence === 'confirmed' ? '' : ''}`
  return [
    t.slug.padEnd(26),
    (t.mood ?? '').padEnd(10),
    mmss(t.duration).padStart(5),
    bpm.padStart(10),
    VOCAL_WORDS[t.vocals ?? 'none'].padEnd(11),
    t.loops ? 'loops' : '     ',
    t.description ? JSON.stringify(t.description) : '',
  ].join('  ')
}

/** `--bpm 90-120`: both ends, or one number as a floor. */
export function bpmRange(raw: string | undefined): [number, number] | null {
  if (!raw) return null
  const m = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/.exec(raw.trim())
  if (m) return [Number(m[1]), Number(m[2])]
  const one = Number(raw)
  if (Number.isFinite(one)) return [one, Infinity]
  throw new UsageError(`--bpm expects <lo>-<hi>, got "${raw}"`)
}

/** The tracks `ls` keeps, by its flags. */
export function filterTracks(
  tracks: BedTrack[],
  f: {
    mood?: string
    vocals?: string
    loops?: boolean
    bpm?: [number, number] | null
    minLength?: number
    q?: string
  },
): BedTrack[] {
  const q = f.q?.toLowerCase().trim()
  const words = q ? q.split(/\s+/).filter(Boolean) : []
  return tracks.filter((t) => {
    if (t.removedAt) return false
    if (f.mood && (t.mood ?? '').toLowerCase() !== f.mood.toLowerCase()) {
      if (
        !(t.tags ?? []).some((x) => x.toLowerCase() === f.mood!.toLowerCase())
      )
        return false
    }
    if (f.vocals && (t.vocals ?? 'none') !== f.vocals) return false
    if (f.loops && !t.loops) return false
    if (f.bpm) {
      if (t.bpm === null || t.bpm === undefined) return false
      if (t.bpm < f.bpm[0] || t.bpm > f.bpm[1]) return false
    }
    if (f.minLength !== undefined && t.duration < f.minLength && !t.loops)
      return false
    if (words.length) {
      const hay = [
        t.slug,
        t.title,
        t.artist ?? '',
        t.mood ?? '',
        ...(t.tags ?? []),
        t.description ?? '',
      ]
        .join(' ')
        .toLowerCase()
      if (!words.every((w) => hay.includes(w))) return false
    }
    return true
  })
}

/** The document a path names: a take's doc.json, or a program's config.json. */
export async function loadFilm(
  ref: string,
): Promise<{ doc: StudioDoc; seed: string; dir: string | null }> {
  const path = resolve(ref)
  if (!existsSync(path)) throw new UsageError(`${ref}: no such take or file`)
  if (statSync(path).isDirectory()) {
    const take = await loadTake(path)
    if (!take.doc)
      throw new UsageError(`${ref} has no doc.json; run vos plan first`)
    const sync = readSyncState(path)
    return { doc: take.doc, seed: sync?.vosId ?? basename(path), dir: path }
  }
  let config: Record<string, unknown>
  try {
    config = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
  } catch {
    throw new UsageError(`${ref}: not a take directory or a JSON config`)
  }
  if (!config || typeof config !== 'object' || !('version' in config))
    throw new UsageError(`${ref}: a program's config.json carries a version`)
  const doc = {
    program: { config },
    audio: [],
    overlays: [],
    objects: [],
  } as unknown as ProgramAnchorDoc
  return { doc, seed: basename(path, '.json'), dir: null }
}

/** The beds a `--like` names: a vos id's head document, or a slug as it is. */
async function likedSlugs(
  refs: string[],
  origin: string,
): Promise<{ slugs: string[]; notes: string[] }> {
  const slugs = new Set<string>()
  const notes: string[] = []
  for (const ref of refs) {
    const id = parseVosId(ref)
    if (!id) {
      slugs.add(ref.toLowerCase())
      continue
    }
    try {
      const vos = (await (
        await fetchRead(`${origin}/api/vos/${id}`)
      ).json()) as {
        currentVersionId?: string
      }
      if (!vos.currentVersionId) throw new Error('no version')
      const doc = (await (
        await fetchRead(
          `${origin}/api/vos/${id}/versions/${vos.currentVersionId}/doc`,
        )
      ).json()) as StudioDoc
      for (const s of musicSlugsOfDoc(doc)) slugs.add(s)
    } catch {
      notes.push(
        `--like ${ref}: could not read that vos's document (is it public?)`,
      )
    }
  }
  return { slugs: [...slugs], notes }
}

/** The `vos score` line that places a ranked bed under a film. */
export function scoreLine(
  take: string | null,
  r: RankedBed,
  film: FilmSummary,
): string {
  const at = r.placement?.swellAt ?? film.payoff
  return `vos score ${take ?? '<take>'} --track ${r.slug}${at !== undefined && at !== null ? ` --at ${at}` : ''}`
}

/** The pick as a person reads it. */
export function pickWords(
  picks: RankedBed[],
  all: RankedBed[],
  film: FilmSummary,
  take: string | null,
): string {
  const refused = all.filter((r) => r.score === null)
  const head = `${film.duration.toFixed(1)}s film, ${film.cuts.length} cut${film.cuts.length === 1 ? '' : 's'}${film.payoff !== undefined ? `, payoff at ${mmss(film.payoff)}` : ''}${film.voice ? ', a voice' : ''}${film.mood ? `, asked ${film.mood}` : ''}${film.words ? `, asked "${film.words}"` : ''}`
  if (!picks.length) {
    return `${head}\n  No bed in the library fits: ${refused.length} refused (${[...new Set(refused.map((r) => r.refused))].slice(0, 3).join('; ')}). Compose a score instead (the vos-score skill), or ask with --words.`
  }
  const lines = picks.map((r, i) => {
    const t = r.track
    const facts = [
      t.mood,
      t.bpm !== null && t.bpm !== undefined
        ? `${t.bpm} bpm${t.beatConfidence === 'low' ? '?' : ''}`
        : null,
      VOCAL_WORDS[t.vocals ?? 'none'],
      t.loops ? 'loops' : null,
    ]
      .filter(Boolean)
      .join(', ')
    return `  ${i + 1}. ${r.slug}  ${t.title}  ${(r.score ?? 0).toFixed(2)}  (${facts})\n     ${r.reasons.join('; ') || 'fits'}\n     ${scoreLine(take, r, film)}`
  })
  const tail = refused.length
    ? `\n  ${refused.length} refused: ${refused
        .slice(0, 4)
        .map((r) => `${r.slug} (${r.refused})`)
        .join('; ')}${refused.length > 4 ? '; …' : ''}`
    : ''
  return `${head}\n${lines.join('\n')}${tail}`
}

/** `--mood "warm, easy"`: the words, trimmed. */
export function moodWords(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((w) => w.trim())
    .filter(Boolean)
}

/** `--bpm 100-124` for a brief: both ends, the lower first. */
export function briefRange(raw: string | undefined): [number, number] {
  if (raw === undefined) return BRIEF_BPM
  const range = bpmRange(raw)
  if (
    !range ||
    !Number.isFinite(range[1]) ||
    !(range[0] > 0) ||
    range[1] < range[0]
  )
    throw new UsageError(
      `--bpm expects <lowest>-<highest>, as in 100-124, got "${raw}"`,
    )
  return range
}

async function musicMake(
  ref: string | undefined,
  flags: Record<string, string | true>,
  r: ReturnType<typeof createReporter>,
): Promise<number> {
  if (!ref) throw new UsageError(USAGE)
  const { doc, seed, dir } = await loadFilm(ref)
  const atRaw = strFlag(flags, 'at')
  const at = atRaw !== undefined ? resolveAt(doc as never, atRaw) : null
  if (flags.voice === true && flags['no-voice'] === true)
    throw new UsageError('--voice and --no-voice together say nothing')
  const read = filmSummaryOf(doc, {
    seed,
    ...(at ? { payoff: at.at } : {}),
    ...(flags.voice === true
      ? { voice: true }
      : flags['no-voice'] === true
        ? { voice: false }
        : {}),
  })
  // A payoff the film worked out for itself needs room after it.
  const { film, late } = briefFilm(read, at !== null)
  const bpm = briefRange(strFlag(flags, 'bpm'))
  const preferRaw = strFlag(flags, 'prefer')
  const prefer = preferRaw !== undefined ? numFlag(flags, 'prefer', 0) : null
  if (prefer !== null && !(prefer >= bpm[0] && prefer <= bpm[1]))
    throw new UsageError(
      `--prefer expects a tempo inside ${bpm[0]}-${bpm[1]}, got "${preferRaw}"`,
    )
  let engine: typeof import('@vosjs/music')
  try {
    engine = await import('@vosjs/music')
  } catch (err) {
    throw new Error(
      `the music engine (@vosjs/music) could not be loaded: ${(err as Error).message}`,
    )
  }
  const fits = engine.fitTempo({
    cues: cuesOf(film),
    bpm,
    ...(prefer !== null ? { prefer } : {}),
    top: 4,
  })
  const here = dir ?? dirname(resolve(ref))
  const outDir = resolve(strFlag(flags, 'out') ?? join(here, 'music'))
  const brief = briefFor(film, fits, {
    id: dir ? basename(resolve(dir)) : basename(ref, '.json'),
    genre: strFlag(flags, 'genre'),
    mood: moodWords(strFlag(flags, 'mood')),
    bpm,
    set: flags['cc-by'] === true ? 'cc-by' : 'cc0',
    payoffVia: at
      ? at.via
      : film.payoff !== undefined
        ? "the film's own payoff"
        : undefined,
    payoffLate: late,
  })
  const typed = relative(process.cwd(), outDir) || '.'
  const page = briefMarkdown(brief, { take: dir ? ref : null, dir: typed })
  const dryRun = flags['dry-run'] === true
  const files = [join(typed, 'BRIEF.md'), join(typed, BRIEF_FILE)]
  if (!dryRun) {
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'BRIEF.md'), page)
    await writeJson(join(outDir, BRIEF_FILE), brief, true)
  }
  const t = brief.tempo
  const cuts = t.cues.filter((c) => !c.main)
  const onLine = cuts.filter((c) => c.on !== 'off').length
  const main = t.cues.find((c) => c.main)
  const head = `${film.duration.toFixed(1)}s film, ${film.cuts.length} cut${film.cuts.length === 1 ? '' : 's'}${film.payoff !== undefined ? `, payoff at ${film.payoff.toFixed(2)}s` : late !== undefined ? `, no payoff used (the film's own is its last cut, ${late.toFixed(2)}s, with ${(film.duration - late).toFixed(2)}s after it; --at names one)` : ', no payoff named (--at names one)'}${film.voice ? ', a voice' : ''}`
  r.done(
    { film, brief, files, dryRun },
    [
      `${dryRun ? 'Would brief' : 'Briefed'} ${ref}: ${head}`,
      `  ${t.bpm} bpm (a bar is ${t.bar.toFixed(3)}s), looked for in ${bpm[0]}-${bpm[1]}${brief.others.length ? `; next ${brief.others.map((o) => o.bpm).join(', ')}` : ''}`,
      ...(main ? [`  ${cueLine(main)}`] : []),
      ...(brief.nearby?.length
        ? [
            `  no tempo in ${bpm[0]}-${bpm[1]} puts the payoff on a bar line; ${brief.nearby.map((n) => `${n.bpm} bpm would (bar ${n.bar})`).join(', ')}`,
          ]
        : []),
      ...(cuts.length
        ? [
            `  ${onLine} of ${cuts.length} cut${cuts.length === 1 ? '' : 's'} on a bar line or a beat`,
          ]
        : []),
      dryRun
        ? '  (dry run: nothing written)'
        : `  wrote ${files.join(' and ')}`,
      `  next: compose ${join(typed, 'piece.js')} from the brief (the vos-compose skill), then the commands in BRIEF.md`,
    ].join('\n'),
  )
  return EXIT_OK
}

export async function cmdMusic(
  argv: string[],
  /** the wait's clock, for a test to hold */
  deps: Parameters<typeof workspaceMusic>[1] = {},
): Promise<number> {
  // A verb that is not this file's own is the engine's: its arguments go
  // to it as typed, and its usage and help come back in this name.
  const first = argv[0]
  if (
    privateMusicVerbs.includes(first) ||
    (first === 'ls' &&
      argv.some((a) => a === '--mine' || a.startsWith('--mine=')))
  )
    return workspaceMusic(argv, deps)
  if (first && !first.startsWith('--') && !MUSIC_VERBS.includes(first)) {
    const cli = await engineCli()
    if (cli.COMMANDS.some((c) => c.name === first))
      return await cli.main(argv, process.cwd(), 'vos music')
  }
  const { positionals, flags, multi } = parseArgs(
    argv,
    BOOLEAN_FLAGS,
    MULTI_FLAGS,
  )
  const verb = positionals[0]
  if (
    flags.help === true ||
    !verb ||
    !localVerbs.includes(verb) ||
    flags.mine !== undefined
  )
    throw new UsageError(USAGE)
  const r = createReporter(flags.json === true)
  if (verb === 'make') return await musicMake(positionals[1], flags, r)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const catalog = await fetchMusicCatalog(origin)

  if (verb === 'ls') {
    const vocals = strFlag(flags, 'vocals')
    if (vocals && !['none', 'chops', 'lead'].includes(vocals))
      throw new UsageError('--vocals expects none, chops or lead')
    const kept = filterTracks(catalog.tracks, {
      mood: strFlag(flags, 'mood'),
      vocals,
      loops: flags.loops === true,
      bpm: bpmRange(strFlag(flags, 'bpm')),
      minLength:
        strFlag(flags, 'min-length') !== undefined
          ? numFlag(flags, 'min-length', 0)
          : undefined,
      q: strFlag(flags, 'q'),
    })
    r.done(
      { origin, tracks: kept, total: catalog.tracks.length },
      kept.length
        ? kept.map(trackLine).join('\n')
        : `No track matches; the library holds ${catalog.tracks.length} (GET ${origin}/api/music).`,
    )
    return EXIT_OK
  }

  const ref = positionals[1]
  if (!ref) throw new UsageError(USAGE)
  const { doc, seed, dir } = await loadFilm(ref)
  const atRaw = strFlag(flags, 'at')
  const at = atRaw !== undefined ? resolveAt(doc as never, atRaw) : null
  if (flags.voice === true && flags['no-voice'] === true)
    throw new UsageError('--voice and --no-voice together say nothing')
  const liked = await likedSlugs(multi.like ?? [], origin)
  const film = filmSummaryOf(doc, {
    seed,
    ...(at ? { payoff: at.at } : {}),
    ...(flags.voice === true
      ? { voice: true }
      : flags['no-voice'] === true
        ? { voice: false }
        : {}),
    mood: strFlag(flags, 'mood'),
    words: strFlag(flags, 'words'),
    like: liked.slugs,
    fadeIn: flags['fade-in'] === true,
  })
  const top = Math.max(1, Math.round(numFlag(flags, 'top', 3)))
  const all = rankBeds(catalog.tracks, film)
  const picks = all.filter((x) => x.score !== null).slice(0, top)
  for (const n of liked.notes) r.warn(n)
  const asked = strFlag(flags, 'mood')
  if (asked && trackBySlug(catalog.tracks, asked))
    r.warn(
      `--mood ${asked} is a track's slug; to place that track, run vos score --track ${asked}`,
    )
  r.done(
    {
      origin,
      film,
      picks: picks.map((x) => ({
        ...x,
        command: scoreLine(dir ? ref : null, x, film),
      })),
      all,
    },
    pickWords(picks, all, film, dir ? ref : null),
  )
  return EXIT_OK
}
