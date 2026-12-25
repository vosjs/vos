import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  applyBackground,
  backdropBySlug,
  backdropFromKey,
  findBackdropRow,
  frameBackdrop,
  frameBackdropWords,
  houseBackdrop,
  inferBackgroundKind,
  librarySlugOfKey,
  nearestBackdrops,
  openingBackdrop,
  readBackgroundAsk,
  resolveBackground,
} from '../backdrops'
import { UsageError } from '../args'
import type { BackdropRow } from '../backdrops'
import type { ProjectDoc } from '@vosjs/studio-core'

// The house backdrop is the SET's first ready loop, read from the platform,
// never a constant here: the studio names its own pick, the CLI follows the
// founder's ordering of the set. Offline, a fresh take opens on a flat
// ground and the command says so.

const SET: BackdropRow[] = [
  {
    slug: 'baking',
    title: 'Baking',
    duration: 8,
    ground: '#000000',
    urls: { '1080p': null, poster: null },
  },
  {
    slug: 'mesh',
    title: 'Mesh',
    duration: 12,
    ground: '#bab8dc',
    urls: {
      '1080p': 'https://assets.example/backdrops/mesh/1080p.webm',
      '2k': 'https://assets.example/backdrops/mesh/2k.webm',
      poster: 'https://assets.example/backdrops/mesh/poster.webp',
    },
  },
  {
    slug: 'soft-beams',
    duration: 10,
    urls: { '1080p': 'https://assets.example/backdrops/soft-beams/1080p.webm' },
  },
  {
    slug: 'linen-sky',
    title: 'Linen Sky',
    design: 'linen',
    designTitle: 'Linen',
    collection: 'Forms',
    colour: 'Sky',
    duration: 12,
    ground: '#cfdcea',
    tone: 'light',
    urls: {
      '1080p': 'https://assets.example/backdrops/linen-sky/1080p.webm',
      poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
    },
  },
  {
    slug: 'linen-mint',
    title: 'Linen Mint',
    design: 'linen',
    duration: 12,
    ground: '#cfe6da',
    tone: 'light',
    urls: { '1080p': 'https://assets.example/backdrops/linen-mint/1080p.webm' },
  },
]

const LINEN_SKY = {
  slug: 'linen-sky',
  title: 'Linen Sky',
  tone: 'light',
  key: 'https://assets.example/backdrops/linen-sky/1080p.webm',
  kind: 'video',
  duration: 12,
  poster: 'https://assets.example/backdrops/linen-sky/poster.webp',
  ground: '#cfdcea',
}

const libraryAnswers = () =>
  stubFetch(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => ({ backdrops: SET }),
    }),
  )

const MESH = {
  slug: 'mesh',
  title: 'Mesh',
  key: 'https://assets.example/backdrops/mesh/1080p.webm',
  kind: 'video',
  duration: 12,
  poster: 'https://assets.example/backdrops/mesh/poster.webp',
  ground: '#bab8dc',
}

function stubFetch(
  impl: () => Promise<{ ok: boolean; status: number; json: () => unknown }>,
) {
  vi.stubGlobal('fetch', vi.fn(impl))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('houseBackdrop', () => {
  it('is the first row with a loop, skipping rows still baking', () => {
    expect(houseBackdrop(SET)).toEqual(MESH)
  })

  it('is null on an empty or loop-less set', () => {
    expect(houseBackdrop([])).toBeNull()
    expect(houseBackdrop([SET[0]])).toBeNull()
  })

  it('a row without a poster or ground carries neither', () => {
    expect(backdropBySlug(SET, 'soft-beams')).toEqual({
      slug: 'soft-beams',
      key: 'https://assets.example/backdrops/soft-beams/1080p.webm',
      kind: 'video',
      duration: 10,
    })
    expect(backdropBySlug(SET, 'baking')).toBeNull()
    expect(backdropBySlug(SET, 'absent')).toBeNull()
  })
})

describe('backdropFromKey', () => {
  it('infers the kind from the extension and gives a video its default period', () => {
    expect(inferBackgroundKind('/bg.webm')).toBe('video')
    expect(inferBackgroundKind('https://x/y.png?v=1')).toBe('image')
    expect(inferBackgroundKind('https://x/opaque')).toBe('video')
    expect(backdropFromKey('/bg.webm')).toEqual({
      key: '/bg.webm',
      kind: 'video',
      duration: 10,
    })
    expect(backdropFromKey('/bg.webm', 4)).toEqual({
      key: '/bg.webm',
      kind: 'video',
      duration: 4,
    })
    expect(backdropFromKey('/still.png')).toEqual({
      key: '/still.png',
      kind: 'image',
    })
  })
})

describe('readBackgroundAsk', () => {
  it('none in any case is none', () => {
    expect(readBackgroundAsk('none')).toEqual({ kind: 'none' })
    expect(readBackgroundAsk('NONE')).toEqual({ kind: 'none' })
  })

  it('an empty value is refused, never read as none', () => {
    // What an unset shell variable leaves: it must not take the loop away.
    expect(() => readBackgroundAsk('')).toThrow(/--background is empty/)
    expect(() => readBackgroundAsk('   ')).toThrow(/--background is empty/)
  })

  it('a value with a scheme is a URL', () => {
    for (const v of [
      'https://x/loop.mp4',
      'http://localhost:3000/bg.webm',
      'data:image/png;base64,AAAA',
      'blob:https://x/1',
    ])
      expect(readBackgroundAsk(v)).toEqual({ kind: 'media', key: v })
  })

  it('a value that starts with / or . is a file, and so is one that exists in the take', async () => {
    expect(readBackgroundAsk('/bg.webm')).toEqual({
      kind: 'media',
      key: '/bg.webm',
    })
    expect(readBackgroundAsk('./art/bg.png')).toEqual({
      kind: 'media',
      key: './art/bg.png',
    })
    const dir = await mkdtemp(join(tmpdir(), 'vos-bg-'))
    await writeFile(join(dir, 'loop.webm'), 'x')
    expect(readBackgroundAsk('loop.webm', dir)).toEqual({
      kind: 'media',
      key: 'loop.webm',
    })
    // The same word with no such file is a name to look up, never an address.
    expect(readBackgroundAsk('loop.webm')).toEqual({
      kind: 'name',
      name: 'loop.webm',
    })
    expect(readBackgroundAsk('missing.webm', dir)).toEqual({
      kind: 'name',
      name: 'missing.webm',
    })
  })

  it('anything else is a name, whatever its case or spacing', () => {
    for (const v of ['linen-sky', 'LINEN-SKY', 'Linen Sky', 'bogus slug'])
      expect(readBackgroundAsk(v)).toEqual({ kind: 'name', name: v })
  })
})

describe('findBackdropRow', () => {
  it('matches a slug or a title in any case', () => {
    for (const v of [
      'linen-sky',
      'LINEN-SKY',
      'Linen Sky',
      'linen sky',
      ' Linen_Sky ',
    ])
      expect(findBackdropRow(SET, v)?.slug).toBe('linen-sky')
    expect(findBackdropRow(SET, 'linen')).toBeNull()
    expect(findBackdropRow(SET, '')).toBeNull()
  })

  it('names the nearest slugs for a name that matches none, five at most', () => {
    // The closest first, then the other colours of the same design.
    expect(nearestBackdrops(SET, 'linen-skyy')).toEqual([
      'linen-sky',
      'linen-mint',
    ])
    expect(nearestBackdrops(SET, 'linen')).toEqual(['linen-sky', 'linen-mint'])
    // One design's colours share its name.
    expect(nearestBackdrops(SET, 'linen-blue')).toEqual([
      'linen-sky',
      'linen-mint',
    ])
    expect(nearestBackdrops(SET, 'bogus-slug')).toEqual([])
    // A colour's name is shared across designs.
    expect(nearestBackdrops(SET, 'sky-blue')).toContain('linen-sky')
    const many: BackdropRow[] = Array.from({ length: 9 }, (_, i) => ({
      slug: `arcs-${i}`,
      duration: 12,
      urls: { '1080p': 'https://x' },
    }))
    expect(nearestBackdrops(many, 'arcs')).toHaveLength(5)
  })
})

describe('resolveBackground', () => {
  const opts = { origin: 'https://vos.test' }

  it('none, a URL and a file never read the library', async () => {
    stubFetch(() => Promise.reject(new Error('offline')))
    expect(await resolveBackground('none', opts)).toEqual({ kind: 'none' })
    expect(await resolveBackground('https://x/loop.mp4', opts)).toEqual({
      kind: 'media',
      backdrop: { key: 'https://x/loop.mp4', kind: 'video', duration: 10 },
    })
    expect(await resolveBackground('/still.png', opts)).toEqual({
      kind: 'media',
      backdrop: { key: '/still.png', kind: 'image' },
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('a slug in the wrong case and a title both resolve to the row', async () => {
    libraryAnswers()
    for (const v of ['linen-sky', 'LINEN-SKY', 'Linen Sky'])
      expect(await resolveBackground(v, opts)).toEqual({
        kind: 'library',
        backdrop: LINEN_SKY,
      })
  })

  it('an unknown name is refused with the nearest slugs and the verb that lists them, never handed on as a URL', async () => {
    libraryAnswers()
    const err = await resolveBackground('linen-skyy', opts).catch((e) => e)
    expect(err).toBeInstanceOf(UsageError)
    expect(err.message).toMatch(/--background "linen-skyy" is not a backdrop/)
    expect(err.message).toMatch(/Nearest: linen-sky, linen-mint\./)
    expect(err.message).toMatch(/vos backdrops lists the 5 there are/)
    // Not every slug: only the near ones.
    expect(err.message).not.toMatch(/mesh/)
    const none = await resolveBackground('bogus-slug', opts).catch((e) => e)
    expect(none).toBeInstanceOf(UsageError)
    expect(none.message).not.toMatch(/Nearest/)
    expect(none.message).toMatch(/vos backdrops/)
  })

  it('a row that is still baking is refused in words', async () => {
    libraryAnswers()
    await expect(resolveBackground('baking', opts)).rejects.toThrow(
      /has no loop yet/,
    )
  })

  it('a name with the library out of reach is a usage error that says a URL needs no library', async () => {
    stubFetch(() => Promise.reject(new Error('offline')))
    // A read that got no answer is asked once more after a wait: the clock
    // here is a fake one, so the wait takes no time.
    vi.useFakeTimers()
    try {
      const reading = resolveBackground('mesh', opts).catch((e) => e)
      await vi.runAllTimersAsync()
      const err = await reading
      expect(err).toBeInstanceOf(UsageError)
      expect(err.message).toMatch(/could not be read from https:\/\/vos\.test/)
    } finally {
      vi.useRealTimers()
    }
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('applyBackground', () => {
  const doc = (frame: Record<string, unknown>): ProjectDoc =>
    ({ frame: { background: '#111', padding: 90, ...frame } }) as never

  it('writes the ground and the loop, and keeps the dim the frame had', () => {
    const d = doc({
      backgroundMedia: {
        kind: 'video',
        key: 'https://old/loop.webm',
        duration: 8,
        dim: 0.3,
        blur: 12,
      },
    })
    applyBackground(d, { kind: 'library', backdrop: LINEN_SKY as never })
    expect(d.frame).toEqual({
      background: '#cfdcea',
      padding: 90,
      backgroundMedia: {
        kind: 'video',
        key: LINEN_SKY.key,
        duration: 12,
        poster: LINEN_SKY.poster,
        dim: 0.3,
      },
    })
  })

  it('a URL has no ground, so the frame keeps its colour under it', () => {
    const d = doc({})
    applyBackground(d, {
      kind: 'media',
      backdrop: backdropFromKey('https://x/loop.mp4'),
    })
    expect(d.frame.background).toBe('#111')
    expect(d.frame.backgroundMedia).toEqual({
      kind: 'video',
      key: 'https://x/loop.mp4',
      duration: 10,
      dim: 0,
    })
  })

  it('none removes the loop and leaves the colour', () => {
    const d = doc({ backgroundMedia: { kind: 'video', key: 'x', dim: 0 } })
    applyBackground(d, { kind: 'none' })
    expect(d.frame.backgroundMedia).toBeNull()
    expect(d.frame.background).toBe('#111')
  })
})

describe('what a frame is on, in words', () => {
  it("reads a library slug off the loop's own address, with no network", () => {
    expect(
      librarySlugOfKey('https://assets.vos.so/backdrops/linen-sky/1080p.webm'),
    ).toBe('linen-sky')
    expect(
      librarySlugOfKey(
        'https://assets.vos.so/backdrops/first-light/2k.webm?b=d0c6ed3a2d',
      ),
    ).toBe('first-light')
    expect(librarySlugOfKey('https://x/backdrops/a/1080p.webm')).toBeNull()
    expect(librarySlugOfKey('/bg.webm')).toBeNull()
  })

  it('names a library loop, a custom loop or image, or none with the colour', () => {
    const lib = {
      background: '#0f0f12',
      backgroundMedia: {
        kind: 'video',
        key: 'https://assets.vos.so/backdrops/first-light/1080p.webm',
        dim: 0,
      },
    } as never
    expect(frameBackdrop(lib)).toEqual({
      kind: 'library',
      slug: 'first-light',
      key: 'https://assets.vos.so/backdrops/first-light/1080p.webm',
      ground: '#0f0f12',
    })
    expect(frameBackdropWords(lib)).toBe(
      'first-light (a loop from the library)',
    )
    // A row this command resolved names it by title and tone.
    expect(
      frameBackdropWords(lib, {
        slug: 'first-light',
        title: 'First Light',
        tone: 'dark',
        key: 'https://assets.vos.so/backdrops/first-light/1080p.webm',
      }),
    ).toBe('First Light (first-light, dark)')
    expect(
      frameBackdropWords({
        background: '#111',
        backgroundMedia: {
          kind: 'image',
          key: 'https://cdn.x/a/b/still.png?v=2',
          dim: 0,
        },
      } as never),
    ).toBe('a custom image (b/still.png)')
    expect(frameBackdropWords({ background: '#111' } as never)).toBe(
      'none (the frame is on #111)',
    )
  })
})

describe('openingBackdrop', () => {
  it('none is the bare frame and never reads the library', async () => {
    stubFetch(() => Promise.reject(new Error('offline')))
    expect(await openingBackdrop('none', 'https://vos.test')).toEqual({
      backdrop: null,
      background: { kind: 'none' },
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('a URL is taken as given', async () => {
    stubFetch(() => Promise.reject(new Error('offline')))
    const backdrop = { key: 'https://x/loop.mp4', kind: 'video', duration: 10 }
    expect(
      await openingBackdrop('https://x/loop.mp4', 'https://vos.test'),
    ).toEqual({ backdrop, background: { kind: 'media', backdrop } })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("absent is the library's first ready loop, and nothing was asked", async () => {
    libraryAnswers()
    expect(await openingBackdrop(undefined, 'https://vos.test/')).toEqual({
      backdrop: MESH,
    })
    expect(fetch).toHaveBeenCalledWith('https://vos.test/api/backdrops')
  })

  it('a name is that row, and what was asked travels with it; an unknown one is refused', async () => {
    libraryAnswers()
    const backdrop = backdropBySlug(SET, 'soft-beams')
    expect(await openingBackdrop('Soft-Beams', 'https://vos.test')).toEqual({
      backdrop,
      background: { kind: 'library', backdrop },
    })
    await expect(openingBackdrop('nope', 'https://vos.test')).rejects.toThrow(
      UsageError,
    )
    await expect(openingBackdrop('nope', 'https://vos.test')).rejects.toThrow(
      /is not a backdrop in the library/,
    )
  })

  it('offline with nothing asked is the bare frame plus a note; an asked name is an error', async () => {
    stubFetch(() => Promise.reject(new Error('offline')))
    // Each read waits once before it asks again: a fake clock runs the wait.
    vi.useFakeTimers()
    try {
      const opening = openingBackdrop(undefined, 'https://vos.test')
      await vi.runAllTimersAsync()
      const r = await opening
      expect(r.backdrop).toBeNull()
      expect(r.note).toMatch(/could not read the backdrop library/)
      const refused = expect(
        openingBackdrop('mesh', 'https://vos.test'),
      ).rejects.toThrow(UsageError)
      await vi.runAllTimersAsync()
      await refused
    } finally {
      vi.useRealTimers()
    }
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('a library with no ready loop is the bare frame plus a note', async () => {
    stubFetch(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => ({ backdrops: [SET[0]] }),
      }),
    )
    const r = await openingBackdrop(undefined, 'https://vos.test')
    expect(r.backdrop).toBeNull()
    expect(r.note).toMatch(/no ready loop/)
  })
})
