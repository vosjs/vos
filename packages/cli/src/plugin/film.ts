/**
 * The film a path names, for the verbs that read a film's shape and put
 * sound under it (`vos music pick`, `vos music make`, `vos score`): a take
 * (its doc.json is a recording document), or a program (config.json, with
 * the program document beside it when there is one).
 *
 * A program's sound is kept in its document, `doc.json` beside
 * `config.json`, which a render of the directory composes (`loadConfig.ts`).
 * So a config that stands in a directory of its own as `config.json` has
 * somewhere to keep a score, and one that stands alone has not.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { directoryKind } from '../loadConfig'
import { UsageError } from './args'
import { readSyncState } from './platform'
import { writeFileSafe } from './safeWrite'
import { loadTake, writeJson } from './take'
import type { AudioClip, ProgramAnchorDoc, StudioDoc } from '@vosjs/studio-core'

export interface LoadedFilm {
  doc: StudioDoc
  /** What a ranking breaks its ties by: the film's vos, else the project it stands in. */
  seed: string
  /** Where the film's document and files live. Null for a config that stands alone. */
  dir: string | null
  kind: 'take' | 'program'
  /** Write the film's sound into its document on disk. */
  writeAudio: (audio: AudioClip[]) => Promise<void>
}

/**
 * What tells one film from another when nothing else does. A film's own
 * directory is `film` and a take's is `take` in every project that follows
 * the guides, so its name alone gave every film the same order of equal
 * tracks, and the same music. The project is what differs: the name of the
 * nearest package above it, else the directory it stands in.
 */
export function filmSeed(dir: string): string {
  const vos = readSyncState(dir)?.vosId
  if (vos) return vos
  let project = basename(dirname(dir))
  let at = dirname(dir)
  for (let up = 0; up < 6; up++) {
    try {
      const name = (
        JSON.parse(readFileSync(join(at, 'package.json'), 'utf8')) as {
          name?: unknown
        }
      ).name
      if (typeof name === 'string' && name) {
        project = name
        break
      }
    } catch {
      /* no package here: look one up */
    }
    const parent = dirname(at)
    if (parent === at) break
    at = parent
  }
  return `${project}/${basename(dir)}`
}

/** A program document as it lies on disk: no `source`, and no `program.config`. */
function programDocOnDisk(dir: string): Record<string, unknown> | null {
  const docPath = join(dir, 'doc.json')
  if (!existsSync(docPath)) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(docPath, 'utf8'))
  } catch {
    throw new UsageError(`${docPath} is not valid JSON`)
  }
  if (typeof parsed !== 'object' || parsed === null || 'source' in parsed)
    return null
  return parsed as Record<string, unknown>
}

function loadProgram(ref: string, configPath: string, dir: string | null) {
  let config: Record<string, unknown>
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<
      string,
      unknown
    >
  } catch {
    throw new UsageError(`${ref}: not a take directory or a JSON config`)
  }
  if (!config || typeof config !== 'object' || !('version' in config))
    throw new UsageError(`${ref}: a program's config.json carries a version`)
  // The document beside the config, or the least a program document is.
  const raw = (dir ? programDocOnDisk(dir) : null) ?? {
    program: {},
    audio: [],
  }
  const program =
    raw.program && typeof raw.program === 'object'
      ? (raw.program as Record<string, unknown>)
      : {}
  const doc = {
    overlays: [],
    objects: [],
    ...raw,
    audio: Array.isArray(raw.audio) ? (raw.audio as AudioClip[]) : [],
    program: { ...program, config },
  } as unknown as ProgramAnchorDoc
  const film: LoadedFilm = {
    doc,
    seed: dir ? filmSeed(dir) : basename(configPath, '.json'),
    dir,
    kind: 'program',
    writeAudio: async (audio) => {
      if (!dir)
        throw new UsageError(
          `${ref}: a program keeps its sound in doc.json beside config.json. Put the config in a directory of its own as config.json, then name that directory`,
        )
      await writeFileSafe(
        join(dir, 'doc.json'),
        JSON.stringify({ ...raw, audio }, null, 2) + '\n',
      )
    },
  }
  return film
}

/** The film a path names: a take, a program directory, or a program's config. */
export async function loadFilm(ref: string): Promise<LoadedFilm> {
  const path = resolve(ref)
  if (!existsSync(path)) throw new UsageError(`${ref}: no such take or file`)
  if (!statSync(path).isDirectory()) {
    // `config.json` in a directory is that directory's program; a take's
    // own directory never is.
    const own =
      basename(path) === 'config.json' &&
      directoryKind(dirname(path)) === 'program'
    return loadProgram(ref, path, own ? dirname(path) : null)
  }
  if (directoryKind(path) === 'program')
    return loadProgram(ref, join(path, 'config.json'), path)
  const take = await loadTake(path)
  if (!take.doc)
    throw new UsageError(`${ref} has no doc.json; run vos plan first`)
  const doc = take.doc
  return {
    doc,
    seed: filmSeed(path),
    dir: path,
    kind: 'take',
    writeAudio: async (audio) => {
      doc.audio = audio
      await writeJson(take.paths.doc, doc, true)
    },
  }
}
