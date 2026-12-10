import { describe, expect, it } from 'vitest'
import {
  READ_FIND_SECONDS,
  READ_MIN_SECONDS,
  READ_SECONDS_PER_WORD,
  readingSeconds,
  textReadingSeconds,
  wordCount,
} from '../reading'

describe('how long words on screen take to read', () => {
  it('is about three words a second after the moment it takes to find them, and never under two seconds', () => {
    expect(READ_MIN_SECONDS).toBe(2)
    expect(READ_SECONDS_PER_WORD).toBe(0.3)
    expect(READ_FIND_SECONDS).toBe(0.6)
    expect(readingSeconds(1)).toBe(2)
    expect(readingSeconds(4)).toBe(2)
    expect(readingSeconds(5)).toBeCloseTo(2.1, 6)
    expect(readingSeconds(10)).toBeCloseTo(3.6, 6)
    expect(readingSeconds(0)).toBe(2)
    expect(readingSeconds(-3)).toBe(2)
  })

  it('counts words as a reader meets them, whitespace apart', () => {
    expect(wordCount('Copy it: the secret is shown once')).toBe(7)
    expect(wordCount('  Copy   the\n secret  ')).toBe(3)
    expect(wordCount('')).toBe(0)
    expect(wordCount('   ')).toBe(0)
    expect(wordCount('{elapsed} later')).toBe(2)
  })

  it('reads a text by its words', () => {
    expect(textReadingSeconds('Go')).toBe(2)
    expect(
      textReadingSeconds(
        'Open the settings, then the keys page, then press Create key',
      ),
    ).toBeCloseTo(3.9, 6)
  })
})
