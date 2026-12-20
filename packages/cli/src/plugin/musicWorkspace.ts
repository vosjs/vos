import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs, strFlag, UsageError } from './args'
import {
  canonical,
  connect,
  fields,
  head,
  history,
  MusicFailure,
  request,
  revision,
  uuid,
  versionId,
} from './musicApi'
import {
  checkout,
  linkFor,
  localSnapshot,
  readLink,
  writeLink,
} from './musicFiles'
import { musicNote, musicNotes } from './musicNotes'
import { pushMusic } from './musicPush'
import { download } from './musicRecording'
import { createReporter, EXIT_OK } from './output'
import { inertLine } from './inert'
import type { ParsedArgs } from './args'
import type { Reporter } from './output'
import type { Snapshot, Target, Version } from './musicApi'
import type { WaitDeps } from './musicNotes'

const options: Record<string, string[]> = {
  ls: ['mine', 'limit', 'cursor'],
  push: [
    'id',
    'base',
    'title',
    'desc',
    'label',
    'note',
    'override',
    'mix',
    'provenance',
    'take',
    'resolves',
    'new-recording',
    'dry-run',
  ],
  pull: ['out', 'version', 'media'],
  versions: ['before', 'limit', 'all'],
  diff: ['base', 'to', 'local'],
  notes: ['wait', 'quiet', 'timeout', 'state'],
  note: ['piece'],
}
const common = ['origin', 'api', 'account', 'key', 'json']
const booleans = new Set([
  'mine',
  'media',
  'dry-run',
  'json',
  'all',
  'local',
  'new-recording',
  'wait',
])
export const privateMusicVerbs = [
  'push',
  'pull',
  'versions',
  'diff',
  'notes',
  'note',
]
/** How many words each verb takes after `vos music`, itself included. */
const words: Record<string, [least: number, most: number]> = {
  ls: [1, 1],
  notes: [1, 2],
  note: [4, Infinity],
}

function parse(argv: string[]) {
  const verb = argv[0]
  const allowed = new Set([...options[verb], ...common])
  const seen = new Set<string>()
  // Reject unknown switches BEFORE a save. The CLI-wide unused flag
  // warning happens after execution, too late for a mistyped --dry-run.
  for (const arg of argv) {
    if (arg === '--') break
    if (!arg.startsWith('--')) continue
    const name = arg.slice(2).split('=')[0]
    if (!allowed.has(name))
      throw new UsageError(
        'Unsupported vos music ' + verb + ' option --' + inertLine(name),
      )
    if (name !== 'override' && seen.has(name))
      throw new UsageError('Repeated --' + name)
    if (booleans.has(name) && arg.includes('='))
      throw new UsageError('--' + name + ' takes no value.')
    seen.add(name)
  }
  const args = parseArgs(argv, booleans, new Set(['override']))
  const [least, most] = words[verb] ?? [2, 2]
  if (args.positionals.length < least || args.positionals.length > most)
    throw new UsageError('Run vos music ' + verb + ' --help for usage.')
  for (const [k, val] of Object.entries(args.flags)) {
    if (
      typeof val === 'string' &&
      !val.trim() &&
      k !== 'desc' &&
      k !== 'note' &&
      k !== 'label'
    )
      throw new UsageError('--' + k + ' requires a value.')
  }
  return args
}
function positive(value: string, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(value)
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(n) || n > max)
    throw new UsageError('Expected a positive whole number up to ' + max + '.')
  return n
}
function line(v: Version) {
  return [
    'v' + v.versionNumber,
    v.id,
    new Date(v.createdAt * 1000).toISOString(),
    v.client || v.origin,
    v.ready ? 'audio' : 'source',
    v.label,
    v.note || v.summary,
  ]
    .filter(Boolean)
    .map((x) => inertLine(x!))
    .join('  ')
}
async function mine(args: ParsedArgs, r: Reporter) {
  const { flags } = args
  const query = new URLSearchParams({
    limit: String(positive(strFlag(flags, 'limit') ?? '20', 50)),
  })
  const cursor = strFlag(flags, 'cursor')
  if (cursor) query.set('cursor', cursor)
  const t = await connect(flags)
  const page = await request<{
    pieces: {
      id: string
      title: string
      versionNumber: number
      versionId: string
    }[]
    nextCursor: string | null
  }>(t, '?' + query)
  if (!Array.isArray(page.pieces)) throw new Error('Unexpected music listing.')
  r.done(
    { pieces: page.pieces, nextCursor: page.nextCursor },
    [
      ...page.pieces.map(
        (p) => uuid(p.id) + '  v' + p.versionNumber + '  ' + inertLine(p.title),
      ),
      ...(page.nextCursor ? ['More with --cursor ' + page.nextCursor] : []),
    ].join('\n') || 'No saved music in this account.',
  )
}
async function versions(args: ParsedArgs, r: Reporter) {
  const { flags, positionals } = args
  const pieceId = uuid(positionals[1])
  const limit = positive(
    strFlag(flags, 'limit') ?? (flags.all ? '50' : '20'),
    50,
  )
  let before = flags.before ? positive(strFlag(flags, 'before')!) : undefined
  const t = await connect(flags)
  const versions: Version[] = []
  do {
    const page = await history(t, pieceId, limit, before)
    versions.push(...page.versions)
    before = page.nextBefore ?? undefined
  } while (flags.all && before)
  r.done(
    { pieceId, versions, nextBefore: before ?? null },
    [
      ...versions.map(line),
      ...(before ? ['More with --before ' + before] : []),
    ].join('\n') || 'No earlier versions.',
  )
}
async function pull(args: ParsedArgs, r: Reporter) {
  const { flags, positionals } = args
  const piece = uuid(positionals[1])
  const ref = strFlag(flags, 'version')
  const dir = resolve(strFlag(flags, 'out') ?? piece)
  const t = await connect(flags)
  const id = ref
    ? await versionId(t, piece, ref)
    : (await head(t, piece)).head.id
  const doc = await revision(t, piece, id)
  const { snapshot, version } = doc
  await checkout(dir, async (temp) => {
    await writeFile(join(temp, 'piece.js'), snapshot.source, {
      flag: 'wx',
      mode: 0o600,
    })
    if (snapshot.brief)
      await writeFile(
        join(temp, 'brief.json'),
        JSON.stringify(snapshot.brief, null, 2) + '\n',
        { flag: 'wx', mode: 0o600 },
      )
    if (flags.media) await download(t, piece, doc, temp)
    await writeLink(temp, linkFor(t, piece, id, snapshot))
  })
  r.done(
    {
      pieceId: piece,
      versionId: id,
      versionNumber: version.versionNumber,
      ready: version.ready,
      media: !!flags.media,
      dir,
      sourceSha256: version.sourceSha256,
    },
    'Pulled ' +
      inertLine(version.title) +
      ' v' +
      version.versionNumber +
      ' into ' +
      dir +
      (flags.media ? ' with verified media' : ' (source only)') +
      '. Review the code before rendering it.',
  )
}

interface Change {
  versionId: string
  versionNumber: number
  origin: string
  fields: string[]
  summary: string
}
interface Changes {
  head: { id: string }
  protected: string[]
  changes: Change[]
  nextCursor: string | null
}
async function since(t: Target, piece: string, base: string, expected: string) {
  let cursor: string | null = null
  const seen = new Set<string>()
  const changes: Change[] = []
  let page: Changes
  do {
    const params = new URLSearchParams({ since: base })
    if (cursor) params.set('cursor', cursor)
    page = await request<Changes>(t, '/' + piece + '/changes?' + params)
    if (page.head?.id !== expected)
      throw new Error(
        'The head changed during comparison. Run vos music diff again.',
      )
    if (!Array.isArray(page.changes) || !Array.isArray(page.protected))
      throw new Error('Unexpected changes page.')
    changes.push(...page.changes)
    cursor = page.nextCursor
    if (cursor) {
      if (seen.has(cursor) || !page.changes.length)
        throw new Error('Invalid changes cursor.')
      seen.add(cursor)
    }
  } while (cursor)
  return { changes, protected: page.protected }
}
// Trim the common lines in linear time. Keep line endings in the hunk so a
// CRLF-only edit and a missing final newline survive JSON output.
export function sourceHunk(a: string, b: string) {
  if (a === b) return null
  const lines = (s: string): string[] => s.match(/[^\n]*\n|[^\n]+$/g) ?? []
  const left = lines(a),
    right = lines(b)
  let start = 0,
    end = 0
  const common = Math.min(left.length, right.length)
  while (start < common && left[start] === right[start]) start++
  while (
    end < common - start &&
    left[left.length - end - 1] === right[right.length - end - 1]
  )
    end++
  return {
    line: start + 1,
    removed: left.slice(start, left.length - end),
    added: right.slice(start, right.length - end),
  }
}
async function diff(args: ParsedArgs, r: Reporter) {
  const { flags, positionals } = args
  const target = positionals[1]
  const dir =
    !flags.local && /^[a-f0-9-]{36}$/i.test(target)
      ? undefined
      : resolve(target)
  const link = dir ? await readLink(dir) : undefined
  if (dir && !link?.pieceId)
    throw new UsageError('Pass a piece UUID or a linked music directory.')
  const piece = uuid(link?.pieceId ?? target)
  if (flags.local && (!dir || flags.to))
    throw new UsageError(
      '--local needs a linked directory and cannot be combined with --to.',
    )
  const t = await connect(flags, link)
  const to = strFlag(flags, 'to')
  const latest = to ? undefined : await head(t, piece)
  const remote = await revision(
    t,
    piece,
    to ? await versionId(t, piece, to) : latest!.head.id,
  )
  const from =
    strFlag(flags, 'base') ?? link?.versionId ?? remote.version.parentVersionId
  const base = from ? await versionId(t, piece, from) : undefined
  const previous =
    base === remote.version.id
      ? remote
      : base
        ? await revision(t, piece, base)
        : undefined
  const a = previous?.snapshot
  const b: Snapshot = flags.local
    ? await localSnapshot(dir!, link)
    : remote.snapshot
  const timeline =
    latest && previous
      ? await since(t, piece, previous.version.id, latest.head.id)
      : undefined
  const changed = fields.filter((k) => canonical(a?.[k]) !== canonical(b[k]))
  const source = sourceHunk(a?.source ?? '', b.source)
  const meta = changed
    .filter((k) => k !== 'source')
    .map((k) => ({ field: k, before: a?.[k], after: b[k] }))
  const audio = (files: typeof remote.files) =>
    files.find((f) => f.kind === 'mix')?.sha256 ?? null
  const recordingChanged = flags.local
    ? null
    : audio(previous?.files ?? []) !== audio(remote.files)
  const title =
    (previous ? 'v' + previous.version.versionNumber : 'empty') +
    ' → ' +
    (flags.local ? 'working directory' : 'v' + remote.version.versionNumber)
  const differences = [...changed, ...(recordingChanged ? ['recording'] : [])]
  const lines = [title + '  ' + (differences.join(', ') || 'No changes')]
  if (timeline?.protected.length)
    lines.push('Human edits protected: ' + timeline.protected.join(', '))
  if (flags.local && latest?.head.id !== previous?.version.id)
    lines.push('Remote head also changed. Run vos music diff without --local.')
  for (const item of meta)
    lines.push(
      item.field +
        ' ' +
        (canonical(item.before) ?? 'unset') +
        ' → ' +
        (canonical(item.after) ?? 'unset'),
    )
  if (source) {
    lines.push('piece.js from line ' + source.line)
    for (const [mark, rows] of [
      ['-', source.removed],
      ['+', source.added],
    ] as const)
      for (const row of rows)
        lines.push(
          mark +
            ' ' +
            row.replace(/\r?\n$/, '') +
            (row.endsWith('\r\n')
              ? ' [CRLF]'
              : row.endsWith('\n')
                ? ''
                : ' [no newline]'),
        )
  }
  r.done(
    {
      pieceId: piece,
      baseVersionId: previous?.version.id ?? null,
      versionId: flags.local ? null : remote.version.id,
      headVersionId: latest?.head.id,
      local: !!flags.local,
      changed,
      recordingChanged,
      source,
      metadata: meta,
      ...timeline,
    },
    lines.join('\n'),
  )
}

export async function workspaceMusic(argv: string[], deps: WaitDeps = {}) {
  const r = createReporter(
    argv
      .slice(0, argv.indexOf('--') < 0 ? argv.length : argv.indexOf('--'))
      .includes('--json'),
  )
  try {
    const args = parse(argv)
    switch (argv[0]) {
      case 'ls':
        await mine(args, r)
        break
      case 'push':
        await pushMusic(args, r)
        break
      case 'versions':
        await versions(args, r)
        break
      case 'pull':
        await pull(args, r)
        break
      case 'diff':
        await diff(args, r)
        break
      case 'notes':
        await musicNotes(args, r, deps)
        break
      case 'note':
        await musicNote(args, r)
        break
    }
    return EXIT_OK
  } catch (e) {
    if (e instanceof MusicFailure) {
      const { head, protected: protectedFields, lastStudioVersion } = e.details
      r.event({
        event: 'error',
        status: e.status,
        code: e.code,
        message: e.message,
        head,
        protected: protectedFields,
        lastStudioVersion,
      })
    } else if (e instanceof Error) {
      r.event({
        event: 'error',
        code: e instanceof UsageError ? 'usage' : 'sync_failed',
        message: e.message,
      })
    }
    throw e
  }
}
