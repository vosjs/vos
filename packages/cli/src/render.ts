import { compileVosConfig, programSize } from '@vosjs/core'
import { generateRenderTemplate } from '@vosjs/core/runtime'
import { elementsBundleCode } from '@vosjs/elements/bundle'
import { tweenRuntimeCode } from '@vosjs/tween/bundle'
import type { Browser, Page } from 'playwright'
import { ASSET_ROUTE, serveFile } from './programAssets'
import type { ProgramAssets } from './programAssets'

/** Fake secure origin the render page is served from (WebCodecs needs one). */
const RENDER_ORIGIN = 'https://vos-cli.render'

export interface RenderCommonOptions {
  config: Record<string, unknown>
  width: number
  height: number
  /** Phase callback for progress reporting. */
  onPhase?: (phase: string) => void
  /**
   * The program's declared files made reachable for this page
   * (`programAssets`): handed to the engine as `ctx.assets`, with the local
   * ones served from disk on the page's own origin.
   */
  assets?: ProgramAssets | null
  /**
   * How long the page may take, load included, before the render is given
   * up. Absent, each verb has its own allowance (`renderTimeoutMs`,
   * `STILL_TIMEOUT_MS`).
   */
  timeoutMs?: number
  /**
   * A mirror of the engine's dependencies for the page to load from
   * (`engineMirrorLayout`), as an absolute base. Absent or null, esm.sh.
   */
  moduleMirror?: string | null
}

/** What a single frame is allowed when nobody says otherwise. */
export const STILL_TIMEOUT_MS = 120_000

/** A video's allowance grows with the frames it has to draw. */
export function renderTimeoutMs(duration: number, fps: number): number {
  return 90_000 + duration * fps * 400
}

/** The sentence a page that ran out of time earns (pure). */
export function timedOutMessage(timeoutMs: number, errors: string[]): string {
  return `render timed out after ${Math.round(timeoutMs / 1000)}s${
    errors.length ? ` (page errors: ${errors.slice(0, 3).join(' | ')})` : ''
  }; a program that needs longer takes --timeout <seconds>`
}

export interface RenderVideoOptions extends RenderCommonOptions {
  fps: number
  /** Output duration in seconds. */
  duration: number
  format: 'webm' | 'mp4'
  /** The page's audio producer (a program document's sound); absent = silent. */
  audioProducerCode?: string
}

export interface RenderStillOptions extends RenderCommonOptions {
  /** Seek time for the captured frame, seconds. */
  time: number
  /**
   * `true` captures the canvas as PNG, its pixels exactly; otherwise the
   * engine's WebP, which is lossy.
   */
  lossless?: boolean
}

export interface RenderResult {
  bytes: Uint8Array
  mimeType: string
  /** Uncaught exceptions the page threw while it rendered (it may still have
   * written a frame, so a caller says them instead of hiding them). */
  pageErrors: string[]
  /** The engine's own '[vos] …' warnings: causes a picture cannot show. */
  engineNotes: string[]
}

interface RenderComplete {
  success: boolean
  data?: string
  error?: string
}

/** What a captured still shows, measured from its pixels. */
export interface StillPicture {
  /** Every pixel has alpha 0: the frame is empty, whatever the preview showed. */
  transparent: boolean
  /** Every pixel is the same colour. */
  flat: boolean
}

/**
 * The sentences a still earns before anyone looks at it (pure). A fully
 * transparent frame is the one a custom blend or a cleared alpha leaves, and
 * it reads as black in most viewers while the live preview draws over its
 * page: say so, because nothing else will.
 */
export function stillWarnings(
  picture: StillPicture,
  pageErrors: readonly string[],
  engineNotes: readonly string[] = [],
): string[] {
  const out: string[] = []
  if (picture.transparent) {
    out.push(
      'the still is fully transparent (every pixel has alpha 0), though the preview may draw it: something wrote alpha 0, most often a custom material blending (blendDst / blendEquation) or a scene with no background. Give the scene a background or keep the destination alpha in the blend.',
    )
  } else if (picture.flat) {
    out.push(
      'the still is a single flat colour: nothing drew at this time, or everything is hidden; check the time and the program for errors.',
    )
  }
  // The engine's own notes ('[vos] …') name a cause the picture cannot.
  for (const n of new Set(engineNotes)) out.push(n.replace(/^\[vos\]\s*/, ''))
  for (const e of pageErrors.slice(0, 3)) out.push(`the page threw: ${e}`)
  if (pageErrors.length > 3)
    out.push(`the page threw ${pageErrors.length - 3} more errors`)
  return out
}

function compile(
  config: Record<string, unknown>,
  /** Bake these URLs as the program's `ctx.assets` defaults (a preview). */
  assets?: ProgramAssets | null,
): string {
  if (!assets) return compileVosConfig(config as never, { tweenEngine: 'vos' })
  // The compiler asks per ref; the resolved table is per name, so walk the
  // manifest in the same order to answer.
  const byRef = new Map<string, string>()
  const manifest = (config.assets ?? {}) as Record<
    string,
    { ref: string | string[] }
  >
  for (const [name, decl] of Object.entries(manifest)) {
    const got = assets.assets[name]
    const refs = Array.isArray(decl.ref) ? decl.ref : [decl.ref]
    const urls = Array.isArray(got) ? got : [got]
    refs.forEach((ref, i) => {
      if (typeof urls[i] === 'string') byRef.set(`${name}\u0000${ref}`, urls[i])
    })
  }
  return compileVosConfig(config as never, {
    tweenEngine: 'vos',
    resolveAssetRef: (ref, name) => byRef.get(`${name}\u0000${ref}`) ?? ref,
  })
}

/** A page on the render origin reads a served file by its full URL. */
function captureAssets(assets: ProgramAssets | null | undefined): {
  assets?: Record<string, string | string[]>
} {
  if (!assets) return {}
  const absolute = (url: string) =>
    url.startsWith(ASSET_ROUTE) ? `${RENDER_ORIGIN}${url}` : url
  const out: Record<string, string | string[]> = {}
  for (const [name, url] of Object.entries(assets.assets)) {
    out[name] = Array.isArray(url) ? url.map(absolute) : absolute(url)
  }
  return { assets: out }
}

async function runCapturePage(
  browser: Browser,
  html: string,
  opts: {
    width: number
    height: number
    timeoutMs: number
    /** Served path → file on disk (a program's declared files). */
    files?: Record<string, string>
  },
): Promise<RenderComplete & { pageErrors: string[]; engineNotes: string[] }> {
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
  })
  const page: Page = await context.newPage()
  const errors: string[] = []
  const pageErrors: string[] = []
  const engineNotes: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    else if (m.type() === 'warning' && m.text().startsWith('[vos] '))
      engineNotes.push(m.text())
  })
  page.on('pageerror', (e) => {
    pageErrors.push(String(e.message || e))
  })
  try {
    await page.route(`${RENDER_ORIGIN}/**`, (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: html }),
    )
    // The program's own files, on the page's origin. Registered after the
    // page route on purpose: the newest matching route answers first.
    const files = opts.files ?? {}
    if (Object.keys(files).length > 0) {
      await page.route(`${RENDER_ORIGIN}${ASSET_ROUTE}**`, async (route) => {
        const request = route.request()
        const file = files[new URL(request.url()).pathname]
        if (!file) {
          return route.fulfill({ status: 404, body: 'no such declared file' })
        }
        const answer = serveFile(file, await request.headerValue('range'))
        return route.fulfill(answer)
      })
    }
    // One allowance for the whole page. A program that draws its frame as
    // it loads (a heavy shader, an image traced before the first paint)
    // spends that time inside the navigation, so the navigation is given
    // the allowance instead of the browser's own 30 s.
    const start = Date.now()
    const timedOut = () => ({
      success: false,
      error: timedOutMessage(opts.timeoutMs, [...pageErrors, ...errors]),
      pageErrors,
      engineNotes,
    })
    try {
      await page.goto(`${RENDER_ORIGIN}/render`, {
        waitUntil: 'domcontentloaded',
        timeout: opts.timeoutMs,
      })
    } catch (e) {
      if (e instanceof Error && e.name === 'TimeoutError') return timedOut()
      throw e
    }
    for (;;) {
      const done = (await page.evaluate(
        'window.__renderComplete ?? null',
      )) as RenderComplete | null
      if (done) return { ...done, pageErrors, engineNotes }
      if (Date.now() - start > opts.timeoutMs) return timedOut()
      await new Promise((r) => setTimeout(r, 400))
    }
  } finally {
    await context.close()
  }
}

function decodeDataUrl(
  dataUrl: string,
  pageErrors: string[] = [],
  engineNotes: string[] = [],
): RenderResult {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl)
  if (!m) throw new Error('capture page returned an unexpected payload')
  return {
    bytes: Uint8Array.from(Buffer.from(m[2], 'base64')),
    mimeType: m[1],
    pageErrors,
    engineNotes,
  }
}

/** Render a vos config to a video (WebM/MP4) in a headless browser. */
export async function renderVideo(
  browser: Browser,
  opts: RenderVideoOptions,
): Promise<RenderResult> {
  opts.onPhase?.('compile')
  const code = compile(opts.config)
  const html = generateRenderTemplate(code, {
    mode: 'capture-video',
    capture: {
      width: opts.width,
      height: opts.height,
      duration: opts.duration,
      fps: opts.fps,
      format: opts.format,
      ...(opts.audioProducerCode
        ? { audioProducerCode: opts.audioProducerCode }
        : {}),
      ...captureAssets(opts.assets),
    },
    elementsBundleCode,
    tweenEngine: 'vos',
    tweenBundleCode: tweenRuntimeCode,
    moduleMirror: opts.moduleMirror,
  })
  opts.onPhase?.('render')
  // Generous ceiling: startup + CDN module fetch + ~4× realtime per frame batch.
  const timeoutMs = opts.timeoutMs ?? renderTimeoutMs(opts.duration, opts.fps)
  const done = await runCapturePage(browser, html, {
    width: opts.width,
    height: opts.height,
    timeoutMs,
    files: opts.assets?.files,
  })
  if (!done.success || !done.data)
    throw new Error(done.error ?? 'render failed')
  return decodeDataUrl(done.data, done.pageErrors, done.engineNotes)
}

/** Render a single frame of a vos config to an image in a headless browser. */
export async function renderStill(
  browser: Browser,
  opts: RenderStillOptions,
): Promise<RenderResult> {
  opts.onPhase?.('compile')
  const code = compile(opts.config)
  const html = generateRenderTemplate(code, {
    mode: 'capture-thumbnail',
    capture: {
      width: opts.width,
      height: opts.height,
      duration: Math.max(1, opts.time + 1),
      fps: 30,
      thumbnailTime: opts.time,
      ...(opts.lossless ? { thumbnailFormat: 'png' as const } : {}),
      ...captureAssets(opts.assets),
    },
    elementsBundleCode,
    tweenEngine: 'vos',
    tweenBundleCode: tweenRuntimeCode,
    moduleMirror: opts.moduleMirror,
  })
  opts.onPhase?.('render')
  const done = await runCapturePage(browser, html, {
    width: opts.width,
    height: opts.height,
    timeoutMs: opts.timeoutMs ?? STILL_TIMEOUT_MS,
    files: opts.assets?.files,
  })
  if (!done.success || !done.data)
    throw new Error(done.error ?? 'still render failed')
  return decodeDataUrl(done.data, done.pageErrors, done.engineNotes)
}

/**
 * Measure a captured still's pixels in a browser page (the canvas is the
 * decoder): whether every pixel is transparent, and whether it is one flat
 * colour. Sampled on a grid, so a large still stays cheap.
 */
export async function inspectStill(
  browser: Browser,
  image: Uint8Array,
  mimeType = 'image/webp',
): Promise<StillPicture> {
  const page = await browser.newPage()
  try {
    const src = `data:${mimeType};base64,${Buffer.from(image).toString('base64')}`
    return (await page.evaluate(
      `(async () => {
        const img = new Image()
        img.src = ${JSON.stringify(src)}
        await img.decode()
        const w = img.naturalWidth, h = img.naturalHeight
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const g = c.getContext('2d', { willReadFrequently: true })
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, w, h).data
        const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 40000)))
        let transparent = true, flat = true, first = null
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const i = (y * w + x) * 4
            if (d[i + 3] !== 0) transparent = false
            const px = d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3]
            if (first === null) first = px
            else if (px !== first) flat = false
          }
        }
        return { transparent, flat }
      })()`,
    )) as StillPicture
  } finally {
    await page.close()
  }
}

/**
 * Re-encode a captured still in a browser page, so a still named `.jpg`
 * holds JPEG bytes (on white: a JPEG has no alpha). The canvas is the
 * encoder; nothing else is installed for it. Hand it a PNG capture, so the
 * frame is encoded once.
 */
export async function reencodeStill(
  browser: Browser,
  image: Uint8Array,
  format: 'png' | 'jpeg',
  mimeType = 'image/webp',
): Promise<Uint8Array> {
  const page = await browser.newPage()
  try {
    const src = `data:${mimeType};base64,${Buffer.from(image).toString('base64')}`
    // A string body: a serialized function would carry the bundler's
    // helpers into a page that has none.
    const dataUrl = (await page.evaluate(
      `(async () => {
        const img = new Image()
        img.src = ${JSON.stringify(src)}
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const g = c.getContext('2d')
        ${format === 'jpeg' ? "g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)" : ''}
        g.drawImage(img, 0, 0)
        return c.toDataURL(${JSON.stringify(`image/${format}`)}, 0.92)
      })()`,
    )) as string
    return decodeDataUrl(dataUrl).bytes
  } finally {
    await page.close()
  }
}

export interface PreviewPages {
  /** Host page: iframes the player and drives it over the bridge. */
  hostHtml: string
  /** The engine's playback-mode player (waits for a LOAD postMessage). */
  playerHtml: string
}

/**
 * Pages for `vos preview`. The playback template is the iframe HALF of the
 * player bridge — it renders nothing until a host posts `LOAD`, so the CLI
 * serves a minimal host page that sends `LOAD { code, autoplay }` and shows
 * a transport line (time / duration, click to play-pause).
 */
export function previewPages(
  config: Record<string, unknown>,
  /** Declared files, served by the preview server under `ASSET_ROUTE`. */
  assets?: ProgramAssets | null,
  /** A mirror of the engine's dependencies; absent or null, esm.sh. */
  moduleMirror?: string | null,
): PreviewPages {
  const code = compile(config, assets)
  const playerHtml = generateRenderTemplate(code, {
    mode: 'playback',
    elementsBundleCode,
    tweenEngine: 'vos',
    tweenBundleCode: tweenRuntimeCode,
    moduleMirror,
  })
  const codeJson = JSON.stringify(code).replace(/<\//g, '<\\/')
  // A program that declares its size plays letterboxed at that aspect, the
  // frame it was designed for; one that declares none fills the window.
  const size = programSize(config)
  const frameCss = size
    ? `iframe{position:absolute;inset:0;margin:auto;border:0;width:min(100vw,calc(100vh * ${size.width} / ${size.height}));height:min(100vh,calc(100vw * ${size.height} / ${size.width}))}`
    : 'iframe{position:absolute;inset:0;width:100%;height:100%;border:0}'
  const hostHtml = `<!doctype html><html><head><meta charset="utf-8"><title>vos preview</title>
<style>
  html,body{margin:0;height:100%;background:#000;overflow:hidden}
  ${frameCss}
  #cover{position:fixed;inset:0;cursor:pointer}
  #hud{position:fixed;left:12px;bottom:10px;color:#fff;opacity:.75;font:12px/1.4 ui-monospace,monospace;
       background:rgba(0,0,0,.45);padding:4px 8px;border-radius:6px;pointer-events:none}
</style></head><body>
<iframe id="p" src="/player" allow="autoplay"></iframe>
<div id="cover"></div>
<div id="hud">loading…</div>
<script>
  const code = ${codeJson}
  const frame = document.getElementById('p')
  const hud = document.getElementById('hud')
  let ready = false
  let playing = true
  const post = (msg) => frame.contentWindow && frame.contentWindow.postMessage(msg, '*')
  let loaded = false
  const loadOnce = () => { if (loaded) return; loaded = true; post({ type: 'LOAD', code, autoplay: true }) }
  window.addEventListener('message', (e) => {
    const msg = e.data || {}
    // LOAD goes exactly once: every LOAD tears the running program down and
    // starts it again, so repeating one restarts a program whose setup is
    // still downloading, and it never finishes.
    if (msg.type === 'BRIDGE_READY' || msg.type === 'STACK_STATE') loadOnce()
    if (msg.type === 'READY') { ready = true; hud.textContent = '0.0 / ' + msg.duration.toFixed(1) + 's — click to pause' }
    if (msg.type === 'UPDATE') hud.textContent = msg.time.toFixed(1) + ' / ' + msg.duration.toFixed(1) + 's — click to ' + (playing ? 'pause' : 'play')
    if (msg.type === 'ERROR') hud.textContent = 'error: ' + msg.error
  })
  // If BRIDGE_READY raced the host's listener, find the bridge with a
  // read-only probe (it answers STACK_STATE) rather than by repeating LOAD.
  let tries = 0
  const iv = setInterval(() => {
    if (loaded || tries++ > 40) return clearInterval(iv)
    post({ type: 'GET_STACK_STATE', requestId: 0 })
  }, 250)
  // The iframe swallows clicks — capture them on an overlay above it.
  document.getElementById('cover').addEventListener('click', () => {
    if (!ready) return
    playing = !playing
    post({ type: playing ? 'PLAY' : 'PAUSE' })
    hud.textContent = hud.textContent.replace(/click to (pause|play)/, 'click to ' + (playing ? 'pause' : 'play'))
  })
</script></body></html>`
  return { hostHtml, playerHtml }
}
