/**
 * Where the recorded page was, over the take: each address it reached and
 * the footage second it got there (`meta.pages`). It is what the browser
 * bar's address follows, so the bar names the page the footage shows.
 *
 * An address is kept as a take keeps any (origin and path, never a query
 * or a hash, which is where a token rides), so a change of query or hash
 * alone is no new page. Two sources feed it: the browser's own report of a
 * navigation, a route change inside one document included, and the address
 * read at each step's end, which catches a driver that reports none.
 */
import type { PageVisit } from '@vosjs/studio-core'

/** More addresses than any take visits; a page that rewrites its path on a timer stops here. */
export const PAGE_TRAIL_MAX = 500

export class PageTrail {
  private visits: PageVisit[] = []

  constructor(private readonly scrub: (url: string) => string) {}

  /**
   * The page is at `url` at footage second `t`. Nothing is added when it
   * is where the trail already stands, or when the address is not one a
   * take keeps (`about:blank` between two pages).
   */
  at(t: number, url: string): void {
    const kept = this.scrub(url)
    if (!kept || !/^https?:/i.test(kept)) return
    const last = this.visits[this.visits.length - 1]
    if (last && last.url === kept) return
    if (this.visits.length >= PAGE_TRAIL_MAX) return
    const sec = Math.max(last ? last.t : 0, +Math.max(0, t).toFixed(3))
    // Two addresses in one moment (a redirect on arrival): the page is
    // the later one.
    if (last && last.t === sec) last.url = kept
    else this.visits.push({ t: sec, url: kept })
    const prev = this.visits[this.visits.length - 2]
    if (prev && prev.url === this.visits[this.visits.length - 1].url)
      this.visits.pop()
  }

  list(): PageVisit[] {
    return this.visits.map((v) => ({ ...v }))
  }
}
