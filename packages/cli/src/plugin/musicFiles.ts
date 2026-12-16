import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import {
  lstat,
  mkdir,
  mkdtemp,
  open,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { UsageError } from './args'
import { canonical, uuid } from './musicApi'
import type { Identity, Render, Snapshot } from './musicApi'

export const stateName = '.vos-music.json'
export const MiB = 1024 * 1024
export interface Link extends Identity {
  format: 1
  pieceId?: string
  versionId?: string
  title?: string
  description?: string
  render?: Render
  pending?: { token: string; hash: string; client: string; keyId: string }
}
export function jsonFile(text: string, name: string) {
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      return parsed
  } catch {
    /* Do not print a parser excerpt containing private data. */
  }
  throw new UsageError(name + ' must contain a JSON object.')
}
export async function bytes(path: string, max: number) {
  const stat = await lstat(path)
  if (!stat.isFile() || stat.isSymbolicLink())
    throw new UsageError(
      'Use a regular file for ' + path + '. Symbolic links are refused.',
    )
  if (stat.size > max) throw new UsageError(path + ' is too large.')
  const file = await open(
    path,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0),
  )
  try {
    const buf = await file.readFile()
    if (buf.length !== stat.size || !buf.length)
      throw new UsageError(path + ' is empty or changed while reading.')
    return buf
  } finally {
    await file.close()
  }
}
export async function text(path: string, max: number, optional = false) {
  try {
    const buf = await bytes(path, max)
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
        buf,
      )
    } catch {
      throw new UsageError(path + ' must be UTF-8.')
    }
  } catch (e) {
    if (optional && (e as NodeJS.ErrnoException).code === 'ENOENT')
      return undefined
    throw e
  }
}
export async function readLink(dir: string): Promise<Link | undefined> {
  const raw = await text(join(dir, stateName), 65536, true)
  if (raw === undefined) return
  const s = jsonFile(raw, stateName) as Link
  if (
    s.format !== 1 ||
    typeof s.origin !== 'string' ||
    !s.origin ||
    typeof s.accountId !== 'string' ||
    !s.accountId ||
    (s.pieceId === undefined) !== (s.versionId === undefined) ||
    (!s.pieceId && !s.pending) ||
    (s.pending !== undefined &&
      (!s.pending ||
        typeof s.pending.keyId !== 'string' ||
        typeof s.pending.client !== 'string' ||
        !s.pending.hash ||
        !s.pending.token))
  )
    throw new Error(
      'Invalid ' +
        stateName +
        '. Restore the link or pull into a new directory.',
    )
  if (s.pieceId !== undefined) {
    uuid(s.pieceId)
    uuid(s.versionId!)
  }
  if (s.pending) {
    uuid(s.pending.token)
    if (
      !s.pending.keyId ||
      !s.pending.client.trim() ||
      s.pending.client.length > 60 ||
      !/^[0-9a-f]{64}$/.test(s.pending.hash)
    )
      throw new Error('Invalid pending save in ' + stateName)
  }
  return s
}
export async function clearInitial(dir: string) {
  await rm(join(dir, stateName))
}
export async function writeLink(dir: string, link: Link) {
  const temp = join(dir, stateName + '.' + randomUUID() + '.tmp')
  try {
    await writeFile(temp, JSON.stringify(link, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    await rename(temp, join(dir, stateName))
  } finally {
    await rm(temp, { force: true })
  }
}
export function linkFor(
  t: Identity,
  pieceId: string,
  versionId: string,
  snapshot: Snapshot,
): Link {
  const { title, description, render } = snapshot
  return {
    format: 1,
    origin: t.origin,
    accountId: t.accountId,
    pieceId,
    versionId,
    title,
    description,
    render,
  }
}
export async function locked<T>(dir: string, work: () => Promise<T>) {
  const path = join(dir, stateName + '.lock')
  try {
    await writeFile(path, String(process.pid), { flag: 'wx', mode: 0o600 })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST')
      throw new Error(
        'A music push holds ' +
          path +
          '. Only remove the lock after checking that process has stopped.',
      )
    throw e
  }
  try {
    return await work()
  } finally {
    await rm(path, { force: true })
  }
}
export async function localSnapshot(
  dir: string,
  link?: Link,
  title?: string,
  description?: string,
): Promise<Snapshot> {
  const source = (await text(join(dir, 'piece.js'), MiB))!
  const raw = await text(join(dir, 'brief.json'), MiB, true)
  const brief = raw === undefined ? undefined : jsonFile(raw, 'brief.json')
  if (brief && Buffer.byteLength(canonical(brief)) > 128 * 1024)
    throw new UsageError('brief.json exceeds 128 KiB.')
  const name =
    title ??
    link?.title ??
    (typeof brief?.title === 'string' && brief.title.trim()
      ? brief.title
      : basename(dir))
  const desc = description ?? link?.description
  if (typeof name !== 'string' || !name.trim() || name.length > 200)
    throw new UsageError('Choose a --title of 1 to 200 characters.')
  if (desc !== undefined && (typeof desc !== 'string' || desc.length > 4000))
    throw new UsageError('--desc exceeds 4000 characters.')
  return {
    format: 1,
    source,
    title: name,
    description: desc,
    brief,
    render: link?.render,
  }
}
// Install a complete new directory only once all downloads and hashes pass.
// Never merge arbitrary server data into an existing working directory.
async function unused(path: string) {
  try {
    await lstat(path)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return
    throw e
  }
  throw new UsageError(
    'Destination already exists. Choose a fresh --out directory.',
  )
}
export async function checkout(
  dir: string,
  fill: (temp: string) => Promise<void>,
) {
  await unused(dir)
  await mkdir(dirname(dir), { recursive: true })
  const temp = await mkdtemp(join(dirname(dir), '.vos-pull-'))
  try {
    await fill(temp)
    await unused(dir)
    await rename(temp, dir)
  } catch (e) {
    await rm(temp, { force: true, recursive: true })
    throw e
  }
}
