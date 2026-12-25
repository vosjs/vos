/**
 * `vos folder` against a real in-process HTTP server — no mocks on the
 * wire (the login.test.ts pattern). The contract under test: --to and
 * --parent resolve slugs against the caller's own shelf, move tries the
 * vos route first and falls back to the asset route on its 404, and a
 * reference to a folder that is not on the shelf is a usage error that
 * names what IS there. describe sends the description and nothing else,
 * order sends the one place a video goes, and both settle a malformed ask
 * before any request.
 */
import { createServer } from 'node:http'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cmdFolder, describeAsk, orderAsk, recipeLine } from '../folder'
import { UsageError } from '../args'
import type { Server } from 'node:http'

let server: Server | undefined

interface Seen {
  method: string
  url: string
  body: Record<string, unknown> | null
}

const FOLDERS = {
  folders: [
    {
      id: 'f-parent',
      name: 'Official Candidates',
      slug: 'official-candidates',
      parentId: null,
    },
    { id: 'f-velour', name: 'Velour', slug: 'velour', parentId: 'f-parent' },
  ],
}

function serve(seen: Seen[]): Promise<string> {
  server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      seen.push({
        method: req.method ?? '',
        url: req.url ?? '',
        body: raw ? (JSON.parse(raw) as Record<string, unknown>) : null,
      })
      const send = (status: number, body: Record<string, unknown>) => {
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(body))
      }
      const url = req.url ?? ''
      if (url === '/api/folders' && req.method === 'GET')
        return send(200, FOLDERS)
      if (url === '/api/folders' && req.method === 'POST')
        return send(201, {
          folder: {
            id: 'f-new',
            name: 'New',
            slug: 'new',
            parentId: 'f-parent',
          },
        })
      // describe: the words land, the ones they replaced come back; a line
      // the platform refuses answers 400 in words.
      if (url === '/api/folders/f-velour' && req.method === 'PATCH') {
        const said = (JSON.parse(raw) as { description: string | null })
          .description
        return said?.includes('refuse me')
          ? send(400, { error: 'Say what the project is, and try again.' })
          : send(200, {
              folder: { id: 'f-velour', description: said },
              previous: { description: 'Soft sheets.' },
            })
      }
      // order: the folder's whole order comes back with the video placed;
      // a video in no folder answers 400 in words.
      if (/^\/api\/vos\/[^/]+\/position$/.test(url) && req.method === 'POST') {
        if (url.includes('loose-1'))
          return send(400, {
            error: 'Only a video in a project has a place in its order.',
          })
        const ask = JSON.parse(raw) as {
          to?: string
          before?: string
          after?: string
        }
        const rest = ['vos-2', 'vos-3']
        return send(200, {
          order:
            ask.to === 'top'
              ? ['vos-1', ...rest]
              : ask.to === 'bottom'
                ? [...rest, 'vos-1']
                : ask.before === 'vos-3' || ask.after === 'vos-2'
                  ? ['vos-2', 'vos-1', 'vos-3']
                  : rest,
        })
      }
      // The move fallback: vos ids answer 200, anything else 404s here
      // and must land on the asset route.
      if (url.startsWith('/api/vos/') && req.method === 'PATCH')
        return url.includes('vos-1')
          ? send(200, { id: 'vos-1' })
          : send(404, { error: 'Vos not found' })
      if (url.startsWith('/api/assets/') && req.method === 'PATCH')
        return url.includes('asset-1')
          ? send(200, { id: 'asset-1' })
          : send(404, { error: 'Asset not found' })
      // pull: the folder payload, a member's config, a take's doc
      if (url === '/api/folders/f-velour' && req.method === 'GET')
        return send(200, {
          folder: {
            id: 'f-velour',
            name: 'Velour',
            slug: 'velour',
            description: 'Soft sheets.',
          },
          subfolders: [],
          recipes: [
            {
              id: 'r1',
              filename: 'design.md',
              body: '---\napplies: programs\nseed: vos-1\n---\n# Velour\n\nSTATUS: signed off\n',
            },
          ],
          inheritedRecipes: [
            {
              id: 'r0',
              filename: 'taste.md',
              body: '# Taste\n',
              folderSlug: 'official-candidates',
              folderName: 'Official Candidates',
            },
          ],
          voses: [
            {
              id: 'vos-1',
              title: 'Velour One',
              slug: 'velour-one',
              currentVersionId: 'v1',
              hasDoc: false,
            },
            {
              id: 'vos-2',
              title: 'Demo take',
              slug: 'demo-take',
              currentVersionId: 'v2',
              hasDoc: true,
            },
            {
              id: 'vos-3',
              title: 'Film',
              slug: 'film',
              currentVersionId: 'v3',
              hasDoc: true,
            },
          ],
          assets: [
            {
              id: 'a1',
              filename: 'chair.glb',
              category: 'model',
              fileUrl: '/api/assets/a1/file',
            },
          ],
        })
      if (/^\/api\/vos\/vos-[123]\/config$/.test(url) && req.method === 'GET')
        return send(200, { config: { version: 2, duration: 10 } })
      if (url === '/api/vos/vos-2/versions/v2/doc' && req.method === 'GET')
        return send(200, { version: 1, segments: [] })
      if (url === '/api/vos/vos-3/versions/v3/doc')
        return send(200, {
          program: { config: { version: 2, duration: 7 } },
          still: 1,
        })
      send(404, { error: 'not found' })
    })
  })
  return new Promise((resolve) => {
    server?.listen(0, '127.0.0.1', () => {
      const addr = server?.address()
      resolve(
        typeof addr === 'object' && addr ? `http://127.0.0.1:${addr.port}` : '',
      )
    })
  })
}

afterEach(() => {
  server?.close()
  server = undefined
})

const KEY = ['--key', 'vos_sk_test', '--json']

describe('vos folder', () => {
  it('move resolves --to by slug, PATCHes the vos, and falls back to the asset route on 404', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const code = await cmdFolder([
      'move',
      'vos-1',
      'asset-1',
      '--to',
      'velour',
      '--origin',
      origin,
      ...KEY,
    ])
    expect(code).toBe(0)
    const patches = seen.filter((s) => s.method === 'PATCH')
    expect(patches.map((p) => p.url)).toEqual([
      '/api/vos/vos-1',
      '/api/vos/asset-1',
      '/api/assets/asset-1',
    ])
    for (const p of patches) expect(p.body).toEqual({ folderId: 'f-velour' })
  })

  it('move --to none unfiles (folderId null) and a dead id exits 1', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const code = await cmdFolder([
      'move',
      'nope-1',
      '--to',
      'none',
      '--origin',
      origin,
      ...KEY,
    ])
    expect(code).toBe(1)
    expect(seen.filter((s) => s.method === 'PATCH').length).toBe(2)
    expect(seen.at(-1)?.body).toEqual({ folderId: null })
  })

  it('create resolves --parent by slug into parentId', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const code = await cmdFolder([
      'create',
      'Velour',
      '--parent',
      'official-candidates',
      '--origin',
      origin,
      ...KEY,
    ])
    expect(code).toBe(0)
    const post = seen.find((s) => s.method === 'POST')
    expect(post?.body).toEqual({ name: 'Velour', parentId: 'f-parent' })
  })

  it('an unknown folder reference is a usage error naming the shelf', async () => {
    const origin = await serve([])
    const refused = await cmdFolder([
      'move',
      'vos-1',
      '--to',
      'no-such',
      '--origin',
      origin,
      ...KEY,
    ]).catch((e: unknown) => e)
    expect(refused).toBeInstanceOf(UsageError)
    expect((refused as Error).message).toBe(
      'no folder "no-such" on your shelf — have: official-candidates, velour',
    )
  })

  it('pull writes recipes (own + inherited), every member tracked, and doc.json for takes', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const out = mkdtempSync(join(tmpdir(), 'vos-pull-'))
    try {
      const code = await cmdFolder([
        'pull',
        'velour',
        '--media',
        '--out',
        out,
        '--origin',
        origin,
        ...KEY,
      ])
      expect(code).toBe(0)
      expect(readFileSync(join(out, 'recipes', 'design.md'), 'utf8')).toContain(
        'STATUS: signed off',
      )
      expect(
        existsSync(
          join(out, 'recipes', '_inherited', 'official-candidates', 'taste.md'),
        ),
      ).toBe(true)
      const one = join(out, 'members', 'velour-one')
      expect(
        JSON.parse(readFileSync(join(one, 'config.json'), 'utf8')),
      ).toEqual({
        version: 2,
        duration: 10,
      })
      const tracked = JSON.parse(readFileSync(join(one, 'vos.json'), 'utf8'))
      expect(tracked.vosId).toBe('vos-1')
      expect(tracked.versionId).toBe('v1')
      expect(existsSync(join(one, 'doc.json'))).toBe(false)
      expect(existsSync(join(out, 'members', 'demo-take', 'doc.json'))).toBe(
        true,
      )
      // A program's editable config must survive a mixed folder pull.
      expect(
        JSON.parse(
          readFileSync(join(out, 'members', 'film', 'config.json'), 'utf8'),
        ).duration,
      ).toBe(7)
      expect(
        JSON.parse(
          readFileSync(join(out, 'members', 'film', 'doc.json'), 'utf8'),
        ).program,
      ).toEqual({})
      expect(
        seen.filter((s) => s.url.endsWith('/doc')).map((s) => s.url),
      ).toEqual([
        '/api/vos/vos-2/versions/v2/doc',
        '/api/vos/vos-3/versions/v3/doc',
      ])
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })

  it('describe resolves the folder by slug and PATCHes its description alone', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const code = await cmdFolder([
      'describe',
      'velour',
      'Soft sheets,',
      'one a week.',
      '--origin',
      origin,
      ...KEY,
    ])
    expect(code).toBe(0)
    const patch = seen.find((s) => s.method === 'PATCH')
    expect(patch?.url).toBe('/api/folders/f-velour')
    expect(patch?.body).toEqual({ description: 'Soft sheets, one a week.' })
  })

  it('describe --clear sends null, and a refusal is an error in the platform’s words', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    expect(
      await cmdFolder([
        'describe',
        'f-velour',
        '--clear',
        '--origin',
        origin,
        ...KEY,
      ]),
    ).toBe(0)
    expect(seen.at(-1)?.body).toEqual({ description: null })
    await expect(
      cmdFolder([
        'describe',
        'velour',
        'refuse me',
        '--origin',
        origin,
        ...KEY,
      ]),
    ).rejects.toThrow(/Say what the project is/)
  })

  it('describe asks for a folder and words, or --clear, before any request', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const tail = ['--origin', origin, ...KEY]
    await expect(cmdFolder(['describe', ...tail])).rejects.toThrow(UsageError)
    await expect(cmdFolder(['describe', 'velour', ...tail])).rejects.toThrow(
      UsageError,
    )
    await expect(
      cmdFolder(['describe', 'velour', 'words', '--clear', ...tail]),
    ).rejects.toThrow(UsageError)
    await expect(
      cmdFolder(['describe', 'velour', 'x'.repeat(201), ...tail]),
    ).rejects.toThrow(/at most 200 characters \(this is 201\)/)
    expect(seen).toEqual([])
    expect(describeAsk(['velour', '  two\n lines '], false)).toEqual({
      ref: 'velour',
      description: 'two lines',
    })
  })

  it('order POSTs the one place a video goes, by id or watch URL', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const tail = ['--origin', origin, ...KEY]
    expect(await cmdFolder(['order', 'vos-1', '--top', ...tail])).toBe(0)
    expect(await cmdFolder(['order', 'vos-1', '--bottom', ...tail])).toBe(0)
    expect(
      await cmdFolder([
        'order',
        'https://vos.so/vos/vos-1',
        '--before',
        'https://vos.so/vos/vos-3',
        ...tail,
      ]),
    ).toBe(0)
    expect(
      await cmdFolder(['order', 'vos-1', '--after', 'vos-2', ...tail]),
    ).toBe(0)
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual(
      Array.from({ length: 4 }, () => 'POST /api/vos/vos-1/position'),
    )
    expect(seen.map((s) => s.body)).toEqual([
      { to: 'top' },
      { to: 'bottom' },
      { before: 'vos-3' },
      { after: 'vos-2' },
    ])
  })

  it('order surfaces a refusal in the platform’s words', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    await expect(
      cmdFolder(['order', 'loose-1', '--top', '--origin', origin, ...KEY]),
    ).rejects.toThrow(/Only a video in a project has a place/)
  })

  it('order asks for one video and ONE place, before any request', async () => {
    const seen: Seen[] = []
    const origin = await serve(seen)
    const tail = ['--origin', origin, ...KEY]
    for (const ask of [
      ['order'],
      ['order', 'vos-1'],
      ['order', 'vos-1', '--top', '--bottom'],
      ['order', 'vos-1', '--top', '--before', 'vos-2'],
      ['order', 'vos-1', 'vos-2', '--top'],
      ['order', 'vos-1', '--before', 'vos-1'],
    ]) {
      await expect(cmdFolder([...ask, ...tail])).rejects.toThrow(UsageError)
    }
    expect(seen).toEqual([])
    expect(orderAsk(['vos-1'], { after: 'https://vos.so/vos/vos-2' })).toEqual({
      vosId: 'vos-1',
      placement: { after: 'vos-2' },
      words: 'after vos-2',
    })
  })

  it('recipeLine prints the hints a recipe declares, and only those', () => {
    expect(
      recipeLine(
        'design.md',
        '---\napplies: programs\nseed: v9\n---\nSTATUS: draft\n',
      ),
    ).toBe('design.md  (applies to programs · starts from v9)')
    expect(recipeLine('taste.md', '# Taste\n')).toBe('taste.md')
  })
})
