import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { fitTempo } from '@vosjs/music'
import {
  BRIEF_FILE,
  barLineTempos,
  briefFilm,
  briefFor,
  briefMarkdown,
  cueLine,
  cuesOf,
  gridWords,
  onGrid,
  planMade,
  readMade,
} from '../madeMusic'
import { briefRange, moodWords } from '../musicCmd'
import type { FilmSummary } from '@vosjs/shared/music'

const film = (over: Partial<FilmSummary> = {}): FilmSummary => ({
  duration: 45.2,
  payoff: 31,
  cuts: [12.5, 23.25, 31, 38.75],
  voice: false,
  seed: 'film',
  ...over,
})

const briefOf = (f: FilmSummary = film()) =>
  briefFor(f, fitTempo({ cues: cuesOf(f), bpm: [100, 124], top: 4 }), {
    id: 'film',
    genre: 'chill house',
    mood: ['warm', 'easy'],
    bpm: [100, 124],
    set: 'cc0',
    payoffVia: 'step share (31.00s)',
  })

describe('the brief a film gives a piece', () => {
  it('names the payoff once, as the main cue, then the cuts', () => {
    expect(cuesOf(film())).toEqual([
      { at: 31, name: 'payoff', main: true },
      { at: 12.5, name: 'cut1' },
      { at: 23.25, name: 'cut2' },
      { at: 38.75, name: 'cut3' },
    ])
    expect(cuesOf(film({ payoff: undefined })).map((c) => c.name)).toEqual([
      'cut1',
      'cut2',
      'cut3',
      'cut4',
    ])
  })

  it('carries the tempo that puts the payoff on a bar line, and the bars around it', () => {
    const b = briefOf()
    // 16 bars before 31 s
    expect(b.tempo.bpm).toBe(123.87)
    expect(b.tempo.cues[0]).toMatchObject({
      name: 'payoff',
      main: true,
      on: 'seam8',
      bars: 16,
    })
    expect(b.bars.payoff).toBe(17)
    // a bar is 1.9375 s: 23 whole bars in 45.2 s, and the last line with 2 s to ring opens bar 23
    expect(b.bars.whole).toBe(23)
    expect(b.bars.lastHit.bar).toBe(23)
    expect(b.bars.lastHit.at).toBeCloseTo(22 * (240 / 123.87), 2)
    expect(b.duration - b.bars.lastHit.at).toBeGreaterThanOrEqual(2)
    expect(b.cues).toEqual({ payoff: 31, cut1: 12.5, cut2: 23.25, cut3: 38.75 })
    expect(b.film).toEqual({
      duration: 45.2,
      payoff: 31,
      payoffVia: 'step share (31.00s)',
      cuts: [12.5, 23.25, 31, 38.75],
      voice: false,
    })
    expect(b.others.length).toBeGreaterThan(0)
    expect(b.set).toBe('cc0')
  })

  it('reads as a page: the tempo line, the payoff bar, the commands with the film as typed', () => {
    const page = briefMarkdown(briefOf(), { take: 'film', dir: 'film/music' })
    expect(page).toContain('Set `setcpm(123.87 / 4)` as the first line')
    expect(page).toContain(
      '- payoff at 31.00 s: a bar line, after a whole number of 8-bar blocks (the downbeat of bar 17, +0 ms)',
    )
    expect(page).toContain(
      'Bar 17 is the payoff: the biggest entry of the arrangement starts on its downbeat.',
    )
    expect(page).toContain(
      'vos music render film/music/piece.js 45.2 film/music/piece.wav --set cc0',
    )
    expect(page).toContain('vos score film --track film/music/piece.wav')
    expect(page).toContain('genre: chill house; mood: warm, easy')
    expect(page).toContain('- No voice plays.')
    expect(page).not.toContain('—')
  })

  it('says what it could not have: no payoff, a voice, a program with no take', () => {
    const noPayoff = briefMarkdown(briefOf(film({ payoff: undefined })), {
      take: 'film',
      dir: 'film/music',
    })
    expect(noPayoff).toContain('- Payoff: none named.')
    const voiced = briefMarkdown(briefOf(film({ voice: true })), {
      take: null,
      dir: 'music',
    })
    expect(voiced).toContain('- A voice plays.')
    expect(voiced).not.toContain('vos score')
  })

  it('leaves out a payoff the film worked out for itself with no film after it, and keeps one that was asked', () => {
    // the last cut of a film with no payoff marked: 50 ms before the end
    const late = film({
      duration: 28.73,
      payoff: 28.68,
      cuts: [8.1, 16.63, 28.68],
    })
    const left = briefFilm(late, false)
    expect(left.film.payoff).toBeUndefined()
    expect(left.late).toBe(28.68)
    expect(cuesOf(left.film).map((c) => c.name)).toEqual([
      'cut1',
      'cut2',
      'cut3',
    ])
    // asked for, it is the person's
    expect(briefFilm(late, true)).toEqual({ film: late })
    // with room after it, the film's own is kept
    expect(briefFilm(film(), false)).toEqual({ film: film() })

    const b = briefFor(
      left.film,
      fitTempo({ cues: cuesOf(left.film), bpm: [100, 124], top: 4 }),
      { id: 'film', bpm: [100, 124], set: 'cc0', payoffLate: left.late },
    )
    expect(b.film.payoff).toBeNull()
    expect(b.film.payoffLate).toBe(28.68)
    expect(b.bars.payoff).toBeNull()
    const page = briefMarkdown(b, { take: 'film', dir: 'film/music' })
    expect(page).toContain(
      "- Payoff: none used. The film's own is its last cut, 28.68 s, with 0.05 s of film after it",
    )
    expect(page).toContain(
      'With no payoff, where the arrangement opens up is yours to choose',
    )
    expect(page).not.toContain('No bar line falls on the payoff')
  })

  it('names the tempos just outside the range that would put the payoff on a bar line', () => {
    // 16.63 s is 8 bars at 115.45 bpm and 9 at 129.89: neither is in 116 to 128
    expect(barLineTempos(16.63, [116, 128])).toEqual([
      { bpm: 115.45, bar: 9 },
      { bpm: 129.89, bar: 10 },
    ])
    // out of reach of an edge, a tempo is not named
    expect(barLineTempos(4, [100, 104])).toEqual([])
    const f = film({ duration: 28.73, payoff: 16.63, cuts: [9.79, 16.63] })
    const b = briefFor(
      f,
      fitTempo({ cues: cuesOf(f), bpm: [116, 128], top: 4 }),
      { id: 'film', bpm: [116, 128], set: 'cc0' },
    )
    expect(b.bars.payoff).toBeNull()
    expect(b.tempo.cues[0].on).toBe('beat')
    expect(b.nearby).toEqual([
      { bpm: 115.45, bar: 9 },
      { bpm: 129.89, bar: 10 },
    ])
    expect(briefMarkdown(b, { take: 'film', dir: 'film/music' })).toContain(
      'No bar line falls on the payoff at any tempo in 116 to 128 bpm. 115.45 bpm would make it the downbeat of bar 9, and 129.89 bpm would make it the downbeat of bar 10',
    )
    // on a bar line, nothing is named
    expect(briefOf().nearby).toBeUndefined()
  })

  it('a cue as a line', () => {
    const b = briefOf()
    expect(cueLine(b.tempo.cues[1])).toMatch(/^cut1 at 12\.50 s: /)
  })

  it('the flags of a brief', () => {
    expect(moodWords(' warm, easy ,, sunny')).toEqual(['warm', 'easy', 'sunny'])
    expect(moodWords(undefined)).toEqual([])
    expect(briefRange(undefined)).toEqual([96, 128])
    expect(briefRange('100-124')).toEqual([100, 124])
    expect(() => briefRange('124-100')).toThrow(/lowest/)
    expect(() => briefRange('120')).toThrow(/lowest/)
  })
})

describe('a made piece under its film', () => {
  const facts = {
    bpm: 123.87,
    beatsPerBar: 4,
    bar: 240 / 123.87,
    beat: 60 / 123.87,
    seconds: 45.2,
  }

  it('starts with the film when the payoff is where the brief put it', () => {
    expect(
      planMade({ trackDuration: 45.2, film: 45.2, cue: 31, at: 31 }),
    ).toEqual({
      in: 0,
      out: 45.2,
      cueAt: 31,
      notes: [],
    })
    // nothing names a payoff: it still starts with the film
    expect(
      planMade({ trackDuration: 45.2, film: 45.2, cue: null, at: null }),
    ).toMatchObject({ in: 0, cueAt: null, notes: [] })
  })

  it("is entered late when the film's payoff moved earlier, and says so", () => {
    const p = planMade({ trackDuration: 45.2, film: 43.2, cue: 31, at: 29 })
    expect(p.in).toBe(2)
    expect(p.cueAt).toBe(29)
    expect(p.notes[0]).toMatch(/entered 2\.00s in/)
  })

  it('cannot start before its top when the payoff moved later, and says the payoff line comes early', () => {
    const p = planMade({ trackDuration: 45.2, film: 47, cue: 31, at: 33 })
    expect(p.in).toBe(0)
    expect(p.cueAt).toBe(31)
    expect(p.notes.join(' ')).toMatch(/2\.00s early/)
    expect(p.notes.join(' ')).toMatch(/shorter than the film/)
  })

  it("reads the film's moments against its lines", () => {
    const g = onGrid(
      [
        { name: 'payoff', at: 31 },
        { name: 'cut1', at: 12.5 },
        { name: 'cut2', at: 4 * (240 / 123.87) + 0.03 },
        { name: 'cut3', at: 2.5 * (60 / 123.87) },
      ],
      facts,
      0,
    )
    expect(g[0]).toMatchObject({ on: 'bar', bar: 17, beat: 1 })
    expect(Math.abs(g[0].off)).toBeLessThan(0.002)
    expect(g[1].on).toBe('off')
    expect(g[2]).toMatchObject({ on: 'bar', bar: 5, off: 0.03 })
    expect(g[3].on).toBe('off')
    const words = gridWords(g)
    expect(words[0]).toMatch(
      /^payoff \(31\.00s\) is the downbeat of bar 17 \([+-]\d ms\)$/,
    )
    expect(words[1]).toMatch(
      /^of 3 cuts, 1 on a bar line, 0 on a beat, 2 on neither \(12\.50s /,
    )
    // entered two seconds in, the same film second is another line of the piece
    expect(onGrid([{ name: 'payoff', at: 29 }], facts, 2)[0]).toMatchObject({
      on: 'bar',
      bar: 17,
    })
  })

  it("is a made piece only with its facts beside it, and uses a brief only at the piece's own tempo", () => {
    const dir = mkdtempSync(join(tmpdir(), 'vos-made-'))
    const wav = join(dir, 'piece.wav')
    expect(readMade(wav)).toBeNull()
    writeFileSync(`${wav}.facts.json`, JSON.stringify(facts))
    expect(readMade(wav)).toMatchObject({ brief: null, note: null })
    writeFileSync(join(dir, BRIEF_FILE), JSON.stringify(briefOf()))
    const made = readMade(wav)!
    expect(made.brief?.tempo.bpm).toBe(123.87)
    expect(made.note).toBeNull()
    writeFileSync(
      `${wav}.facts.json`,
      JSON.stringify({ ...facts, bpm: 120, bar: 2, beat: 0.5 }),
    )
    const other = readMade(wav)!
    expect(other.brief).toBeNull()
    expect(other.note).toMatch(/asks 123\.87 bpm and the piece plays 120/)
  })
})

describe('the music engine under vos music', () => {
  it('runs an engine command with the arguments as typed, and answers in this name', async () => {
    const { cmdMusic } = await import('../musicCmd')
    const out: string[] = []
    const log = vi.spyOn(console, 'log').mockImplementation((...a) => {
      out.push(a.join(' '))
    })
    try {
      expect(
        await cmdMusic([
          'tempo',
          '31:payoff!',
          '--bpm',
          '100-124',
          '--top',
          '1',
        ]),
      ).toBe(0)
      expect(out.join('\n')).toContain('123.87 bpm')
      out.length = 0
      expect(await cmdMusic(['tempo', '--help'])).toBe(0)
      expect(out.join('\n')).toContain('vos music tempo')
      expect(out.join('\n')).not.toContain('vos-music')
    } finally {
      log.mockRestore()
    }
  })

  it('a verb neither side has is a usage error naming both', async () => {
    const { cmdMusic } = await import('../musicCmd')
    await expect(cmdMusic(['nope'])).rejects.toThrow(/vos music make/)
  })
})
