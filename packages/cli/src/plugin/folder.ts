/**
 * `vos folder` — the shelf verbs: list your folders, create one, move
 * work into one, DESCRIBE one, ORDER a video within one, PULL one (the
 * folder contract on disk). The additive half of the shelf rule: an agent
 * may ADD organization (create a folder, file voses and assets into it) but
 * never reshape or destroy what the human made — renaming a folder,
 * deleting one and reordering the shelf have no CLI verb on purpose; those
 * stay session gestures on vos.so.
 *
 *   vos folder list [--json]
 *   vos folder create <name> [--parent <folderId|slug>] [--desc <text>] [--json]
 *   vos folder describe <folderId|slug> <text> | --clear [--json]
 *   vos folder order <vosId|watch-url> --top | --bottom | --before <vos> | --after <vos> [--json]
 *   vos folder move <vosId|assetId|watch-url>... --to <folderId|slug|none> [--json]
 *   vos folder pull <folderId|slug> [--out dir] [--media] [--json]
 *
 * pull writes the folder's whole context package to disk — the one step of
 * the "create in my style" flow the CLI could not do: recipes (own and
 * inherited, bodies inline) and every member's config.json (+ doc.json for
 * takes) each in a directory that TRACKS its vos, so `vos push` from any of
 * them lands as a version. One line per recipe prints what it governs and
 * where it says to start, read from the optional hints.
 *
 * move accepts vos ids AND asset ids (recipes, uploads): it tries the vos
 * first and falls back to the asset route on 404, so the caller never has
 * to say which kind an id is.
 *
 * describe changes the one thing about a folder a key may change: its
 * description, the line `create --desc` writes. It is content, not
 * arrangement, so an agent that described a folder can correct what it
 * wrote. The words it replaced are printed, because vos.so keeps no history
 * of them.
 *
 * order places ONE video within its folder's own order, the order the
 * folder's page shows and its cover is the first four of. A video filed
 * into an arranged folder goes last; this says so when it belongs
 * elsewhere. One video a call, never a whole order: the agent that makes
 * the next one of a series knows where it goes, and the rest of the
 * arrangement is the person's.
 */
import { inertLine } from './inert'
import { mkdir } from 'node:fs/promises'
import { safePathName } from './pathName'
import { writeFileSafe } from './safeWrite'
import { join } from 'node:path'
import { recipeHints } from '@vosjs/shared/frontmatter'
import { migrateHostedDoc } from '@vosjs/studio-core'
import { UsageError, parseArgs, strFlag } from './args'
import { pullMedia } from './media'
import { writeProgramDoc } from './writeProgramDoc'
import { EXIT_ERROR, EXIT_OK, createReporter } from './output'
import { createInterface } from 'node:readline/promises'
import {
  accountLabel,
  apiError,
  apiJson,
  credentialAccount,
  parseVosId,
  platformOrigin,
  credentialFlags,
  requireCredential,
  ownedIdentity,
  writeSyncState,
} from './platform'
import type { StoredAccount } from './accounts'
import type { ProjectDoc } from '@vosjs/studio-core'

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'media',
  'clear',
  'top',
  'bottom',
])

const ORDER_USAGE =
  'vos folder order <vosId|watch-url> --top | --bottom | --before <vosId|watch-url> | --after <vosId|watch-url> — say ONE place'

/** vos.so's cap on a folder's description, said before the round trip. */
const DESCRIPTION_MAX = 200
const DESCRIBE_USAGE =
  'vos folder describe <folderId|slug> <one line of what it is> — or --clear to remove it'

export interface FolderRow {
  id: string
  name: string
  slug: string
  parentId: string | null
  counts?: { voses?: number; recipes?: number; assets?: number }
}

export async function listFolders(
  origin: string,
  key: string,
): Promise<FolderRow[]> {
  const r = await apiJson(origin, '/api/folders', { key })
  if (r.status !== 200) throw new Error(apiError('list folders', r))
  return (r.body.folders ?? []) as FolderRow[]
}

/** Resolve a folder reference (id or slug) against the caller's own shelf. */
export function resolveFolder(rows: FolderRow[], ref: string): FolderRow {
  const hit = rows.find((f) => f.id === ref) ?? rows.find((f) => f.slug === ref)
  if (!hit) {
    const shelf = rows.map((f) => f.slug).join(', ') || '(no folders yet)'
    throw new UsageError(`no folder "${ref}" on your shelf — have: ${shelf}`)
  }
  return hit
}

/**
 * A project ADDRESS, `<handle>/<slug>` (an `@` before the handle is
 * allowed): anyone's project, as its page on vos.so names it. Null for a
 * bare id or slug, which names a project on the caller's own shelf.
 */
export function projectAddress(
  ref: string,
): { handle: string; slug: string } | null {
  const m = /^@?([A-Za-z0-9_]{1,30})\/([A-Za-z0-9][\w-]{0,99})$/.exec(
    ref.trim(),
  )
  return m ? { handle: m[1], slug: m[2].toLowerCase() } : null
}

export interface PushFolder {
  id: string
  /** What the push will do there, in words for the person; null on your own shelf. */
  note: string | null
}

/**
 * Would a push to this project address START the caller's own copy? Pure:
 * the address names the owner's handle, so a credential whose account
 * carries another handle (or none the platform could say) is not the
 * owner's. The server still decides; this is the question asked first.
 */
export function startFromVerdict(
  at: { handle: string; slug: string },
  mine: StoredAccount | null,
): { asks: boolean; question: string; refusal: string } {
  const owner = at.handle.toLowerCase()
  // Unknown whose the credential is (an older origin, a refused read): the
  // server decides, as before. Known and not the owner's: ask.
  const asks =
    mine !== null && (!mine.handle || mine.handle.toLowerCase() !== owner)
  const who = mine ? accountLabel(mine) : 'this credential'
  const address = `@${at.handle}/${at.slug}`
  return {
    asks,
    question: `Pushing to ${address} as ${who} would START your own copy of it (its recipes copied in), not continue it. Continue?`,
    refusal: `vos push --folder ${address} as ${who} would start your own copy of it, not continue it: run it as @${at.handle} (vos switch ${at.handle}, or --account ${at.handle}), or pass --yes to start the copy`,
  }
}

/**
 * Where a CREATED vos is filed. A bare id or slug names a project on the
 * caller's own shelf, as it always has. A project address asks the server
 * where a push meant for that project lands, because the answer depends on
 * the credential: its owner CONTINUES the project; anyone else STARTS FROM
 * it, in a private project of their own made once, named after it, with its
 * recipes copied in. The CLI never decides which.
 */
export async function resolvePushFolder(
  origin: string,
  key: string,
  ref: string,
  opts: { yes?: boolean } = {},
): Promise<PushFolder> {
  const at = projectAddress(ref)
  if (!at) {
    return {
      id: resolveFolder(await listFolders(origin, key), ref).id,
      note: null,
    }
  }
  // A push as anyone but the project's owner STARTS the caller's own copy
  // (MA2): asked BEFORE the server makes it, because a start-from under
  // the wrong account used to land silently in a private copy nobody meant.
  const mine = await credentialAccount(origin, key)
  const start = startFromVerdict(at, mine)
  if (start.asks && !opts.yes) {
    if (!process.stdin.isTTY) throw new UsageError(start.refusal)
    const rl = createInterface({ input: process.stdin, output: process.stderr })
    const answer = await rl.question(`${start.question} [y/N] `)
    rl.close()
    if (!/^y(es)?$/i.test(answer.trim())) throw new UsageError(start.refusal)
  }
  const r = await apiJson(
    origin,
    `/api/folders/public/${encodeURIComponent(at.handle)}/${encodeURIComponent(at.slug)}/push-target`,
    { method: 'POST', key },
  )
  if (r.status !== 200 && r.status !== 201) {
    throw new Error(apiError(`find the project ${at.handle}/${at.slug}`, r))
  }
  const body = r.body as {
    target?: string
    created?: boolean
    recipes?: number
    folder?: { id: string; slug: string; name: string }
    source?: { name: string }
  }
  if (!body.folder) {
    throw new Error(
      `find the project ${at.handle}/${at.slug}: no project in the answer`,
    )
  }
  const source = body.source?.name ?? `${at.handle}/${at.slug}`
  const note =
    body.target === 'continue'
      ? `continuing ${source}`
      : body.created
        ? `starting your own ${source} (${body.folder.slug}), its ${body.recipes ?? 0} recipe${body.recipes === 1 ? '' : 's'} copied in`
        : `adding to your own ${source} (${body.folder.slug})`
  return { id: body.folder.id, note }
}

function printTree(rows: FolderRow[]): void {
  const children = new Map<string | null, FolderRow[]>()
  for (const f of rows) {
    const list = children.get(f.parentId) ?? []
    list.push(f)
    children.set(f.parentId, list)
  }
  const walk = (parentId: string | null, depth: number) => {
    for (const f of children.get(parentId) ?? []) {
      const c = f.counts ?? {}
      const held = [
        c.voses ? `${c.voses} vos${c.voses === 1 ? '' : 'es'}` : '',
        c.recipes ? `${c.recipes} recipe${c.recipes === 1 ? '' : 's'}` : '',
        c.assets ? `${c.assets} asset${c.assets === 1 ? '' : 's'}` : '',
      ]
        .filter(Boolean)
        .join(', ')
      process.stdout.write(
        `${'  '.repeat(depth)}${f.name}  (${f.slug})${held ? ` — ${held}` : ''}\n`,
      )
      walk(f.id, depth + 1)
    }
  }
  walk(null, 0)
}

async function cmdList(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))
  const rows = await listFolders(origin, key)
  if (r.json) {
    r.done({ folders: rows }, '')
    return EXIT_OK
  }
  if (rows.length === 0) {
    r.done({}, 'no folders yet — vos folder create <name>')
    return EXIT_OK
  }
  printTree(rows)
  return EXIT_OK
}

async function cmdCreate(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const name = positionals.join(' ').trim()
  if (!name)
    throw new UsageError(
      'vos folder create <name> [--parent <folderId|slug>] [--desc <text>]',
    )
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))

  const parentRef = strFlag(flags, 'parent')
  let parentId: string | undefined
  if (parentRef) {
    parentId = resolveFolder(await listFolders(origin, key), parentRef).id
  }

  const res = await apiJson(origin, '/api/folders', {
    method: 'POST',
    key,
    body: {
      name,
      ...(strFlag(flags, 'desc')
        ? { description: strFlag(flags, 'desc') }
        : {}),
      ...(parentId ? { parentId } : {}),
    },
  })
  if (res.status !== 201) throw new Error(apiError('create folder', res))
  const created = res.body.folder as FolderRow
  r.done(
    { id: created.id, slug: created.slug, parentId: created.parentId },
    `created ${created.name}  (${created.slug}, ${created.id})${parentRef ? ` inside ${parentRef}` : ''}`,
  )
  return EXIT_OK
}

/**
 * What `vos folder describe` was asked: which folder, and the words (null
 * clears them). Pure, so the ask is settled before a credential is read.
 */
export function describeAsk(
  positionals: string[],
  clear: boolean,
): { ref: string; description: string | null } {
  const ref = positionals[0]
  const text = positionals.slice(1).join(' ').replace(/\s+/g, ' ').trim()
  if (!ref || (clear ? text !== '' : text === '')) {
    throw new UsageError(DESCRIBE_USAGE)
  }
  if (text.length > DESCRIPTION_MAX) {
    throw new UsageError(
      `a folder's description is one line of at most ${DESCRIPTION_MAX} characters (this is ${text.length})`,
    )
  }
  return { ref, description: clear ? null : text }
}

async function cmdDescribe(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const ask = describeAsk(positionals, flags.clear === true)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))
  const folder = resolveFolder(await listFolders(origin, key), ask.ref)

  const res = await apiJson(origin, `/api/folders/${folder.id}`, {
    method: 'PATCH',
    key,
    body: { description: ask.description },
  })
  if (res.status !== 200) throw new Error(apiError('describe folder', res))
  const previous =
    (res.body.previous as { description?: string | null } | undefined)
      ?.description ?? null
  const now = ask.description
    ? `described ${folder.name}  (${folder.slug}): ${ask.description}`
    : `cleared the description of ${folder.name}  (${folder.slug})`
  r.done(
    {
      id: folder.id,
      slug: folder.slug,
      description: ask.description,
      previous,
    },
    previous ? `${now}\n  it said: ${previous}` : now,
  )
  return EXIT_OK
}

/** Where a video goes: what `POST /api/vos/:id/position` takes. */
export type Placement =
  | { to: 'top' | 'bottom' }
  | { before: string }
  | { after: string }

/**
 * What `vos folder order` was asked: which video, and the ONE place it
 * goes. Pure, so a malformed ask is settled before a credential is read.
 */
export function orderAsk(
  positionals: string[],
  flags: Record<string, string | true>,
): { vosId: string; placement: Placement; words: string } {
  const top = flags.top === true
  const bottom = flags.bottom === true
  const before = strFlag(flags, 'before')
  const after = strFlag(flags, 'after')
  if (positionals.length !== 1) throw new UsageError(ORDER_USAGE)
  const vosId = parseVosId(positionals[0])
  if ([top, bottom, !!before, !!after].filter(Boolean).length !== 1) {
    throw new UsageError(ORDER_USAGE)
  }
  if (top) {
    return {
      vosId,
      placement: { to: 'top' },
      words: 'at the top of its folder',
    }
  }
  if (bottom) {
    return {
      vosId,
      placement: { to: 'bottom' },
      words: 'at the bottom of its folder',
    }
  }
  const other = parseVosId((before ?? after) as string)
  if (other === vosId) {
    throw new UsageError('a video cannot go before or after itself')
  }
  return before
    ? { vosId, placement: { before: other }, words: `before ${other}` }
    : { vosId, placement: { after: other }, words: `after ${other}` }
}

async function cmdOrder(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const ask = orderAsk(positionals, flags)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))

  const res = await apiJson(origin, `/api/vos/${ask.vosId}/position`, {
    method: 'POST',
    key,
    body: ask.placement,
  })
  if (res.status !== 200) throw new Error(apiError('order video', res))
  const order = (res.body.order ?? []) as string[]
  const position = order.indexOf(ask.vosId) + 1
  r.done(
    { id: ask.vosId, position, of: order.length, order },
    `placed ${ask.vosId} ${ask.words}  (${position} of ${order.length})`,
  )
  return EXIT_OK
}

async function cmdMove(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const toRef = strFlag(flags, 'to')
  if (positionals.length === 0 || !toRef)
    throw new UsageError(
      'vos folder move <vosId|assetId|watch-url>... --to <folderId|slug|none>',
    )
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))

  const folderId =
    toRef === 'none'
      ? null
      : resolveFolder(await listFolders(origin, key), toRef).id

  let failed = 0
  const moved: { id: string; kind: string }[] = []
  for (const raw of positionals) {
    const id = parseVosId(raw)
    // A move target is a vos or an asset; ids don't say which, so try the
    // vos first and fall back to the asset route on its 404.
    const asVos = await apiJson(origin, `/api/vos/${id}`, {
      method: 'PATCH',
      key,
      body: { folderId },
    })
    if (asVos.status === 200) {
      moved.push({ id, kind: 'vos' })
      r.log(`moved vos ${id}`)
      continue
    }
    if (asVos.status === 404) {
      const asAsset = await apiJson(origin, `/api/assets/${id}`, {
        method: 'PATCH',
        key,
        body: { folderId },
      })
      if (asAsset.status === 200) {
        moved.push({ id, kind: 'asset' })
        r.log(`moved asset ${id}`)
        continue
      }
      failed++
      r.log(apiError(`move ${id}`, asAsset))
      continue
    }
    failed++
    r.log(apiError(`move ${id}`, asVos))
  }
  r.done(
    { moved, failed, folderId },
    `moved ${moved.length}/${positionals.length} into ${toRef === 'none' ? 'the top level' : toRef}${failed ? ` — ${failed} failed` : ''}`,
  )
  return failed ? EXIT_ERROR : EXIT_OK
}

interface PullPayload {
  folder: { id: string; name: string; slug: string; description?: string }
  subfolders: { id: string; name: string; slug: string }[]
  recipes: { id: string; filename: string; body?: string; version?: number }[]
  inheritedRecipes: {
    id: string
    filename: string
    body?: string
    version?: number
    folderSlug?: string
    folderName?: string
  }[]
  voses: {
    id: string
    title: string
    slug?: string | null
    currentVersionId?: string | null
    hasDoc?: boolean
    contentUrls?: { config?: string }
  }[]
  assets: { id: string; filename: string; category: string; fileUrl: string }[]
}

/** The one line a recipe earns in the pull summary, from its hints. */
export function recipeLine(filename: string, body: string): string {
  const h = recipeHints(body)
  const facts = [
    h.applies
      ? `applies to ${h.applies === 'any' ? 'everything' : `${h.applies}s`}`
      : '',
    h.seed ? `starts from ${h.seed}` : '',
  ].filter(Boolean)
  return inertLine(
    `${filename}${facts.length ? `  (${facts.join(' · ')})` : ''}`,
  )
}

async function cmdPull(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const ref = positionals[0]
  if (!ref)
    throw new UsageError(
      'vos folder pull <folderId|slug> [--out dir] [--media]',
    )
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const key = requireCredential(credentialFlags(flags))
  const folder = resolveFolder(await listFolders(origin, key), ref)
  const res = await apiJson(origin, `/api/folders/${folder.id}`, { key })
  if (res.status !== 200)
    throw new Error(apiError(`pull folder ${folder.slug}`, res))
  const payload = res.body as unknown as PullPayload
  // Every name the server chose becomes a path here, so each is held to a
  // plain lowercase segment, with the row's id standing in for an empty one.
  const safeName = (v: string | undefined, id: string) =>
    safePathName((v ?? '').toLowerCase(), id)
  const out = strFlag(flags, 'out') ?? safeName(folder.slug, folder.id)
  await mkdir(join(out, 'recipes'), { recursive: true })

  const lines: string[] = []
  const recipes: {
    path: string
    line: string
    id: string
    version: number | null
    inheritedFrom?: string
  }[] = []
  // A recipe is words: only a `.md` file is written, whatever the server
  // names, so a pull never lays down something this machine would run.
  const skipped: string[] = []
  const isRecipeName = (name: string | undefined) => /\.md$/i.test(name ?? '')
  for (const rec of payload.recipes) {
    if (!isRecipeName(rec.filename)) {
      skipped.push(rec.filename ?? rec.id)
      continue
    }
    const path = join(out, 'recipes', safeName(rec.filename, rec.id))
    await writeFileSafe(path, rec.body ?? '')
    recipes.push({
      path,
      id: rec.id,
      version: rec.version ?? null,
      line: recipeLine(rec.filename, rec.body ?? ''),
    })
  }
  for (const rec of payload.inheritedRecipes) {
    if (!isRecipeName(rec.filename)) {
      skipped.push(rec.filename ?? rec.id)
      continue
    }
    const from = safeName(rec.folderSlug ?? 'inherited', 'inherited')
    await mkdir(join(out, 'recipes', '_inherited', from), { recursive: true })
    const path = join(
      out,
      'recipes',
      '_inherited',
      from,
      safeName(rec.filename, rec.id),
    )
    await writeFileSafe(path, rec.body ?? '')
    recipes.push({
      path,
      id: rec.id,
      version: rec.version ?? null,
      inheritedFrom: from,
      line: `${recipeLine(rec.filename, rec.body ?? '')}  [inherited from ${rec.folderName ?? from}]`,
    })
  }

  const members: { dir: string; id: string; title: string; take: boolean }[] =
    []
  for (const v of payload.voses) {
    const dir = join(out, 'members', safeName(v.slug || v.title, v.id))
    await mkdir(dir, { recursive: true })
    const cfg = await apiJson(origin, `/api/vos/${v.id}/config`, { key })
    if (cfg.status !== 200) {
      lines.push(`skipped ${v.title}: ${apiError('fetch config', cfg)}`)
      continue
    }
    await writeFileSafe(
      join(dir, 'config.json'),
      JSON.stringify(cfg.body.config, null, 2),
    )
    let take = false
    if (v.hasDoc && v.currentVersionId) {
      const doc = await apiJson(
        origin,
        `/api/vos/${v.id}/versions/${v.currentVersionId}/doc`,
        { key },
      )
      if (
        doc.status === 200 &&
        'program' in doc.body &&
        !('source' in doc.body)
      ) {
        const { config } = await writeProgramDoc(
          dir,
          migrateHostedDoc(doc.body),
        )
        if (config)
          await writeFileSafe(
            join(dir, 'config.json'),
            JSON.stringify(config, null, 2),
          )
      } else if (doc.status === 200) {
        await writeFileSafe(
          join(dir, 'doc.json'),
          JSON.stringify(doc.body, null, 2),
        )
        take = !!doc.body.source && typeof doc.body.source === 'object'
        // --media: the footage comes home beside the doc.
        if (take && flags.media === true) {
          const hosted = migrateHostedDoc(doc.body) as unknown as ProjectDoc
          await pullMedia({ origin, key }, dir, hosted, r.log)
        }
      }
    }
    writeSyncState(dir, {
      vosId: v.id,
      versionId: v.currentVersionId ?? null,
      title: v.title,
      ...(v.slug ? { slug: v.slug } : {}),
      // A pull of the account's own shelf: its members are its own.
      ...(await ownedIdentity(origin, key)),
    })
    members.push({ dir, id: v.id, title: v.title, take })
  }

  const assets = payload.assets.filter((a) => a.category !== 'recipe')
  const summary = [
    `Pulled ${inertLine(folder.name)} (${folder.slug}) → ${out}/`,
    ...(folder.id && payload.folder.description
      ? [`  ${inertLine(payload.folder.description)}`]
      : []),
    `  recipes (${recipes.length}) — read EVERY one:`,
    ...recipes.map((x) => `    ${x.line}`),
    ...(skipped.length
      ? [
          `  not written (a recipe is a .md file): ${skipped.map(inertLine).join(', ')}`,
        ]
      : []),
    `  members (${members.length}):`,
    ...members.map(
      (m) =>
        `    ${inertLine(m.title)}${m.take ? '  [take]' : ''}  → ${m.dir}/`,
    ),
    ...(assets.length
      ? [
          `  assets (${assets.length}): ${assets.map((a) => inertLine(a.filename)).join(', ')}`,
        ]
      : []),
    ...(payload.subfolders.length
      ? [
          `  subfolders (not inlined): ${payload.subfolders.map((s) => s.slug).join(', ')}`,
        ]
      : []),
    ...lines,
    `Then: vos push <file> --folder ${folder.slug} --label "…" --note "…"`,
  ].join('\n')
  r.done(
    {
      out,
      folder: payload.folder,
      recipes: recipes.map((x) => x.path),
      recipeRefs: recipes.map(({ line: _line, ...ref }) => ref),
      members,
      assets,
      subfolders: payload.subfolders,
    },
    summary,
  )
  return EXIT_OK
}

export async function cmdFolder(argv: string[]): Promise<number> {
  const sub = argv[0]
  const rest = argv.slice(1)
  switch (sub) {
    case 'list':
    case 'ls':
      return cmdList(rest)
    case 'create':
      return cmdCreate(rest)
    case 'describe':
      return cmdDescribe(rest)
    case 'order':
      return cmdOrder(rest)
    case 'move':
      return cmdMove(rest)
    case 'pull':
      return cmdPull(rest)
    default:
      throw new UsageError(
        'vos folder <list|create|describe|order|move|pull> — list your shelf, create a folder, say what one is, place a video within one, move voses/assets into one, pull a folder to disk',
      )
  }
}
