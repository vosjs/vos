/**
 * `--strict` stops a take at the first step that is skipped: a selector
 * that never appeared, an expect that never held. The steps after it do not
 * run, the footage up to it is kept, and the command leaves by the strict
 * exit. Without it the take goes on, and a rehearsal always runs every step
 * so one pass lists every miss. Over a REAL Playwright browser on a fixture
 * page served in-process. Skipped, and said, where no browser launches.
 */
import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { recordTake } from '@vosjs/render-core/record'
import type { ActionsFile, FrameSink } from '@vosjs/render-core/record'
import type { Browser } from 'playwright'
import type { Server } from 'node:http'
import { closeBrowser } from './closeBrowser'
import { run, stoppedBySkip } from '../run'
import { browserMissing } from './browserMissing'

// Each button tells the server it was pressed, so a step that ran is
// counted by the page's own request, not by what the recorder says.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Strict</title>
<style>body{margin:0;font:16px system-ui}button{margin:24px;padding:12px 18px}</style>
</head><body>
<button id="a" onclick="fetch('/pressed/a')">First</button>
<button id="b" onclick="fetch('/pressed/b').then(function(){ var d = document.createElement('p'); d.id = 'done'; d.textContent = 'Done'; document.body.appendChild(d) })">Second</button>
</body></html>`

let server: Server | undefined
let base = ''
let browser: Browser | null = null
let skipReason = ''
let pressed: string[] = []

beforeAll(async () => {
  server = createServer((req, res) => {
    const hit = /^\/pressed\/(\w+)$/.exec(req.url ?? '')
    if (hit) {
      pressed.push(hit[1])
      res.writeHead(204)
      res.end()
      return
    }
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(PAGE)
  })
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()))
  const addr = server.address()
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`
  try {
    const { launchBrowser } = await import('../../browser')
    browser = await launchBrowser()
  } catch (e) {
    skipReason = browserMissing(e)
  }
}, 60_000)

afterAll(async () => {
  await closeBrowser(browser)
  server?.close()
}, 30_000)

beforeEach(() => {
  pressed = []
})

function noBrowser(): boolean {
  if (browser) return false
  console.warn(`skipped: no browser (${skipReason})`)
  return true
}

const sink: FrameSink = { frame: () => {} }
const viewport = { width: 640, height: 360 }

/** A press, a miss, then two steps written for the page the miss would have left. */
const MISSING: ActionsFile = {
  viewport,
  steps: [
    { id: 'first', do: 'click', selector: '#a' },
    { id: 'gone', do: 'click', selector: '#missing' },
    { id: 'second', do: 'click', selector: '#b' },
    { id: 'check', do: 'expect', selector: '#done', timeout: 3 },
  ],
}

/**
 * The same script with a miss that costs a fifth of a second: an expect
 * that never held is a skipped step too, and a take stops on either alike.
 */
const SKIPPED: ActionsFile = {
  viewport,
  steps: [
    { id: 'first', do: 'click', selector: '#a' },
    { id: 'gone', do: 'expect', selector: '#missing', timeout: 0.2 },
    { id: 'second', do: 'click', selector: '#b' },
    { id: 'check', do: 'expect', selector: '#done', timeout: 3 },
  ],
}

describe('a strict take stops at the first step that is skipped', () => {
  it('a selector that never appeared ends the take, and the steps after it do not run', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      MISSING,
      sink,
      () => {},
      {
        env: {},
        stopOnSkip: true,
      },
    )
    expect(result.stopped).toEqual({
      step: 1,
      id: 'gone',
      reason:
        "#1 gone click: '#missing' never appeared, so the take stopped there and the 2 steps after it did not run",
      cause: 'skip',
      notRun: 2,
    })
    expect(stoppedBySkip(result)).toBe(true)
    // One skip, the one that ended it; nothing after it was tried.
    expect(result.skipped.map((s) => s.step)).toEqual([1])
    expect(result.meta.steps?.map((s) => s.step)).toEqual([0, 1])
    expect(result.meta.steps?.[1]).toMatchObject({ id: 'gone', skipped: true })
    // The page says so too: the second button was never pressed.
    expect(pressed).toEqual(['a'])
  }, 90_000)

  it('without it a skip is a skip and the take goes on', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      SKIPPED,
      sink,
      () => {},
      {
        env: {},
      },
    )
    expect(result.stopped).toBeNull()
    expect(result.skipped.map((s) => s.step)).toEqual([1])
    expect(result.meta.steps?.map((s) => s.step)).toEqual([0, 1, 2, 3])
    expect(pressed).toEqual(['a', 'b'])
  }, 90_000)

  it('an expect that never held ends the take the same way', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { id: 'first', do: 'click', selector: '#a' },
          { id: 'check', do: 'expect', selector: '#done', timeout: 0.2 },
          { id: 'second', do: 'click', selector: '#b' },
        ],
      },
      sink,
      () => {},
      { env: {}, stopOnSkip: true },
    )
    expect(result.stopped?.step).toBe(1)
    expect(result.stopped?.cause).toBe('skip')
    expect(result.stopped?.notRun).toBe(1)
    // The expect's own words, then what it cost.
    expect(result.stopped?.reason).toMatch(
      /^#1 check expect: .+, so the take stopped there and the step after it did not run$/,
    )
    expect(result.stopped?.reason).toContain(result.skipped[0].reason)
    expect(pressed).toEqual(['a'])
  }, 90_000)

  it('the last step skipped stops nothing that was left to run', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { do: 'click', selector: '#a' },
          { do: 'expect', selector: '#missing', timeout: 0.2 },
        ],
      },
      sink,
      () => {},
      { env: {}, stopOnSkip: true },
    )
    expect(result.stopped).toEqual({
      step: 1,
      reason:
        "#1 expect: '#missing' never appeared in 0.2 s, so the take stopped there",
      cause: 'skip',
    })
  }, 90_000)

  it('a rehearsal runs every step, so one pass lists every miss', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { do: 'click', selector: '#a' },
          { do: 'expect', selector: '#missing', timeout: 0.2 },
          { do: 'click', selector: '#b' },
          { do: 'expect', selector: '#also-missing', timeout: 0.2 },
        ],
      },
      sink,
      () => {},
      // Asked to stop, and it does not: a rehearsal never reads the flag.
      { env: {}, dryRun: true, stopOnSkip: true },
    )
    expect(result.stopped).toBeNull()
    expect(result.skipped.map((s) => s.selector)).toEqual([
      '#missing',
      '#also-missing',
    ])
    expect(result.meta.steps?.map((s) => s.step)).toEqual([0, 1, 2, 3])
    expect(pressed).toEqual(['a', 'b'])
  }, 90_000)
})

describe('vos record --strict on a script with a missing selector', () => {
  async function capture(
    argv: string[],
  ): Promise<{ code: number; out: string }> {
    const out: string[] = []
    const spy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((s) => out.push(String(s)) > 0)
    const errSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true)
    const asked = vi.spyOn(globalThis, 'fetch')
    try {
      const code = await run(argv)
      // With a cap and a ground given, the command reads nothing from the
      // platform: every address it asked for is on this machine.
      expect(
        asked.mock.calls
          .map(([to]) => (to instanceof Request ? to.url : String(to)))
          .filter(
            (url) => !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url),
          ),
      ).toEqual([])
      return { code, out: out.join('') }
    } finally {
      spy.mockRestore()
      errSpy.mockRestore()
      asked.mockRestore()
    }
  }

  async function scriptDir(
    script: ActionsFile = MISSING,
  ): Promise<{ file: string; take: string }> {
    const dir = await mkdtemp(join(tmpdir(), 'vos-strict-stop-'))
    const file = join(dir, 'actions.json')
    await writeFile(
      file,
      JSON.stringify({ url: `${base}/`, ...script }, null, 2),
    )
    return { file, take: join(dir, 'take') }
  }

  const doneOf = (out: string) =>
    out
      .split('\n')
      .filter((l) => l.startsWith('{'))
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .find((e) => e.event === 'done')

  it('leaves by the strict exit, names the step, and keeps the footage up to it', async () => {
    if (noBrowser()) return
    const { file, take } = await scriptDir()
    const { code, out } = await capture([
      'record',
      '--actions',
      file,
      '--out',
      take,
      '--strict',
      '--background',
      'none',
      '--max-duration',
      '60',
      '--json',
    ])
    expect(code).toBe(2)
    const done = doneOf(out)
    expect(done?.ok).toBe(false)
    expect(done?.strictFailed).toBe(true)
    expect(done?.stopped).toMatchObject({
      step: 1,
      id: 'gone',
      cause: 'skip',
      notRun: 2,
    })
    expect(pressed).toEqual(['a'])
    // The take is on disk, whole, up to the step that missed.
    expect(existsSync(join(take, 'meta.json'))).toBe(true)
    expect(existsSync(join(take, 'doc.json'))).toBe(true)
  }, 120_000)

  it('says what to do next in words', async () => {
    if (noBrowser()) return
    const { file, take } = await scriptDir()
    const { code, out } = await capture([
      'record',
      '--actions',
      file,
      '--out',
      take,
      '--strict',
      '--background',
      'none',
      '--max-duration',
      '60',
    ])
    expect(code).toBe(2)
    expect(out).toContain(
      "STRICT: #1 gone click: '#missing' never appeared, so the take stopped there and the 2 steps after it did not run.",
    )
    expect(out).toContain(
      'Fix that step, then rehearse the whole script with --dry-run, which runs every step and lists every miss, before recording again.',
    )
  }, 120_000)

  it('without --strict a script with a step that is skipped records to its end', async () => {
    if (noBrowser()) return
    const { file, take } = await scriptDir(SKIPPED)
    const { code, out } = await capture([
      'record',
      '--actions',
      file,
      '--out',
      take,
      '--background',
      'none',
      '--max-duration',
      '60',
      '--json',
    ])
    expect(code).toBe(0)
    const done = doneOf(out)
    expect(done?.stopped).toBeUndefined()
    expect((done?.skipped as unknown[]).length).toBe(1)
    expect(pressed).toEqual(['a', 'b'])
  }, 120_000)

  it('--dry-run with --strict still runs every step', async () => {
    if (noBrowser()) return
    const { file } = await scriptDir(SKIPPED)
    const { code, out } = await capture([
      'record',
      '--actions',
      file,
      '--dry-run',
      '--strict',
      '--background',
      'none',
      '--max-duration',
      '60',
      '--json',
    ])
    // A rehearsal with a miss fails, by the strict exit, having tried it all.
    expect(code).toBe(2)
    const done = doneOf(out)
    expect(done?.stopped ?? null).toBeNull()
    expect(pressed).toEqual(['a', 'b'])
  }, 120_000)
})
