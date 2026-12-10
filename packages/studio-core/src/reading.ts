/**
 * How long words on screen take to read: ONE rule, for whoever lands a
 * caption and whoever checks one. Words are read at about three a second,
 * as subtitles are paced, after the moment it takes to find them, and
 * nothing is read in under two seconds.
 *
 * It is a floor on the time a caption is on screen, never a ceiling: a
 * caption may stay longer. Words are counted as a reader meets them,
 * whitespace apart, from the text as written.
 */

/** Nothing on screen is read in less, seconds. */
export const READ_MIN_SECONDS = 2
/** About three words a second, as subtitles are paced. */
export const READ_SECONDS_PER_WORD = 0.3
/** The moment it takes to find the words before reading them, seconds. */
export const READ_FIND_SECONDS = 0.6

/** The words in `text`, whitespace apart. */
export function wordCount(text: string): number {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat ? flat.split(' ').length : 0
}

/** How long `words` words take to read, seconds. */
export function readingSeconds(words: number): number {
  return Math.max(
    READ_MIN_SECONDS,
    READ_FIND_SECONDS + Math.max(0, words) * READ_SECONDS_PER_WORD,
  )
}

/** How long `text` takes to read, seconds. */
export function textReadingSeconds(text: string): number {
  return readingSeconds(wordCount(text))
}
