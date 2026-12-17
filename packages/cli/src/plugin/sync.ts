/**
 * Push/pull — the take side of the versioned human↔agent loop.
 *
 * `vos push <take>` uploads the recording (content-addressed: same bytes
 * upload once), lowers doc.json through the real studio pipeline, and
 * creates a hosted vos/version carrying BOTH the compiled program and the
 * doc — always against the base recorded in vos.json, so a stale push
 * 409s with the human's typed changelog instead of clobbering it.
 *
 * `vos pull <take>` fetches what the human changed (the semantic diff per
 * intervening version) and writes the head's doc.json back into the take
 * dir — the local edit loop continues exactly where the human left off.
 *
 * Local-first doctrine: the first push of a take asks (TTY) or
 * requires --yes (headless). vos.json records the consent, the vos id and
 * the base version (legacy push.json still reads); delete it to unlink.
 *
 * All HTTP + credentials + state ride the ONE platform client (platform.ts).
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { basename, join } from 'node:path'
import { programSize } from '@vosjs/core'
import {
  lowerToComposition,
  migrateHostedDoc,
  resolveExportSize,
} from '@vosjs/studio-core'
import { RECORDING_NAME, loadTake, takeMediaFile, writeJson } from './take'
import { noRecordingLine } from './encode'
import { lintDoc } from './validateDoc'
import { embedScript, readScript, writeScriptBeside } from './takeScript'
import {
  claimablePasteFiles,
  readPasteFiles,
  sendPasteFiles,
} from './pasteFiles'
import {
  docMediaRefs,
  fileSha256,
  isTakeRelativeKey,
  pullMedia,
  sourceSidecarRefs,
  takeRelativeFile,
  uploadDocRefs,
} from './media'
import { MEDIA_HEAD_BYTES, nameForType, resolveMediaType } from './container'
import { resolvePushFolder } from './folder'
import { uploadAsset } from './uploadAsset'
import { looksLikeStorageState } from './session'
import { checkPlatformPlays } from './platformEngine'
import {
  apiJson,
  clientId,
  platformOrigin,
  readSyncState,
  requireCredential,
  serverWarnings,
  isForeign,
  ownedIdentity,
  ownerFromRead,
  syncIdentity,
  writeSyncState,
  detailLine,
} from './platform'
import type { UploadedAsset } from './uploadAsset'
import type { MediaPullResult } from './media'
import type { ProjectDoc } from '@vosjs/studio-core'
import type { Reporter } from './output'

export interface ApiContext {
  origin: string
  key: string
}

/**
 * Auth + origin: flags win (`--key`, `--account`, `--origin`), then the
 * documented ladder (platform.ts).
 */
export function apiContext(
  flags: {
    key?: string
    account?: string
    api?: string
    origin?: string
  },
  /** The linked directory: its vos.json's account is resolved first (MA2). */
  dir?: string,
): ApiContext {
  const origin = platformOrigin(flags)
  return {
    origin,
    key: requireCredential({
      key: flags.key,
      account: flags.account,
      origin,
      dir,
    }),
  }
}

async function api(
  ctx: ApiContext,
  path: string,
  init?: {
    method?: string
    body?: unknown
    raw?: Uint8Array
    headers?: Record<string, string>
  },
): Promise<{ status: number; json: Record<string, unknown> }> {
  const r = await apiJson(ctx.origin, `/api${path}`, { ...init, key: ctx.key })
  return { status: r.status, json: r.body }
}

/** Print a /changes payload's summaries — the human's half of the loop. */
function printChanges(
  r: Reporter,
  changes: unknown,
  protectedIds: unknown,
): void {
  if (Array.isArray(changes)) {
    for (const entry of changes as Record<string, unknown>[]) {
      const who = entry.origin === 'studio' ? 'human' : String(entry.origin)
      r.log(`  v${entry.versionNumber} (${who}): ${entry.summary}`)
      if (entry.note) r.log(`    note: ${String(entry.note)}`)
      r.event({ event: 'change', ...entry })
    }
  }
  if (Array.isArray(protectedIds) && protectedIds.length) {
    r.log(
      `  protected (human-touched, keep their values): ${(protectedIds as string[]).join(', ')}`,
    )
    r.event({ event: 'protected', nodes: protectedIds })
  }
}

/**
 * Why a take push must not start, or null. Asked BEFORE any upload: a push
 * is not something to report on afterwards.
 *
 * `--vos <id>` on a directory with no `vos.json` is ADOPTION, not a refusal
 * (see `pushTake`): the only other way to tie a directory to a vos is
 * `vos pull`, which writes the hosted doc over the local one, and the take
 * that needs `--vos` is exactly the one re-recorded from scratch.
 */
/** The longest description a vos keeps, the platform's own limit. */
export const DESCRIPTION_MAX = 500

/**
 * Why a `--desc` cannot be sent, in words, or null. Asked before anything
 * uploads: the platform refuses a longer one only after the recording has
 * gone up.
 */
export function descriptionProblem(desc: string | undefined): string | null {
  if (desc === undefined) return null
  if (!desc.trim())
    return '--desc is empty: give the sentence that says what the video shows'
  if (desc.length > DESCRIPTION_MAX)
    return `--desc is ${desc.length} characters and a vos keeps ${DESCRIPTION_MAX}: shorten it`
  return null
}

export function takePushRefusal(ask: {
  /** `--vos`, when given. */
  vos?: string
  /** The vos this directory tracks (vos.json), or null. */
  trackedVosId: string | null
  /** Flags given that only a PROGRAM push reads. */
  programOnly: string[]
}): string | null {
  if (ask.programOnly.length) {
    const list = ask.programOnly.map((f) => `--${f}`).join(', ')
    return `${list} ${ask.programOnly.length > 1 ? 'belong' : 'belongs'} to a PROGRAM push (a config.json); a take push reads --vos, --title, --desc, --prompt, --label, --note, --folder, --override and --yes`
  }
  if (
    ask.vos !== undefined &&
    ask.trackedVosId !== null &&
    ask.trackedVosId !== ask.vos
  )
    return `this take tracks vos ${ask.trackedVosId} (its vos.json), not ${ask.vos}. Drop --vos to push there, or remove vos.json to adopt ${ask.vos} instead`
  return null
}

/** Where a program push lands, or why it must not start. */
export type ProgramPushTarget =
  | { kind: 'version'; vosId: string; tracked: boolean }
  | { kind: 'create'; remixOfId?: string }
  | { kind: 'refuse'; why: string }

/**
 * Where `vos push <config.json>` lands.
 *
 * A directory that TRACKS a vos ITERATES it. That is the contract's loop —
 * fetch, edit, check, push, pull, with no flags — and `vos.json` is what
 * makes the flags unnecessary. Making something NEW from the same config is
 * the explicit `--remix-of` door, which is also the one the README names for
 * remixing someone else's work.
 *
 * Reading the tracked id as LINEAGE instead is what made a bare re-push
 * create a fresh vos remixed from the last one: pushing twice in a directory
 * left a chain of "... remix remix" siblings on the shelf and edited none of
 * them.
 */
export function programPushTarget(ask: {
  /** `--vos`, when given (already parsed to an id). */
  vos?: string | null
  /** `--remix-of`, when given. */
  remixOf?: string | null
  /** The vos this directory tracks (vos.json), or null. */
  trackedVosId: string | null
  /** Create-only flags given, by name (`title`, `slug`, ...). */
  createOnly?: string[]
}): ProgramPushTarget {
  if (ask.vos) return { kind: 'version', vosId: ask.vos, tracked: false }
  // An explicit remix always creates, even in a tracked directory: saying
  // --remix-of IS the ask for a new vos.
  if (ask.remixOf) return { kind: 'create', remixOfId: ask.remixOf }
  const tracked = ask.trackedVosId
  if (!tracked) return { kind: 'create' }
  // Create-only flags against a tracked directory are ambiguous: they read
  // as "make a new one" while the directory says "iterate this one". Name
  // both doors rather than silently dropping the flag or the edit.
  const extra = ask.createOnly ?? []
  if (extra.length) {
    const list = extra.map((f) => `--${f}`).join(', ')
    return {
      kind: 'refuse',
      why:
        `this directory tracks vos ${tracked} (vos.json), so a bare push adds a VERSION to it, ` +
        `and ${list} ${extra.length > 1 ? 'apply' : 'applies'} only when creating. ` +
        `To make a separate vos from this config: vos push <config.json> --remix-of ${tracked} ${list}. ` +
        `To change the tracked vos's title or slug, edit it on vos.so`,
    }
  }
  return { kind: 'version', vosId: tracked, tracked: true }
}

/** The first top-level JSON in `dir` shaped like a Playwright storage state, or null. */
export function storageStateInDir(dir: string): string | null {
  for (const f of readdirSync(dir)) {
    if (
      !f.endsWith('.json') ||
      f === 'doc.json' ||
      f === 'meta.json' ||
      f === 'actions.json' ||
      f === 'cursor.json' ||
      f === 'vos.json' ||
      f === 'doc.prev.json'
    )
      continue
    try {
      const v = JSON.parse(readFileSync(join(dir, f), 'utf8')) as unknown
      if (looksLikeStorageState(v)) return join(dir, f)
    } catch {
      /* not JSON, not a state */
    }
  }
  return null
}

export async function pushTake(
  dir: string,
  flags: {
    key?: string
    account?: string
    api?: string
    origin?: string
    yes?: boolean
    /** `--vos`: on an untracked take, the vos to ADOPT. */
    vos?: string
    title?: string
    label?: string
    note?: string
    folder?: string
    overrides?: string[]
    /** The owner's notes this version answers (`--resolves n1,n2`). */
    resolves?: string[]
    /** The prompt that made it, shown on its watch page (the person's words). */
    prompt?: string
    /** What the video shows, in a sentence: the watch page's description. */
    description?: string
    /** Send fields the platform cannot play yet as what it reads (a copy). */
    bake?: boolean
  },
  r: Reporter,
): Promise<{ vosId: string; versionId: string; versionNumber: number }> {
  // A storage-state-shaped JSON in the take would upload live credentials
  // with it. Refused by path, before anything is read for the push.
  const stateFile = storageStateInDir(dir)
  if (stateFile)
    throw new Error(
      `${stateFile} looks like a Playwright storage state (cookies + origins): a live session in the take directory would be uploaded with it. Move it out of the take (a session belongs under ~/.config/vos/sessions or a temp dir) and push again`,
    )
  const take = await loadTake(dir)
  if (!take.doc) {
    throw new Error('no doc.json in this take — run `vos plan` first')
  }
  const lint = lintDoc(take.doc)
  if (lint.problems.length) {
    throw new Error(`doc.json fails lint:\n  ${lint.problems.join('\n  ')}`)
  }
  if (!existsSync(take.paths.recording)) {
    throw new Error(
      noRecordingLine(
        dir,
        'no recording in this take — record it, or `vos pull --media` to bring it home',
      ),
    )
  }
  // The files its script pastes travel with the take: read (and a file
  // from outside the take refused) before anything is asked or sent.
  const pasteFiles = await readPasteFiles(
    (await readScript(dir)) ?? take.doc.source.script,
    dir,
  )

  const ctx = apiContext(flags, dir)
  const tracked = readSyncState(dir)
  // The first push of this DIRECTORY uploads its recording either way, so
  // consent is asked of the directory, not of the vos it lands on, and
  // before anything is asked of the platform or done to the document.
  const firstPush = tracked === null
  // Never upload unprompted: explicit consent on the first push.
  if (firstPush && !flags.yes) {
    if (!process.stdin.isTTY) {
      throw new Error(
        'first push of this take uploads its recording — pass --yes to consent headlessly',
      )
    }
    const rl = createInterface({ input: process.stdin, output: process.stderr })
    const answer = await rl.question(
      `Push this take (recording + doc.json) to ${ctx.origin}? [y/N] `,
    )
    rl.close()
    if (!/^y(es)?$/i.test(answer.trim())) {
      throw new Error('push cancelled')
    }
  }

  // Before anything uploads: can the platform play every field this take
  // uses? A refusal costs nothing; a platform that cannot say is warned of.
  const plays = await checkPlatformPlays(take.doc, {
    origin: ctx.origin,
    bake: flags.bake,
  })
  for (const line of plays.lines) r.log(line)
  const sendDoc = plays.doc as ProjectDoc

  // ADOPTION: `--vos <id>` on a directory with no vos.json. It used to be
  // ignored, and a second vos appeared on the shelf every time a take was
  // re-recorded from scratch. Now the take becomes the NEXT VERSION of that
  // vos: its head is read here and named as the base, which is the person
  // saying "I know what is there". The platform's own guards still hold: a
  // key push touching studio-modified nodes 409s unless --override names them.
  let state = tracked
  if (!state && flags.vos) {
    const meta = await api(ctx, `/vos/${flags.vos}`)
    const head = (meta.json.vos as { currentVersionId?: string } | undefined)
      ?.currentVersionId
    if (meta.status !== 200 || !head) {
      throw new Error(
        `--vos ${flags.vos}: cannot adopt it (${meta.status}${meta.json.error ? `: ${String(meta.json.error)}` : ''}) — it must be a vos this credential can read, with a version to build on`,
      )
    }
    r.log(
      `adopting vos ${flags.vos}: this take becomes the next version after its head (${head})`,
    )
    state = { vosId: flags.vos, versionId: head }
  }

  // --folder files the CREATED vos into a project (keys add
  // organization). Refused in words on an already-pushed take, and resolved
  // BEFORE any upload so a bad slug costs nothing — the flag used to parse
  // and silently drop, which is worse than either.
  let folderId: string | undefined
  if (flags.folder) {
    if (state) {
      throw new Error(
        '--folder applies when CREATING a vos — this take is already pushed; file it with: vos folder move <vosId> --to <folder>',
      )
    }
    // A project address asks the server where it lands (continue or
    // start from); a bare slug or id is the caller's own shelf.
    const target = await resolvePushFolder(ctx.origin, ctx.key, flags.folder, {
      yes: flags.yes === true,
    })
    folderId = target.id
    if (target.note) r.log(target.note)
  }

  // 1. The recording, content-addressed — re-pushes reuse the same asset.
  //    A take of any real length is past the single-request ceiling, so
  //    this goes in parts; `uploadAsset` picks the transport by size.
  const bytes = await readFile(take.paths.recording)
  const hash = createHash('sha256').update(bytes).digest('hex')
  // What the file IS, never what it is called. A take remuxed to mp4 keeps the
  // name `recording.webm`, and an asset declared `video/webm` holding mp4 bytes
  // fails every render of that version inside the video element — a format
  // error a day and a machine away from the mislabelling that caused it.
  const { type: contentType } = resolveMediaType({
    head: bytes.subarray(0, MEDIA_HEAD_BYTES),
    filename: take.paths.recordingName,
  })
  const filename = nameForType(take.paths.recordingName, contentType)
  let upload: UploadedAsset
  try {
    upload = await uploadAsset(ctx, new Uint8Array(bytes), {
      filename,
      contentType,
      contentHash: hash,
      // The take's length so the server holds it to the plan's cap.
      ...(take.meta.durationMs > 0
        ? { durationSeconds: take.meta.durationMs / 1000 }
        : {}),
      // Said once the platform asks for the bytes: a re-push of a hosted
      // take sends none, and says only that it reused them.
      onSending: () => {
        if (filename !== take.paths.recordingName)
          r.log(
            `  ${take.paths.recordingName} holds ${contentType} — uploading it as ${filename}`,
          )
        r.log(`uploading recording (${Math.round(bytes.length / 1024)} kB)…`)
      },
      onPart: (done, total) => r.log(`  part ${done}/${total}`),
    })
  } catch (e) {
    throw new Error(
      `recording upload failed: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  for (const note of upload.notes) r.log(`  note: ${note}`)
  const assetId = upload.id
  const assetUrl = upload.url
  r.event({ event: 'recording', assetId, reused: upload.reused })
  if (upload.reused) r.log('  recording already hosted — reused')

  // 2. The doc, keys rewritten to hosted URLs; lower through the real
  //    pipeline so the hosted program is exactly what renders locally.
  const docForPush: ProjectDoc = structuredClone(sendDoc)
  docForPush.source.videoKey = assetUrl
  embedScript(docForPush, dir)
  await sendPasteFiles(docForPush, pasteFiles, ctx, (l) => r.log(l))
  // The voice and the webcam ride the same content-addressed door as the
  // recording. They used to be dropped here as "local-only", which made
  // fetch-then-push lose them from the hosted take without a word a person
  // would notice. A sidecar whose FILE is missing is the one case left to
  // drop, and it is said.
  await uploadDocRefs(sourceSidecarRefs(docForPush), dir, ctx, (l) => r.log(l))
  for (const field of ['micKey', 'camKey'] as const) {
    const key = docForPush.source[field]
    if (key && isTakeRelativeKey(key)) {
      r.log(
        `  ${field === 'micKey' ? 'mic' : 'cam'} track ${key} is not beside the take — left out of the push`,
      )
      delete docForPush.source[field]
    }
  }
  // The document's other media, keyed beside the recording (a poster's
  // mark in brand/, a pasted ground, an added score): each file rides the
  // same content-addressed door, and the hosted document keys the asset.
  await uploadDocRefs(docMediaRefs(docForPush), dir, ctx, (l) => r.log(l))
  const lowered = lowerToComposition(docForPush)
  // The hosted MP4 reads config.size. Without it a portrait or square
  // take gets a 16:9 stage even though its poster follows the document.
  // A custom canvas may exceed the program size limit at export quality.
  const size =
    programSize({ size: resolveExportSize(docForPush) }) ??
    programSize({ size: resolveExportSize(docForPush, '720p') })
  const config = { ...lowered.config, data: lowered.data, size }

  // 3. Create or iterate — always against the recorded base.
  if (!state) {
    const title =
      flags.title ??
      `Take ${basename(dir)} ${new Date().toISOString().slice(0, 10)}`
    const slug = `${
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'take'
    }-${Date.now().toString(36)}`
    const created = await api(ctx, '/vos', {
      method: 'POST',
      body: {
        title,
        slug,
        visibility: 'private',
        config,
        doc: docForPush,
        assetIds: [assetId],
        client: clientId(),
        ...(folderId ? { folderId } : {}),
        ...(flags.label ? { label: flags.label } : {}),
        ...(flags.note ? { note: flags.note } : {}),
        ...(flags.prompt ? { prompt: flags.prompt } : {}),
        ...(flags.description ? { description: flags.description } : {}),
      },
    })
    if (created.status !== 201) {
      throw new Error(
        `push failed (${created.status}): ${String(created.json.error ?? '')}${detailLine(created.json)}`,
      )
    }
    serverWarnings(created.json, (l) => r.log(l))
    const vos = created.json.vos as { id: string; currentVersionId?: string }
    const meta = await api(ctx, `/vos/${vos.id}`)
    const versionId = String(
      (meta.json.vos as { currentVersionId?: string } | undefined)
        ?.currentVersionId ?? '',
    )
    writeSyncState(dir, {
      vosId: vos.id,
      versionId,
      pushedAt: new Date().toISOString(),
      title,
      slug,
      ...(await ownedIdentity(ctx.origin, ctx.key)),
    })
    return { vosId: vos.id, versionId, versionNumber: 1 }
  }

  const pushed = await api(ctx, `/vos/${state.vosId}/versions`, {
    method: 'POST',
    body: {
      config,
      doc: docForPush,
      client: clientId(),
      ...(state.versionId ? { baseVersionId: state.versionId } : {}),
      ...(flags.label ? { label: flags.label } : {}),
      ...(flags.note ? { note: flags.note } : {}),
      ...(flags.overrides?.length ? { overrides: flags.overrides } : {}),
      ...(flags.resolves?.length ? { resolves: flags.resolves } : {}),
    },
  })
  if (pushed.status === 409) {
    r.log(
      pushed.json.error === 'stale_base'
        ? 'HEAD moved while you worked — what changed:'
        : `protected nodes (${String((pushed.json.nodes as string[] | undefined)?.join(', '))}) — the human touched these since your last push:`,
    )
    printChanges(r, pushed.json.changes, pushed.json.protected)
    r.event({ event: 'conflict', ...pushed.json })
    throw new Error(
      pushed.json.error === 'stale_base'
        ? 'stale base — run `vos pull` to take the human’s changes, re-apply yours on top, then push again'
        : 'protected conflict — keep the human’s values, or push with --override <id> ONLY if the user asked for that exact change',
    )
  }
  if (pushed.status !== 201) {
    throw new Error(
      `push failed (${pushed.status}): ${String(pushed.json.error ?? '')}${detailLine(pushed.json)}`,
    )
  }
  serverWarnings(pushed.json, (l) => r.log(l))
  // The watch page's words ride the vos, never a version: a later push
  // that names them replaces them, one that does not leaves them be.
  const words = {
    ...(flags.prompt ? { prompt: flags.prompt } : {}),
    ...(flags.description ? { description: flags.description } : {}),
  }
  if (Object.keys(words).length) {
    const set = await api(ctx, `/vos/${state.vosId}`, {
      method: 'PATCH',
      body: words,
    })
    if (set.status !== 200)
      r.warn(
        `could not set the ${Object.keys(words).join(' and ')} (${set.status}): ${String(set.json.error ?? '')}${detailLine(set.json)}`,
      )
  }
  const version = pushed.json.version as { id: string; versionNumber: number }
  writeSyncState(dir, {
    vosId: state.vosId,
    versionId: version.id,
    pushedAt: new Date().toISOString(),
    ...(await ownedIdentity(ctx.origin, ctx.key)),
  })
  return {
    vosId: state.vosId,
    versionId: version.id,
    versionNumber: version.versionNumber,
  }
}

export async function pullTake(
  dir: string,
  flags: {
    key?: string
    account?: string
    api?: string
    origin?: string
    vos?: string
    /** Also download the recording + sidecars and re-anchor the doc. */
    media?: boolean
    /** The base to walk the changelog from; default the tracked version. */
    since?: string
    /** Report what changed and stop: no doc.json, no media, no repoint. */
    check?: boolean
  },
  r: Reporter,
): Promise<{
  vosId: string
  versionId: string
  versionNumber: number | null
  changed: boolean
  media?: MediaPullResult
  /** --check: the report, nothing written. */
  checked?: boolean
  /** --check: versions between the base and head (null when there is no base to walk from). */
  behind?: number | null
  changes?: unknown[]
  protected?: string[]
}> {
  const ctx = apiContext(flags, dir)
  const state = readSyncState(dir)
  const vosId = flags.vos ?? state?.vosId
  if (!vosId) {
    throw new Error('this take was never pushed — pass --vos <id> to link it')
  }
  const base = flags.since ?? state?.versionId ?? null

  const meta = await api(ctx, `/vos/${vosId}`)
  if (meta.status !== 200) {
    throw new Error(
      `fetch failed (${meta.status}): ${String(meta.json.error ?? '')}`,
    )
  }
  const head = String(
    (meta.json.vos as { currentVersionId?: string } | undefined)
      ?.currentVersionId ?? '',
  )
  if (!head) throw new Error('this vos has no versions')
  // Whose it is: someone else's take brings its files home as a
  // visitor reads them, never with this account's key.
  const identity = await syncIdentity(ctx.origin, ctx.key)
  const owner = ownerFromRead((meta.json.vos ?? {}) as Record<string, unknown>)
  const mediaCtx = isForeign({ vosId, versionId: null, ...identity, ...owner })
    ? { ...ctx, key: null }
    : ctx

  if (base === head) {
    r.log(
      flags.since
        ? 'up to date — --since names the head'
        : 'up to date — HEAD is your last push',
    )
    if (flags.check) {
      return {
        vosId,
        versionId: head,
        versionNumber: null,
        changed: false,
        checked: true,
        behind: 0,
        changes: [],
        protected: [],
      }
    }
    let media: MediaPullResult | undefined
    if (flags.media && existsSync(join(dir, 'doc.json'))) {
      const local = JSON.parse(
        await readFile(join(dir, 'doc.json'), 'utf8'),
      ) as ProjectDoc
      media = await pullMedia(mediaCtx, dir, local, r.log)
    }
    return {
      vosId,
      versionId: head,
      versionNumber: null,
      changed: false,
      media,
    }
  }

  // The typed changelog: what the human did since this take's base (the
  // tracked version, or --since).
  let walked: { changes: unknown[]; protected: string[] } | null = null
  if (base) {
    const changes = await api(
      ctx,
      `/vos/${vosId}/changes?since=${encodeURIComponent(base)}`,
    )
    if (changes.status === 200) {
      r.log(
        flags.since
          ? `changes since ${base.slice(0, 8)}…:`
          : 'changes since your last push:',
      )
      printChanges(r, changes.json.changes, changes.json.protected)
      walked = {
        changes: Array.isArray(changes.json.changes)
          ? (changes.json.changes as unknown[])
          : [],
        protected: Array.isArray(changes.json.protected)
          ? (changes.json.protected as string[])
          : [],
      }
      if (changes.json.truncated === true) {
        r.log('walk truncated — more versions exist; pull again after syncing')
      }
    } else {
      r.log(
        `changelog unavailable (${changes.status}) — the head is v?; pass --since <versionId> you can read, or pull to sync`,
      )
    }
  } else {
    r.log(
      'no base to compare from (this take was linked with --vos) — pass --since <versionId> for the changelog',
    )
  }

  // --check: the report is the result. Nothing on disk moves.
  if (flags.check) {
    return {
      vosId,
      versionId: head,
      versionNumber: null,
      changed: false,
      checked: true,
      behind: walked ? walked.changes.length : null,
      changes: walked?.changes ?? [],
      protected: walked?.protected ?? [],
    }
  }

  // The head doc, migrated on read, re-anchored to the local recording —
  // same bytes by construction (content-addressed upload).
  const docRes = await api(ctx, `/vos/${vosId}/versions/${head}/doc`)
  if (docRes.status !== 200) {
    throw new Error(
      docRes.status === 404
        ? 'the head version carries no doc — is this a take vos?'
        : `doc fetch failed (${docRes.status})`,
    )
  }
  const hostedDoc = migrateHostedDoc(docRes.json)
  const doc = hostedDoc as unknown as ProjectDoc
  const localRecording = takeMediaFile(dir, 'recording', RECORDING_NAME)
  if (existsSync(localRecording)) {
    doc.source.videoKey = basename(localRecording)
  }
  await writeJson(join(dir, 'doc.json'), doc, true)
  // --media: the footage (and sidecars) come home beside the doc, so digest,
  // frames and render work on this directory as on a local take, and the
  // script that recorded it is written back, so it can be recorded again.
  const media = flags.media
    ? await pullMedia(mediaCtx, dir, doc, r.log)
    : undefined
  if (flags.media && (await writeScriptBeside(dir, doc))) {
    r.log('  actions.json written from the document')
  }

  const versions = await api(ctx, `/vos/${vosId}/versions`)
  const headRow = (
    (versions.json.versions ?? []) as { id: string; versionNumber: number }[]
  ).find((v) => v.id === head)

  writeSyncState(dir, {
    vosId,
    versionId: head,
    pushedAt: state?.pushedAt ?? new Date().toISOString(),
    ...identity,
    ...owner,
  })
  return {
    vosId,
    versionId: head,
    versionNumber: headRow?.versionNumber ?? null,
    changed: true,
    media,
  }
}

/**
 * A push refused for something the person can change (the command or the
 * take): exit 2, like every other refusal of that kind, in words that say
 * what to do instead.
 */
export class PushRefusedError extends Error {}

/**
 * `vos push <take> --claimable`: a REMIX of a public take, pushed with no
 * account. The claim never takes footage, so every file the document names
 * must already be on vos.so: a file `vos fetch --media` brought home is
 * named by the address it came from (vos.json `hostedMedia`), and only
 * while its bytes are unchanged. Anything new is refused in words; the
 * platform checks the same rule again. The lineage is the vos the
 * directory was fetched from.
 */
export async function pushTakeClaimable(
  dir: string,
  flags: {
    api?: string
    origin?: string
    title?: string
    prompt?: string
    description?: string
    share?: boolean
    bake?: boolean
  },
  r: Reporter,
): Promise<{
  id: string | null
  title: string
  claimUrl: string
  expiresAt: string
}> {
  const stateFile = storageStateInDir(dir)
  if (stateFile)
    throw new PushRefusedError(
      `${stateFile} looks like a Playwright storage state (cookies + origins): a live session in the take directory would be sent with it. Move it out of the take and push again`,
    )
  const take = await loadTake(dir)
  if (!take.doc) {
    throw new PushRefusedError(
      'no doc.json in this take — run `vos plan` first',
    )
  }
  const lint = lintDoc(take.doc)
  if (lint.problems.length) {
    throw new PushRefusedError(
      `doc.json fails lint:\n  ${lint.problems.join('\n  ')}`,
    )
  }
  const pasteFiles = await readPasteFiles(
    (await readScript(dir)) ?? take.doc.source.script,
    dir,
  )
  const state = readSyncState(dir)
  const hosted = state?.hostedMedia ?? {}
  // A claimable take is a remix of a public take brought home with its
  // media, which is the only footage a claim can name: a take recorded
  // here (or fetched without --media) has nothing it may carry. Refused
  // before anything is asked of the platform.
  if (!Object.keys(hosted).length)
    throw new PushRefusedError(
      `${dir} was not fetched from a public take with its media (its vos.json records no hosted files), and a claimable push never uploads footage. Push it with an account (vos login, then vos push ${dir}), or remix a public take: vos fetch <url> --media, edit, then vos push <dir> --claimable`,
    )
  // Every file the claim names is checked here, on this machine, before
  // anything is asked of the platform: each must be a file the take
  // fetched, unchanged since.
  const claimRefs = (doc: ProjectDoc) => [
    ...(isTakeRelativeKey(doc.source.videoKey)
      ? [
          {
            where: 'the recording',
            key: doc.source.videoKey,
            set: (next: string) => {
              doc.source.videoKey = next
            },
          },
        ]
      : []),
    ...sourceSidecarRefs(doc),
    ...docMediaRefs(doc),
  ]
  for (const ref of claimRefs(take.doc)) {
    const file = takeRelativeFile(ref.key)
    const origin = hosted[file]
    if (!origin) {
      throw new PushRefusedError(
        `${ref.where} (${file}) is not a file this take fetched from vos.so, and a claimable push never uploads footage. Push the take with an account (vos login, then vos push ${dir}), or remix a public take fetched with \`vos fetch <url> --media\``,
      )
    }
    const path = join(dir, file)
    const now = existsSync(path) ? await fileSha256(path) : null
    if (now !== origin.sha256) {
      throw new PushRefusedError(
        `${ref.where} (${file}) changed since it was fetched, so it is no longer the hosted file. A claimable push names only the original; push with an account to upload the new one`,
      )
    }
  }
  const plays = await checkPlatformPlays(take.doc, {
    origin: platformOrigin(flags),
    bake: flags.bake,
  })
  for (const line of plays.lines) r.log(line)
  const docForPush: ProjectDoc = structuredClone(plays.doc as ProjectDoc)
  embedScript(docForPush, dir)
  await claimablePasteFiles(docForPush, pasteFiles, hosted, (l) => r.log(l))
  // The document pushed names the hosted originals, checked above.
  for (const ref of claimRefs(docForPush)) {
    const origin = hosted[takeRelativeFile(ref.key)]
    if (!origin)
      throw new PushRefusedError(
        `${ref.where} (${takeRelativeFile(ref.key)}) is not a file this take fetched from vos.so, and a claimable push never uploads footage`,
      )
    ref.set(origin.ref)
  }

  const lowered = lowerToComposition(docForPush)
  const config = { ...lowered.config, data: lowered.data }
  const title = (
    flags.title ?? (state?.title ? `${state.title} remix` : basename(dir))
  ).slice(0, 200)
  const body: Record<string, unknown> = { title, config, doc: docForPush }
  if (state?.vosId) body.remixOfId = state.vosId
  if (flags.prompt) body.prompt = flags.prompt
  if (flags.description) body.description = flags.description
  if (flags.share) body.share = true
  const origin = platformOrigin(flags)
  r.log(`creating a claimable push of ${title}…`)
  const res = await apiJson(origin, '/api/claim', { method: 'POST', body })
  if (res.status !== 201) {
    throw new Error(
      `claimable push failed (${res.status}): ${String(res.body.error ?? '')}${res.body.hint ? ` (${String(res.body.hint)})` : ''}`,
    )
  }
  serverWarnings(res.body, (l) => r.log(l))
  const created = (res.body.vos ?? {}) as { id?: string }
  return {
    id: created.id ?? null,
    title,
    claimUrl: String(res.body.claimUrl ?? ''),
    expiresAt: String(res.body.expiresAt ?? ''),
  }
}
