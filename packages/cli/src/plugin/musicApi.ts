/** The private music API. A project file never supplies a host, key or URL. */
import { createHash } from 'node:crypto'
import { UsageError } from './args'
import {
  apiJson,
  bearerFor,
  credentialFlags,
  resolveCredential,
} from './platform'
import { inertLine } from './inert'
import type { ParsedArgs } from './args'

export const root = '/api/music/pieces'
export const fields = [
  'source',
  'title',
  'description',
  'brief',
  'render',
] as const
export type Render = {
  seconds?: number
  sampleRate?: number
  seed?: number
  engine?: string
  sounds?: string
}
export interface Snapshot {
  format: 1
  source: string
  title: string
  description?: string
  brief?: Record<string, unknown>
  render?: Render
}
export interface Version {
  id: string
  versionNumber: number
  parentVersionId: string | null
  sourceSha256: string
  snapshotHash: string
  inputHash: string
  ready: boolean
  title: string
  fields: string[]
  origin: string
  client: string | null
  summary: string
  note: string | null
  label: string | null
  createdAt: number
}
export interface MusicFile {
  name: string
  kind: string
  sha256: string
  bytes: number
}
export interface Revision {
  version: Version
  snapshot: Snapshot
  files: MusicFile[]
}
export interface Target {
  origin: string
  key: string
  accountId: string
  keyId: string
}
export type Identity = Pick<Target, 'origin' | 'accountId'>
export function uuid(id: string): string {
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
  )
    throw new UsageError(
      'Expected a music UUID. Use vos music ls --mine or vos music versions <id>.',
    )
  return id.toLowerCase()
}
export function sha(data: string | Uint8Array) {
  return createHash('sha256').update(data).digest('hex')
}
// Same canonical encoding used to seal the API snapshot, including nested
// brief keys. Never normalize the source (even its initial BOM and CRLF).
export function canonical(value: unknown, depth = 0): string {
  if (depth > 32)
    throw new Error('Music metadata exceeds 32 levels of nesting.')
  if (Array.isArray(value))
    return '[' + value.map((v) => canonical(v, depth + 1)).join(',') + ']'
  if (value && typeof value === 'object') {
    const x = value as Record<string, unknown>
    return (
      '{' +
      Object.keys(x)
        .sort()
        .filter((k) => x[k] !== undefined)
        .map((k) => JSON.stringify(k) + ':' + canonical(x[k], depth + 1))
        .join(',') +
      '}'
    )
  }
  if (typeof value === 'number' && !Number.isFinite(value))
    throw new Error('Expected finite music metadata.')
  return JSON.stringify(value)
}
export function verify(v: Version, s: Snapshot) {
  if (typeof s.source !== 'string') throw new Error('Invalid music source.')
  const sourceSha256 = sha(s.source)
  if (
    s.format !== 1 ||
    !Number.isSafeInteger(v.versionNumber) ||
    v.versionNumber < 1 ||
    typeof v.ready !== 'boolean' ||
    !s.source ||
    typeof s.title !== 'string' ||
    !s.title.trim() ||
    sourceSha256 !== v.sourceSha256 ||
    sha(canonical(s)) !== v.snapshotHash ||
    sha(canonical({ format: 1, sourceSha256, render: s.render })) !==
      v.inputHash
  )
    throw new Error(
      'Music snapshot failed its integrity check. Retry before using this version.',
    )
}
export class MusicFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: Record<string, unknown>,
  ) {
    const current = details.head as { id?: string } | undefined
    const message =
      // A note's refusal says what to send instead, in the service's words.
      code === 'note_refused' && typeof details.message === 'string'
        ? details.message
        : code === 'stale_base'
          ? 'The remote version changed' +
            (current?.id ? ' to ' + current.id : '') +
            '. Run vos music diff, reconcile, then push with the reviewed --base.'
          : code === 'protected_conflict'
            ? 'A person edited ' +
              (Array.isArray(details.protected)
                ? details.protected.join(', ')
                : 'these fields') +
              '. Review with vos music diff. Use --base and --override <field> only for changes you intend to replace.'
            : status === 404
              ? 'Music is unavailable for this account, or the requested piece, version or file does not exist.'
              : status === 401 || status === 403
                ? 'Check vos whoami and use a durable content key for an enabled maker account.'
                : status === 429
                  ? 'Rate or plan limit reached. Retry later.'
                  : typeof details.message === 'string'
                    ? details.message
                    : 'Check your connection and retry the same command.'
    super(inertLine('Music ' + code + ' (' + status + '). ' + message))
  }
}
export async function connect(
  flags: ParsedArgs['flags'],
  bound?: Identity,
): Promise<Target> {
  if ((flags.key && flags.account) || (flags.origin && flags.api))
    throw new UsageError('Choose one credential and one origin.')
  const ask = credentialFlags(flags)
  const origin = ask.origin!
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    throw new UsageError('Expected a valid platform origin.')
  }
  if (url.origin !== origin || !['https:', 'http:'].includes(url.protocol))
    throw new UsageError(
      'Use a bare platform origin without a path or credentials.',
    )
  if (bound && bound.origin !== origin)
    throw new Error('This piece is linked to another origin. Check --origin.')
  const key = resolveCredential(ask)
  if (
    !key ||
    key.startsWith('vos_rg_') ||
    key.startsWith('vos_ho_') ||
    !bearerFor(key, origin).authorization
  )
    throw new Error(
      'Use vos login or a durable content key for this origin. A grant cannot sync music.',
    )
  // An uncertain create is replayable only with this exact principal.
  const { status, body } = await apiJson(origin, '/api/user/whoami', { key })
  const user = body?.user as { id?: string } | undefined
  const info = body?.key as
    | { id?: string; grant?: string; scopes?: string[] }
    | undefined
  if (
    status !== 200 ||
    typeof user?.id !== 'string' ||
    !user.id ||
    typeof info?.id !== 'string' ||
    !info.id ||
    info.grant ||
    !Array.isArray(info.scopes) ||
    !info.scopes.includes('content')
  )
    throw new MusicFailure(status, 'account_unavailable', {})
  if (bound && bound.accountId !== user.id)
    throw new Error(
      'This piece belongs to another account. Check vos whoami or pass --account.',
    )
  return { origin, key, accountId: user.id, keyId: info.id }
}
export async function request<T>(
  t: Target,
  path: string,
  options?: {
    method?: 'PUT' | 'POST' | 'PATCH'
    body?: unknown
    token?: string
    /** The tool asking, for a read or a write the owner is shown the author of. */
    client?: string
  },
): Promise<T> {
  const { status, body } = await apiJson(t.origin, root + path, {
    key: t.key,
    redirect: 'error',
    method: options?.method,
    body: options?.body,
    headers: {
      ...(options?.token ? { 'Idempotency-Key': options.token } : {}),
      ...(options?.client ? { 'x-vos-client': options.client } : {}),
    },
  })
  if (status < 200 || status >= 300)
    throw new MusicFailure(
      status,
      typeof body?.error === 'string' ? body.error : 'request_failed',
      body ?? {},
    )
  return body as T
}
export async function head(t: Target, piece: string) {
  const data = await request<{
    pieceId: string
    head: Version
    liveVersionId: string | null
    visibility: string
    autoPublish: boolean
  }>(t, '/' + uuid(piece))
  if (data.pieceId !== piece || !data.head?.id)
    throw new Error('Unexpected music head.')
  uuid(data.head.id)
  return data
}
export async function history(
  t: Target,
  piece: string,
  limit: number,
  before?: number,
) {
  const page = await request<{
    versions: Version[]
    nextBefore: number | null
  }>(
    t,
    '/' +
      uuid(piece) +
      '/versions?limit=' +
      limit +
      (before ? '&before=' + before : ''),
  )
  if (!Array.isArray(page.versions) || page.versions.length > limit)
    throw new Error('Invalid version history.')
  let prev = before ?? Infinity
  for (const v of page.versions) {
    uuid(v.id)
    if (
      !Number.isSafeInteger(v.versionNumber) ||
      v.versionNumber < 1 ||
      v.versionNumber >= prev
    )
      throw new Error('Invalid version order.')
    prev = v.versionNumber
  }
  if (page.nextBefore != null && page.nextBefore !== prev)
    throw new Error('Invalid version cursor.')
  return page
}
export async function versionId(t: Target, piece: string, ref: string) {
  if (!/^v?[1-9]\d*$/.test(ref)) return uuid(ref)
  const n = Number(ref.replace(/^v/, ''))
  if (!Number.isSafeInteger(n + 1))
    throw new UsageError('Invalid music version number.')
  const v = (await history(t, piece, 1, n + 1)).versions[0]
  if (v?.versionNumber !== n) throw new Error('No such version v' + n + '.')
  return v.id
}
export async function revision(t: Target, piece: string, id: string) {
  const doc = await request<Revision>(
    t,
    '/' + uuid(piece) + '/versions/' + uuid(id),
  )
  if (doc.version?.id !== id || !doc.snapshot || !Array.isArray(doc.files))
    throw new Error('Unexpected music version.')
  verify(doc.version, doc.snapshot)
  return doc
}
