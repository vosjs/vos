import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fetchBrandMarks, imageAspect, markExtension } from '../markAsset'

const enc = (s: string) => new TextEncoder().encode(s)

describe('the brand mark file', () => {
  it('names the file kind from a URL or a path', () => {
    expect(markExtension('https://vos.so/mark.svg')).toBe('svg')
    expect(markExtension('https://cdn.acme.test/p/acme-wordmark.png?v=3')).toBe(
      'png',
    )
    expect(markExtension('brand/logo.JPEG')).toBe('jpg')
    expect(markExtension('https://acme.test/favicon.ico')).toBeNull()
  })

  it('reads an SVG aspect from the viewBox, then width and height', () => {
    expect(
      imageAspect(enc('<svg viewBox="0 0 48 48"><path/></svg>'), 'svg'),
    ).toBe(1)
    expect(
      imageAspect(enc('<svg xmlns="x" viewBox="0, 0, 300, 100"/>'), 'svg'),
    ).toBe(3)
    expect(imageAspect(enc('<svg width="200" height="50"/>'), 'svg')).toBe(4)
    expect(imageAspect(enc('<svg><rect/></svg>'), 'svg')).toBeNull()
  })

  it('reads a PNG aspect from its header', () => {
    const png = new Uint8Array(32)
    png.set([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48,
      0x44, 0x52,
    ])
    const dv = new DataView(png.buffer)
    dv.setUint32(16, 512)
    dv.setUint32(20, 128)
    expect(imageAspect(png, 'png')).toBe(4)
    expect(imageAspect(new Uint8Array(8), 'png')).toBeNull()
  })
})

describe('where a brand mark may come from', () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><rect width="40" height="10"/></svg>'

  it('reads a path inside the take', async () => {
    const take = mkdtempSync(join(tmpdir(), 'vos-mark-'))
    mkdirSync(join(take, 'art'))
    writeFileSync(join(take, 'art', 'logo.svg'), svg)
    const marks = await fetchBrandMarks(take, { logoUrl: 'art/logo.svg' })
    expect(marks.light?.aspect).toBe(4)
    rmSync(take, { recursive: true, force: true })
  })

  it('never reads a picture outside the take, by an absolute path or by climbing out', async () => {
    const outside = mkdtempSync(join(tmpdir(), 'vos-private-'))
    writeFileSync(join(outside, 'secret.svg'), svg)
    const take = mkdtempSync(join(tmpdir(), 'vos-mark-'))
    const absolute = await fetchBrandMarks(take, {
      logoUrl: join(outside, 'secret.svg'),
    })
    const climbed = await fetchBrandMarks(take, {
      logoUrl: relative(take, join(outside, 'secret.svg')),
    })
    for (const marks of [absolute, climbed]) {
      expect(marks.light).toBeNull()
      expect(marks.notes.join('\n')).toContain('inside the take')
    }
    expect(existsSync(join(take, 'brand'))).toBe(false)
    rmSync(take, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  })

  it('never asks this machine’s own network for one', async () => {
    const take = mkdtempSync(join(tmpdir(), 'vos-mark-'))
    const marks = await fetchBrandMarks(take, {
      logoUrl: 'http://127.0.0.1:9/logo.svg',
    })
    expect(marks.light).toBeNull()
    expect(marks.notes.join('\n')).toMatch(/public internet/)
    rmSync(take, { recursive: true, force: true })
  })
})
