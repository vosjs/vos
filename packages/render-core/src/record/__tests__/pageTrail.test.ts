import { describe, expect, it } from 'vitest'
import { PAGE_TRAIL_MAX, PageTrail } from '../pageTrail'
import { publicUrl } from '../recorder'

// Where the recorded page was, over the take: what the browser bar's
// address follows.

describe('PageTrail', () => {
  it('keeps each address the page reached, with the second it got there', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home')
    trail.at(4.2004, 'http://localhost:3000/settings')
    trail.at(8.5, 'http://localhost:3000/settings/billing')
    expect(trail.list()).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 4.2, url: 'http://localhost:3000/settings' },
      { t: 8.5, url: 'http://localhost:3000/settings/billing' },
    ])
  })

  it('never keeps a query or a hash, so a change of either is no new page', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home?token=secret')
    trail.at(1, 'http://localhost:3000/home?token=secret&tab=2')
    trail.at(2, 'http://localhost:3000/home#section')
    trail.at(3, 'http://localhost:3000/reset?code=abc123')
    expect(trail.list()).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 3, url: 'http://localhost:3000/reset' },
    ])
    expect(JSON.stringify(trail.list())).not.toMatch(/secret|abc123/)
  })

  it('says an address once, however often it is reported', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home')
    // The browser's own report, then the same address read at a step's end.
    trail.at(2, 'http://localhost:3000/a')
    trail.at(2.6, 'http://localhost:3000/a')
    expect(trail.list()).toHaveLength(2)
  })

  it('takes the later of two addresses in one moment, a redirect on arrival', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/')
    trail.at(0, 'http://localhost:3000/home')
    trail.at(3, 'http://localhost:3000/go')
    trail.at(3, 'http://localhost:3000/landed')
    expect(trail.list()).toEqual([
      { t: 0, url: 'http://localhost:3000/home' },
      { t: 3, url: 'http://localhost:3000/landed' },
    ])
    // Back where it was, in the same moment: no visit at all.
    const back = new PageTrail(publicUrl)
    back.at(0, 'http://localhost:3000/home')
    back.at(2, 'http://localhost:3000/a')
    back.at(2, 'http://localhost:3000/home')
    expect(back.list()).toEqual([{ t: 0, url: 'http://localhost:3000/home' }])
  })

  it('leaves out an address a take does not keep', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home')
    trail.at(1, 'about:blank')
    trail.at(2, 'chrome-error://chromewebdata/')
    trail.at(3, 'not a url')
    expect(trail.list()).toEqual([{ t: 0, url: 'http://localhost:3000/home' }])
  })

  it('never runs backwards, whatever order the reports land in', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home')
    trail.at(5, 'http://localhost:3000/a')
    trail.at(4, 'http://localhost:3000/b')
    const t = trail.list().map((v) => v.t)
    expect(t).toEqual([...t].sort((a, b) => a - b))
  })

  it('stops at its ceiling on a page that rewrites its path on a timer', () => {
    const trail = new PageTrail(publicUrl)
    for (let i = 0; i < PAGE_TRAIL_MAX + 50; i++)
      trail.at(i / 10, `http://localhost:3000/tick/${i}`)
    expect(trail.list()).toHaveLength(PAGE_TRAIL_MAX)
  })

  it('hands back a copy', () => {
    const trail = new PageTrail(publicUrl)
    trail.at(0, 'http://localhost:3000/home')
    trail.list()[0].url = 'changed'
    expect(trail.list()[0].url).toBe('http://localhost:3000/home')
  })
})
