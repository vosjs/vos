/**
 * `vos list` against a real in-process HTTP server: it reads the account's
 * own videos (never the public list), names each one's project, pages past
 * the API's ceiling only when asked, and turns a project's slug into the
 * id the API filters by.
 */
import { createServer } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  LIST_PAGE,
  cmdList,
  editedDay,
  isoOf,
  listLine,
  listPath,
  seenBy,
} from '../list'
import { UsageError } from '../args'
import type { ListedVos } from '../list'
import type { Server } from 'node:http'

let server: Server | undefined

const FOLDERS = [
  { id: 'f-rel', name: 'Releases', slug: 'releases', parentId: null },
  { id: 'f-doc', name: 'Docs', slug: 'docs', parentId: null },
]

/** A shelf of `n` videos, newest edit first, every third one filed. */
function shelf(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `v-${String(i).padStart(3, '0')}`,
    title: i === 0 ? 'Launch film' : `Clip ${i}`,
    visibility: i === 0 ? 'unlisted' : i === 1 ? 'public' : 'private',
    folderId: i % 3 === 0 ? 'f-rel' : null,
    source: 'studio',
    createdAt: '2026-10-01T07:00:00.000Z',
    updatedAt: `2026-11-${String(28 - (i % 28)).padStart(2, '0')}T07:00:00.000Z`,
    headOrigin: i === 0 ? 'agent' : 'studio',
    headClient: i === 0 ? 'claude-code vos-cli' : null,
    // What a stranger's list would never carry.
    renders: { count: 0, active: 0 },
  }))
}

function serve(
  seen: string[],
  rows: ReturnType<typeof shelf>,
  status = 200,
): Promise<string> {
  server = createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`)
    const url = new URL(req.url ?? '/', 'http://x')
    res.writeHead(status, { 'content-type': 'application/json' })
    if (status !== 200) {
      res.end(JSON.stringify({ error: 'A grant reads its own pushes by id' }))
    } else if (url.pathname === '/api/folders') {
      res.end(JSON.stringify({ folders: FOLDERS }))
    } else if (url.pathname === '/api/vos') {
      const folder = url.searchParams.get('folder')
      const q = url.searchParams.get('q')?.toLowerCase()
      const visibility = url.searchParams.get('visibility')
      const hit = rows.filter(
        (v) =>
          (folder === null ||
            (folder === 'none'
              ? v.folderId === null
              : v.folderId === folder)) &&
          (!q || v.title.toLowerCase().includes(q)) &&
          (!visibility ||
            (visibility === 'shared'
              ? v.visibility !== 'private'
              : v.visibility === visibility)),
      )
      const page = Number(url.searchParams.get('page') ?? 1)
      const limit = Number(url.searchParams.get('limit') ?? 20)
      res.end(
        JSON.stringify({
          voses: hit.slice((page - 1) * limit, page * limit),
          pagination: { page, limit, total: hit.length },
        }),
      )
    } else {
      res.end('{}')
    }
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

/** Run the verb and hand back what it printed. */
async function run(argv: string[]): Promise<{ code: number; out: string }> {
  let out = ''
  const spy = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation((chunk: unknown) => {
      out += String(chunk)
      return true
    })
  try {
    return { code: await cmdList(argv), out }
  } finally {
    spy.mockRestore()
  }
}

afterEach(() => {
  server?.close()
  server = undefined
})

const KEY = ['--key', 'vos_sk_test']

describe('the words of a row', () => {
  const folders = new Map(FOLDERS.map((f) => [f.id, f]))
  const row: ListedVos = {
    id: 'v-1',
    title: 'Launch film',
    visibility: 'unlisted',
    folderId: 'f-rel',
    source: 'studio',
    createdAt: '2026-10-01T07:00:00.000Z',
    updatedAt: new Date(2026, 10, 28, 12).toISOString(),
    headOrigin: 'agent',
    headClient: 'claude-code vos-cli',
  }
  // Local noon, so the day is the same on any machine's calendar.
  const now = new Date(2026, 11, 1, 12)

  it('says who sees a video the way the site does', () => {
    expect(seenBy('public')).toBe('public')
    expect(seenBy('unlisted')).toBe('by link')
    expect(seenBy('private')).toBe('private')
    expect(seenBy('something new')).toBe('private')
  })
  it('carries the id, the title, who sees it, the project and the last edit', () => {
    expect(listLine(row, folders, now)).toBe(
      '  v-1  "Launch film"  by link, releases, edited 28 Nov, last pushed by claude-code vos-cli',
    )
  })
  it('says unfiled, names an untitled video, and leaves a person’s edit unsigned', () => {
    expect(
      listLine(
        { ...row, title: '', folderId: null, headOrigin: 'studio' },
        folders,
        now,
      ),
    ).toBe('  v-1  "Untitled"  by link, unfiled, edited 28 Nov')
  })
  it('falls back to a project’s id when the shelf does not name it', () => {
    expect(listLine({ ...row, folderId: 'f-gone' }, folders, now)).toContain(
      'by link, f-gone,',
    )
  })
  it('dates an edit by the day, with the year when it is another one', () => {
    expect(editedDay(new Date(2026, 10, 28, 12).toISOString(), now)).toBe(
      '28 Nov',
    )
    expect(editedDay(new Date(2025, 2, 2, 12).toISOString(), now)).toBe(
      '2 Mar 2025',
    )
    expect(editedDay('soon', now)).toBe('soon')
  })
  it('reads a time as ISO, seconds or milliseconds', () => {
    expect(isoOf('2026-11-28T07:00:00.000Z')).toBe('2026-11-28T07:00:00.000Z')
    expect(isoOf(1795849200)).toBe('2026-11-28T07:00:00.000Z')
    expect(isoOf(1795849200000)).toBe('2026-11-28T07:00:00.000Z')
    expect(isoOf(null)).toBeNull()
    expect(isoOf('soon')).toBeNull()
  })
})

describe('the ask', () => {
  it('is always the account’s own list', () => {
    const path = listPath({ sort: 'updated', limit: 50 }, 1, 50)
    expect(path).toBe('/api/vos?owner=me&sort=updated&page=1&limit=50')
  })
  it('carries the filters it was given', () => {
    const p = new URL(
      listPath(
        {
          sort: 'title',
          limit: 50,
          folder: 'f-rel',
          q: 'launch film',
          visibility: 'shared',
        },
        2,
        50,
      ),
      'http://x',
    ).searchParams
    expect(p.get('owner')).toBe('me')
    expect(p.get('folder')).toBe('f-rel')
    expect(p.get('q')).toBe('launch film')
    expect(p.get('visibility')).toBe('shared')
    expect(p.get('page')).toBe('2')
  })
})

describe('vos list', () => {
  it('prints one line a video, with its project by slug', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(4))
    const { code, out } = await run(['--origin', origin, ...KEY])
    expect(code).toBe(0)
    expect(seen).toEqual([
      'GET /api/folders',
      `GET /api/vos?owner=me&sort=updated&page=1&limit=${LIST_PAGE}`,
    ])
    expect(out).toContain('4 videos (newest edit first)')
    expect(out).toContain('v-000  "Launch film"  by link, releases, edited')
    expect(out).toContain('last pushed by claude-code vos-cli')
    expect(out).toContain('v-001  "Clip 1"  public, unfiled')
    expect(out).toContain('vos delete <id>')
  })

  it('reads one page by default and says how many more there are', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(120))
    const { out } = await run(['--origin', origin, ...KEY])
    expect(seen.filter((s) => s.includes('/api/vos'))).toHaveLength(1)
    expect(out).toContain('50 of 120 videos')
    expect(out).toContain('70 more: --all reads every one')
  })

  it('reads every page with --all', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(120))
    const { out } = await run(['--origin', origin, ...KEY, '--all', '--json'])
    expect(seen.filter((s) => s.includes('/api/vos'))).toHaveLength(3)
    const body = JSON.parse(out) as {
      count: number
      total: number
      videos: Record<string, unknown>[]
    }
    expect(body.count).toBe(120)
    expect(body.total).toBe(120)
    expect(new Set(body.videos.map((v) => v.id)).size).toBe(120)
    expect(body.videos[0]).toMatchObject({
      id: 'v-000',
      title: 'Launch film',
      visibility: 'unlisted',
      folder: 'releases',
      folderId: 'f-rel',
      url: `${origin}/vos/v-000`,
      studio: `${origin}/studio?vos=v-000`,
      headOrigin: 'agent',
    })
    // Only the facts the verb names: nothing else the API sent rides along.
    expect(body.videos[0]).not.toHaveProperty('renders')
  })

  it('stops at --limit, mid-page', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(120))
    const { out } = await run([
      '--origin',
      origin,
      ...KEY,
      '--limit',
      '60',
      '--json',
    ])
    const body = JSON.parse(out) as { count: number; total: number }
    expect(body.count).toBe(60)
    expect(body.total).toBe(120)
    expect(seen.filter((s) => s.includes('/api/vos'))).toHaveLength(2)
  })

  it('takes a project by slug and asks by its id; none is the unfiled shelf', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(9))
    const filed = await run([
      '--origin',
      origin,
      ...KEY,
      '--folder',
      'releases',
    ])
    expect(seen.at(-1)).toContain('folder=f-rel')
    expect(filed.out).toContain('3 videos in releases')
    const loose = await run(['--origin', origin, ...KEY, '--folder', 'none'])
    expect(seen.at(-1)).toContain('folder=none')
    expect(loose.out).toContain('6 videos filed in no project')
  })

  it('refuses a project the shelf does not have, naming what it has', async () => {
    const origin = await serve([], shelf(3))
    await expect(
      cmdList(['--origin', origin, ...KEY, '--folder', 'nope']),
    ).rejects.toThrow(/no folder "nope".*releases, docs/)
  })

  it('searches by title and filters by who sees it', async () => {
    const seen: string[] = []
    const origin = await serve(seen, shelf(9))
    const found = await run(['--origin', origin, ...KEY, '--q', 'launch'])
    expect(found.out).toContain('1 video matching "launch"')
    const shared = await run([
      '--origin',
      origin,
      ...KEY,
      '--visibility',
      'shared',
    ])
    expect(shared.out).toContain('2 videos shared')
    const none = await run(['--origin', origin, ...KEY, '--q', 'zzz'])
    expect(none.out).toContain('no videos matching "zzz"')
  })

  it('says so when the account holds nothing', async () => {
    const origin = await serve([], [])
    const { out } = await run(['--origin', origin, ...KEY])
    expect(out).toContain('no videos on this account yet')
  })

  it('refuses a flag value it does not know, and a stray word', async () => {
    const origin = await serve([], shelf(1))
    await expect(
      cmdList(['--origin', origin, ...KEY, '--visibility', 'secret']),
    ).rejects.toThrow(UsageError)
    await expect(
      cmdList(['--origin', origin, ...KEY, '--sort', 'views']),
    ).rejects.toThrow(UsageError)
    await expect(
      cmdList(['--origin', origin, ...KEY, '--limit', '0']),
    ).rejects.toThrow(UsageError)
    await expect(
      cmdList(['v-000', '--origin', origin, ...KEY]),
    ).rejects.toThrow(/vos fetch <id>/)
  })

  it('reports a refusal in the API’s own words', async () => {
    const origin = await serve([], shelf(1), 403)
    await expect(cmdList(['--origin', origin, ...KEY])).rejects.toThrow(
      /A grant reads its own pushes by id/,
    )
  })
})
