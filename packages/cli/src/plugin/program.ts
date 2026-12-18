/**
 * Program-path platform verbs — fetch / push / pull for config.json programs,
 * plus `vos login`. Moved here from @vosjs/cli under the CLI boundary (the MIT
 * host owns engine verbs only; every vos.so verb lives in this package).
 *
 * Full local validation stays the host's `vos check` (the one home of the
 * check pipeline); push runs a preflight (migrate → schema → function syntax,
 * all MIT @vosjs/core) so an obviously broken config never burns a request.
 */
import { noteIds } from './notes'
import { inertLine } from './inert'
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { safePathName } from './pathName'
import { writeFileSafe } from './safeWrite'
import { createInterface } from 'node:readline/promises'
import { basename, dirname, join } from 'node:path'
import {
  CURRENT_CONFIG_VERSION,
  migrateConfig,
  vosConfigJsonSchema,
} from '@vosjs/core'
import { lowerProgramDoc, migrateHostedDoc } from '@vosjs/studio-core'
import { UsageError, parseArgs, strFlag } from './args'
import { directoryKind } from '../loadConfig'
import { EXIT_OK, createReporter } from './output'
import {
  LoginFinishedElsewhereError,
  LoginUnsupportedError,
  browserLogin,
  handoffLogin,
  loginAsk,
  parseHandoffUrl,
} from './login'
import {
  ACCOUNT_ENV,
  DEFAULT_STORE,
  accountFrom,
  accountLabel,
  activate,
  originOf,
  readActive,
} from './accounts'
import type { StoredAccount, StoredCredential } from './accounts'
import {
  apiError,
  apiJson,
  clientId,
  deriveSlug,
  formatChanges,
  parseVosId,
  platformOrigin,
  promptHint,
  readSyncState,
  credentialFlags,
  requireCredential,
  resolveCredential,
  mintAt,
  serverWarnings,
  isForeign,
  ownedIdentity,
  ownerFromRead,
  syncIdentity,
  writeCredential,
  writeSyncState,
} from './platform'
import { descriptionProblem, programPushTarget } from './sync'
import { hostedAssetId, manifestRefs } from '../programAssets'
import { resolvePushFolder } from './folder'
import {
  docLayerRefs,
  pullMedia,
  recordHostedMedia,
  uploadDocRefs,
} from './media'
import { codeFileWarnings, liftNamedFiles, localDataRefs } from './programFiles'
import {
  hostedLiteralWarnings,
  localManifestRefs,
  pullManifest,
  uploadManifest,
} from './assetManifest'
import { lintDoc } from './validateDoc'
import { writeScriptBeside } from './takeScript'
import { landedLines, waitForLanded } from './landed'
import type {
  AudioClip,
  ObjectClip,
  OverlayClip,
  ProjectDoc,
} from '@vosjs/studio-core'
import type { VersionChange } from './platform'
import type { Reporter } from './output'
import type { UploadTarget } from './uploadAsset'

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'media',
  'check',
  'yes',
  'claimable',
  'share',
  'no-browser',
  'wait',
])
const MULTI_FLAGS = new Set(['override'])

interface Preflight {
  ok: boolean
  issues: string[]
  /** The migrated config (params/presets untouched) — what a push sends. */
  config: Record<string, unknown> | null
}

/** Envelope unwrap → migrate → schema → function-string syntax. */
export function preflightConfig(parsed: unknown): Preflight {
  const issues: string[] = []
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, issues: ['not a JSON object'], config: null }
  }
  let obj = parsed as Record<string, unknown>
  if (
    typeof obj.config === 'object' &&
    obj.config !== null &&
    !('createTimeline' in obj)
  ) {
    obj = obj.config as Record<string, unknown>
  }
  // A push makes a config DURABLE, so it must say which schema era it was
  // written against. Migrating an absent version would stamp a guess about
  // WHEN the file was authored: a config.json can sit in a repository for
  // years, and reading it as the current schema is silent and unrecoverable.
  // Refuse here rather than send a config the server would refuse anyway.
  if (obj.version === undefined) {
    return {
      ok: false,
      issues: [
        `missing "version": a config that is pushed must say which schema it was written against. Add "version": ${CURRENT_CONFIG_VERSION}.`,
      ],
      config: null,
    }
  }
  let migrated: Record<string, unknown>
  try {
    migrated = migrateConfig(obj as never) as unknown as Record<string, unknown>
  } catch (e) {
    return {
      ok: false,
      issues: [
        `migration failed: ${e instanceof Error ? e.message : String(e)}`,
      ],
      config: null,
    }
  }
  const schema = vosConfigJsonSchema.safeParse(migrated)
  if (!schema.success) {
    for (const i of schema.error.issues.slice(0, 10)) {
      issues.push(`schema ${i.path.join('.') || '(root)'}: ${i.message}`)
    }
    return { ok: false, issues, config: null }
  }
  for (const key of [
    'setup',
    'createContent',
    'createTimeline',
    'onFrame',
  ] as const) {
    const src = migrated[key]
    if (typeof src !== 'string' || !src.length) continue
    try {
      new Function(`"use strict"; return (${src}\n)`)
    } catch (e) {
      issues.push(
        `syntax ${key}: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }
  return {
    ok: issues.length === 0,
    issues,
    config: issues.length ? null : migrated,
  }
}

/** `vos push <target>`: a .json file, or a dir holding config.json. */
export function resolveConfigPath(target: string): string {
  if (target.endsWith('.json')) return target
  const inDir = join(target, 'config.json')
  if (existsSync(inDir)) return inDir
  throw new UsageError(
    `${target} has no config.json (and is not a take — no doc.json)`,
  )
}

export async function cmdFetch(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source)
    throw new UsageError('vos fetch <vosId|watch-url> [--out dir] [--media]')
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const id = parseVosId(source)
  // Attached when present so your own private programs fetch too; public and
  // unlisted programs need no credential at all.
  const key = resolveCredential(strFlag(flags, 'key'))

  const meta = await apiJson(origin, `/api/vos/${id}`, { key })
  if (meta.status !== 200) throw new Error(apiError(`fetch vos ${id}`, meta))
  const vosMeta = (meta.body.vos ?? {}) as Record<string, unknown>
  // The metadata route resolves slugs; byte routes want the canonical id.
  const vosId = typeof vosMeta.id === 'string' && vosMeta.id ? vosMeta.id : id
  const cfg = await apiJson(origin, `/api/vos/${vosId}/config`, { key })
  if (cfg.status !== 200)
    throw new Error(apiError(`fetch config for ${vosId}`, cfg))

  const slug =
    typeof vosMeta.slug === 'string' && vosMeta.slug ? vosMeta.slug : vosId
  // The slug is the server's word; as a directory name it is held to a
  // plain path segment, and the id stands in when nothing of it is left.
  const out = strFlag(flags, 'out') ?? safePathName(slug, vosId)
  await mkdir(out, { recursive: true })
  // The config is written EXACTLY as stored (params/presets included) — this
  // file round-trips back through `vos push`.
  await writeFileSafe(
    join(out, 'config.json'),
    JSON.stringify(cfg.body.config, null, 2),
  )
  const title = typeof vosMeta.title === 'string' ? vosMeta.title : ''
  const head =
    typeof vosMeta.currentVersionId === 'string'
      ? vosMeta.currentVersionId
      : null
  const state = writeSyncState(out, {
    vosId,
    versionId: head,
    ...(title ? { title } : {}),
    slug,
    ...(await syncIdentity(origin, key)),
    ...ownerFromRead(vosMeta),
  })
  // Someone else's vos: its files come home as a visitor reads them,
  // never with this account's key, so its document cannot name a private
  // file of this account and have it downloaded here.
  const foreign = isForeign(state)
  const mediaKey = foreign ? null : key
  if (foreign)
    r.log(
      `note: this is ${state.owner?.handle ? `@${state.owner.handle}` : 'another account'}'s vos: its files are read as a visitor reads them, and its script and modules wait for --trust-script`,
    )

  // A TAKE vos carries a doc beside its program: write it (and, with
  // --media, bring the footage home) so the directory is a take directory.
  let take = false
  let mediaLine = ''
  if (head) {
    const doc = await apiJson(
      origin,
      `/api/vos/${vosId}/versions/${head}/doc`,
      {
        key,
      },
    )
    if (doc.status === 200 && !('source' in doc.body)) {
      // A PROGRAM document: the user's config is the doc's own; the
      // stored config is the composed one (what plays), so config.json is
      // written from the doc and doc.json omits it.
      const hosted = migrateHostedDoc(doc.body)
      const { config: own } = await writeProgramDoc(out, hosted)
      if (own) {
        await writeFileSafe(
          join(out, 'config.json'),
          JSON.stringify(own, null, 2),
        )
      }
    } else if (doc.status === 200) {
      take = true
      const hosted = migrateHostedDoc(doc.body) as unknown as ProjectDoc
      await writeFileSafe(
        join(out, 'doc.json'),
        JSON.stringify(hosted, null, 2),
      )
      if (flags.media === true) {
        const media = await pullMedia(
          { origin, key: mediaKey },
          out,
          hosted,
          r.log,
        )
        await recordHostedMedia(out, vosId, media)
        // The script that recorded the take comes home with its footage,
        // so the take can be recorded again from this directory.
        if (await writeScriptBeside(out, hosted)) {
          r.log('  actions.json written from the document')
        }
        mediaLine = media.downloaded.length
          ? ` + ${media.downloaded.map((m) => m.file).join(', ')}`
          : ''
      }
    }
  }

  // A program's declared files: with --media they come home beside the
  // config and its manifest names them by path; without, the manifest keeps
  // the hosted refs, which a local render reads with your key.
  let assetsLine = ''
  if (!take) {
    const configPath = join(out, 'config.json')
    const written = JSON.parse(await readFile(configPath, 'utf8')) as Record<
      string,
      unknown
    >
    const hostedCount = manifestRefs(written).filter(({ ref }) =>
      hostedAssetId(ref, [origin, 'https://vos.so', 'https://www.vos.so']),
    ).length
    if (hostedCount && flags.media === true) {
      const pulled = await pullManifest(
        { origin, key: mediaKey },
        out,
        written,
        r.log,
      )
      if (pulled) {
        await writeFileSafe(
          configPath,
          JSON.stringify({ ...written, assets: pulled.assets }, null, 2),
        )
        assetsLine = `\n${pulled.files.length} declared file${pulled.files.length === 1 ? '' : 's'} in ${out}/assets`
      }
    } else if (hostedCount) {
      assetsLine = `\n${hostedCount} declared file${hostedCount === 1 ? ' is' : 's are'} hosted (a render reads ${hostedCount === 1 ? 'it' : 'them'} ${foreign ? 'as a visitor' : 'with your key'}). Add --media to bring ${hostedCount === 1 ? 'it' : 'them'} home`
    }
  }

  r.done(
    {
      out,
      id: vosId,
      slug,
      title,
      currentVersionId: head,
      take,
    },
    take
      ? `Wrote ${out}/doc.json + config.json + vos.json${mediaLine} (${inertLine(title || id)}, a take)\n` +
          (flags.media === true
            ? `Then: vos digest ${out} — look before you cut; edit doc.json; vos validate ${out}; vos push ${out}`
            : `Add --media to bring the recording home (digest/frames/render need it); then edit doc.json and vos push ${out}`)
      : `Wrote ${out}/config.json + vos.json (${inertLine(title || id)})${assetsLine}\n` +
          `Edit config.json, then: vos check ${out}/config.json && vos push ${out}/config.json`,
  )
  return EXIT_OK
}

/**
 * `vos duplicate <vosId|watch-url>` — a private sibling of YOUR OWN vos.
 * Head only, same folder, named "Copy of <title>" by the SERVER so
 * the shelf and the CLI can never disagree about what a copy is called.
 *
 * Someone else's work is REMIXED, not duplicated: fetch it and push with
 * `--remix-of`. The route answers 403 saying exactly that.
 */
export async function cmdDuplicate(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source) throw new UsageError('vos duplicate <vosId|watch-url> [--json]')
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const id = parseVosId(source)
  const key = resolveCredential(strFlag(flags, 'key'))

  const res = await apiJson(origin, `/api/vos/${id}/duplicate`, {
    method: 'POST',
    key,
  })
  if (res.status !== 201) throw new Error(apiError(`duplicate ${id}`, res))
  const created = (res.body.vos ?? {}) as Record<string, unknown>
  const newId = String(created.id ?? '')
  const title = typeof created.title === 'string' ? created.title : ''
  const slug = typeof created.slug === 'string' ? created.slug : newId

  r.done(
    {
      id: newId,
      title,
      slug,
      remixedFromId: id,
      currentVersionId: created.currentVersionId ?? null,
    },
    `Duplicated as "${title}" (private, beside the original)\n` +
      `  edit  ${origin}/studio?vos=${newId}\n` +
      `  fetch vos fetch ${newId}`,
  )
  return EXIT_OK
}

/**
 * THE program-create call — the one implementation behind `vos push` for a
 * new vos (and any in-repo script that creates programs). Creates a PRIVATE
 * vos, retrying the slug on collision (unless the caller chose it). No
 * sync-state side effects: tracking is the CLI verb's concern, not the
 * create's.
 */
export interface CreateProgramOptions {
  origin: string
  key: string
  config: Record<string, unknown>
  title: string
  /** Caller-chosen slug (no retry on collision); absent = derived + retried. */
  slug?: string
  description?: string
  tags?: string[]
  folderId?: string
  remixOfId?: string
  /** Attribution on v1: what you did and why — the first turn. */
  label?: string
  note?: string
  /** The program document riding along (overlays, objects, audio, speed, tween edits). */
  doc?: Record<string, unknown>
  /** The prompt that made it, shown on its watch page (the person's words). */
  prompt?: string
  log?: (msg: string) => void
}

export interface CreateProgramResult {
  id: string
  slug: string
  currentVersionId: string | null
}

export async function createProgramVos(
  opts: CreateProgramOptions,
): Promise<CreateProgramResult> {
  const title = opts.title.slice(0, 100)
  const slugGiven = opts.slug !== undefined
  const baseSlug = opts.slug ?? deriveSlug(title)
  for (let attempt = 0; ; attempt++) {
    const slug =
      attempt === 0 ? baseSlug : `${baseSlug}-${attempt + 1}`.slice(0, 50)
    const body: Record<string, unknown> = {
      title,
      slug,
      visibility: 'private',
      config: opts.config,
      client: clientId(),
    }
    if (opts.description) body.description = opts.description
    if (opts.prompt) body.prompt = opts.prompt
    if (opts.tags?.length) body.tags = opts.tags
    if (opts.folderId) body.folderId = opts.folderId
    if (opts.remixOfId) body.remixOfId = opts.remixOfId
    if (opts.label) body.label = opts.label
    if (opts.note) body.note = opts.note
    if (opts.doc) body.doc = opts.doc
    const res = await apiJson(opts.origin, '/api/vos', {
      method: 'POST',
      key: opts.key,
      body,
    })
    if (res.status === 409 && !slugGiven && attempt < 3) {
      opts.log?.(`slug "${slug}" is taken — retrying`)
      continue
    }
    if (res.status !== 201) throw new Error(apiError('push vos', res))
    if (opts.log) serverWarnings(res.body, opts.log)
    const created = (res.body.vos ?? {}) as Record<string, unknown>
    return {
      id: String(created.id ?? ''),
      slug: typeof created.slug === 'string' ? created.slug : slug,
      currentVersionId:
        typeof created.currentVersionId === 'string'
          ? created.currentVersionId
          : null,
    }
  }
}

export async function cmdPushProgram(argv: string[]): Promise<number> {
  const { positionals, flags, multi } = parseArgs(
    argv,
    BOOLEAN_FLAGS,
    MULTI_FLAGS,
  )
  const target = positionals[0]
  if (!target) {
    throw new UsageError(
      'vos push <config.json|take> [--vos id] [--title t] [--slug s] [--desc d] [--tags a,b] [--folder <id|slug|handle/slug>] [--remix-of id] [--note n] [--label l] [--base versionId] [--override id]... [--prompt "<the prompt that made it>"] [--claimable [--share]]',
    )
  }
  const source = resolveConfigPath(target)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const dir = dirname(source)

  const parsed = JSON.parse(await readFile(source, 'utf8')) as unknown
  const pre = preflightConfig(parsed)
  if (!pre.ok || !pre.config) {
    for (const issue of pre.issues) r.log(`error ${issue}`)
    throw new Error(
      `config does not validate — full report: vos check ${source}`,
    )
  }
  const config = pre.config
  const state = readSyncState(dir)
  // The prompt that made it, shown on the watch page: only what the person
  // said may be shown, so it is never filled in for them.
  const prompt = strFlag(flags, 'prompt')
  if (flags.share === true && flags.claimable !== true) {
    throw new UsageError(
      '--share asks a claimable push to lead its claim page with "Claim and share". A key can never publish: open the watch page and set it to Unlisted or Public there',
    )
  }
  const vosFlag = strFlag(flags, 'vos')
  const explicitVosId = vosFlag ? parseVosId(vosFlag) : null
  // --still <t>: the program's cover, in output seconds. It is intent the
  // config cannot hold, so it lives in doc.json (minted when there is none)
  // and every later push keeps it.
  const stillFlag = strFlag(flags, 'still')
  if (stillFlag !== undefined) {
    const t = Number(stillFlag)
    if (!Number.isFinite(t) || t < 0)
      throw new UsageError('--still expects seconds, like --still 2.5')
    await setProgramStill(dir, t)
    r.log(`cover: ${t}s (doc.json "still")`)
  }
  // A program document beside the config: the shared layers, the tween
  // overlay, the anchor's own length. Lint-gated like a take's doc.
  for (const w of hostedLiteralWarnings(config)) r.warn(w)
  for (const w of codeFileWarnings(config, dir)) r.warn(w)
  const programDoc = await readProgramDoc(dir, config)
  if (programDoc) {
    const lint = lintDoc(programDoc as never)
    if (lint.problems.length) {
      throw new Error(`doc.json fails lint:\n  ${lint.problems.join('\n  ')}`)
    }
    for (const w of lint.warnings) r.warn(`doc.json: ${w}`)
  }

  // --claimable: the credential-free rung. Creates a NEW claimable vos (72h
  // claim link, programs only) — no key resolved, no vos.json written (the
  // agent cannot iterate an unclaimed vos; after the human claims it, the
  // loop rides THEIR key). One-shot by design.
  if (flags.claimable === true) {
    if (explicitVosId) {
      throw new UsageError(
        '--claimable creates a NEW claimable vos and cannot iterate (--vos). After the human claims it, iterate with their key: vos push --vos <id>',
      )
    }
    const fallback = state?.title
      ? `${state.title} remix`
      : basename(source).replace(/\.json$/i, '') || 'vos program'
    const title = (strFlag(flags, 'title') ?? fallback).slice(0, 100)
    // The COMPOSED config, like every other push, so the document's layers
    // ride the claim, and every file the program names rides with it: the
    // claim's own upload session carries them through the same door a key
    // uses, under the claim's caps (12 files, 50 MB). The session token is
    // the bearer and the claim spends it.
    const files = await collectFiles(config, programDoc, dir, r)
    let uploadToken: string | undefined
    if (files.count > 0) {
      const opened = await apiJson(origin, '/api/claim/uploads', {
        method: 'POST',
      })
      if (opened.status !== 201) {
        throw new Error(apiError('open a claim upload session', opened))
      }
      uploadToken = String(opened.body.uploadToken)
      r.log(
        `uploading ${files.count} file${files.count === 1 ? '' : 's'} with the claim`,
      )
      await files.upload({
        origin,
        key: uploadToken,
        door: '/api/claim/uploads/files',
      })
    }
    const body: Record<string, unknown> = {
      title,
      config: storedProgramConfig(config, programDoc),
    }
    if (uploadToken) body.uploadToken = uploadToken
    if (prompt) body.prompt = prompt
    if (flags.share === true) body.share = true
    // Lineage: --remix-of, else the vos this directory was fetched from, so
    // a fetch -> edit -> claimable push credits its source with no flag. The
    // server keeps it only while that source is public or unlisted.
    const remixOf = strFlag(flags, 'remix-of')
    const remixOfId = remixOf ? parseVosId(remixOf) : state?.vosId
    if (remixOfId) body.remixOfId = remixOfId
    const slug = strFlag(flags, 'slug')
    if (slug) body.slug = slug
    const res = await apiJson(origin, '/api/claim', { method: 'POST', body })
    if (res.status !== 201) throw new Error(apiError('claimable push', res))
    serverWarnings(res.body, say(r))
    const claimUrl = String(res.body.claimUrl ?? '')
    const expiresAt = String(res.body.expiresAt ?? '')
    const created = (res.body.vos ?? {}) as Record<string, unknown>
    r.done(
      {
        id: created.id ?? null,
        title,
        claimUrl,
        expiresAt,
        ...(uploadToken ? { files: files.count } : {}),
      },
      `Claimable push created (${title})\n` +
        `  claim:   ${claimUrl}\n` +
        `  expires: ${expiresAt} — unclaimed work is deleted after 72h\n` +
        `Hand the claim link to the user and NOWHERE else — it is the only\n` +
        `reference and the only credential. After they claim it, iterate\n` +
        `with their key: vos push ${source} --vos ${String(created.id ?? '<id>')}`,
    )
    return EXIT_OK
  }

  const key = requireCredential({ ...credentialFlags(flags), dir })
  // A take's first push asks; a program's never does (it holds no
  // recording). --yes answers the one question a program push can raise:
  // a project address that would START the caller's own copy.
  const yes = flags.yes === true
  // Every file the program names, still local: the document's layers
  // (picture and video overlays, 3D props, sound), the manifest, and what
  // elements, fonts and data name, lifted or rewritten so one upload
  // carries them. The config object and the document leave with hosted
  // refs; the files on disk keep their paths.
  const files = await collectFiles(config, programDoc, dir, r)
  await files.upload({ origin, key })
  // Accept both the repeatable --override id and the legacy --overrides id,id.
  // multi's index access is typed present but runtime-optional — hence the cast.
  const overrides = [
    ...((multi.override as string[] | undefined) ?? []),
    ...(strFlag(flags, 'overrides')?.split(',') ?? []),
  ]
    .map((s) => s.trim())
    .filter(Boolean)

  const desc = strFlag(flags, 'desc')
  const tagsFlag = strFlag(flags, 'tags')
  const folderRef = strFlag(flags, 'folder')
  const remixOfFlag = strFlag(flags, 'remix-of')

  const pushTarget = programPushTarget({
    vos: explicitVosId,
    remixOf: remixOfFlag,
    trackedVosId: state?.vosId ?? null,
    createOnly: (['title', 'slug'] as const).filter((f) => strFlag(flags, f)),
  })
  if (pushTarget.kind === 'refuse') throw new UsageError(pushTarget.why)
  const vosId = pushTarget.kind === 'version' ? pushTarget.vosId : null

  const descProblem = descriptionProblem(desc)
  if (descProblem) throw new UsageError(descProblem)
  if (vosId && (tagsFlag || folderRef)) {
    throw new UsageError(
      '--tags/--folder apply when CREATING a vos. On an existing one: vos folder move <id> --to <folder> for filing; edit tags on vos.so',
    )
  }

  if (vosId) {
    // Iterate an existing vos: add a version. --base names the version this
    // edit was made FROM (defaulting to the tracked base in vos.json, so a
    // fetch→edit→push loop gets stale detection for free); --overrides
    // consents to touching protected (human-edited) nodes — ONLY when the
    // user asked for that change.
    const trackedBase =
      state && state.vosId === vosId && state.versionId
        ? state.versionId
        : undefined
    const body: Record<string, unknown> = {
      config: storedProgramConfig(config, programDoc),
      client: clientId(),
    }
    if (programDoc) body.doc = programDoc
    const base = strFlag(flags, 'base') ?? trackedBase
    if (base) body.baseVersionId = base
    const note = strFlag(flags, 'note')
    if (note) body.note = note
    const label = strFlag(flags, 'label')
    if (label) body.label = label
    if (overrides.length) body.overrides = overrides
    const resolves = noteIds(strFlag(flags, 'resolves'))
    if (resolves.length) body.resolves = resolves
    const res = await apiJson(origin, `/api/vos/${vosId}/versions`, {
      method: 'POST',
      key,
      body,
    })
    if (res.status === 409) {
      // The correction path is the data path: both 409 shapes carry what to
      // read. stale_base embeds the changes made on the platform since your
      // base; protected_conflict lists the human-touched nodes you'd clobber.
      const changes = Array.isArray(res.body.changes)
        ? (res.body.changes as VersionChange[])
        : []
      for (const line of formatChanges(changes)) r.log(`platform: ${line}`)
      const protectedIds = Array.isArray(res.body.protected)
        ? res.body.protected
        : []
      const nodes = Array.isArray(res.body.nodes) ? res.body.nodes : []
      r.event({
        event: 'conflict',
        reason: res.body.error ?? 'conflict',
        changes,
        protected: protectedIds,
        nodes,
      })
      if (res.body.error === 'protected_conflict') {
        throw new Error(
          `push touches human-edited nodes: ${nodes.join(', ')} — keep the human's values, ` +
            `or re-push with --overrides ${nodes.join(',')} ONLY if the user asked for this change`,
        )
      }
      throw new Error(
        `version base is stale — the platform copy changed (${changes.length} edit${changes.length === 1 ? 's' : ''} above). ` +
          `Run: vos pull ${dir} — then re-apply your edit and push again`,
      )
    }
    if (res.status !== 201)
      throw new Error(apiError(`push version to ${vosId}`, res))
    serverWarnings(res.body, say(r))
    // The watch page's words ride the vos: a push that names them replaces them.
    const words = {
      ...(prompt ? { prompt } : {}),
      ...(desc ? { description: desc } : {}),
    }
    if (Object.keys(words).length) {
      const set = await apiJson(origin, `/api/vos/${vosId}`, {
        method: 'PATCH',
        key,
        body: words,
      })
      if (set.status !== 200)
        r.warn(apiError(`set the ${Object.keys(words).join(' and ')}`, set))
    }
    const version = (res.body.version ?? {}) as Record<string, unknown>
    // Track what we just made: the new version is the next push's base.
    if (typeof version.id === 'string') {
      writeSyncState(dir, {
        vosId,
        versionId: version.id,
        ...(await ownedIdentity(origin, key)),
      })
    }
    const watchUrl = `${origin}/vos/${vosId}`
    const studioUrl = `${origin}/studio?vos=${vosId}`
    const landed =
      flags.wait === true
        ? await waitForLanded({
            origin,
            key,
            vosId,
            versionId: typeof version.id === 'string' ? version.id : null,
            log: say(r),
          })
        : null
    r.done(
      {
        id: vosId,
        versionId: version.id ?? null,
        versionNumber: version.versionNumber ?? null,
        base: base ?? null,
        watchUrl,
        studioUrl,
        ...(landed
          ? {
              still: landed.still,
              thumbnailUrl: landed.thumbnailUrl,
              previewUrl: landed.previewUrl,
            }
          : {}),
      },
      `Pushed version ${String(version.versionNumber ?? '?')} of ${vosId}\n` +
        `  watch:  ${watchUrl}\n  studio: ${studioUrl}` +
        (landed ? `\n${landedLines(landed)}` : ''),
    )
    return EXIT_OK
  }

  // Create a new PRIVATE vos. Reached only when this directory tracks
  // nothing, or when --remix-of says so outright — a tracked directory
  // iterates above. Lineage is that flag; the platform validates it.
  const remixOfId =
    pushTarget.kind === 'create' ? pushTarget.remixOfId : undefined
  const fallbackTitle = state?.title
    ? `${state.title} remix`
    : basename(source).replace(/\.json$/i, '') || 'vos remix'
  const title = (strFlag(flags, 'title') ?? fallbackTitle).slice(0, 100)
  // A project address asks the server where it lands (continue or start
  // from); a bare slug or id is the caller's own shelf.
  const pushFolder = folderRef
    ? await resolvePushFolder(origin, key, folderRef, { yes })
    : undefined
  const folderId = pushFolder?.id
  if (pushFolder?.note) r.log(pushFolder.note)

  const created = await createProgramVos({
    origin,
    key,
    config: storedProgramConfig(config, programDoc),
    // The document rode the version path and not the create path, so a
    // fresh push of a program directory silently dropped its doc.json
    // (found seeding one-layer members: `--with` then said the vos carried
    // no doc).
    doc: programDoc ?? undefined,
    prompt,
    title,
    slug: strFlag(flags, 'slug'),
    description: desc,
    tags: tagsFlag
      ?.split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    folderId,
    remixOfId,
    label: strFlag(flags, 'label'),
    note: strFlag(flags, 'note'),
    log: (msg) => r.log(msg),
  })
  // The directory now TRACKS the created vos (its source stays as
  // remixOfId) — the next push/pull needs no flags.
  writeSyncState(dir, {
    vosId: created.id,
    versionId: created.currentVersionId,
    title,
    slug: created.slug,
    ...(remixOfId ? { remixOfId } : {}),
    ...(await ownedIdentity(origin, key)),
  })
  const watchUrl = `${origin}/vos/${created.id}`
  const studioUrl = `${origin}/studio?vos=${created.id}`
  const landed =
    flags.wait === true
      ? await waitForLanded({
          origin,
          key,
          vosId: created.id,
          versionId: created.currentVersionId,
          log: say(r),
        })
      : null
  r.done(
    {
      id: created.id,
      slug: created.slug,
      title,
      visibility: 'private',
      folder: folderRef ?? null,
      ...(pushFolder?.note ? { folderNote: pushFolder.note } : {}),
      remixOfId: remixOfId ?? null,
      currentVersionId: created.currentVersionId,
      watchUrl,
      studioUrl,
      prompt: prompt ?? null,
      ...(prompt ? {} : { promptHint: promptHint(source, created.id) }),
      ...(landed
        ? {
            still: landed.still,
            thumbnailUrl: landed.thumbnailUrl,
            previewUrl: landed.previewUrl,
          }
        : {}),
    },
    `Created private vos ${created.id} (${title})\n` +
      `  watch:  ${watchUrl}\n  studio: ${studioUrl}\n` +
      (landed ? `${landedLines(landed)}\n` : '') +
      `  shelf:  ${folderRef ? `in ${folderRef}${pushFolder?.note ? ` (${pushFolder.note})` : ''}` : `unfiled, at the root of your shelf (file it: vos folder move ${created.id} --to <slug>)`}\n` +
      `  cover:  ${typeof programDoc?.still === 'number' ? `${String(programDoc.still)}s` : 'the platform picks an early frame; choose one with --still <seconds>'}\n` +
      (prompt
        ? `  prompt: shown on the watch page\n`
        : `  prompt: none shown; show the one that made it: ${promptHint(source, created.id)}\n`) +
      `Iterate with: vos push ${source} --vos ${created.id}`,
  )
  return EXIT_OK
}

export async function cmdPullProgram(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  // Positional: the tracked directory or its config.json (default cwd).
  const target = positionals[0] ?? '.'
  const dir = target.endsWith('.json') ? dirname(target) : target
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })

  const state = readSyncState(dir)
  const vosFlag = strFlag(flags, 'vos')
  const vosId = vosFlag ? parseVosId(vosFlag) : (state?.vosId ?? null)
  if (!vosId) {
    throw new UsageError(
      `no tracked vos in ${dir}/vos.json — pass --vos <id>, or fetch/push first`,
    )
  }
  const since = strFlag(flags, 'since') ?? state?.versionId ?? null
  // Read up front: an up-to-date pull returns before the check branch, and a
  // flag read nowhere on that path is reported as ignored.
  const check = flags.check === true
  if (!since) {
    throw new UsageError(
      `no base version in ${dir}/vos.json — pass --since <versionId>`,
    )
  }
  // The changelog walk is owner-only (edits on private work).
  const key = requireCredential({ ...credentialFlags(flags), dir })

  const res = await apiJson(
    origin,
    `/api/vos/${vosId}/changes?since=${encodeURIComponent(since)}`,
    { key },
  )
  if (res.status !== 200)
    throw new Error(apiError(`pull changes for ${vosId}`, res))

  const head = (res.body.head ?? {}) as Record<string, unknown>
  const changes = Array.isArray(res.body.changes)
    ? (res.body.changes as VersionChange[])
    : []
  const protectedIds = Array.isArray(res.body.protected)
    ? (res.body.protected as string[])
    : []

  if (changes.length === 0) {
    r.done(
      { id: vosId, upToDate: true, head: head.id ?? since },
      `${vosId}: up to date (base ${since.slice(0, 8)}… is the head)`,
    )
    return EXIT_OK
  }

  for (const line of formatChanges(changes)) r.log(line)
  if (protectedIds.length) {
    r.log(
      `protected (human-edited — keep their values unless asked): ${protectedIds.join(', ')}`,
    )
  }
  if (res.body.truncated === true) {
    r.log('walk truncated — more versions exist; pull again after syncing')
  }

  if (check) {
    r.done(
      {
        id: vosId,
        upToDate: false,
        versions: changes.length,
        head: head.id ?? null,
        protected: protectedIds,
        changes,
      },
      `${changes.length} version${changes.length === 1 ? '' : 's'} behind — run without --check to sync`,
    )
    return EXIT_OK
  }

  // Sync: the head config replaces config.json (the old file is kept as
  // config.backup.json), and vos.json repoints so the next push has the fresh
  // base. Your uncommitted local edits live in the backup — re-apply on top.
  const cfg = await apiJson(origin, `/api/vos/${vosId}/config`, { key })
  if (cfg.status !== 200)
    throw new Error(apiError(`fetch head config for ${vosId}`, cfg))
  const configPath = join(dir, 'config.json')
  let backedUp = false
  if (existsSync(configPath)) {
    await writeFileSafe(
      join(dir, 'config.backup.json'),
      await readFile(configPath),
    )
    backedUp = true
  }
  // A program DOCUMENT on the head: the user's config is the doc's
  // own (the stored config is the composed one), and doc.json comes home
  // beside it without that config.
  let headConfig = cfg.body.config as Record<string, unknown>
  const headId = typeof head.id === 'string' ? head.id : null
  if (headId) {
    const docRes = await apiJson(
      origin,
      `/api/vos/${vosId}/versions/${headId}/doc`,
      { key },
    )
    if (docRes.status === 200 && !('source' in docRes.body)) {
      const { config: own } = await writeProgramDoc(
        dir,
        migrateHostedDoc(docRes.body),
      )
      if (own) headConfig = own
    }
  }
  await writeFileSafe(configPath, JSON.stringify(headConfig, null, 2))
  writeSyncState(dir, {
    vosId,
    versionId: typeof head.id === 'string' ? head.id : since,
    ...(await syncIdentity(origin, key)),
  })

  r.done(
    {
      id: vosId,
      upToDate: false,
      versions: changes.length,
      head: head.id ?? null,
      protected: protectedIds,
      changes,
      out: configPath,
      backup: backedUp ? join(dir, 'config.backup.json') : null,
    },
    `Pulled ${changes.length} version${changes.length === 1 ? '' : 's'} → ${configPath}` +
      (backedUp ? ` (previous copy: config.backup.json)` : '') +
      `\nRe-apply your edit on the new head, then: vos push ${configPath} --vos ${vosId}`,
  )
  return EXIT_OK
}

export async function cmdLogin(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = createReporter(flags.json === true)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })

  // AN2: a setup link from a signed-in person's line exchanges itself for
  // a key, once, with no click. Its origin is the link's own.
  const handoffUrl = strFlag(flags, 'handoff')
  if (handoffUrl) {
    const before = await nameActiveCredential(
      parseHandoffUrl(handoffUrl)?.origin ?? origin,
    )
    const done = await handoffLogin(handoffUrl, r)
    r.done(
      {
        path: done.path,
        origin: done.origin,
        user: done.user,
        account: done.account,
        keyName: done.keyName,
        ...setAsideFacts(before, done.account),
        next_step: 'the link is spent; vos push when you want the work hosted',
      },
      `Signed in${signedAs(done.user, done.account)} — key "${done.keyName}" stored at ${done.path} (used by every vos platform verb). The link is spent.${setAsideLine(before, done.account)}`,
    )
    return EXIT_OK
  }

  // The paste ladder keeps its lanes: an explicit --key (or a VOS_API_KEY
  // already in the env) validates and stores without any browser.
  const explicit = strFlag(flags, 'key') ?? process.env.VOS_API_KEY?.trim()
  if (explicit) return storeKey(explicit, origin, r)

  // Default: the browser device flow. Works TTY-less by design — that is
  // the agent path (print URL + code, the human approves, the poll lands).
  try {
    // Read first, always: behind the TTY test it went unread wherever there
    // is no terminal (an agent's run), and the flag check then reported a
    // flag the verb honours as ignored, after a sign-in that worked.
    const noBrowser = flags['no-browser'] === true
    const openBrowser =
      !noBrowser &&
      process.stdout.isTTY === true &&
      !process.env.SSH_CONNECTION &&
      !process.env.SSH_TTY &&
      flags.json !== true
    const before = await nameActiveCredential(origin)
    // Which account this terminal means: the approval page selects it.
    const asked = loginAsk({
      flag: strFlag(flags, 'account'),
      env: process.env[ACCOUNT_ENV],
      directory: readSyncState(process.cwd()),
      origin,
    })
    const { path, user, account } = await browserLogin(origin, r, {
      label: strFlag(flags, 'label'),
      openBrowser,
      account: asked,
    })
    r.done(
      { path, origin, user, account, ...setAsideFacts(before, account) },
      `Signed in${signedAs(user, account)} — key stored at ${path} (used by every vos platform verb).${setAsideLine(before, account)}`,
    )
    return EXIT_OK
  } catch (e) {
    if (e instanceof LoginFinishedElsewhereError) {
      // One poll wins the key, and it was the other command's, which stores
      // it the moment it is answered: a beat, so this reads what it stored.
      // Say who is signed in; with nothing stored, say what happened.
      await new Promise((settle) => setTimeout(settle, 500))
      const active = readActive(DEFAULT_STORE)
      if (!active || active.origin !== originOf(origin)) throw e
      r.done(
        {
          path: DEFAULT_STORE.credentialsPath,
          origin,
          account: active.account,
          finishedElsewhere: true,
        },
        `Signed in${signedAs('', active.account)} — another \`vos login\` on this machine finished this sign-in and stored its key at ${DEFAULT_STORE.credentialsPath}.`,
      )
      return EXIT_OK
    }
    if (!(e instanceof LoginUnsupportedError)) throw e
  }

  // Older origin without the device flow — the pre-device-flow paste prompt.
  if (!process.stdin.isTTY) {
    throw new UsageError(
      `vos login --key <vos_sk_…> (headless), or run interactively — mint a key at ${mintAt(origin)}`,
    )
  }
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  const key = (
    await rl.question(`Paste a content key from ${origin}/app/api: `)
  ).trim()
  rl.close()
  if (!key) throw new UsageError('no key given')
  return storeKey(key, origin, r)
}

/**
 * Validate a pasted/env key and store it BY NAME: `/user/whoami` says whose
 * it is (an older origin without the route falls back to the cheapest
 * key-readable read and stores it unnamed).
 */
async function storeKey(
  key: string,
  origin: string,
  r: Reporter,
): Promise<number> {
  const who = await apiJson(origin, '/api/user/whoami', { key })
  if (who.status === 401 || who.status === 403) {
    throw new Error(apiError('validate key', who))
  }
  let account: StoredAccount | null = null
  if (who.status === 200) account = accountFrom(who.body.user)
  else {
    const probe = await apiJson(origin, '/api/folders', { key })
    if (probe.status === 401 || probe.status === 403) {
      throw new Error(apiError('validate key', probe))
    }
  }
  const before = await nameActiveCredential(origin)
  const path = writeCredential(key, origin, undefined, account)
  r.done(
    { path, origin, account, ...setAsideFacts(before, account) },
    `Signed in${signedAs('', account)} — key stored at ${path} (used by every vos platform verb).${setAsideLine(before, account)}`,
  )
  return EXIT_OK
}

/** ` as @handle` from the account, else the display name the server gave. */
function signedAs(user: string, account: StoredAccount | null): string {
  if (account) return ` as ${accountLabel(account)}`
  return user ? ` as ${user}` : ''
}

/**
 * Before a sign-in lands, the credential that is active now (MA1): a
 * stored one from before the account line is NAMED here through one
 * `whoami`, so the new sign-in can set it aside instead of discarding it.
 * Best effort: a refused or unreachable key stays as it is.
 */
async function nameActiveCredential(
  origin: string,
): Promise<StoredCredential | null> {
  const active = readActive(DEFAULT_STORE)
  if (!active || active.origin !== originOf(origin)) return active
  if (active.account) return active
  try {
    const who = await apiJson(origin, '/api/user/whoami', { key: active.key })
    const account = who.status === 200 ? accountFrom(who.body.user) : null
    if (!account) return active
    const named = { ...active, account }
    activate(DEFAULT_STORE, named)
    return named
  } catch {
    return active
  }
}

/** What the sign-in did with the credential that was active, as facts. */
function setAsideFacts(
  before: StoredCredential | null,
  account: StoredAccount | null,
): { setAside?: StoredAccount | null; replaced?: boolean } {
  if (!before || (account && before.account?.id === account.id)) return {}
  return before.account ? { setAside: before.account } : { replaced: true }
}

/** …and in words: `vosso stays stored; vos switch vosso when you need it.` */
function setAsideLine(
  before: StoredCredential | null,
  account: StoredAccount | null,
): string {
  const facts = setAsideFacts(before, account)
  if (facts.setAside)
    return ` ${accountLabel(facts.setAside)} stays stored; vos switch ${facts.setAside.handle ?? facts.setAside.id} when you need it.`
  if (facts.replaced)
    return ' The credential stored before had no name on file and was replaced.'
  return ''
}

/**
 * A directory is a TAKE when its doc.json is a RECORDING document (it carries
 * `source`) — the deterministic sniff. A program directory may carry a
 * doc.json too (a program document, `program` + the shared layers,
 * with config.json as its config); that is a program push.
 */
export function isTakeDir(target: string): boolean {
  return directoryKind(target) === 'take'
}

/**
 * The program document beside a config.json, if any: doc.json without
 * `source`. On disk it omits `program.config` (config.json IS the config);
 * on the wire it carries it. Returns the doc as pushed (config attached) or
 * null when the directory has none.
 */
/**
 * What the platform STORES for a layered program: the COMPOSED config (the
 * studio's own save shape, `lowerProgramDoc(doc).config`), never the user's
 * config alone, which lives in the document's `program.config`. A push that
 * sent the raw config stored a program whose layers the fleet never saw:
 * its still and preview rendered the ground and nothing on it, while the
 * studio (which composes on open) showed the layers. `fetch` and `pull`
 * already write `config.json` from the document's own config, so the round
 * trip is unchanged.
 */
/** A reporter's log, with the lines that are warnings sent as warnings. */
function say(r: Reporter): (line: string) => void {
  return (line) => {
    const m = /^\s*warning\s+(.*)$/s.exec(line)
    if (m) r.warn(m[1])
    else r.log(line)
  }
}

/**
 * Every local file a program names, ready to upload through one target:
 * the document's layers, the manifest (with what elements and fonts name
 * lifted into it), and the paths in `data`. `count` is how many files
 * will cross; `upload` sends them and rewrites the refs in place.
 */
async function collectFiles(
  config: Record<string, unknown>,
  programDoc: Record<string, unknown> | null,
  dir: string,
  r: Reporter,
): Promise<{ count: number; upload: (target: UploadTarget) => Promise<void> }> {
  for (const line of liftNamedFiles(config, dir)) r.log(`  ${line}`)
  const docRefs = programDoc ? docLayerRefs(layersOf(programDoc)) : []
  const dataRefs = localDataRefs(config, dir)
  const count =
    docRefs.length + localManifestRefs(config).length + dataRefs.length
  return {
    count,
    upload: async (target) => {
      await uploadDocRefs(docRefs, dir, target, say(r))
      await uploadManifest(config, dir, target, say(r))
      await uploadDocRefs(dataRefs, dir, target, say(r))
    },
  }
}

/** A program document's added sound, typed (the document itself is read loosely). */
function soundOf(doc: Record<string, unknown>): { audio?: AudioClip[] } {
  return { audio: Array.isArray(doc.audio) ? (doc.audio as AudioClip[]) : [] }
}

/** The shared layers of a program document, as the file walker reads them. */
function layersOf(doc: Record<string, unknown>): {
  overlays?: OverlayClip[]
  objects?: ObjectClip[]
  audio?: AudioClip[]
} {
  return {
    ...soundOf(doc),
    overlays: Array.isArray(doc.overlays)
      ? (doc.overlays as OverlayClip[])
      : [],
    objects: Array.isArray(doc.objects) ? (doc.objects as ObjectClip[]) : [],
  }
}

export function storedProgramConfig(
  config: Record<string, unknown>,
  programDoc: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!programDoc) return config
  const doc = { audio: [], ...programDoc } as never
  return lowerProgramDoc(doc).config as Record<string, unknown>
}

export async function readProgramDoc(
  dir: string,
  config: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const docPath = join(dir, 'doc.json')
  if (!existsSync(docPath)) return null
  const parsed: unknown = JSON.parse(await readFile(docPath, 'utf8'))
  if (typeof parsed !== 'object' || parsed === null || 'source' in parsed)
    return null
  const raw = parsed as Record<string, unknown>
  const program =
    raw.program && typeof raw.program === 'object'
      ? (raw.program as Record<string, unknown>)
      : {}
  return { ...raw, program: { ...program, config } }
}

/**
 * The lint of a program directory's document, as a push lints it: what
 * `vos push` would refuse, for the check that runs before one. Null when
 * the directory holds no program document.
 */
export async function lintProgramDirectory(
  dir: string,
): Promise<ReturnType<typeof lintDoc> | null> {
  const config: unknown = JSON.parse(
    await readFile(join(dir, 'config.json'), 'utf8'),
  )
  if (typeof config !== 'object' || config === null) return null
  const doc = await readProgramDoc(dir, config as Record<string, unknown>)
  return doc ? lintDoc(doc as never) : null
}

/** Write a hosted program document to disk: config.json + doc.json sans config. */
/**
 * Write a program's cover into doc.json beside its config: the existing
 * document with `still` set, or a minimal program document when there is
 * none (no `program.config` on disk; the push composes it).
 */
export async function setProgramStill(dir: string, t: number): Promise<void> {
  const docPath = join(dir, 'doc.json')
  let doc: Record<string, unknown> = { program: {}, audio: [] }
  if (existsSync(docPath)) {
    const parsed: unknown = JSON.parse(await readFile(docPath, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || 'source' in parsed)
      throw new UsageError(
        `${docPath} is a take's document; a take's cover is its own "still" field`,
      )
    doc = parsed as Record<string, unknown>
  }
  await writeFileSafe(
    docPath,
    JSON.stringify({ ...doc, still: t }, null, 2) + '\n',
  )
}

export async function writeProgramDoc(
  dir: string,
  hosted: Record<string, unknown>,
): Promise<{ config: Record<string, unknown> | null }> {
  const program =
    hosted.program && typeof hosted.program === 'object'
      ? (hosted.program as Record<string, unknown>)
      : {}
  const { config, ...rest } = program
  const onDisk = { ...hosted, program: rest }
  await writeFileSafe(join(dir, 'doc.json'), JSON.stringify(onDisk, null, 2))
  return {
    config:
      config && typeof config === 'object'
        ? (config as Record<string, unknown>)
        : null,
  }
}
