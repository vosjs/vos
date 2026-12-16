import { randomUUID } from 'node:crypto'
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cmdMusic } from '../musicCmd'
import { canonical, sha } from '../musicApi'
import { readLink, stateName, writeLink, locked } from '../musicFiles'
import { sourceHunk } from '../musicWorkspace'
import type { Snapshot } from '../musicApi'

const piece = randomUUID(),
  version = randomUUID()
const source = '\uFEFF// 🎶\r\nthrow new Error("inert")\r\n'
const origin = 'https://music.example.test'
const key = 'vos_sk_fixture_secret'
const client = 'codex (test)'
const snapshot: Snapshot = { format: 1, title: 'Track', source }
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status })
function header(s: Snapshot = snapshot) {
  const sourceSha256 = sha(s.source)
  return {
    id: version,
    versionNumber: 1,
    parentVersionId: null,
    title: s.title,
    sourceSha256,
    snapshotHash: sha(canonical(s)),
    inputHash: sha(canonical({ format: 1, sourceSha256, render: s.render })),
    ready: false,
    client,
    origin: 'agent',
    createdAt: 1,
    fields: ['title', 'source'],
  }
}
const response = (s: Snapshot = snapshot) => ({
  pieceId: piece,
  versionId: version,
  head: header(s),
})
const fixture = () => ({ version: header(), snapshot, files: [] })
const project = {
  format: 1 as const,
  pieceId: piece,
  versionId: version,
  origin,
  accountId: 'me',
  title: 'Track',
}
let dir: string
let account: string
let principal: string
let out: string
const endpoint =
  vi.fn<(path: string, init: RequestInit) => Response | Promise<Response>>()
const call = (...args: string[]) => cmdMusic([...args, '--json'])
const save = () => call('push', dir, '--title', 'Track')
const checkout = (...args: string[]) =>
  call(
    'pull',
    piece,
    '--version',
    version,
    '--out',
    join(dir, 'download'),
    ...args,
  )
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vos-music-test-'))
  await writeFile(join(dir, 'piece.js'), source)
  account = 'me'
  principal = 'first'
  out = ''
  vi.stubEnv('VOS_ORIGIN', origin)
  vi.stubEnv('VOS_API_KEY', key)
  vi.stubEnv('VOS_MODEL', '')
  vi.stubEnv('VOS_CLIENT', client)
  vi.stubEnv('COPILOT_MODEL', '')
  vi.spyOn(process.stdout, 'write').mockImplementation((data) => {
    out += data
    return true
  })
  endpoint.mockReset()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      expect(new URL(url).origin).toBe(origin)
      expect(new Headers(init.headers).get('authorization')).toBe(
        'Bearer ' + key,
      )
      const path = url.slice(origin.length)
      if (path === '/api/user/whoami')
        return json({
          user: { id: account },
          key: { id: principal, scopes: ['content'] },
        })
      return endpoint(path, init)
    }),
  )
})
afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  await rm(dir, { recursive: true, force: true })
})

describe('vos music push', () => {
  it('only reads declared inputs, preserves exact source, stores no credential and checks the linked base', async () => {
    await writeFile(join(dir, '.env'), 'do not send')
    await writeFile(join(dir, 'brief.json'), '{"cues":{"stop":1}}')
    endpoint.mockImplementation((path, init) => {
      expect(init.method).toBe('POST')
      const data = JSON.parse(String(init.body))
      expect(data.snapshot).toEqual({
        ...snapshot,
        brief: { cues: { stop: 1 } },
      })
      expect(data.client).toBe(client)
      expect(String(init.body)).not.toContain('do not send')
      if (path.endsWith('/versions')) expect(data.baseVersionId).toBe(version)
      return json(response(data.snapshot), 201)
    })
    await save()
    expect(await readLink(dir)).toEqual(project)
    expect(await readFile(join(dir, stateName), 'utf8')).not.toContain(key)
    expect(out).not.toContain(key)
    await save()
    expect(endpoint.mock.calls.map((c) => c[0])).toEqual([
      '/api/music/pieces',
      '/api/music/pieces/' + piece + '/versions',
    ])
  })
  it('replays a lost response using the original client and intent, never a second create', async () => {
    endpoint
      .mockRejectedValueOnce(new Error('socket closed'))
      .mockReturnValueOnce(json(response(), 201))
    await expect(save()).rejects.toThrow()
    const intent = (await readLink(dir))!.pending!
    expect(intent.token).toBeTruthy()
    principal = 'different'
    await expect(save()).rejects.toThrow(/original credential/)
    principal = 'first'
    await expect(call('push', dir, '--title', 'changed')).rejects.toThrow(
      /original files/,
    )
    vi.stubEnv('VOS_CLIENT', 'other')
    await save()
    expect(endpoint).toHaveBeenCalledTimes(2)
    for (const [, init] of endpoint.mock.calls) {
      expect(new Headers(init.headers).get('idempotency-key')).toBe(
        intent.token,
      )
      expect(JSON.parse(String(init.body)).client).toBe(client)
    }
    expect((await readLink(dir))?.pending).toBeUndefined()
  })
  it('does not advance a link or rebase after a conflict and reports protected fields', async () => {
    await writeLink(dir, project)
    endpoint.mockReturnValueOnce(
      json({ error: 'stale_base', head: { id: randomUUID() } }, 409),
    )
    await expect(save()).rejects.toThrow(/stale_base/)
    expect(await readLink(dir)).toEqual(project)
    endpoint.mockReturnValueOnce(
      json({ error: 'protected_conflict', protected: ['brief'] }, 409),
    )
    await expect(save()).rejects.toThrow(/brief/)
    expect(JSON.parse(out.trim().split('\n').at(-1)!)).toMatchObject({
      event: 'error',
      code: 'protected_conflict',
      protected: ['brief'],
    })
    expect(await readLink(dir)).toEqual(project)
    expect(endpoint).toHaveBeenCalledTimes(2)
  })
  it('catches mistaken flags, local-only previews and missing inputs before sending anything', async () => {
    await call('push', dir, '--dry-run')
    expect(JSON.parse(out).dryRun).toBe(true)
    await expect(call('push', dir, '--dryrun')).rejects.toThrow(/Unsupported/)
    await expect(call('push', dir, '--base', version)).rejects.toThrow(/linked/)
    await expect(call('push', dir, '--override', 'source')).rejects.toThrow(
      /--base/,
    )
    await expect(
      call('push', dir, '--id', piece, '--base', version, '--override', '*'),
    ).rejects.toThrow(/override/)
    await expect(call('push', dir, '--publish')).rejects.toThrow(/Unsupported/)
    expect(await readdir(dir)).toEqual(['piece.js'])
    expect(fetch).not.toHaveBeenCalled()
  })
  it('rejects symlinks, invalid UTF-8, oversized files and invalid briefs', async () => {
    const path = join(dir, 'piece.js')
    await writeFile(path, Buffer.from([0xc0]))
    await expect(save()).rejects.toThrow(/UTF-8/)
    await writeFile(path, Buffer.alloc(1024 * 1024 + 1))
    await expect(save()).rejects.toThrow(/too large/)
    await writeFile(path, source)
    await writeFile(join(dir, 'brief.json'), '[]')
    await expect(save()).rejects.toThrow(/JSON object/)
    await rm(path)
    await symlink(join(dir, 'brief.json'), path)
    await expect(save()).rejects.toThrow(/regular file/)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('refuses a concurrent push and a malformed link without treating either as a new project', async () => {
    await locked(dir, async () => {
      await expect(save()).rejects.toThrow(/holds/)
    })
    await writeFile(join(dir, stateName), '{}')
    await expect(save()).rejects.toThrow(/Invalid/)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('bounds origin and account and refuses a grant', async () => {
    await writeLink(dir, project)
    await expect(
      call('push', dir, '--origin', 'https://another.example'),
    ).rejects.toThrow(/origin/)
    await expect(call('push', dir, '--key', 'vos_rg_example')).rejects.toThrow(
      /grant/,
    )
    expect(fetch).not.toHaveBeenCalled()
    account = 'other'
    await expect(save()).rejects.toThrow(/another account/)
    expect(endpoint).not.toHaveBeenCalled()
  })
  it('refuses provenance from a different source before even creating a checkpoint', async () => {
    const mix = join(dir, 'mix.wav')
    await writeFile(
      mix + '.provenance.json',
      JSON.stringify({
        engine: { name: '@vosjs/music' },
        code: { sha256: sha('wrong') },
      }),
    )
    await expect(call('push', dir, '--mix', mix)).rejects.toThrow(/matching/)
    expect(fetch).not.toHaveBeenCalled()
  })
})
describe('private reads', () => {
  it('checks hashes before install and refuses an existing destination', async () => {
    endpoint.mockReturnValueOnce(
      json({ ...fixture(), snapshot: { ...snapshot, source: 'other' } }),
    )
    await expect(checkout()).rejects.toThrow(/integrity/)
    expect(await readdir(dir)).toEqual(['piece.js'])
    endpoint
      .mockReturnValueOnce(json(fixture()))
      .mockReturnValueOnce(json(fixture()))
    await checkout()
    expect(await readFile(join(dir, 'download', 'piece.js'), 'utf8')).toBe(
      source,
    )
    await expect(checkout()).rejects.toThrow(/already exists/)
  })
  it('never trusts server filenames and removes partial pulls on checksum failure', async () => {
    const doc = {
      version: { ...header(), ready: true },
      snapshot,
      files: [
        { name: 'mix.wav', kind: 'mix', sha256: sha('1234'), bytes: 4 },
        {
          name: 'provenance.json',
          kind: 'provenance',
          sha256: sha('{}'),
          bytes: 2,
        },
      ],
    }
    endpoint.mockReturnValueOnce(
      json({
        ...doc,
        files: [
          ...doc.files,
          { ...doc.files[0], kind: 'stem', name: 'stems/../../piece.js' },
        ],
      }),
    )
    await expect(checkout('--media')).rejects.toThrow(/manifest/)
    endpoint
      .mockReturnValueOnce(json(doc))
      .mockReturnValueOnce(new Response('4321'))
    await expect(checkout('--media')).rejects.toThrow(/checksum/)
    expect(await readdir(dir)).toEqual(['piece.js'])
    expect(await readFile(join(dir, 'piece.js'), 'utf8')).toBe(source)
  })
  it('prevents looping history pages and invalid paths', async () => {
    await expect(call('versions', '../any')).rejects.toThrow(/UUID/)
    endpoint
      .mockReturnValueOnce(json({ versions: [header()], nextBefore: 1 }))
      .mockReturnValueOnce(json({ versions: [header()], nextBefore: 1 }))
    await expect(call('versions', piece, '--all')).rejects.toThrow(/order/)
  })
  it('reports a precise line ending or final newline change', () => {
    expect(sourceHunk('a\nb\r\nc\n', 'a\nb\nc\n')).toEqual({
      line: 2,
      removed: ['b\r\n'],
      added: ['b\n'],
    })
    expect(sourceHunk('a\n', 'a')).toEqual({
      line: 1,
      removed: ['a\n'],
      added: ['a'],
    })
    expect(sourceHunk('a', 'a')).toBe(null)
  })
})
describe('recovery and pagination', () => {
  it('recovers a saved checkpoint without uploading a second mix when the seal response is lost', async () => {
    const path = join(dir, 'piece.wav')
    const audio = Buffer.from('RIFF1234WAVEfixture')
    const raw = JSON.stringify({
      engine: { name: '@vosjs/music', version: '0.2.0' },
      sounds: { set: null, version: 'v1' },
      code: { sha256: sha(source) },
      browser: 'fixture',
      seed: 2,
      sampleRate: 44100,
      seconds: 1,
      files: [],
      licenses: [],
      credits: [],
      packs: [],
      master: {},
    })
    await writeFile(path, audio)
    await writeFile(path + '.provenance.json', raw)
    const run = () => call('push', dir, '--title', 'Track', '--mix', path)
    const bundleId = randomUUID()
    let creates = 0,
      uploads = 0,
      ready = false
    const s = {
      ...snapshot,
      render: { seconds: 1, seed: 2, sampleRate: 44100, engine: '0.2.0' },
    }
    const files = [
      { name: 'mix.wav', kind: 'mix', sha256: sha(audio), bytes: audio.length },
      {
        name: 'provenance.json',
        kind: 'provenance',
        sha256: sha(raw),
        bytes: Buffer.byteLength(raw),
      },
    ]
    endpoint.mockImplementation((url, init) => {
      if (url === '/api/music/pieces') {
        creates++
        return json(response(s), 201)
      }
      if (url.endsWith('/versions/' + version))
        return json({
          version: { ...header(s), ready },
          snapshot: s,
          files: ready ? files : [],
        })
      if (url.endsWith('/versions'))
        return json({
          ...response(s),
          head: { ...header(s), ready },
          unchanged: true,
        })
      if (url.endsWith('/bundles'))
        return json(
          { bundleId, missing: files.map((f) => f.name), sealed: false },
          201,
        )
      if (url === '/api/assets/uploads') {
        uploads++
        return json({
          asset: { id: 'held', kind: 'audio', size: audio.length },
        })
      }
      if (url.includes('/files/') && init.method === 'PUT')
        return new Response(null, { status: 204 })
      if (url.endsWith('/seal')) {
        expect(new Headers(init.headers).get('idempotency-key')).toBe(
          'seal:' + bundleId,
        )
        ready = true
        throw new Error('connection lost')
      }
      throw new Error('Unexpected route ' + url)
    })
    await expect(run()).rejects.toThrow(/Saved source/)
    expect((await readLink(dir))?.versionId).toBe(version)
    expect(out).toContain('source_saved')
    await run()
    expect(creates).toBe(1)
    expect(uploads).toBe(1)
    expect(JSON.parse(out.trim().split('\n').at(-1)!)).toMatchObject({
      ready: true,
      unchanged: true,
    })
  })
  it('reuses metadata and replays the exact intent for an explicit update from a new directory', async () => {
    const before = { ...snapshot, description: 'keep this' }
    const subsequent = () => call('push', dir, '--id', piece, '--base', version)
    endpoint
      .mockReturnValueOnce(
        json({ version: header(before), snapshot: before, files: [] }),
      )
      .mockRejectedValueOnce(new Error('offline'))
      .mockReturnValueOnce(json(response(before)))
    await expect(subsequent()).rejects.toThrow()
    await subsequent()
    const writes = endpoint.mock.calls.filter(
      ([, req]) => req.method === 'POST',
    )
    expect(writes.length).toBe(2)
    expect(writes[0][1]).toEqual(writes[1][1])
    expect(JSON.parse(String(writes[0][1].body)).snapshot).toEqual(before)
  })
  it('keeps the same base through opaque change cursors and compares an exact revision', async () => {
    const old = randomUUID()
    await writeLink(dir, { ...project, versionId: old })
    const before = { ...snapshot, source: 'older' }
    const cursor = 'server:cursor/?'
    const changes = {
      head: { id: version },
      protected: ['source'],
      changes: [{ fields: ['source'] }],
      nextCursor: cursor,
    }
    endpoint
      .mockReturnValueOnce(json(response()))
      .mockReturnValueOnce(json(fixture()))
      .mockReturnValueOnce(
        json({
          version: { ...header(before), id: old },
          snapshot: before,
          files: [],
        }),
      )
      .mockReturnValueOnce(json(changes))
      .mockReturnValueOnce(json({ ...changes, nextCursor: null }))
    await call('diff', dir)
    const last = new URL(origin + endpoint.mock.calls.at(-1)![0])
    expect(last.searchParams.get('since')).toBe(old)
    expect(last.searchParams.get('cursor')).toBe(cursor)
    const result = JSON.parse(out)
    expect(result.changes).toHaveLength(2)
    expect(result.protected).toEqual(['source'])
    expect(result.source.added.join('')).toBe(source)
  })
  it('does not leave a failed create linked when maker access is disabled', async () => {
    endpoint.mockReturnValueOnce(json({ error: 'not_found' }, 404))
    await expect(save()).rejects.toThrow(/unavailable for this account/)
    expect(await readLink(dir)).toBeUndefined()
  })
})
