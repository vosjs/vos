/**
 * A mask for something that may not appear in a given take (a toast, a
 * banner) is marked `optional`: reaching nothing is then no miss, and
 * `--strict` does not fail on it. And the blur's style rule is keyed on the
 * mark alone, so a mask whose selector is a list blurs what it marked and
 * nothing it swapped for words.
 */
import { describe, expect, it } from 'vitest'
import { ExposureLog, maskInitScript } from '../exposure'
import { validateActions } from '../actions'
import { maskMisses, optionalMaskNote, strictFails } from '../run'
import type { RecordResult } from '@vosjs/render-core/record'

const steps = [{ do: 'wait', ms: 100 }]

describe('an optional mask', () => {
  it('validates as true or false, and nothing else', () => {
    expect(
      validateActions({
        steps,
        mask: [
          { selector: '.toast', optional: true },
          { selector: '.account', optional: false },
        ],
      }),
    ).toEqual([])
    expect(
      validateActions({
        steps,
        mask: [{ selector: '.toast', optional: 'yes' }],
      }),
    ).toEqual([
      'mask[0]: optional must be true or false (true for something that may not appear in this take, a toast or a banner)',
    ])
  })

  it('is carried into the take’s report, and only when set', () => {
    const rules = [
      { selector: '.toast', optional: true },
      { selector: '.account', optional: false },
      { selector: '.card' },
    ]
    const log = new ExposureLog(rules)
    log.add(0, { maskHits: { '.toast': 0, '.account': 1, '.card': 0 } })
    expect(log.masks(rules)).toEqual([
      { selector: '.toast', as: 'blur', hits: 0, optional: true },
      { selector: '.account', as: 'blur', hits: 1 },
      { selector: '.card', as: 'blur', hits: 0 },
    ])
  })

  it('is no miss when it reached nothing; a plain mask still is', () => {
    const masks = [
      { selector: '.toast', hits: 0, optional: true },
      { selector: '.card', hits: 0 },
      { selector: '.account', hits: 2 },
    ]
    expect(maskMisses({ masks })).toEqual(['.card'])
    expect(maskMisses({ masks: [masks[0], masks[2]] })).toEqual([])
    expect(maskMisses({})).toEqual([])
  })

  it('does not fail --strict, where a plain mask that hid nothing does', () => {
    const rec = (masks: unknown[]): RecordResult =>
      ({
        skipped: [],
        disabled: [],
        capped: false,
        masks,
        navTimeout: false,
        meta: { steps: [] },
      }) as unknown as RecordResult
    expect(
      strictFails(rec([{ selector: '.toast', hits: 0, optional: true }])),
    ).toBe(false)
    expect(strictFails(rec([{ selector: '.toast', hits: 0 }]))).toBe(true)
    // One optional and idle beside one plain and missed: still a failure.
    expect(
      strictFails(
        rec([
          { selector: '.toast', hits: 0, optional: true },
          { selector: '.card', hits: 0 },
        ]),
      ),
    ).toBe(true)
  })

  it('is still named when it reached nothing, as information', () => {
    expect(
      optionalMaskNote({
        masks: [{ selector: '.toast', hits: 0, optional: true }],
      }),
    ).toBe(
      'optional mask ".toast" reached nothing in this take: what it is for did not appear',
    )
    expect(
      optionalMaskNote({
        masks: [
          { selector: '.toast', hits: 0, optional: true },
          { selector: '.banner', hits: 0, optional: true },
          { selector: '.card', hits: 0 },
        ],
      }),
    ).toBe(
      'optional masks ".toast", ".banner" reached nothing in this take: what they are for did not appear',
    )
    // One that did hide something says nothing.
    expect(
      optionalMaskNote({
        masks: [{ selector: '.toast', hits: 1, optional: true }],
      }),
    ).toBe('')
  })
})

describe('the mask’s blur rule', () => {
  it('is keyed on the mark alone, never spliced onto the selector', () => {
    const src = maskInitScript([
      { selector: '.toast, .banner', as: 'text', text: 'hidden' },
      { selector: '.card:has(> b)' },
    ])
    expect(() => new Function(src)).not.toThrow()
    const css = /const BASE = '([^']*)'/.exec(src)?.[1]
    expect(css).toBe(
      '[data-vos-masked="blur"]{filter:blur(7px) !important;user-select:none !important}[data-vos-masked="fill"]{user-select:none !important;clip-path:border-box}',
    )
    // A fill's own rule is keyed on its mark too, and names a filter by number.
    expect(src).toContain(
      `'[data-vos-fill="' + n + '"]{filter:url(#__vos-fill-' + n + ') !important}'`,
    )
    // A list with the mark appended would have blurred every .toast, marked
    // or not, the ones swapped for words included.
    expect(src).not.toContain('.toast, .banner[data-vos-masked')
  })
})
