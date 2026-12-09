import { afterEach, describe, expect, it } from 'vitest'
import { lerpArray, mapTime, sample } from '@vosjs/timeline'
import { lowerToComposition } from '../lower/lowerToComposition'
import { STUDIO_ENTRY_ID } from '../lower/studioEntry'
import { mediaRef } from '../media'
import {
  DEFAULT_BROWSER_BAR,
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
  barHost,
  barPages,
  pageDisplayUrl,
  pageVisits,
} from '../types'
import type {
  BrowserBarStyle,
  Media,
  ProjectDoc,
  RecordingMeta,
  Segment,
} from '../types'

// The browser bar's address follows the page: over a recording that went
// from one address to another, the pill names the one the footage is at.

const baseMeta: RecordingMeta = {
  dpr: 1,
  zoom: 1,
  t0: 0,
  durationMs: 12000,
  width: 1600,
  height: 900,
  fps: 30,
  pageUrl: 'http://localhost:3000/home',
}

const walked: RecordingMeta = {
  ...baseMeta,
  pages: [
    { t: 0, url: 'http://localhost:3000/home' },
    { t: 4.2, url: 'http://localhost:3000/settings' },
    { t: 8.5, url: 'http://localhost:3000/settings/billing' },
  ],
}

const bar = (over: Partial<BrowserBarStyle> = {}): BrowserBarStyle => ({
  ...DEFAULT_BROWSER_BAR,
  kind: 'mac-light',
  url: 'localhost/home',
  ...over,
})

describe('pageDisplayUrl with a host', () => {
  it('puts the typed host where the recorded one was', () => {
    expect(
      pageDisplayUrl('http://localhost:3000/settings', 'app.acme.com'),
    ).toBe('app.acme.com/settings')
    expect(pageDisplayUrl('http://localhost:3000/', 'app.acme.com')).toBe(
      'app.acme.com',
    )
  })

  it('reads a host as a person types an address', () => {
    expect(barHost(' https://app.acme.com/ ')).toBe('app.acme.com')
    expect(barHost('acme.com')).toBe('acme.com')
    expect(barHost(undefined)).toBe('')
    expect(barHost('')).toBe('')
    // No host: the recorded one, as before.
    expect(pageDisplayUrl('http://localhost:3000/settings', '')).toBe(
      'localhost/settings',
    )
  })
})

describe('pageVisits', () => {
  it('reads the addresses the recorder kept, in order', () => {
    expect(pageVisits(walked)).toEqual(walked.pages)
    expect(
      pageVisits({
        ...baseMeta,
        pages: [
          { t: 8.5, url: 'http://localhost:3000/b' },
          { t: 0, url: 'http://localhost:3000/home' },
        ],
      }).map((p) => p.url),
    ).toEqual(['http://localhost:3000/home', 'http://localhost:3000/b'])
  })

  it('drops an address the page was already at', () => {
    expect(
      pageVisits({
        ...baseMeta,
        pages: [
          { t: 0, url: 'http://localhost:3000/home' },
          { t: 2, url: 'http://localhost:3000/home' },
          { t: 3, url: 'http://localhost:3000/a' },
        ],
      }),
    ).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 3, url: 'http://localhost:3000/a' },
    ])
  })

  it('opens on the address the take was asked for until one was seen', () => {
    expect(
      pageVisits({
        ...baseMeta,
        pages: [{ t: 3, url: 'http://localhost:3000/a' }],
      }),
    ).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 3, url: 'http://localhost:3000/a' },
    ])
  })

  it('reads a take from before the recorder kept them from its steps', () => {
    const steps = [
      {
        step: 0,
        do: 'click',
        tStart: 1,
        tEnd: 2,
        url: 'http://localhost:3000/home',
      },
      {
        step: 1,
        do: 'click',
        tStart: 3,
        tEnd: 4.5,
        navigated: true,
        url: 'http://localhost:3000/settings',
      },
      {
        step: 2,
        do: 'wait',
        tStart: 4.5,
        tEnd: 6,
        url: 'http://localhost:3000/settings',
      },
      // A step that was skipped says nothing about where the page went.
      {
        step: 3,
        do: 'click',
        tStart: 6,
        tEnd: 7,
        skipped: true,
        url: 'http://localhost:3000/elsewhere',
      },
    ]
    expect(pageVisits({ ...baseMeta, steps })).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 4.5, url: 'http://localhost:3000/settings' },
    ])
  })

  it('is empty for a recording that names no page', () => {
    expect(pageVisits({})).toEqual([])
  })
})

describe('barPages', () => {
  it('follows the page while the address is the one the ingest wrote', () => {
    expect(barPages(bar(), walked)).toEqual([
      [0, 'localhost/home'],
      [4.2, 'localhost/settings'],
      [8.5, 'localhost/settings/billing'],
    ])
  })

  it('says nothing for a take of one page', () => {
    expect(barPages(bar(), baseMeta)).toBeNull()
    expect(
      barPages(bar(), {
        ...baseMeta,
        pages: [{ t: 0, url: 'http://localhost:3000/home' }],
      }),
    ).toBeNull()
  })

  it('leaves an address a person typed alone, for the whole take', () => {
    expect(barPages(bar({ url: 'app.acme.com' }), walked)).toBeNull()
    expect(barPages(bar({ url: '' }), walked)).toBeNull()
    // A host does not bring a typed address back to following.
    expect(
      barPages(bar({ url: 'app.acme.com', host: 'app.acme.com' }), walked),
    ).toBeNull()
  })

  it('names the typed host and still follows the path', () => {
    expect(barPages(bar({ host: 'https://app.acme.com/' }), walked)).toEqual([
      [0, 'app.acme.com/home'],
      [4.2, 'app.acme.com/settings'],
      [8.5, 'app.acme.com/settings/billing'],
    ])
    // One page, but the host changes what it reads as.
    expect(barPages(bar({ host: 'app.acme.com' }), baseMeta)).toEqual([
      [0, 'app.acme.com/home'],
    ])
  })

  it('leaves a page on another site its own name', () => {
    expect(
      barPages(bar({ host: 'app.acme.com' }), {
        ...baseMeta,
        pages: [
          { t: 0, url: 'http://localhost:3000/home' },
          { t: 3, url: 'https://docs.stripe.com/payments' },
          { t: 6, url: 'http://localhost:3000/done' },
          // Another port is another app.
          { t: 9, url: 'http://localhost:4000/admin' },
        ],
      }),
    ).toEqual([
      [0, 'app.acme.com/home'],
      [3, 'docs.stripe.com/payments'],
      [6, 'app.acme.com/done'],
      [9, 'localhost/admin'],
    ])
  })

  it('opens on where the first load landed, not where it was sent', () => {
    expect(
      barPages(bar({ url: 'localhost' }), {
        ...baseMeta,
        pageUrl: 'http://localhost:3000/',
        pages: [{ t: 0, url: 'http://localhost:3000/home' }],
      }),
    ).toEqual([[0, 'localhost/home']])
  })

  it('keeps the address before a page that has none to show', () => {
    expect(
      barPages(bar(), {
        ...baseMeta,
        pages: [
          { t: 0, url: 'http://localhost:3000/home' },
          { t: 2, url: 'about:blank' },
          { t: 3, url: 'http://localhost:3000/a' },
        ],
      }),
    ).toEqual([
      [0, 'localhost/home'],
      [3, 'localhost/a'],
    ])
  })

  it('has no track for a bar that shows no address', () => {
    expect(barPages(bar({ kind: 'none' }), walked)).toBeNull()
    expect(barPages(bar({ showUrl: false }), walked)).toBeNull()
  })
})

function makeDoc(over: Partial<ProjectDoc> = {}): ProjectDoc {
  return {
    source: { videoKey: 'blob:video', cursor: [], meta: walked },
    segments: [{ in: 0, out: 12 }],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: { ...DEFAULT_FRAME_STYLE, browserBar: bar() },
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
    ...over,
  }
}

describe('the lowering carries the address track as data', () => {
  it('for the take, absent when one string says it all', () => {
    expect(lowerToComposition(makeDoc()).data.barPages).toEqual([
      [0, 'localhost/home'],
      [4.2, 'localhost/settings'],
      [8.5, 'localhost/settings/billing'],
    ])
    const one = lowerToComposition(
      makeDoc({
        source: { videoKey: 'blob:video', cursor: [], meta: baseMeta },
      }),
    ).data
    expect('barPages' in one).toBe(false)
    const typed = lowerToComposition(
      makeDoc({
        frame: {
          ...DEFAULT_FRAME_STYLE,
          browserBar: bar({ url: 'app.acme.com' }),
        },
      }),
    ).data
    expect('barPages' in typed).toBe(false)
  })

  it('never changes the frame program: the track is data alone', () => {
    const a = lowerToComposition(makeDoc()).config
    const b = lowerToComposition(
      makeDoc({
        source: { videoKey: 'blob:video', cursor: [], meta: baseMeta },
      }),
    ).config
    expect(a.onFrame).toBe(b.onFrame)
    expect(a.setup).toBe(b.setup)
  })

  const m1: Media = {
    id: 'm1',
    videoKey: 'blob:b',
    cursor: [],
    meta: {
      ...baseMeta,
      durationMs: 6000,
      pageUrl: 'https://www.vos.so/gallery',
      pages: [
        { t: 0, url: 'https://www.vos.so/gallery' },
        { t: 2.5, url: 'https://www.vos.so/docs' },
      ],
    },
  }

  it('for each other media, from its own recording', () => {
    const data = lowerToComposition(
      makeDoc({
        media: [m1],
        segments: [
          { in: 0, out: 12 },
          { in: 0, out: 6, media: 'm1' } as Segment,
        ],
      }),
    ).data
    const media = data.media as { id: string; barPages?: unknown }[]
    expect(media.find((m) => m.id === 'm1')?.barPages).toEqual([
      [0, 'vos.so/gallery'],
      [2.5, 'vos.so/docs'],
    ])
    // A host the take names is its app's: a media of another site keeps
    // its own name, and one of the same app is named with it.
    const withHost = (media: Media) =>
      (
        lowerToComposition(
          makeDoc({
            frame: {
              ...DEFAULT_FRAME_STYLE,
              browserBar: bar({ host: 'app.acme.com' }),
            },
            media: [media],
            segments: [
              { in: 0, out: 12 },
              { in: 0, out: 6, media: 'm1' } as Segment,
            ],
          }),
        ).data.media as { id: string; barPages?: unknown }[]
      )[0].barPages
    expect(withHost(m1)).toEqual([
      [0, 'vos.so/gallery'],
      [2.5, 'vos.so/docs'],
    ])
    expect(
      withHost({
        ...m1,
        meta: {
          ...m1.meta,
          pageUrl: 'http://localhost:3000/reports',
          pages: [
            { t: 0, url: 'http://localhost:3000/reports' },
            { t: 2.5, url: 'http://localhost:3000/reports/q3' },
          ],
        },
      }),
    ).toEqual([
      [0, 'app.acme.com/reports'],
      [2.5, 'app.acme.com/reports/q3'],
    ])
    // Its own card's host is its own app's.
    const hosted = lowerToComposition(
      makeDoc({
        media: [{ ...m1, frame: { browserBar: { host: 'acme.dev' } } }],
        segments: [
          { in: 0, out: 12 },
          { in: 0, out: 6, media: 'm1' } as Segment,
        ],
      }),
    ).data.media as { id: string; barPages?: unknown }[]
    expect(hosted[0].barPages).toEqual([
      [0, 'acme.dev/gallery'],
      [2.5, 'acme.dev/docs'],
    ])
  })

  it('for a layer that shows a recording in a card', () => {
    const layer = {
      id: 'l1',
      kind: 'video' as const,
      key: mediaRef('m1'),
      start: 1,
      duration: 4,
      width: 0.4,
      transform: { x: 0.7, y: 0.5, scale: 1, rotation: 0 },
    }
    const lower = (browserBar: Partial<BrowserBarStyle>) => {
      const stack = lowerToComposition(
        makeDoc({
          media: [m1],
          overlays: [{ ...layer, frame: { browserBar } }],
        }),
      ).stack[STUDIO_ENTRY_ID]
      const ol = (stack.overlays as Record<string, unknown>[])[0]
      return (ol.card as { bar: { url: string; pages?: unknown } }).bar
    }
    expect(lower({ kind: 'mac-light' }).pages).toEqual([
      [0, 'vos.so/gallery'],
      [2.5, 'vos.so/docs'],
    ])
    expect(lower({ kind: 'mac-light' }).url).toBe('vos.so/gallery')
    // Its own typed address is what it says.
    expect('pages' in lower({ kind: 'mac-light', url: 'acme.com' })).toBe(false)
  })
})

// Run the frame program against a stub canvas and read what the pill said.
describe('the pill names the page the footage is at', () => {
  const g = globalThis as Record<string, unknown>

  afterEach(() => {
    delete g.window
    delete g.__vosTimeline
  })

  function pillAt(doc: ProjectDoc, time: number): string | null {
    const { config, data } = lowerToComposition(doc)
    const onFrame = new Function(
      `"use strict"; return (${config.onFrame as string})`,
    )() as (ctx: unknown, content: unknown, dt: number) => void
    g.window = { __vos__: { isPaused: true } }
    g.__vosTimeline = { mapTime, sample, lerpArray }
    let said: string | null = null
    const c2d = new Proxy(
      {},
      {
        get: (_t, key: string) => {
          if (key === 'measureText') return () => ({ width: 42 })
          if (key === 'createLinearGradient')
            return () => ({ addColorStop: () => {} })
          if (key === 'fillText')
            return (text: unknown) => {
              said = String(text)
            }
          return () => undefined
        },
        set: () => true,
      },
    )
    const video = {
      videoWidth: 1600,
      videoHeight: 900,
      readyState: 2,
      paused: true,
      currentTime: time,
      duration: 12,
      play: () => undefined,
      pause: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }
    onFrame(
      {
        time,
        data,
        renderer: undefined,
        resolution: {
          width: 1920,
          height: 1080,
          drawingBufferWidth: 1920,
          drawingBufferHeight: 1080,
        },
      },
      {
        refs: {
          c2d,
          canvas: { width: 1920, height: 1080 },
          texture: { needsUpdate: false, dispose: () => undefined },
          video,
          cam: null,
        },
      },
      1 / 30,
    )
    return said
  }

  it('changes where the page did', () => {
    const doc = makeDoc()
    expect(pillAt(doc, 0)).toBe('localhost/home')
    expect(pillAt(doc, 4.1)).toBe('localhost/home')
    expect(pillAt(doc, 4.2)).toBe('localhost/settings')
    expect(pillAt(doc, 8.4)).toBe('localhost/settings')
    expect(pillAt(doc, 11)).toBe('localhost/settings/billing')
  })

  it('is anchored to the footage, so a cut moves it with the picture', () => {
    // The first four seconds are cut: output second 0.5 is footage second
    // 4.5, which is already the settings page.
    const doc = makeDoc({ segments: [{ in: 4, out: 12 }] })
    expect(pillAt(doc, 0.1)).toBe('localhost/home')
    expect(pillAt(doc, 0.5)).toBe('localhost/settings')
    expect(pillAt(doc, 5)).toBe('localhost/settings/billing')
  })

  it('names the typed host on every page', () => {
    const doc = makeDoc({
      frame: {
        ...DEFAULT_FRAME_STYLE,
        browserBar: bar({ host: 'app.acme.com' }),
      },
    })
    expect(pillAt(doc, 1)).toBe('app.acme.com/home')
    expect(pillAt(doc, 9)).toBe('app.acme.com/settings/billing')
  })

  it('says a typed address for the whole take', () => {
    const doc = makeDoc({
      frame: {
        ...DEFAULT_FRAME_STYLE,
        browserBar: bar({ url: 'acme.com' }),
      },
    })
    expect(pillAt(doc, 1)).toBe('acme.com')
    expect(pillAt(doc, 9)).toBe('acme.com')
  })

  it('draws no pill for an address typed away', () => {
    const doc = makeDoc({
      frame: { ...DEFAULT_FRAME_STYLE, browserBar: bar({ url: '' }) },
    })
    expect(pillAt(doc, 9)).toBeNull()
  })
})
