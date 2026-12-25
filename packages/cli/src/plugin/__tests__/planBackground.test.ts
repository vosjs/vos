import { existsSync } from 'node:fs'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFlagUse, unusedFlags } from '../../flagUse'
import { planTake } from '../plan'
import { run, verbHelp } from '../run'
import { ensureTakeDir, readJson, writeJson } from '../take'
import type { ProjectDoc } from '@vosjs/studio-core'

// `vos plan` through the dispatcher: a plan that is refused leaves the
// document that was there, and --background is read on a take that has one.

const LIBRARY = [
  {
    slug: 'first-light',
    title: 'First Light',
    duration: 12,
    ground: '#0f0f12',
    tone: 'dark',
    urls: {
      '1080p': 'https://assets.example/backdrops/first-light/1080p.webm',
    },
  },
  {
    slug: 'linen-sky',
    title: 'Linen Sky',
    duration: 12,
    ground: '#cfdcea',
    tone: 'light',
    urls: {
      '1080p': 'https://assets.example/backdrops/linen-sky/1080p.webm',
      poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
    },
  },
]

/** A take whose doc.json a maker has worked on. */
async function cutTake(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'vos-plan-bg-'))
  const paths = await ensureTakeDir(dir)
  const events: Record<string, unknown>[] = []
  for (let t = 0; t <= 2000; t += 50)
    events.push({ t, x: 200 + t / 10, y: 200, type: 'move' })
  const rect = { x: 380, y: 180, w: 120, h: 40 }
  events.push({ t: 2100, x: 400, y: 200, type: 'down', button: 0, rect })
  events.push({ t: 2200, x: 400, y: 200, type: 'up', button: 0, rect })
  for (let t = 2300; t <= 6000; t += 50)
    events.push({ t, x: 400 + (t - 2300) / 8, y: 300, type: 'move' })
  await writeJson(paths.cursor, events)
  await writeJson(paths.meta, {
    dpr: 1,
    zoom: 1,
    t0: 0,
    durationMs: 6000,
    width: 1280,
    height: 720,
    fps: 30,
    captureWidth: 1280,
    captureHeight: 720,
    captureSurface: 'tab',
    producer: 'cli',
  })
  const { doc } = await planTake(dir, {
    backdrop: {
      key: 'https://assets.example/backdrops/first-light/1080p.webm',
      duration: 12,
      ground: '#0f0f12',
    },
  })
  doc.zoom = [{ ...doc.zoom[0], source: 'manual', level: 3 }]
  await writeJson(paths.doc, doc, true)
  return dir
}

let stderr: string[]

beforeEach(() => {
  resetFlagUse()
  stderr = []
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    stderr.push(String(chunk))
    return true
  })
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
  // The library answers; nothing else on the network does.
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        String(url).endsWith('/api/backdrops')
          ? { ok: true, status: 200, json: () => ({ backdrops: LIBRARY }) }
          : { ok: false, status: 404, json: () => ({}), text: () => '' },
      ),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('vos plan --fresh never discards before it can refuse', () => {
  it('a backdrop the library does not hold: exit 2, and doc.json is byte for byte what it was', async () => {
    const dir = await cutTake()
    const bytes = await readFile(join(dir, 'doc.json'), 'utf8')
    const code = await run([
      'plan',
      dir,
      '--fresh',
      '--background',
      'bogus-slug',
    ])
    expect(code).toBe(2)
    expect(stderr.join('')).toMatch(
      /usage error: --background "bogus-slug" is not a backdrop in the library/,
    )
    expect(stderr.join('')).not.toMatch(/--fresh/)
    expect(await readFile(join(dir, 'doc.json'), 'utf8')).toBe(bytes)
    // --fresh keeps no copy of its own: the document was simply never touched.
    expect(existsSync(join(dir, 'doc.prev.json'))).toBe(false)
  })

  it('a --reuse with nothing to reuse, a bad --zooms and a bad --still leave it too', async () => {
    const dir = await cutTake()
    const bytes = await readFile(join(dir, 'doc.json'), 'utf8')
    for (const flags of [
      ['--reuse'],
      ['--zooms', 'per-scene'],
      ['--still', 'soon'],
    ]) {
      const code = await run([
        'plan',
        dir,
        '--fresh',
        '--background',
        'none',
        ...flags,
      ])
      expect(code).toBe(2)
      expect(await readFile(join(dir, 'doc.json'), 'utf8')).toBe(bytes)
    }
  })

  it('a --fresh that goes through replaces the document, and says so after it is written', async () => {
    const dir = await cutTake()
    const code = await run([
      'plan',
      dir,
      '--fresh',
      '--background',
      'none',
      '--end-card',
      'none',
    ])
    expect(code).toBe(0)
    expect(stderr.join('')).toMatch(
      /note: --fresh replaced the existing doc\.json with a new plan/,
    )
    const doc = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(doc.zoom.every((z) => z.source !== 'manual')).toBe(true)
    // none keeps the colour the take was on.
    expect(doc.frame.backgroundMedia).toBeNull()
    expect(doc.frame.background).toBe('#0f0f12')
  })
})

describe('vos plan --background on a take that has a doc.json', () => {
  it('is read: the frame takes the backdrop by slug or title in any case, and the cut is kept', async () => {
    const dir = await cutTake()
    const before = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    const code = await run(['plan', dir, '--background', 'Linen Sky'])
    expect(code).toBe(0)
    // The flag was something this verb read (cli.ts fails a run that ignored one).
    expect(unusedFlags()).toEqual([])
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.frame.background).toBe('#cfdcea')
    expect(after.frame.backgroundMedia).toMatchObject({
      kind: 'video',
      key: 'https://assets.example/backdrops/linen-sky/1080p.webm',
      duration: 12,
      poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
    })
    expect(after.zoom.find((z) => z.source === 'manual')).toEqual(
      before.zoom.find((z) => z.source === 'manual'),
    )
    expect(after.segments).toEqual(before.segments)
  })

  it('a wrong name is refused before anything is written', async () => {
    const dir = await cutTake()
    const bytes = await readFile(join(dir, 'doc.json'), 'utf8')
    expect(await run(['plan', dir, '--background', 'linen-skyy'])).toBe(2)
    expect(stderr.join('')).toMatch(/Nearest: linen-sky\./)
    expect(await readFile(join(dir, 'doc.json'), 'utf8')).toBe(bytes)
  })

  it('with no --background the library is not read and the frame stays', async () => {
    const dir = await cutTake()
    const before = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(await run(['plan', dir])).toBe(0)
    const asked = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).endsWith('/api/backdrops'))
    expect(asked).toEqual([])
    const after = await readJson<ProjectDoc>(join(dir, 'doc.json'))
    expect(after.frame).toEqual(before.frame)
  })
})

describe('--background is said one way in every verb that takes it', () => {
  it('each verb help carries the same paragraph, naming vos backdrops and what none does', () => {
    for (const verb of [
      'create',
      'record',
      'plan',
      'render',
      'frames',
      'deliver',
      'ingest',
    ]) {
      const help = verbHelp(verb)
      expect(help, verb).toContain('--background <name|url|none>')
      expect(help, verb).toMatch(
        /a backdrop from vos backdrops by its slug or\s+title \(any case\), a URL or a file/,
      )
      expect(help, verb).toMatch(
        /none: the loop is removed and the frame keeps its own colour/,
      )
      expect(help, verb).toContain('vos backdrops <name> --apply <take>')
      expect(help, verb).not.toMatch(/--background <(slug\|url|url\|slug)/)
    }
  })

  it('vos backdrops has help of its own, under either spelling', async () => {
    const help = verbHelp('backdrops')
    expect(help).toContain('vos backdrops [--tone dark|mid|light]')
    expect(help).toContain('vos backdrops <name|url|none> [--apply <take>]')
    const stdout = vi.mocked(process.stdout.write)
    for (const verb of ['backdrops', 'backdrop']) {
      stdout.mockClear()
      expect(await run([verb, '--help']), verb).toBe(0)
      expect(stdout.mock.calls.map((c) => String(c[0])).join(''), verb).toBe(
        help,
      )
    }
  })
})
