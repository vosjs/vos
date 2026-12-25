/**
 * A step names what the camera frames (`frame`), and the recorder measures
 * it once the step has settled (`meta.steps[].frame`). Over a REAL
 * Playwright browser on a fixture page served in-process: a Play button
 * whose press brings up the picture it plays, which is not there to
 * measure before the press. Then the planner on that take: the zoom over
 * the step holds the picture, not the button. Skipped, and said, where no
 * browser launches.
 */
import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { recordTake } from '@vosjs/render-core/record'
import type { ActionsFile, FrameSink } from '@vosjs/render-core/record'
import { planAutoZoom } from '@vosjs/studio-core'
import type { Browser } from 'playwright'
import type { Server } from 'node:http'
import { closeBrowser } from './closeBrowser'
import { browserMissing } from './browserMissing'

// The picture stands at (320, 60), 640 x 360, and appears 250 ms after
// Play is pressed; Play is a small button at the bottom left. Further down
// the page, a tall panel the viewport cuts.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Player</title>
<style>
  body{margin:0;font:16px system-ui;height:1400px;position:relative}
  #video{position:absolute;left:320px;top:60px;width:640px;height:360px;background:#123;display:none}
  #play,#other{position:absolute;left:40px;width:80px;height:36px}
  #play{top:640px}
  #other{top:590px}
  #tall{position:absolute;left:1000px;top:500px;width:200px;height:600px;background:#456}
</style></head><body>
<div id="video"></div>
<button id="other">Other</button>
<button id="play" onclick="setTimeout(() => { document.getElementById('video').style.display = 'block' }, 250)">Play</button>
<div id="tall"></div>
</body></html>`

let server: Server | undefined
let base = ''
let browser: Browser | null = null
let skipReason = ''

beforeAll(async () => {
  server = createServer((_req, res) => {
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

function noBrowser(): boolean {
  if (browser) return false
  console.warn(`skipped: no browser (${skipReason})`)
  return true
}

const sink: FrameSink = { frame: () => {} }
const viewport = { width: 1280, height: 720 }

describe('a step names what the camera frames', () => {
  it('measures the subject after the step, where the press brought it up, and the zoom holds it', async () => {
    if (noBrowser()) return
    const script: ActionsFile = {
      viewport,
      steps: [
        { id: 'hold', do: 'wait', ms: 400 },
        {
          id: 'play',
          do: 'click',
          selector: '#play',
          frame: '#video',
          ms: 600,
        },
        { id: 'tail', do: 'wait', ms: 600 },
      ],
    }
    const result = await recordTake(
      browser!,
      `${base}/`,
      script,
      sink,
      () => {},
      {
        env: {},
      },
    )
    expect(result.skipped).toEqual([])
    expect(result.unframed).toEqual([])
    const play = result.meta.steps!.find((s) => s.id === 'play')!
    // The step's own element is still the button it pressed.
    expect(play.rect).toEqual({ x: 40, y: 640, w: 80, h: 36 })
    // And its subject is the picture, which was not on screen at the press.
    expect(play.frame).toEqual({ x: 320, y: 60, w: 640, h: 360 })
    // Only the step that named one carries one.
    expect(result.meta.steps!.filter((s) => s.frame)).toHaveLength(1)

    const plan = (steps: typeof result.meta.steps) =>
      planAutoZoom(result.events, {
        width: result.meta.width,
        height: result.meta.height,
        duration: result.meta.durationMs / 1000,
        steps,
      })
    const framed = plan(result.meta.steps)
    expect(framed).toHaveLength(1)
    // The picture's centre, held: (640, 240) of 1280 x 720.
    expect(framed[0].cx).toBeCloseTo(0.5, 3)
    expect(framed[0].cy).toBeCloseTo(240 / 720, 3)
    expect(framed[0].focusMode).toBeUndefined()
    // 85% of the window: 0.85 x 1280 / 640 = 1.7.
    expect(framed[0].level).toBe(1.7)
    // Without the subject, the same take zooms on the button and follows.
    const plain = plan(
      result.meta.steps!.map(({ frame: _frame, ...rest }) => rest),
    )
    expect(plain[0].cx).toBeCloseTo(80 / 1280, 2)
    expect(plain[0].cy).toBeCloseTo(658 / 720, 2)
    expect(plain[0].focusMode).toBe('auto')
  }, 120_000)

  it('says when nothing is on screen there, and keeps the zoom on what was pressed', async () => {
    if (noBrowser()) return
    const logs: string[] = []
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { id: 'other', do: 'click', selector: '#other', frame: '#nope' },
          { id: 'tail', do: 'wait', ms: 300 },
        ],
      },
      sink,
      (m) => logs.push(m),
      { env: {} },
    )
    expect(result.skipped).toEqual([])
    expect(result.unframed).toEqual([{ step: 0, id: 'other', frame: '#nope' }])
    expect(result.meta.steps![0].frame).toBeUndefined()
    expect(result.meta.steps![0].rect?.w).toBeGreaterThan(0)
    expect(logs.join('\n')).toContain(
      '(frame #nope: nothing on screen there after the step; its zoom keeps to what was pressed)',
    )
  }, 90_000)

  it('keeps only what is on screen of a subject the viewport cuts, and never scrolls to it', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { id: 'other', do: 'click', selector: '#other', frame: '#tall' },
          { id: 'tail', do: 'wait', ms: 300 },
        ],
      },
      sink,
      () => {},
      { env: {} },
    )
    // The panel runs from 500 to 1100 px down a 720 px viewport.
    expect(result.meta.steps![0].frame).toEqual({
      x: 1000,
      y: 500,
      w: 200,
      h: 220,
    })
    // Measuring it moved nothing: the button is where it was pressed.
    expect(result.meta.steps![0].rect).toEqual({ x: 40, y: 590, w: 80, h: 36 })
  }, 90_000)

  it('measures nothing for a step that was skipped', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      {
        viewport,
        steps: [
          { id: 'gone', do: 'click', selector: '#missing', frame: '#tall' },
          { id: 'tail', do: 'wait', ms: 200 },
        ],
      },
      sink,
      () => {},
      { env: {} },
    )
    expect(result.skipped.map((s) => s.step)).toEqual([0])
    expect(result.meta.steps![0].frame).toBeUndefined()
    // A skip is its own report; it is not also a subject that went missing.
    expect(result.unframed).toEqual([])
  }, 90_000)
})
