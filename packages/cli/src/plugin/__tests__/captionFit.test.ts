import { describe, expect, it } from 'vitest'
import { textReadingSeconds } from '@vosjs/studio-core'
import { fitCaptions, heldLine, ledLine } from '../captionFit'

const at = (start: number, end = 30) => ({ start, end })

describe('fitCaptions (every caption readable, no two on screen at once)', () => {
  it('gives each caption the longest it lingers where there is room, and its reading time where there is not', () => {
    const fit = fitCaptions([at(1), at(3), at(10)], (s) => s)
    expect(fit.kept.map((k) => k.duration)).toEqual([2, 3, 3])
    // 1.9 s before the next caption, 2 s to read: it begins 0.1 s sooner.
    expect(fit.kept.map((k) => k.start)).toEqual([0.9, 3, 10])
    expect(fit.kept[0]).toMatchObject({ lead: 0.1, before: 'next', need: 2 })
    expect(fit.kept[1].lead).toBeUndefined()
    expect(fit.dropped).toEqual([])
  })

  it('begins a caption sooner when the next one follows close, and the one before it gives way in turn', () => {
    const fit = fitCaptions([at(1), at(4), at(4.5), at(9)], (s) => s)
    expect(fit.dropped).toEqual([])
    // 4 has 0.4 s before 4.5's caption: it begins 1.6 s ahead, and 1 gives
    // way to where it now begins.
    expect(fit.kept.map((k) => k.start)).toEqual([0.3, 2.4, 4.5, 9])
    expect(fit.kept.map((k) => k.duration)).toEqual([2, 2, 3, 3])
    expect(fit.kept[1]).toMatchObject({ lead: 1.6, before: 'next' })
  })

  it('never cuts a caption short of its reading time', () => {
    const words = 'Wrap the whole flow up and send the link'
    const fit = fitCaptions(
      [{ start: 8.5, end: 10, from: 0, until: 9, text: words }],
      (s) => s,
    )
    // Nine words read in 3.3 s; its clip ends 1.5 s after its step begins.
    expect(textReadingSeconds(words)).toBeCloseTo(3.3, 6)
    expect(fit.kept).toHaveLength(1)
    expect(fit.kept[0]).toMatchObject({
      start: 6.7,
      duration: 3.3,
      lead: 1.8,
      before: 'end',
    })
    // It outlasts its 0.5 s step too, and is said once, as beginning early.
    expect(fit.kept[0].held).toBeUndefined()
  })

  it('drops one that would be gone as its step begins, with the time it needs and the time it has', () => {
    const fit = fitCaptions([at(1), at(4), at(4.2)], (s) => s)
    expect(fit.kept.map((k) => k.item.start)).toEqual([1, 4.2])
    // 1 gives way to the next KEPT caption (4.2), not to the one at 4.
    expect(fit.kept[0].duration).toBe(3)
    expect(fit.dropped).toHaveLength(1)
    expect(fit.dropped[0].item.start).toBe(4)
    expect(fit.dropped[0].why).toMatch(
      /^it needs 2\.00s to be read and has 0\.10s before the next caption, so it would be gone as its step begins; 1\.90s more on its step \(its ms\), then a new recording, gives it room$/,
    )
  })

  it('drops one that would have to begin too far ahead of its step', () => {
    const words = 'Open the settings, then the keys page, then press Create key'
    const fit = fitCaptions(
      [
        { start: 6, end: 30, text: words },
        { start: 6.6, end: 30, text: 'Done' },
      ],
      (s) => s,
    )
    expect(fit.kept.map((k) => k.item.start)).toEqual([6.6])
    // Eleven words read in 3.9 s, with 0.5 s before the next caption.
    expect(fit.dropped[0].why).toMatch(
      /^it needs 3\.90s to be read \(11 words\) and has 0\.50s before the next caption, and a caption begins at most 2\.00s ahead of its step; 3\.40s more on its step \(its ms\), then a new recording, gives it room; so do fewer words$/,
    )
  })

  it('never begins a caption before its clip does', () => {
    const fit = fitCaptions(
      [{ start: 10.5, end: 11.2, from: 10, text: 'Saved' }],
      (s) => s,
    )
    expect(fit.kept).toEqual([])
    expect(fit.dropped[0].why).toMatch(
      /has 0\.70s before its clip ends, and its clip begins only 0\.50s before its step; 1\.30s more after its step \(a wait step\)/,
    )
  })

  it('keeps a caption that can be read where it stands over a later one that would push it off its step', () => {
    const fit = fitCaptions([at(8, 10), at(9.5, 10)], (s) => s)
    // The one at 9.5 could only be read by beginning at 8, where the one
    // before it begins: it goes, and the one at 8 runs to its clip's end.
    expect(fit.kept).toEqual([
      { item: at(8, 10), start: 8, duration: 2, need: 2 },
    ])
    expect(fit.dropped).toHaveLength(1)
    expect(fit.dropped[0].item.start).toBe(9.5)
    expect(fit.dropped[0].why).toMatch(
      /has 0\.50s before its clip ends, and beginning sooner would take the caption before it off its own step/,
    )
  })

  it('fits the rest again once a caption is dropped: the one after it may then have the time it lacked', () => {
    const long = 'Open the settings, then the keys page, then press Create key'
    const fit = fitCaptions(
      [
        { start: 5, end: 30, text: long },
        { start: 5.5, end: 30, text: 'Name it' },
        { start: 6, end: 30, text: 'Done' },
      ],
      (s) => s,
    )
    // The long one cannot be read (0.9 s of room, 3.9 s of words), so the
    // short one after it is free to begin ahead of where the long one stood.
    expect(fit.dropped.map((d) => d.item.start)).toEqual([5])
    expect(fit.kept.map((k) => [k.item.start, k.start, k.duration])).toEqual([
      [5.5, 3.9, 2],
      [6, 6, 3],
    ])
  })

  it('reads the input in playing order and never mutates it', () => {
    const items = [at(9), at(1)]
    const fit = fitCaptions(items, (s) => s)
    expect(fit.kept.map((k) => k.item.start)).toEqual([1, 9])
    expect(items.map((s) => s.start)).toEqual([9, 1])
  })

  it('leaves when its step ends, unless its words take longer to read', () => {
    const fit = fitCaptions(
      [
        { start: 1, end: 30, until: 3.2, text: 'Press Create key' },
        {
          start: 5,
          end: 30,
          until: 5.3,
          text: 'Name it for where it will live',
        },
        { start: 9, end: 30, until: 20, text: 'Done' },
      ],
      (s) => s,
    )
    // Its step ends at 3.2 (2.2 s), longer than its words take (2 s).
    expect(fit.kept[0].duration).toBe(2.2)
    expect(fit.kept[0].held).toBeUndefined()
    // A 0.3 s step, seven words: up for the 2.7 s they take to read, and
    // held 2.4 s past the step.
    expect(fit.kept[1].duration).toBe(2.7)
    expect(fit.kept[1].held).toBe(2.4)
    // An 11 s step stops at the longest a caption lingers.
    expect(fit.kept[2].duration).toBe(3)
  })

  it('stays past the longest a caption lingers when its words need it', () => {
    const words = 'Open the settings, then the keys page, then press Create key'
    const fit = fitCaptions(
      [{ start: 1, end: 30, until: 20, text: words }],
      (s) => s,
    )
    expect(fit.kept[0].duration).toBe(3.9)
    expect(fit.kept[0].held).toBeUndefined()
  })

  it('a held caption names both fixes and warns off a shorter duration', () => {
    const line = heldLine('the caption for step 2', 0.81)
    expect(line).toMatch(
      /^the caption for step 2 stays 0\.81s past its step to be read/,
    )
    expect(line).toMatch(/shorten its words/)
    expect(line).toMatch(/give its step more time/)
    expect(line).toMatch(/Do not cut its duration/)
    // At the two-second floor fewer words buy nothing, so it is not offered.
    expect(heldLine('the caption for step 2', 0.5, 2)).not.toMatch(/shorten/)
    expect(heldLine('the caption for step 2', 0.5, 2.7)).toMatch(/shorten/)
  })

  it('a caption that begins early says by how much, why, and what gives it its step back', () => {
    const next = ledLine('step "save"', 1.6, 2, 'next')
    expect(next).toMatch(
      /^step "save" begins 1\.60s before its step so it can be read \(2\.00s\) before the next caption; to let it begin with the step, give the step more time \(its ms, then record again\)\. Do not cut its duration/,
    )
    const end = ledLine('step "wrap"', 1.8, 3.3, 'end')
    expect(end).toMatch(/before its clip ends/)
    expect(end).toMatch(/a wait step, then record again\) or use fewer words\./)
  })

  it('whatever the spacing: every kept caption has its reading time and stands clear of the next', () => {
    const starts = [0, 0.4, 1.3, 2.9, 3.0, 4.6, 7, 7.5, 12]
    const fit = fitCaptions(
      starts.map((s) => at(s, 13)),
      (s) => s,
    )
    expect(fit.kept.length + fit.dropped.length).toBe(starts.length)
    for (let i = 1; i < fit.kept.length; i++) {
      const prev = fit.kept[i - 1]
      expect(prev.start + prev.duration).toBeLessThanOrEqual(
        fit.kept[i].start - 0.1 + 1e-9,
      )
    }
    for (const k of fit.kept) {
      expect(k.duration).toBeGreaterThanOrEqual(2)
      expect(k.start).toBeGreaterThanOrEqual(0)
      expect(k.start + k.duration).toBeLessThanOrEqual(13 + 1e-9)
      // Still up on its own step, and never begun more than 2 s ahead.
      expect(k.start + k.duration).toBeGreaterThanOrEqual(
        k.item.start + 0.3 - 1e-9,
      )
      expect(k.item.start - k.start).toBeLessThanOrEqual(2 + 1e-9)
    }
  })
})
