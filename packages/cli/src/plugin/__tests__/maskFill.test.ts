/**
 * A page mask that covers with one flat colour (`as: "fill"`). A blur
 * still shows shapes: how long a number is, the outline of a face, the
 * layout of a list. A fill leaves none, over anything the element paints.
 *
 * The page half is read in a REAL browser, from the pixels of a
 * screenshot: everything to hide is painted pure red, an unmasked run
 * proves the red is there, and the masked run must hold none inside any
 * covered box. Skipped, and said, where no browser launches.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  ExposureLog,
  desktopProblems,
  isFillColor,
  maskInitScript,
  validateActions,
} from '@vosjs/render-core/record'
import { browserMissing } from './browserMissing'
import type { ActionsFile, MaskRule } from '@vosjs/render-core/record'
import type { Browser, Page } from 'playwright'

const steps = [{ do: 'wait', ms: 100 }]

describe('a fill mask in actions.json', () => {
  it('validates, with a colour or without', () => {
    expect(
      validateActions({
        steps,
        mask: [
          { selector: '.card-number', as: 'fill' },
          { selector: '.avatar', as: 'fill', color: '#1b1b1f' },
          { selector: '.badge', as: 'fill', color: '#FFF', optional: true },
        ],
      }),
    ).toEqual([])
  })

  it('names the three kinds when it is asked for another', () => {
    expect(
      validateActions({ steps, mask: [{ selector: '.a', as: 'pixelate' }] }),
    ).toEqual(['mask[0]: as must be "blur", "fill" or "text"'])
  })

  it('takes a hex colour and nothing a stylesheet could be steered by', () => {
    for (const color of [
      'red',
      'rgb(0,0,0)',
      '#12',
      '#12345',
      '#1234567',
      '#ggg',
      'url(#x)',
      '#fff;filter:none',
      '',
      7,
    ])
      expect(
        validateActions({
          steps,
          mask: [{ selector: '.a', as: 'fill', color }],
        }),
        String(color),
      ).toEqual([
        'mask[0]: color must be a hex colour, "#rgb" or "#rrggbb" (leave it out and the cover takes the colour behind what it covers)',
      ])
    expect(isFillColor('#0a0')).toBe(true)
    expect(isFillColor('#00AA00')).toBe(true)
  })

  it('reads a colour only with a fill', () => {
    expect(
      validateActions({ steps, mask: [{ selector: '.a', color: '#000' }] }),
    ).toEqual(['mask[0]: color is only read with as "fill"'])
    expect(
      validateActions({
        steps,
        mask: [{ selector: '.a', as: 'text', text: 'x', color: '#000' }],
      }),
    ).toEqual(['mask[0]: color is only read with as "fill"'])
    expect(
      validateActions({
        steps,
        mask: [{ selector: '.a', as: 'fill', text: 'x' }],
      }),
    ).toEqual(['mask[0]: text is only read with as "text"'])
  })

  it('is reported in the take as a fill', () => {
    const rules: MaskRule[] = [
      { selector: '.card', as: 'fill', color: '#000000' },
      { selector: '.toast', as: 'fill', optional: true },
      { selector: '.name' },
    ]
    const log = new ExposureLog(rules)
    log.add(0, { maskHits: { '.card': 2, '.toast': 0, '.name': 1 } })
    expect(log.masks(rules)).toEqual([
      { selector: '.card', as: 'fill', hits: 2 },
      { selector: '.toast', as: 'fill', hits: 0, optional: true },
      { selector: '.name', as: 'blur', hits: 1 },
    ])
  })

  it('carries its colour into the page as data, and only a colour it would accept', () => {
    const src = maskInitScript([
      { selector: '.card', as: 'fill', color: '#112233' },
      // Never validated: a colour that is not one is dropped, not written.
      { selector: '.x', as: 'fill', color: 'red;}*{display:none' },
      { selector: '.y', color: '#445566' },
    ])
    expect(() => new Function(src)).not.toThrow()
    expect(src).toContain('"color":"#112233"')
    expect(src).not.toContain('display:none')
    // A colour on a rule that is not a fill is not carried.
    expect(src).not.toContain('#445566')
  })

  it('is what a desktop take already does, and takes no colour there', () => {
    const script = (mask: MaskRule[]) =>
      ({ app: 'Notes', steps: [{ do: 'wait', ms: 100 }], mask }) as ActionsFile
    expect(
      desktopProblems(
        script([{ selector: "textfield[id='title']", as: 'fill' }]),
      ),
    ).toEqual([])
    expect(
      desktopProblems(
        script([
          { selector: "textfield[id='title']", as: 'fill', color: '#000000' },
        ]),
      ),
    ).toEqual([
      'mask[0]: color is a page take’s; a desktop take’s cover takes its colour from the edge of what it covers',
    ])
  })
})

const RED_PICTURE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#ff0000"/></svg>',
  )
/** Everything to hide is pure red, on grounds that hold no red. */
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  html{background:#fafafa} body{margin:0;padding:24px;font:16px sans-serif;background:#f4f4f5}
  .row{margin:0 0 18px;padding:12px;background:#e8eef7}
  .secret{color:#ff0000;font-weight:700}
  .avatar{width:64px;height:64px;border-radius:50%;background:#ff0000;display:block}
  input{color:#ff0000;font:16px sans-serif;border:2px solid #ff0000;padding:6px;background:#ffffff}
  .dark body{background:#111111}.dark .row{background:#202830}
</style></head><body>
  <div class="row"><span id="words" class="secret">4242 4242 4242 4242 ACCOUNT</span></div>
  <div class="row"><img id="pic" src="${RED_PICTURE}" width="80" height="80"></div>
  <div class="row"><input id="field" value="secret-value-123"></div>
  <div class="row"><canvas id="cv" width="120" height="60"></canvas></div>
  <div class="row"><iframe id="fr" width="160" height="60" style="border:0" srcdoc="<body style='margin:0;background:#ff0000'>inner</body>"></iframe></div>
  <div class="row"><span id="face" class="avatar"></span></div>
  <div class="row"><span id="named" class="secret">named colour</span></div>
  <div class="row" id="late-home"></div>
  <script>
    const c = document.getElementById('cv').getContext('2d'); c.fillStyle = '#ff0000'; c.fillRect(0, 0, 120, 60)
    window.arrive = () => { const s = document.createElement('span'); s.id = 'late'; s.className = 'secret'; s.textContent = 'arrived later 999'; document.getElementById('late-home').appendChild(s) }
  </script>
</body></html>`

const IDS = ['words', 'pic', 'field', 'cv', 'fr', 'named', 'late'] as const
const MASKS: MaskRule[] = [
  ...['words', 'pic', 'field', 'cv', 'fr', 'face', 'late'].map(
    (id): MaskRule => ({ selector: '#' + id, as: 'fill' }),
  ),
  { selector: '#named', as: 'fill', color: '#112233' },
]
const ROW = '232,238,247'
const ROW_DARK = '32,40,48'

interface Read {
  /** How many pure red pixels, how many colours, and the commonest one. */
  box: Record<string, { red: number; colours: number; top: string }>
  value: string
  words: string
  style: string | null
  hits: Record<string, number> | null
}

let browser: Browser | null = null
let skipReason = ''
beforeAll(async () => {
  try {
    const { launchBrowser } = await import('../../browser')
    browser = await launchBrowser()
  } catch (e) {
    skipReason = browserMissing(e)
  }
}, 60_000)
afterAll(async () => {
  await browser?.close()
}, 30_000)

/** The page as a take would show it, read from a screenshot's pixels. */
async function shown(
  masks: MaskRule[] | null,
  then?: (page: Page) => Promise<void>,
  settleMs = 0,
): Promise<Read> {
  const context = await browser!.newContext({
    viewport: { width: 700, height: 860 },
    deviceScaleFactor: 1,
  })
  try {
    if (masks) await context.addInitScript(maskInitScript(masks))
    const page = await context.newPage()
    await page.setContent(PAGE, { waitUntil: 'load' })
    await page.evaluate('window.arrive()')
    await then?.(page)
    // A mask lands in the turn of the change it covers: two frames draw it.
    await page.evaluate(
      'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))',
    )
    if (settleMs) await page.waitForTimeout(settleMs)
    const boxes: Record<string, unknown> = {}
    for (const id of [...IDS, 'face'])
      boxes[id] = await page.locator('#' + id).boundingBox()
    const face = boxes.face as { x: number; y: number }
    // Inside the avatar's box, outside its circle.
    boxes.faceCorner = { x: face.x - 2, y: face.y - 2, width: 12, height: 12 }
    delete boxes.face
    const shot = (await page.screenshot()).toString('base64')
    // The browser decodes its own screenshot. A string, so no bundler
    // helper is serialized into the page with it.
    const reader = await context.newPage()
    const box = (await reader.evaluate(
      `(async () => {
        const boxes = ${JSON.stringify(boxes)}
        const bytes = Uint8Array.from(atob(${JSON.stringify(shot)}), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')
        g.drawImage(bmp, 0, 0)
        const px = g.getImageData(0, 0, bmp.width, bmp.height).data
        const out = {}
        for (const [id, b] of Object.entries(boxes)) {
          let red = 0
          const colours = new Map()
          // In by 3px: an anti-aliased edge is not what the box holds.
          for (let y = Math.ceil(b.y) + 3; y < Math.floor(b.y + b.height) - 3; y++)
            for (let x = Math.ceil(b.x) + 3; x < Math.floor(b.x + b.width) - 3; x++) {
              const i = (y * bmp.width + x) * 4
              if (px[i] > 200 && px[i + 1] < 80 && px[i + 2] < 80) red++
              const key = px[i] + ',' + px[i + 1] + ',' + px[i + 2]
              colours.set(key, (colours.get(key) || 0) + 1)
            }
          const top = [...colours.entries()].sort((p, q) => q[1] - p[1])
          out[id] = { red, colours: colours.size, top: top[0] ? top[0][0] : '' }
        }
        return out
      })()`,
    )) as Read['box']
    const state = (await page.evaluate(
      `({
        value: document.getElementById('field').value,
        words: document.getElementById('words').textContent,
        style: document.getElementById('words').getAttribute('style'),
        hits: window.__vosMaskHits || null,
      })`,
    )) as Omit<Read, 'box'>
    return { box, ...state }
  } finally {
    await context.close()
  }
}

/** Past the mask's second pass, 350 ms after a theme switch. */
const SECOND_PASS_MS = 600

describe('a fill mask on the page', () => {
  // The page under every mask, read once for the tests that look at it.
  let all: Promise<Read> | undefined
  const allMasked = () => (all ??= shown(MASKS))

  const skipped = () => {
    if (browser) return false
    console.warn(`skipped: no browser (${skipReason})`)
    return true
  }

  it('has something to hide: unmasked, every box shows its red', async () => {
    if (skipped()) return
    const plain = await shown(null)
    for (const id of IDS) expect(plain.box[id].red, id).toBeGreaterThan(100)
  }, 60_000)

  it('leaves one flat colour over words, a picture, a field, a canvas and a frame', async () => {
    if (skipped()) return
    const masked = await allMasked()
    for (const id of IDS) {
      expect(masked.box[id].red, `${id} still shows`).toBe(0)
      expect(masked.box[id].colours, `${id} is not flat`).toBe(1)
    }
    // The colour behind the thing, where the rule names none.
    for (const id of ['words', 'pic', 'cv', 'fr', 'late'])
      expect(masked.box[id].top, id).toBe(ROW)
    // A field's own ground is its cover's colour.
    expect(masked.box.field.top).toBe('255,255,255')
    // And the rule's own, where it names one.
    expect(masked.box.named.top).toBe('17,34,51')
    // What arrived after the page opened was covered too, and counted.
    expect(masked.hits).toMatchObject({ '#late': 1, '#named': 1, '#cv': 1 })
  }, 60_000)

  it('changes nothing the app reads back, and keeps a round thing round', async () => {
    if (skipped()) return
    const masked = await allMasked()
    expect(masked.value).toBe('secret-value-123')
    expect(masked.words).toBe('4242 4242 4242 4242 ACCOUNT')
    expect(masked.style).toBeNull()
    // Outside the avatar's circle the row shows, not a square of cover.
    expect(masked.box.faceCorner).toEqual({ red: 0, colours: 1, top: ROW })
  }, 60_000)

  it('follows a theme switched mid-take', async () => {
    if (skipped()) return
    const dark = await shown(
      MASKS,
      async (page) => {
        await page.evaluate('document.documentElement.classList.add("dark")')
      },
      SECOND_PASS_MS,
    )
    for (const id of ['words', 'pic', 'cv', 'fr', 'late']) {
      expect(dark.box[id].red, id).toBe(0)
      expect(dark.box[id].top, id).toBe(ROW_DARK)
    }
    expect(dark.box.named.top).toBe('17,34,51')
  }, 60_000)

  it('covers a form control asked for a fill, where "text" would only blur it', async () => {
    if (skipped()) return
    const masked = await shown([{ selector: '#field', as: 'fill' }])
    expect(masked.box.field).toEqual({ red: 0, colours: 1, top: '255,255,255' })
    // The rest of the page is as it was.
    expect(masked.box.words.red).toBeGreaterThan(100)
  }, 60_000)

  it('stays a fill where a weaker mask reaches the same element, in either order', async () => {
    if (skipped()) return
    for (const masks of [
      [{ selector: '.secret' }, { selector: '#words', as: 'fill' as const }],
      [{ selector: '#words', as: 'fill' as const }, { selector: '.secret' }],
      [
        { selector: '#words', as: 'fill' as const },
        { selector: '.secret', as: 'text' as const, text: 'hidden' },
      ],
    ]) {
      const masked = await shown(masks)
      expect(masked.box.words, JSON.stringify(masks)).toEqual({
        red: 0,
        colours: 1,
        top: ROW,
      })
      // And it was not given the other mask's words.
      expect(masked.words).toBe('4242 4242 4242 4242 ACCOUNT')
    }
  }, 60_000)

  it('does not call itself for ever when a mask reaches the body', async () => {
    if (skipped()) return
    // The body is watched for a theme switch, and a mask marks what it
    // reaches: two masks on the body used to be a pass that woke itself.
    const masked = await shown(
      [{ selector: 'body', as: 'fill' }, { selector: 'body' }],
      undefined,
      SECOND_PASS_MS,
    )
    expect(masked.hits).toEqual({ body: 1 })
    expect(masked.box.words).toEqual({
      red: 0,
      colours: 1,
      top: '244,244,245',
    })
  }, 60_000)
})
