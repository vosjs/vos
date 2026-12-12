/**
 * Music written for one film: the brief `vos music make` writes from the
 * film's own numbers, and the placement `vos score` gives a piece that was
 * written to that brief.
 *
 * A piece written as code (`@vosjs/music`) keeps one tempo and starts at
 * zero, so its tempo decides where every bar line falls. The brief names
 * the tempo at which the film's payoff is a bar line and says which bar
 * each cut opens; the piece puts its entries there; and the render's own
 * facts (`<piece.wav>.facts.json`, read from its events) say where its bar
 * lines are, so a placement is checked by numbers and never by ear.
 *
 * Everything here is pure but `readMade`, which reads the two files a made
 * piece has beside it.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { FilmSummary } from '@vosjs/shared/music'
import type { CueFit, TempoFit } from '@vosjs/music'

/** The range a brief looks for a tempo in when none is asked, beats a minute. */
export const BRIEF_BPM: [number, number] = [96, 128]
/** The room the last hit is left to ring in, seconds. */
export const RING_SECONDS = 2
/**
 * The film a payoff must leave after it, seconds, for the music to open up on
 * it and be heard: a payoff the film worked out for itself with less than
 * this left is its last cut, and a brief does not fit a tempo to that.
 */
export const PAYOFF_ROOM = 4
/** A cut this near a line of the piece is on it, seconds (the tempo fit's own width). */
export const ON_LINE = 0.04
/** The brief's file, beside the piece. */
export const BRIEF_FILE = 'brief.json'

const r2 = (v: number) => Math.round(v * 100) / 100
const r3 = (v: number) => Math.round(v * 1000) / 1000

export interface BriefAsk {
  /** A short name: the take directory's, or the config file's. */
  id: string
  genre?: string
  mood?: string[]
  bpm: [number, number]
  /** `cc0` unless credited sounds were asked for. */
  set: 'cc0' | 'cc-by'
  /** What the payoff was read from, in words: a step, seconds, the film's own. */
  payoffVia?: string
  /** The film's own payoff, when it was left out for want of room after it. */
  payoffLate?: number
}

/** The brief as a file: the producer skill's fields, then the film and the tempo. */
export interface MadeBrief {
  id: string
  title: string
  /** The length of the render in seconds: the film's. */
  duration: number
  bpmRange: [number, number]
  genre?: string
  mood?: string[]
  /** Named moments in seconds: `payoff`, then `cut1`, `cut2`, … */
  cues: Record<string, number>
  set: 'cc0' | 'cc-by'
  film: {
    duration: number
    payoff: number | null
    payoffVia: string | null
    /** The film's own payoff, left out because too little film follows it. */
    payoffLate?: number
    cuts: number[]
    voice: boolean
  }
  /** The tempo to set, with where each cue falls at it. */
  tempo: TempoFit
  /** The runners-up, best first. */
  others: { bpm: number; score: number }[]
  bars: {
    /** Whole bars that fit inside the film. */
    whole: number
    /** The last bar line with room to ring after it: the bar it opens, and its second. */
    lastHit: { bar: number; at: number }
    /** The bar the payoff opens, when the payoff is a bar line. */
    payoff: number | null
  }
  /**
   * When no tempo in the range puts the payoff on a bar line: the nearest
   * tempos outside it that would, with the bar the payoff would open.
   */
  nearby?: { bpm: number; bar: number }[]
}

/** How far outside the asked range a tempo is still worth naming, as a share of the range's edge. */
const NEARBY = 0.15

/**
 * The tempos just outside a range at which a moment is a bar line: the
 * nearest below and the nearest above, each within reach of its edge.
 */
export function barLineTempos(
  at: number,
  [lo, hi]: [number, number],
  beatsPerBar = 4,
): { bpm: number; bar: number }[] {
  if (!(at > 0)) return []
  const bpmOf = (bars: number) => (60 * beatsPerBar * bars) / at
  const below = Math.floor((lo * at) / (60 * beatsPerBar) - 1e-9)
  const above = Math.ceil((hi * at) / (60 * beatsPerBar) + 1e-9)
  const out: { bpm: number; bar: number }[] = []
  if (below >= 1 && bpmOf(below) >= lo * (1 - NEARBY))
    out.push({ bpm: r2(bpmOf(below)), bar: below + 1 })
  if (bpmOf(above) <= hi * (1 + NEARBY))
    out.push({ bpm: r2(bpmOf(above)), bar: above + 1 })
  return out
}

/**
 * The film a brief is written for. A payoff the person named is kept as
 * said. One the film worked out for itself is kept only with room after it:
 * with none named and none marked, a film's payoff is its last cut, and an
 * entry on the film's last second is heard by nobody.
 */
export function briefFilm(
  film: FilmSummary,
  asked: boolean,
): { film: FilmSummary; late?: number } {
  if (
    asked ||
    film.payoff === undefined ||
    film.duration - film.payoff >= PAYOFF_ROOM
  )
    return { film }
  const { payoff, ...rest } = film
  return { film: rest, late: payoff }
}

/** The cues a film gives a tempo fit: its payoff as the main one, then its cuts. */
export function cuesOf(
  film: FilmSummary,
): { at: number; name: string; main?: boolean }[] {
  const cues: { at: number; name: string; main?: boolean }[] = []
  if (film.payoff !== undefined)
    cues.push({ at: r3(film.payoff), name: 'payoff', main: true })
  let n = 0
  for (const t of film.cuts) {
    // The payoff is often a cut too: it is said once.
    if (film.payoff !== undefined && Math.abs(t - film.payoff) < ON_LINE)
      continue
    cues.push({ at: r3(t), name: `cut${++n}` })
  }
  return cues
}

/** The brief from the film and the tempos that fit it (best first, never empty). */
export function briefFor(
  film: FilmSummary,
  fits: TempoFit[],
  ask: BriefAsk,
): MadeBrief {
  const tempo = fits[0]
  const duration = r2(film.duration)
  const whole = Math.floor(duration / tempo.bar + 1e-6)
  const lastLine = Math.max(
    0,
    Math.floor((duration - RING_SECONDS) / tempo.bar + 1e-6),
  )
  const payoff = tempo.cues.find((c) => c.main)
  const words = [ask.genre, ...(ask.mood ?? [])].filter(Boolean).join(', ')
  const onBar = !!payoff && payoff.beat === 1 && payoff.on !== 'off'
  const nearby =
    film.payoff !== undefined && !onBar
      ? barLineTempos(film.payoff, ask.bpm)
      : []
  return {
    id: ask.id,
    title: `Music for ${ask.id}${words ? `: ${words}` : ''}`,
    duration,
    bpmRange: ask.bpm,
    ...(ask.genre ? { genre: ask.genre } : {}),
    ...(ask.mood?.length ? { mood: ask.mood } : {}),
    cues: Object.fromEntries(tempo.cues.map((c) => [c.name, c.at])),
    set: ask.set,
    film: {
      duration,
      payoff: film.payoff !== undefined ? r3(film.payoff) : null,
      payoffVia: film.payoff !== undefined ? (ask.payoffVia ?? null) : null,
      ...(ask.payoffLate !== undefined
        ? { payoffLate: r3(ask.payoffLate) }
        : {}),
      cuts: film.cuts.map(r3),
      voice: film.voice,
    },
    tempo,
    others: fits.slice(1).map((f) => ({ bpm: f.bpm, score: f.score })),
    bars: {
      whole,
      lastHit: { bar: lastLine + 1, at: r3(lastLine * tempo.bar) },
      payoff: payoff && onBar ? payoff.bars + 1 : null,
    },
    ...(nearby.length ? { nearby } : {}),
  }
}

const ON_WORDS: Record<CueFit['on'], string> = {
  seam8: 'a bar line, after a whole number of 8-bar blocks',
  seam4: 'a bar line, after a whole number of 4-bar blocks',
  seam2: 'a bar line, after an even number of bars',
  bar: 'a bar line',
  beat: 'a beat',
  off: 'no line',
}

const ms = (s: number) => {
  const n = Math.round(s * 1000)
  return `${n < 0 ? '-' : '+'}${Math.abs(n)} ms`
}

/** One cue at the brief's tempo, as a line. */
export function cueLine(c: CueFit): string {
  const where =
    c.on === 'off'
      ? `nearest beat: bar ${c.bars + 1}, beat ${c.beat}, ${ms(c.off)}`
      : c.beat === 1
        ? `the downbeat of bar ${c.bars + 1}, ${ms(c.off)}`
        : `bar ${c.bars + 1}, beat ${c.beat}, ${ms(c.off)}`
  return `${c.name} at ${c.at.toFixed(2)} s: ${ON_WORDS[c.on]} (${where})`
}

export interface BriefPaths {
  /** The take or config as the person typed it; null for a config file. */
  take: string | null
  /** The directory the brief is written in, as the person would type it. */
  dir: string
}

/** The brief as the page an agent composes from. */
export function briefMarkdown(b: MadeBrief, at: BriefPaths): string {
  const t = b.tempo
  const beats = Math.round(t.bar / t.beat)
  const secs = b.duration
  const piece = `${at.dir}/piece.js`
  const wav = `${at.dir}/piece.wav`
  const held = b.set === 'cc0' ? ' --set cc0' : ''
  const film = [
    `- Length: ${secs.toFixed(2)} s. The music is rendered at this length and ends inside it.`,
    b.film.payoff !== null
      ? `- Payoff: ${b.film.payoff.toFixed(2)} s${b.film.payoffVia ? ` (${b.film.payoffVia})` : ''}. The film opens up here, and so does the music: its biggest entry starts on this second.`
      : b.film.payoffLate !== undefined
        ? `- Payoff: none used. The film's own is its last cut, ${b.film.payoffLate.toFixed(2)} s, with ${(secs - b.film.payoffLate).toFixed(2)} s of film after it: no room for the music to open up. Run this again with \`--at <step id|seconds>\` to name the moment it should open up on.`
        : '- Payoff: none named. Run this again with `--at <step id|seconds>` to name the moment the music should open up on.',
    b.film.cuts.length
      ? `- Cuts: ${b.film.cuts.map((c) => c.toFixed(2)).join(', ')} s.`
      : '- Cuts: none.',
    b.film.voice
      ? `- A voice plays. Leave it the middle: no lead line while it speaks, and a bed that stays calm under it.${at.take ? ' `vos score` ducks the music under the voice.' : ''}`
      : '- No voice plays.',
  ]
  const tempo = [
    `Set \`setcpm(${t.bpm} / ${beats})\` as the first line of the piece: ${t.bpm} bpm, and a bar is ${t.bar.toFixed(3)} s. Write the tempo as it is printed. A tempo rounded to a whole number moves a bar line 30 s in by about a tenth of a second.`,
    '',
    t.cues.length
      ? 'At this tempo, with the piece starting when the film does:'
      : 'The film names no moment to meet, so this is the middle of the range.',
    ...t.cues.map((c) => `- ${cueLine(c)}`),
    ...(b.others.length
      ? [
          '',
          `Other tempos in ${b.bpmRange[0]} to ${b.bpmRange[1]} bpm: ${b.others.map((o) => `${o.bpm} (fit ${o.score.toFixed(2)})`).join(', ')}; this one fits ${t.score.toFixed(2)}. Ask for another range with \`--bpm <lowest>-<highest>\`, or lean towards a tempo with \`--prefer <bpm>\`.`,
        ]
      : []),
  ]
  const bars = [
    `- ${b.bars.whole} whole bars fit inside the film.`,
    b.bars.payoff !== null
      ? `- Bars 1 to ${b.bars.payoff - 1} lead to the payoff. Bar ${b.bars.payoff} is the payoff: the biggest entry of the arrangement starts on its downbeat.`
      : b.film.payoff !== null
        ? `- No bar line falls on the payoff at any tempo in ${b.bpmRange[0]} to ${b.bpmRange[1]} bpm.${b.nearby?.length ? ` ${b.nearby.map((n) => `${n.bpm} bpm would make it the downbeat of bar ${n.bar}`).join(', and ')}: ask for a range that holds one (\`--bpm\`) if the music can take that tempo.` : ''} Otherwise start the biggest entry on the beat named above.`
        : '- With no payoff, where the arrangement opens up is yours to choose: put its biggest entry on a cut that is a bar line, past the middle of the film.',
    `- The last bar line with ${RING_SECONDS} s or more left to ring is the downbeat of bar ${b.bars.lastHit.bar}, at ${b.bars.lastHit.at.toFixed(2)} s. Put the final hit there and let it ring. Nothing fades the end for you.`,
    '- A cut that is a bar line or a beat is a place for a smaller change: a part in, a part out, a fill before it.',
  ]
  const asked = [
    b.genre ? `genre: ${b.genre}` : null,
    b.mood?.length ? `mood: ${b.mood.join(', ')}` : null,
  ].filter(Boolean)
  const steps = [
    `1. Compose \`${piece}\` from \`${at.dir}/${BRIEF_FILE}\` with the vos-compose skill (${asked.length ? asked.join('; ') : 'no genre or mood was asked: choose them from what the film shows, and say what you chose'}).`,
    `2. Render and check it:\n\n   \`\`\`bash\n   vos music render ${piece} ${secs} ${wav}${held}\n   vos music check ${piece} ${secs}${held}\n   \`\`\``,
    `3. Read \`${wav}.facts.json\`. Its \`bpm\` is ${t.bpm}, and its \`sections\` are the bar lines where parts come in or go out, in seconds.${b.film.payoff !== null && b.bars.payoff !== null ? ` One of them is bar ${b.bars.payoff}, at ${(t.cues.find((c) => c.main)!.at - t.cues.find((c) => c.main)!.off).toFixed(2)} s, with more parts coming in than at any line before it.` : ''}`,
    ...(at.take
      ? [
          `4. Place it under the film:\n\n   \`\`\`bash\n   vos score ${at.take} --track ${wav}\n   \`\`\`\n\n   A piece with this brief beside it starts when the film does, and \`vos score\` says where the payoff and each cut fall on its bars.`,
        ]
      : []),
  ]
  return [
    `# Music brief: ${b.id}`,
    '',
    'Written by `vos music make` from the film as it is cut now. If the cut changes, make it again: the tempo below is fitted to these seconds.',
    '',
    '## The film',
    '',
    ...film,
    '',
    '## The tempo',
    '',
    ...tempo,
    '',
    '## The bars',
    '',
    ...bars,
    '',
    '## Make it',
    '',
    ...steps,
    '',
  ].join('\n')
}

/** What a render wrote beside a piece: the part of `<piece.wav>.facts.json` a placement reads. */
export interface MadeFacts {
  bpm: number
  beatsPerBar: number
  bar: number
  beat: number
  seconds: number
  sections?: { bar: number; at: number; parts: number; enters: number }[]
}

export interface Made {
  facts: MadeFacts
  /** The brief beside the piece, when there is one and the piece keeps its tempo. */
  brief: MadeBrief | null
  /** Why a brief beside the piece was not used, in words. */
  note: string | null
}

const readJson = (path: string): unknown => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/** The facts and the brief beside a track file, or null when it is not a made piece. */
export function readMade(trackPath: string): Made | null {
  const facts = readJson(`${trackPath}.facts.json`) as MadeFacts | null
  if (
    !facts ||
    typeof facts.bpm !== 'number' ||
    typeof facts.bar !== 'number' ||
    typeof facts.beat !== 'number' ||
    !(facts.bar > 0) ||
    !(facts.beat > 0)
  )
    return null
  const briefPath = join(dirname(trackPath), BRIEF_FILE)
  if (!existsSync(briefPath)) return { facts, brief: null, note: null }
  const brief = readJson(briefPath) as MadeBrief | null
  if (!brief || typeof brief.tempo?.bpm !== 'number' || !brief.film)
    return {
      facts,
      brief: null,
      note: `${BRIEF_FILE} beside the track could not be read as a brief`,
    }
  if (Math.abs(brief.tempo.bpm - facts.bpm) > 0.005)
    return {
      facts,
      brief: null,
      note: `the brief beside the track asks ${brief.tempo.bpm} bpm and the piece plays ${facts.bpm}: it is placed by its own shape, as any track is`,
    }
  return { facts, brief, note: null }
}

export interface MadePlanInput {
  trackDuration: number
  film: number
  /** Track seconds of the piece's own payoff line, from its brief; null when it names none. */
  cue: number | null
  /** Output seconds the payoff should land at; null when nothing says. */
  at: number | null
}

export interface MadePlan {
  in: number
  out: number
  /** Output seconds the piece's payoff line plays at, when it has one. */
  cueAt: number | null
  notes: string[]
}

/**
 * Where a made piece starts under its film. It was written to the film's
 * clock, so it starts when the film does; when the film's payoff has moved
 * since, the piece is entered later so its payoff line still lands on it,
 * and when that cannot be had it says so.
 */
export function planMade(input: MadePlanInput): MadePlan {
  const { trackDuration, film, cue, at } = input
  const notes: string[] = []
  let start = 0
  if (cue !== null && at !== null && Math.abs(cue - at) > 0.001) {
    const shift = cue - at
    if (shift > 0) {
      start = shift
      notes.push(
        `the film's payoff is at ${at.toFixed(2)}s and the piece puts it at ${cue.toFixed(2)}s, so the piece is entered ${shift.toFixed(2)}s in and the payoff line still lands; make the brief again (vos music make) to have it start with the film`,
      )
    } else {
      notes.push(
        `the film's payoff is now at ${at.toFixed(2)}s and the piece puts it at ${cue.toFixed(2)}s, ${(-shift).toFixed(2)}s early; the piece starts with the film, so its payoff line comes early: make the brief again (vos music make) and write the piece to it`,
      )
    }
  }
  if (trackDuration < film - 0.05)
    notes.push(
      `the piece (${trackDuration.toFixed(1)}s) is shorter than the film (${film.toFixed(1)}s): the film was cut longer since, so the music ends early`,
    )
  if (start + film > trackDuration && start > 0) {
    const fit = Math.max(0, trackDuration - film)
    if (fit < start) {
      notes.push(
        `from ${start.toFixed(2)}s the piece ends before the film does; it starts at ${fit.toFixed(2)}s instead, so the film is covered and the payoff line comes ${(start - fit).toFixed(2)}s late`,
      )
      start = fit
    }
  }
  const out = Math.min(trackDuration, start + film)
  return {
    in: r3(start),
    out: r3(out),
    cueAt: cue !== null && cue >= start && cue <= out ? r3(cue - start) : null,
    notes,
  }
}

export interface GridMoment {
  name: string
  /** Output seconds. */
  at: number
  on: 'bar' | 'beat' | 'off'
  /** The bar the moment is in (or opens), from 1, and the beat of it. */
  bar: number
  beat: number
  /** Seconds from that line to the moment. */
  off: number
}

/** Where output moments fall on a piece's lines, when the piece is entered `start` seconds in. */
export function onGrid(
  moments: { name: string; at: number }[],
  facts: Pick<MadeFacts, 'bar' | 'beat' | 'beatsPerBar'>,
  start: number,
): GridMoment[] {
  return moments.map((m) => {
    const t = m.at + start
    const n = Math.round(t / facts.bar)
    const offBar = t - n * facts.bar
    if (Math.abs(offBar) <= ON_LINE)
      return {
        name: m.name,
        at: m.at,
        on: 'bar',
        bar: n + 1,
        beat: 1,
        off: r3(offBar),
      }
    const k = Math.round(t / facts.beat)
    const offBeat = t - k * facts.beat
    return {
      name: m.name,
      at: m.at,
      on: Math.abs(offBeat) <= ON_LINE ? 'beat' : 'off',
      bar: Math.floor(k / facts.beatsPerBar) + 1,
      beat: (k % facts.beatsPerBar) + 1,
      off: r3(offBeat),
    }
  })
}

/** The grid reading as lines: the payoff alone, then the cuts counted, the wide ones named. */
export function gridWords(g: GridMoment[]): string[] {
  const line = (m: GridMoment) =>
    m.on === 'bar'
      ? `${m.name} (${m.at.toFixed(2)}s) is the downbeat of bar ${m.bar} (${ms(m.off)})`
      : m.on === 'beat'
        ? `${m.name} (${m.at.toFixed(2)}s) is bar ${m.bar}, beat ${m.beat} (${ms(m.off)})`
        : `${m.name} (${m.at.toFixed(2)}s) is on no line (nearest beat: bar ${m.bar}, beat ${m.beat}, ${ms(m.off)})`
  const out: string[] = []
  const payoff = g.find((m) => m.name === 'payoff')
  if (payoff) out.push(line(payoff))
  const cuts = g.filter((m) => m.name !== 'payoff')
  if (cuts.length) {
    const bars = cuts.filter((m) => m.on === 'bar').length
    const beats = cuts.filter((m) => m.on === 'beat').length
    const off = cuts.filter((m) => m.on === 'off')
    const shown = off.slice(0, 6)
    out.push(
      `of ${cuts.length} cut${cuts.length === 1 ? '' : 's'}, ${bars} on a bar line, ${beats} on a beat, ${off.length} on neither${off.length ? ` (${shown.map((m) => `${m.at.toFixed(2)}s ${ms(m.off)}`).join(', ')}${off.length > shown.length ? ', …' : ''})` : ''}`,
    )
  }
  return out
}
