/**
 * What `vos validate` says of a page's sound an edit to the cut left
 * behind: where the clip is, where its moment plays now, how far apart in
 * which direction, and the verb that places it again.
 */
import { describe, expect, it } from 'vitest'
import { withPageSound } from '@vosjs/render-core/record'
import { stalePageSoundWarnings } from '../pageSoundCheck'
import type { ProjectDoc } from '@vosjs/studio-core'

const played = [
  {
    src: 'https://app.test/voice.mp3',
    file: 'page-sound/voice.mp3',
    duration: 3,
    intervals: [{ at: 12, from: 0, to: 3 }],
  },
]
const take = (): ProjectDoc =>
  withPageSound(
    {
      source: { meta: { durationMs: 20_000 } },
      segments: [{ in: 0, out: 20 }],
      audio: [],
    } as unknown as ProjectDoc,
    played,
  )

describe('validate’s read of page sound', () => {
  it('says nothing when every clip is in place', () => {
    expect(stalePageSoundWarnings(take(), played, 'film')).toEqual([])
  })

  it('says a clip is late after a speed-up before it, by how much, and what to run', () => {
    const d = take()
    d.speed = [{ id: 'fast', in: 2, out: 9, rate: 2, source: 'manual' }]
    expect(stalePageSoundWarnings(d, played, 'film')).toEqual([
      'page sound page-1-1 starts at 12.00s, but the cut now plays the moment it was heard at 8.50s: it is 3.50s late',
      "the cut changed after that clip was placed (a speed span, a trim, a segment moved). Audio is placed in output seconds and does not follow an edit to the cut: vos plan film places a page's sound again, and keeps every clip you added",
    ])
  })

  it('says a clip is early after a slow-down before it', () => {
    const d = take()
    d.speed = [{ id: 'slow', in: 2, out: 6, rate: 0.5, source: 'manual' }]
    const [first] = stalePageSoundWarnings(d, played, 'film')
    expect(first).toBe(
      'page sound page-1-1 starts at 12.00s, but the cut now plays the moment it was heard at 16.00s: it is 4.00s early',
    )
  })
})
