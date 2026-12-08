/**
 * `vos frames --sheet`: which frames a bare sheet picks, what is written
 * under each, and where the tiles go. The drawing itself runs in a page.
 */
import { describe, expect, it } from 'vitest'
import { UsageError } from '../args'
import {
  SHEET_DEFAULT_TILES,
  sheetCount,
  sheetHead,
  sheetLabel,
  sheetLayout,
  sheetTimes,
} from '../framesSheet'

describe('--sheet', () => {
  it('is off when absent, twelve when bare, and the number when given one', () => {
    expect(sheetCount(undefined)).toBeNull()
    expect(sheetCount(true)).toBe(SHEET_DEFAULT_TILES)
    expect(SHEET_DEFAULT_TILES).toBe(12)
    expect(sheetCount('24')).toBe(24)
    expect(sheetCount('2')).toBe(2)
    expect(sheetCount('60')).toBe(60)
  })

  it('refuses a count that is not a whole number from 2 to 60, in words', () => {
    for (const bad of ['1', '0', '61', '2.5', 'many', ''])
      expect(() => sheetCount(bad), bad).toThrow(UsageError)
    expect(() => sheetCount('1')).toThrow(
      '--sheet=1: expects how many frames to tile, a whole number from 2 to 60 (a bare --sheet tiles 12)',
    )
  })

  it('picks its frames evenly, from the first of the cut to its last', () => {
    expect(sheetTimes(10, 5)).toEqual([0, 2.5, 5, 7.5, 10])
    expect(sheetTimes(16.86, 12).at(0)).toBe(0)
    expect(sheetTimes(16.86, 12).at(-1)).toBe(16.86)
    expect(sheetTimes(16.86, 12)).toHaveLength(12)
    // milliseconds, never a float's tail
    expect(sheetTimes(1, 4)).toEqual([0, 0.333, 0.667, 1])
    // a cut with no length is still two frames of it
    expect(sheetTimes(0, 2)).toEqual([0, 0])
  })
})

describe('a tile’s label', () => {
  const at = (over: object) =>
    ({ file: 'f.png', time: 6.7613, kind: 'time', ...over }) as never

  it('is the output time, and what kind of frame it is', () => {
    expect(sheetLabel(at({}))).toBe('6.76s')
    expect(sheetLabel(at({ kind: 'zoom', zoomId: 'z0' }))).toBe('6.76s zoom z0')
    expect(sheetLabel(at({ kind: 'zoom', zoomId: 'z0-m1', media: 'm1' }))).toBe(
      '6.76s zoom z0-m1 on m1',
    )
    expect(sheetLabel(at({ kind: 'moment', momentId: 'click-3' }))).toBe(
      '6.76s click-3',
    )
    expect(sheetLabel(at({ kind: 'still' }))).toBe('6.76s the still')
  })

  it('says so on the tile when a zoom did not render', () => {
    expect(
      sheetLabel(at({ kind: 'zoom', zoomId: 'z2', rendered: false })),
    ).toBe('6.76s zoom z2 NOT RENDERED')
    expect(sheetLabel(at({ kind: 'zoom', zoomId: 'z2', rendered: true }))).toBe(
      '6.76s zoom z2',
    )
  })
})

describe('the sheet’s layout', () => {
  it('runs a wide frame four across, at 320 on its long side', () => {
    const l = sheetLayout(12, 1280, 720)
    expect([l.cols, l.rows, l.tileW, l.tileH]).toEqual([4, 3, 320, 180])
    expect([l.width, l.height]).toEqual([1320, 666])
    expect(l.cells).toHaveLength(12)
    expect(l.cells[0]).toEqual({ x: 8, y: 30 })
    // the fifth tile opens the second row, under the first tile's label
    expect(l.cells[4]).toEqual({ x: 8, y: 30 + 180 + 24 + 8 })
    expect(l.cells[5].x).toBe(8 + 320 + 8)
  })

  it('never leaves empty columns beside a few frames', () => {
    const l = sheetLayout(3, 1920, 1080)
    expect([l.cols, l.rows]).toEqual([3, 1])
    expect(l.width).toBe(8 + 3 * 328)
    expect(sheetLayout(1, 1920, 1080).cols).toBe(1)
  })

  it('goes six across for a long sheet, and more for a tall frame', () => {
    expect(sheetLayout(24, 1920, 1080).cols).toBe(6)
    expect(sheetLayout(24, 1920, 1080).rows).toBe(4)
    const tall = sheetLayout(6, 540, 960)
    expect([tall.cols, tall.rows, tall.tileW, tall.tileH]).toEqual([
      6, 1, 180, 320,
    ])
    expect(sheetLayout(24, 540, 960).cols).toBe(8)
  })

  it('keeps every tile inside the sheet', () => {
    for (const [n, w, h] of [
      [1, 1280, 720],
      [5, 1280, 720],
      [17, 1920, 1080],
      [60, 1080, 1080],
      [7, 540, 960],
    ]) {
      const l = sheetLayout(n, w, h)
      for (const c of l.cells) {
        expect(c.x + l.tileW).toBeLessThanOrEqual(l.width)
        expect(c.y + l.tileH + 24).toBeLessThanOrEqual(l.height)
      }
    }
  })
})

describe('the sheet’s first line', () => {
  it('says whose cut, how many frames, how long, and which clock', () => {
    expect(sheetHead('film', 16.86, 12)).toBe(
      'film · 12 frames of the cut (16.86s) · times are output seconds',
    )
    expect(sheetHead('film', 3, 1)).toBe(
      'film · 1 frame of the cut (3.00s) · times are output seconds',
    )
  })
})
