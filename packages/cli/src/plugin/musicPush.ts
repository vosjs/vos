import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { strFlag, UsageError } from './args'
import {
  canonical,
  connect,
  fields,
  MusicFailure,
  request,
  revision,
  sha,
  uuid,
  verify,
  versionId,
} from './musicApi'
import {
  clearInitial,
  linkFor,
  localSnapshot,
  locked,
  readLink,
  writeLink,
} from './musicFiles'
import {
  attach,
  recording,
  sameRecording,
  takeFolder,
  takeInputs,
  takeRecording,
} from './musicRecording'
import { noteId } from './musicNotes'
import { clientId } from './platform'
import type { ParsedArgs } from './args'
import type { Version } from './musicApi'
import type { Reporter } from './output'

interface Saved {
  pieceId: string
  head: Version
  versionId: string
  unchanged?: boolean
}

export async function pushMusic(args: ParsedArgs, r: Reporter) {
  const { flags, multi, positionals } = args
  const dir = resolve(positionals[1])
  const opt = (name: string) => strFlag(flags, name)
  const mixPath = opt('mix')
  // A take the music studio rendered, by its folder or its id: the sound
  // with the take's own map and facts beside it.
  const takeRef = opt('take')
  const resolves = (opt('resolves') ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  if (resolves.some((id) => !noteId(id)))
    throw new UsageError(
      '--resolves takes note ids, comma-separated, as vos music notes prints them.',
    )
  const label = opt('label'),
    note = opt('note')
  const overrides = multi.override ?? []
  if ((label?.length ?? 0) > 60 || (note?.length ?? 0) > 2000)
    throw new UsageError(
      'Labels can be up to 60 characters and notes up to 2000.',
    )
  if (takeRef && (mixPath || flags.provenance))
    throw new UsageError(
      '--take names the whole recording. Omit --mix and --provenance.',
    )
  if (
    (!mixPath && flags.provenance) ||
    (!mixPath && !takeRef && flags['new-recording'])
  )
    throw new UsageError(
      '--provenance requires --mix, and --new-recording a recording (--mix or --take).',
    )
  if (
    overrides.length &&
    (!opt('base') ||
      overrides.some((f) => !fields.some((field) => field === f)) ||
      new Set(overrides).size !== overrides.length)
  )
    throw new UsageError(
      'Use --base and one --override per reviewed field: ' +
        fields.join(', ') +
        '.',
    )
  async function run() {
    const link = await readLink(dir)
    const piece = opt('id') ? uuid(opt('id')!) : link?.pieceId
    if (link && link.pieceId !== piece)
      throw new UsageError(
        'The directory is already linked to another piece or has a pending create.',
      )
    const ref = opt('base') ?? link?.versionId
    if (!!piece !== !!ref || (!piece && flags['new-recording']))
      throw new UsageError(
        'An update needs a linked directory or both --id and --base. Pull first.',
      )
    if (ref && !/^v?[1-9]\d*$/.test(ref)) uuid(ref)
    const snapshot = await localSnapshot(dir, link, opt('title'), opt('desc'))
    const take = takeRef ? takeFolder(dir, takeRef) : undefined
    const mix = take
      ? await takeRecording(take, snapshot.source)
      : mixPath
        ? await recording(resolve(mixPath), snapshot.source, opt('provenance'))
        : undefined
    if (mix) snapshot.render = mix.render
    const sourceSha256 = sha(snapshot.source)
    const inputs = [
      'piece.js',
      ...(snapshot.brief ? ['brief.json'] : []),
      ...(take
        ? takeInputs(take, mix!.files[0].name)
        : mix
          ? [mixPath!, opt('provenance') ?? mixPath + '.provenance.json']
          : []),
    ]
    if (flags['dry-run']) {
      r.done(
        {
          dryRun: true,
          pieceId: piece ?? null,
          base: ref ?? null,
          title: snapshot.title,
          sourceSha256,
          inputs,
          files: mix?.files ?? [],
        },
        'Local preview only. Would ' +
          (piece ? 'update ' + piece : 'create a private piece') +
          ' from ' +
          inputs.join(', ') +
          '.',
      )
      return
    }
    const t = await connect(flags, link)
    const pending = link?.pending
    if (pending && pending.keyId !== t.keyId)
      throw new Error(
        'Retry the pending music save with the original credential.',
      )
    const base = piece ? await versionId(t, piece, ref!) : undefined
    const client = pending?.client ?? clientId()
    // An explicit first update has no saved metadata locally. Do not
    // substitute a directory name or erase an existing brief by accident.
    const previous =
      piece && base && (!link?.pieceId || (mix && !pending))
        ? await revision(t, piece, base)
        : undefined
    if (previous && !link?.pieceId) {
      snapshot.title = opt('title') ?? previous.snapshot.title
      snapshot.description = opt('desc') ?? previous.snapshot.description
      snapshot.render ??= previous.snapshot.render
      if (!snapshot.brief && previous.snapshot.brief)
        throw new UsageError(
          'This piece has a brief. Pull it first, or include brief.json.',
        )
    }
    const body = {
      snapshot,
      label,
      note,
      client,
      ...(piece
        ? {
            baseVersionId: base,
            ...(overrides.length ? { overrides } : {}),
            ...(flags['new-recording'] ? { newRecording: true } : {}),
          }
        : {}),
    }
    if (Buffer.byteLength(JSON.stringify(body)) > 6 * 1024 * 1024)
      throw new UsageError('Music request exceeds 6 MiB.')
    // Keep canonicalization at the same nesting depth as the API.
    const hash = sha(
      canonical([piece ?? null, sha(canonical(body)), mix?.files ?? null]),
    )
    if (pending && hash !== pending.hash)
      throw new Error(
        'A previous push has an unknown outcome. Retry with the original files and flags, or inspect vos music ls --mine and pull into a fresh directory.',
      )
    if (previous && mix && !pending) {
      const inputHash = sha(
        canonical({ format: 1, sourceSha256, render: snapshot.render }),
      )
      if (
        previous.version.ready &&
        previous.version.inputHash === inputHash &&
        !sameRecording(previous, mix) &&
        !flags['new-recording']
      )
        throw new UsageError(
          'The version already has a different recording. Use --new-recording to save another version.',
        )
    }
    // Persist the intent BEFORE sending. The API scopes its receipt to the
    // credential, operation and resource. Never store a key or the source.
    const intent = pending ?? {
      token: randomUUID(),
      hash,
      client,
      keyId: t.keyId,
    }
    const initial = link ?? {
      format: 1 as const,
      origin: t.origin,
      accountId: t.accountId,
      ...(previous && piece && base
        ? linkFor(t, piece, base, previous.snapshot)
        : {}),
    }
    if (!pending) await writeLink(dir, { ...initial, pending: intent })
    let saved: Saved
    const path = piece ? '/' + piece + '/versions' : ''
    try {
      saved = await request<Saved>(t, path, {
        method: 'POST',
        body,
        token: intent.token,
      })
    } catch (e) {
      // Only a definitive refusal of a fresh request can clear its receipt.
      if (
        !pending &&
        e instanceof MusicFailure &&
        [400, 401, 403, 404, 409, 413, 422, 429].includes(e.status)
      ) {
        if (link) await writeLink(dir, link)
        else await clearInitial(dir)
      }
      throw e
    }
    uuid(saved.pieceId)
    uuid(saved.versionId)
    if (
      (piece && saved.pieceId !== piece) ||
      saved.head?.id !== saved.versionId
    )
      throw new Error('Unexpected save response. Retry the same command.')
    verify(saved.head, snapshot)
    const next = linkFor(t, saved.pieceId, saved.versionId, snapshot)
    await writeLink(dir, next)
    let ready = saved.head.ready
    if (mix) {
      try {
        if (!ready) await attach(t, saved.pieceId, saved.head, mix)
        const current = await revision(t, saved.pieceId, saved.versionId)
        if (!current.version.ready || !sameRecording(current, mix))
          throw new Error('The recording on this version is different.')
        ready = true
      } catch (e) {
        const message =
          'Saved source ' +
          saved.pieceId +
          ' at ' +
          saved.versionId +
          '. Recording unconfirmed. Retry with ' +
          (take ? '--take' : '--mix') +
          ' on this linked directory, omitting --base and --new-recording. ' +
          (e instanceof Error ? e.message : '')
        r.event({
          event: 'source_saved',
          pieceId: saved.pieceId,
          versionId: saved.versionId,
          recordingConfirmed: false,
        })
        if (e instanceof MusicFailure && e.status === 403)
          throw new Error(
            message +
              ' If another key owns this version, review the base and use --new-recording.',
          )
        throw new Error(message)
      }
    }
    if (saved.unchanged && (label || note))
      r.warn('This save was unchanged. The existing label and note are intact.')
    const v = saved.head
    // The owner's notes this version answers. Never a gate: a note that
    // cannot be marked is said, and the save stands.
    const resolved: string[] = []
    for (const id of resolves) {
      try {
        await request(t, '/' + saved.pieceId + '/notes/' + id, {
          method: 'PATCH',
          body: { state: 'resolved', resolvedInVersionId: v.id },
          client,
        })
        resolved.push(id)
      } catch (e) {
        r.warn(
          'Saved, but note ' +
            id +
            ' was not marked resolved. ' +
            (e instanceof Error ? e.message : ''),
        )
      }
    }
    r.done(
      {
        pieceId: saved.pieceId,
        versionId: v.id,
        versionNumber: v.versionNumber,
        ready,
        unchanged: !!saved.unchanged,
        sourceSha256,
        client: v.client,
        origin: v.origin,
        accountId: t.accountId,
        ...(resolves.length ? { resolved } : {}),
      },
      (saved.unchanged ? 'Unchanged' : 'Saved') +
        ' ' +
        snapshot.title +
        ' v' +
        v.versionNumber +
        (ready ? ' with audio' : ' (source only)') +
        '\n  Piece ' +
        saved.pieceId +
        '\n  Version ' +
        v.id +
        (resolved.length
          ? '\n  Resolved ' +
            resolved.length +
            ' note' +
            (resolved.length === 1 ? '' : 's')
          : ''),
    )
  }
  if (flags['dry-run']) return run()
  return locked(dir, run)
}
