/**
 * What a plan left out is a list under a count, one reason per line, so it
 * is read as things to fix and not as a clause of the line that says the
 * plan worked.
 */
import { describe, expect, it } from 'vitest'
import { captionsNotLanded, leftOutLines } from '../stepCaptions'

describe('what a plan left out', () => {
  it('is nothing when nothing was left out', () => {
    expect(captionsNotLanded({ skipped: [] })).toBe('')
    expect(leftOutLines([], { one: 'thing', many: 'things' })).toBe('')
  })

  it('is one line per caption under a count', () => {
    expect(
      captionsNotLanded({
        skipped: [
          'step "share": the cut leaves it out',
          'step "ready" of m1: the recorder skipped it',
        ],
      }),
    ).toBe(
      '\n  2 step captions NOT landed:' +
        '\n    step "share": the cut leaves it out' +
        '\n    step "ready" of m1: the recorder skipped it',
    )
  })

  it('counts one as one, and takes the indent it is given', () => {
    expect(
      captionsNotLanded({ skipped: ['step 3: the cut leaves it out'] }),
    ).toBe('\n  1 step caption NOT landed:\n    step 3: the cut leaves it out')
    expect(
      leftOutLines(
        ['a: why'],
        { one: 'thing NOT proposed', many: 'x' },
        '    ',
      ),
    ).toBe('\n    1 thing NOT proposed:\n      a: why')
  })

  it('keeps a reason that holds a semicolon on its own line', () => {
    // Joined with "; " this read as two things left out.
    const out = captionsNotLanded({
      skipped: ['step 1: too short; the next caption starts 0.4s after it'],
    })
    expect(out.split('\n')).toHaveLength(3)
  })
})
