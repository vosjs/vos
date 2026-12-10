/**
 * How long each caption stays on screen, and when it begins, so that every
 * one can be read and no two are up at once.
 *
 * A caption is about its step: it lands as the step begins and leaves as
 * the step ends, unless its words need longer to be read, and then it stays
 * until they are (`textReadingSeconds`, the one rule the studio's check
 * holds a caption to as well). It gives way to the next caption with a
 * small gap and never outlives the clip it starts in.
 *
 * Steps can play close together (a click, then the field it opened a second
 * later), and the last step of a clip can leave less than a reading's worth
 * of footage. A caption with too little room AFTER its step begins EARLIER,
 * by exactly what it lacks, so it is read by the time it has to leave: it is
 * never cut short of its reading time and never left beside another. Only
 * one that would have to begin further ahead than `CAPTION_LEAD_MAX`, or
 * before its clip does, or that would be gone before its step starts, is
 * dropped, and said with the time it needs and the time it has. So is one
 * whose lead would reach the step of the caption before it: that caption is
 * up on its own step first.
 *
 * Walked from the last caption back, so each one gives way to where the
 * next caption that is actually kept begins; a dropped caption leaves and
 * the rest are fitted again. Pure: the input is never mutated.
 */
import {
  READ_MIN_SECONDS,
  textReadingSeconds,
  wordCount,
} from '@vosjs/studio-core'

/** The longest a caption stays up with its step, seconds; its reading time may be longer. */
export const CAPTION_MAX = 3
/** The gap between one caption leaving and the next arriving, seconds. */
export const CAPTION_GAP = 0.1
/** The furthest ahead of its step a caption may begin to be read in time, seconds. */
export const CAPTION_LEAD_MAX = 2
/** A caption begun early is still up this long into its own step, seconds. */
export const CAPTION_ON_STEP_MIN = 0.3

export interface CaptionSlot {
  /** Where its step begins (output seconds). */
  start: number
  /** Where the clip it starts in ends (the end of the film for the last). */
  end: number
  /** Where the clip it starts in begins; absent, the film's start. */
  from?: number
  /**
   * Where its step ends (output seconds): the caption leaves there, or once
   * its words are read when that is later. Absent: it stays as long as the
   * room allows.
   */
  until?: number
  /** Its words, for the reading time. */
  text?: string
}

export interface CaptionFit<T> {
  /**
   * The kept captions in playing order. `start` is where each begins,
   * which is its step's start unless it had to begin sooner (`lead`: the
   * seconds before its step, and `before`: what it had to be read ahead
   * of). `held` is the seconds it stays past its step's end because its
   * words take longer to read than the step lasts; one that begins early
   * carries `lead` alone.
   */
  kept: {
    item: T
    start: number
    duration: number
    held?: number
    lead?: number
    before?: 'next' | 'end'
    /** The seconds its words take to read. */
    need: number
  }[]
  /** The captions that could not be read in time, and why, in words. */
  dropped: { item: T; why: string }[]
}

const secs = (n: number): string => `${n.toFixed(2)}s`

export function fitCaptions<T>(
  items: T[],
  slotOf: (item: T) => CaptionSlot,
  opts: { max?: number; gap?: number; leadMax?: number } = {},
): CaptionFit<T> {
  const max = opts.max ?? CAPTION_MAX
  const gap = opts.gap ?? CAPTION_GAP
  const leadMax = opts.leadMax ?? CAPTION_LEAD_MAX
  type Entry = { item: T; slot: CaptionSlot }
  let live: Entry[] = items
    .map((item) => ({ item, slot: slotOf(item) }))
    .sort((a, b) => a.slot.start - b.slot.start)
  const order = new Map(live.map((e, i) => [e, i]))
  // A caption that cannot be read leaves, one at a time from the earliest,
  // and the rest are fitted again: the one after it no longer has to stand
  // clear of its step, and may now have the time it lacked.
  const gone: { entry: Entry; why: string }[] = []
  for (;;) {
    const pass = fitOnce(live, { max, gap, leadMax })
    if (!pass.out.length) {
      gone.sort((a, b) => order.get(a.entry)! - order.get(b.entry)!)
      return {
        kept: pass.kept,
        dropped: gone.map(({ entry, why }) => ({ item: entry.item, why })),
      }
    }
    const first = pass.out[0]
    gone.push(first)
    live = live.filter((e) => e !== first.entry)
  }
}

/** One walk from the last caption back, over the captions still in. */
function fitOnce<T>(
  live: { item: T; slot: CaptionSlot }[],
  { max, gap, leadMax }: { max: number; gap: number; leadMax: number },
): {
  kept: CaptionFit<T>['kept']
  out: { entry: { item: T; slot: CaptionSlot }; why: string }[]
} {
  const kept: CaptionFit<T>['kept'] = []
  const out: { entry: { item: T; slot: CaptionSlot }; why: string }[] = []
  let nextStart = Infinity
  for (let i = live.length - 1; i >= 0; i--) {
    const entry = live[i]
    const { item, slot } = entry
    const need =
      slot.text === undefined ? READ_MIN_SECONDS : textReadingSeconds(slot.text)
    // With its step, up to the longest a caption lingers, and never less
    // than its words take.
    const stepLen =
      slot.until === undefined ? Infinity : slot.until - slot.start
    const want = Math.max(need, Math.min(max, stepLen))
    // Where it has to be gone by: its clip's end, or the next caption.
    const byNext = nextStart - gap
    const before: 'next' | 'end' = byNext < slot.end ? 'next' : 'end'
    const limit = Math.min(slot.end, byNext)
    const room = limit - slot.start
    let start = slot.start
    let duration = Math.min(want, room)
    let lead = 0
    if (duration < need - 1e-9) {
      // Too little room after its step: begin sooner, by what it lacks.
      lead = need - room
      start = limit - need
      duration = need
      const from = slot.from ?? 0
      // The caption before it is up on its own step first.
      const clear =
        i > 0 ? live[i - 1].slot.start + CAPTION_ON_STEP_MIN + gap : -Infinity
      const words = slot.text === undefined ? '' : ` (${countWords(slot.text)})`
      const has = Math.max(0, room)
      const short = `it needs ${secs(need)} to be read${words} and has ${secs(has)} ${before === 'next' ? 'before the next caption' : 'before its clip ends'}`
      const more = `${secs(need - has)} more ${before === 'next' ? 'on its step (its ms)' : 'after its step (a wait step)'}, then a new recording, gives it room${fewerWords(need) ? '; so do fewer words' : ''}`
      const why =
        room < CAPTION_ON_STEP_MIN - 1e-9
          ? `${short}, so it would be gone as its step begins; ${more}`
          : lead > leadMax + 1e-9
            ? `${short}, and a caption begins at most ${secs(leadMax)} ahead of its step; ${more}`
            : start < from - 1e-9
              ? `${short}, and its clip begins only ${secs(Math.max(0, slot.start - from))} before its step; ${more}`
              : start < clear - 1e-9
                ? `${short}, and beginning sooner would take the caption before it off its own step; ${more}`
                : null
      if (why !== null) {
        out.unshift({ entry, why })
        continue
      }
    }
    const held = slot.until === undefined ? 0 : start + duration - slot.until
    kept.unshift({
      item,
      start: +Math.max(0, start).toFixed(3),
      duration: +duration.toFixed(3),
      need: +need.toFixed(2),
      // One that begins early is said once, as that: it has its reading
      // time and no more, and the same fix lets it sit on its step.
      ...(lead > 0.05
        ? { lead: +lead.toFixed(2), before }
        : held > 0.05
          ? { held: +held.toFixed(2) }
          : {}),
    })
    nextStart = start
  }
  return { kept, out }
}

/** Fewer words shorten a reading only above the floor nothing is read under. */
const fewerWords = (need: number): boolean => need > READ_MIN_SECONDS + 1e-9

function countWords(text: string): string {
  const n = wordCount(text)
  return `${n} ${n === 1 ? 'word' : 'words'}`
}

/**
 * A kept caption that stays past its step, in words, with both ways to let
 * it leave with the step: fewer words (an edit to the caption, no take;
 * left out when `need` is already the floor) or more time on the step (a
 * re-record). Never a shorter duration: that only takes the time its words
 * need to be read.
 */
export function heldLine(label: string, held: number, need?: number): string {
  // At the floor nothing is read under, fewer words buy no time.
  const words =
    need === undefined || fewerWords(need)
      ? `shorten its words (about three are read in a second, and nothing in under ${READ_MIN_SECONDS} s) or `
      : ''
  return `${label} stays ${held.toFixed(2)}s past its step to be read; to let it leave with the step, ${words}give its step more time (its ms, then record again). Do not cut its duration: the words need that time`
}

/**
 * A kept caption that begins before its step, in words: there was not the
 * time to read it between its step and what it must be gone before, so it
 * was given the time ahead of the step, never dropped or cut short.
 */
export function ledLine(
  label: string,
  lead: number,
  need: number,
  before: 'next' | 'end',
): string {
  return `${label} begins ${lead.toFixed(2)}s before its step so it can be read (${need.toFixed(2)}s) before ${before === 'next' ? 'the next caption' : 'its clip ends'}; to let it begin with the step, give ${before === 'next' ? 'the step more time (its ms' : 'the take more time after the step (a wait step'}, then record again)${fewerWords(need) ? ' or use fewer words' : ''}. Do not cut its duration: the words need that time`
}
