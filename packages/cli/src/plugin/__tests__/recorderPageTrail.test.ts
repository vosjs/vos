/**
 * A take keeps every address its page was at, with the second it got there
 * (`meta.pages`), which is what the browser bar's address follows. Over a
 * REAL Playwright browser on a fixture site served in-process: a link to
 * another document, a route change inside one document, and the changes
 * that are no new page (a query, a hash, an iframe). Skipped, and said,
 * where no browser launches.
 */
import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { recordTake } from '@vosjs/render-core/record'
import type { ActionsFile, FrameSink } from '@vosjs/render-core/record'
import {
  barPages,
  DEFAULT_BROWSER_BAR,
  pageDisplayUrl,
} from '@vosjs/studio-core'
import type { Browser } from 'playwright'
import type { Server } from 'node:http'
import { closeBrowser } from './closeBrowser'
import { browserMissing } from './browserMissing'

const STYLE =
  '<style>body{margin:0;font:16px system-ui}a,button{display:inline-block;margin:24px;padding:12px 18px}</style>'

const HOME = `<!doctype html><html><head><meta charset="utf-8"><title>Home</title>${STYLE}</head><body>
<a id="go" href="/settings?token=secret-in-a-query">Settings</a>
</body></html>`

// A route change inside the document, a query and a hash that are no new
// page, and an iframe that goes somewhere on its own.
const SETTINGS = `<!doctype html><html><head><meta charset="utf-8"><title>Settings</title>${STYLE}</head><body>
<button id="route" onclick="history.pushState({}, '', '/settings/billing')">Billing</button>
<button id="query" onclick="history.replaceState({}, '', location.pathname + '?tab=2')">Tab</button>
<button id="hash" onclick="location.hash = 'invoices'">Invoices</button>
<button id="inner" onclick="document.getElementById('f').src = '/inner'">Inner</button>
<iframe id="f" src="about:blank" width="200" height="60"></iframe>
</body></html>`

let server: Server | undefined
let base = ''
let browser: Browser | null = null
let skipReason = ''

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0]
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(
      path === '/'
        ? HOME
        : path === '/inner'
          ? '<!doctype html><p>inner</p>'
          : SETTINGS,
    )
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
const viewport = { width: 640, height: 360 }

const WALK: ActionsFile = {
  viewport,
  steps: [
    { id: 'hold', do: 'wait', ms: 600 },
    { id: 'go', do: 'click', selector: '#go' },
    { id: 'landed', do: 'expect', selector: '#route', timeout: 8 },
    { id: 'inner', do: 'click', selector: '#inner' },
    { id: 'query', do: 'click', selector: '#query' },
    { id: 'hash', do: 'click', selector: '#hash' },
    { id: 'route', do: 'click', selector: '#route' },
    { id: 'tail', do: 'wait', ms: 500 },
  ],
}

describe('a take keeps where its page was', () => {
  it('each address with its second: a link, then a route change in the same document', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/`,
      WALK,
      sink,
      () => {},
      {
        env: {},
      },
    )
    expect(result.skipped).toEqual([])
    const pages = result.meta.pages ?? []
    expect(pages.map((p) => p.url)).toEqual([
      `${base}/`,
      `${base}/settings`,
      `${base}/settings/billing`,
    ])
    // Nothing of the query the link carried is kept.
    expect(JSON.stringify(result.meta)).not.toContain('secret-in-a-query')

    // Each change sits inside the step that made it, not at its end: the
    // bar turns with the page, not a step late.
    const step = (id: string) => result.meta.steps!.find((s) => s.id === id)!
    expect(pages[0].t).toBe(0)
    expect(pages[1].t).toBeGreaterThan(step('go').tStart)
    expect(pages[1].t).toBeLessThanOrEqual(step('landed').tEnd)
    expect(pages[2].t).toBeGreaterThan(step('route').tStart)
    expect(pages[2].t).toBeLessThanOrEqual(step('route').tEnd)
    // The iframe, the query and the hash were steps between the two and
    // added nothing.
    expect(pages[2].t).toBeGreaterThan(step('hash').tEnd)

    // And that is what the bar reads: the address the ingest writes follows
    // the page.
    const bar = {
      ...DEFAULT_BROWSER_BAR,
      kind: 'mac-light' as const,
      url: pageDisplayUrl(result.meta.pageUrl),
    }
    expect(barPages(bar, result.meta)?.map((p) => p[1])).toEqual([
      '127.0.0.1',
      '127.0.0.1/settings',
      '127.0.0.1/settings/billing',
    ])
    expect(
      barPages({ ...bar, host: 'app.acme.com' }, result.meta)?.map((p) => p[1]),
    ).toEqual([
      'app.acme.com',
      'app.acme.com/settings',
      'app.acme.com/settings/billing',
    ])
  }, 120_000)

  it('a take that stays on one page keeps the one address', async () => {
    if (noBrowser()) return
    const result = await recordTake(
      browser!,
      `${base}/settings`,
      {
        viewport,
        steps: [
          { do: 'click', selector: '#hash' },
          { do: 'wait', ms: 300 },
        ],
      },
      sink,
      () => {},
      { env: {} },
    )
    expect(result.meta.pages).toEqual([{ t: 0, url: `${base}/settings` }])
    const bar = {
      ...DEFAULT_BROWSER_BAR,
      kind: 'mac-light' as const,
      url: pageDisplayUrl(result.meta.pageUrl),
    }
    expect(barPages(bar, result.meta)).toBeNull()
  }, 90_000)
})
