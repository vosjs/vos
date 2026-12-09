/**
 * What a signed-in take SHOWS. Getting past the login is half the problem;
 * the other half is that the account's own data is now in the frame: an
 * email address in the header, a key on a settings page, a card number.
 * Asking nicely does not hold this line (a person asked to sign in with a
 * demo account signs in as themselves, because it is the account they have),
 * so the recorder looks.
 *
 * Two pieces, both run IN the page:
 *
 * - the EXPOSURE scan reads the text that is visible in the viewport after
 *   each step and reports the KIND of thing it saw and where. Never the
 *   string itself: a report that quotes the secret is a second leak.
 * - a MASK hides a selector before the first frame is captured and keeps it
 *   hidden across navigations and re-renders, so the real value is never in
 *   a frame, never in the recording, never pushed. `as: 'text'` swaps the
 *   words (a product reads better than a redaction); `as: 'blur'` blurs;
 *   `as: 'fill'` covers with one flat colour, where a blur's shapes would
 *   still say too much.
 *
 * The matchers are ONE plain-JavaScript source string, evaluated in the page
 * and, by the tests, in Node: a function serialized out of a bundle picks up
 * the bundler's `__name` helper and dies in the page, and two copies of a
 * regex drift.
 */
import type { RecordingMeta } from '@vosjs/studio-core'

export type ExposureKind = 'email' | 'key' | 'card' | 'card-tail'
export type Exposure = NonNullable<RecordingMeta['exposures']>[number]
export type MaskReport = NonNullable<RecordingMeta['masks']>[number]
export type Notice = NonNullable<RecordingMeta['notices']>[number]
/** A notice as one scan reports it. */
export type ScannedNotice = Omit<Notice, 'step' | 'seen'>

export interface MaskRule {
  selector: string
  /** On a stage of several desktop apps: the app the element is in. */
  app?: string
  /**
   * `blur` (default) blurs the element; `text` swaps its words for `text`;
   * `fill` covers it with one flat colour, so not even its shapes read.
   */
  as?: 'blur' | 'text' | 'fill'
  text?: string
  /**
   * With `as: 'fill'`: the colour, `#rgb` or `#rrggbb`. Absent, the cover
   * takes the colour behind what it covers (the element's own background,
   * else the nearest ancestor's), which is what a desktop take's mask does.
   */
  color?: string
  /**
   * For something that may not appear in a given take (a toast, a banner, a
   * dialog one path opens): reaching no element is then no miss, and
   * `--strict` does not fail on it. It is hidden the moment it does appear,
   * like any mask. Never for what is always on the page: there a mask that
   * reached nothing means the selector is wrong and the thing is showing.
   */
  optional?: boolean
}

/** A fill's colour as a script may write it: `#rgb` or `#rrggbb`, nothing else. */
export function isFillColor(value: unknown): value is string {
  return (
    typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
  )
}

/**
 * `kindsIn(text)` → the kinds of sensitive-looking strings in `text`.
 *
 * - email: any address, EXCEPT one on a domain that can reach no one
 *   (example.com/.org/.net, and the reserved .test/.example/.invalid/
 *   .localhost TLDs), which is what demo data should use.
 * - key: the prefixes of keys people actually paste into dashboards, and a
 *   JWT's three base64url parts.
 * - card: 13 to 19 digits that pass the Luhn check, so an order number or a
 *   phone number is not a card.
 * - card-tail: a masked number's visible tail (•••• 4242).
 */
export const EXPOSURE_MATCHERS_SRC = `(() => {
  const EMAIL = /[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\\.)+[A-Za-z]{2,})/g
  const SAFE_HOST = /(^|\\.)example\\.(com|org|net)$|\\.(test|example|invalid|localhost)$/i
  const KEY = new RegExp([
    '\\\\b[srp]k_(?:live|test)_[A-Za-z0-9]{8,}',
    '\\\\bgh[pousr]_[A-Za-z0-9]{20,}',
    '\\\\bgithub_pat_[A-Za-z0-9_]{20,}',
    '\\\\bxox[abprs]-[A-Za-z0-9-]{10,}',
    '\\\\bAKIA[0-9A-Z]{16}\\\\b',
    '\\\\bAIza[0-9A-Za-z_-]{30,}',
    '\\\\bvos_(?:sk|rg|ho)_[A-Za-z0-9]{8,}',
    '\\\\beyJ[A-Za-z0-9_-]{8,}\\\\.eyJ[A-Za-z0-9_-]{8,}\\\\.[A-Za-z0-9_-]{8,}',
  ].join('|'))
  const CARD = /(?:^|[^0-9])((?:[0-9][ -]?){12,18}[0-9])(?![0-9])/g
  const TAIL = /[\\u2022\\u00b7*xX]{2,}[ -]?[0-9]{4}(?![0-9])/
  const luhn = (digits) => {
    let sum = 0, alt = false
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = digits.charCodeAt(i) - 48
      if (alt) { d *= 2; if (d > 9) d -= 9 }
      sum += d; alt = !alt
    }
    return sum % 10 === 0
  }
  const kindsIn = (text) => {
    const kinds = []
    if (!text || text.length < 6) return kinds
    EMAIL.lastIndex = 0
    for (let m; (m = EMAIL.exec(text)); ) {
      if (!SAFE_HOST.test(m[1])) { kinds.push('email'); break }
    }
    if (KEY.test(text)) kinds.push('key')
    CARD.lastIndex = 0
    for (let m; (m = CARD.exec(text)); ) {
      const digits = m[1].replace(/[ -]/g, '')
      if (digits.length >= 13 && digits.length <= 19 && !/^0+$/.test(digits) && luhn(digits)) { kinds.push('card'); break }
    }
    if (TAIL.test(text)) kinds.push('card-tail')
    return kinds
  }
  return { kindsIn }
})()`

/**
 * The INFORMATION the scan reports beside the exposures (never a failure):
 * the signed-in account's own display name, wherever the frame shows it,
 * and a list of the account's recent items. Runs inside EXPOSURE_PROBE,
 * after `seen` and before any selector is made: it sets `acct`, which
 * `quiet` then keeps out of every selector. Never `$` + `{` in here: it is
 * spliced into a template.
 *
 * The name is read conservatively, from where apps say whose account it
 * is: a line that greets or names the account ("Signed in as …",
 * "Welcome back, …"), the label of an account menu ("Account menu for …"),
 * or the words on the account menu's own trigger (the button that opens
 * a menu and holds the avatar), which are SURE; or a name-like label on an avatar (an image's alt, a
 * button holding the picture), which MAY be the name.
 */
export const NOTICE_SRC = String.raw`const notices = () => {
    // A label made only of these words is the control's, never a person's:
    // "Account menu", "Open user menu", "Profile settings".
    const UI_WORDS = new Set(['account', 'accounts', 'profile', 'profiles', 'menu', 'user', 'users', 'settings', 'setting', 'avatar', 'open', 'close', 'toggle', 'show', 'hide', 'the', 'my', 'your', 'me', 'you', 'home', 'guest', 'admin', 'team', 'workspace', 'dashboard', 'sign', 'signed', 'in', 'out', 'log', 'logged', 'logout', 'login', 'help', 'search', 'notification', 'notifications', 'more', 'options', 'option', 'button', 'dropdown', 'picture', 'image', 'photo', 'main', 'navigation', 'nav', 'preferences', 'switch', 'manage'])
    const nameLike = (v) => {
      if (!v) return null
      const t = v.replace(/\s+/g, ' ').trim().replace(/[!.,:]+$/, '')
      if (t.length < 2 || t.length > 40 || /[@\d<>/|]/.test(t)) return null
      if (!/^\p{Lu}[\p{L}'’.-]*(?: \p{L}[\p{L}'’.-]*){0,3}$/u.test(t)) return null
      if (t.toLowerCase().split(' ').every((w) => UI_WORDS.has(w))) return null
      return t
    }
    const GREETING = /^(?:signed in as|logged in as|welcome back,?|welcome,|hi,|hello,|hey,)\s+(.+)$/i
    const LABELS = [
      /^(?:account|user|profile)(?: menu)?(?: for|:|,| -)\s*(.+)$/i,
      /^open (?:the )?(?:user|account|profile) menu(?: for|,|:)?\s*(.+)$/i,
      /^(.+?)[’']s? (?:account|profile|avatar)$/i,
    ]
    const avatarish = (el) => el.tagName === 'IMG' || !!el.querySelector('img, svg') || /avatar/i.test(String(el.className || '') + ' ' + (el.getAttribute('data-testid') || ''))
    let sure = false
    const texts = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
    for (let n; !acct && (n = texts.nextNode()); ) {
      const el = n.parentElement
      if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue
      const line = (el.textContent || '').replace(/\s+/g, ' ').trim()
      if (line.length > 80) continue
      const m = GREETING.exec(line)
      const who = m && nameLike(m[1])
      if (who && seen(el)) { acct = who; sure = true }
    }
    let maybe = null
    if (!acct) {
      for (const el of document.querySelectorAll('[aria-label], img[alt], [title]')) {
        const label = el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || ''
        const box = el.closest('button, a, [role="button"], [aria-haspopup]') || el
        if (!seen(el) && !seen(box)) continue
        let hit = null
        for (const rx of LABELS) { const m = rx.exec(label.trim()); if (m && (hit = nameLike(m[1]))) break }
        if (hit) { acct = hit; sure = true; break }
        if (!maybe && (avatarish(el) || avatarish(box)) && box !== el.ownerDocument.body) maybe = nameLike(label)
      }
    }
    // The account menu's TRIGGER, whose own words are the name: a control
    // that opens a menu and holds the avatar, or one labelled as the
    // account's. The name-like line among its words (an address there is
    // an exposure already, and never a name).
    if (!acct) {
      const TRIGGER_LABEL = /(account|user|profile|avatar)/i
      for (const el of document.querySelectorAll('button, a, [role="button"], [aria-haspopup]')) {
        const label = (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '')
        const trigger = (el.hasAttribute('aria-haspopup') && avatarish(el)) || TRIGGER_LABEL.test(label)
        if (!trigger || !seen(el)) continue
        const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n; !acct && (n = words.nextNode()); ) {
          const who = nameLike(n.nodeValue)
          if (who && n.parentElement && seen(n.parentElement)) { acct = who; sure = true }
        }
        if (acct) break
      }
    }
    if (!acct && maybe) acct = maybe
    const found = []
    if (acct) {
      const places = [], at = new Set()
      const walk = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
      for (let n; (n = walk.nextNode()) && places.length < 20; ) {
        const el = n.parentElement
        if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue
        if (!(n.nodeValue || '').includes(acct)) continue
        const r = seen(el)
        if (!r) continue
        const selector = name(el)
        if (at.has(selector)) continue
        at.add(selector)
        places.push({ selector, rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } })
      }
      if (places.length) found.push({ kind: 'account-name', sure, places })
    }
    const RECENT = /^(recents?|recently (?:viewed|opened|visited|edited)|history|recent (?:files|projects|documents|items|pages|boards|chats|conversations|searches))$/i
    const ITEMS = 'a[href], [role="link"], [role="menuitem"], [role="treeitem"], [role="option"]'
    const listed = new Set()
    for (const el of document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"], summary, div, span, p, li, label, strong, button, a')) {
      if (el.children.length > 2) continue
      const word = (el.textContent || '').replace(/\s+/g, ' ').trim()
      if (word.length > 40 || !RECENT.test(word)) continue
      // A nav link that happens to say History is a page, not a list.
      if (/^(A|BUTTON)$/.test(el.tagName) && !el.hasAttribute('aria-expanded')) continue
      if (!seen(el)) continue
      for (const c of [el.nextElementSibling, el.parentElement && el.parentElement.nextElementSibling, el.parentElement]) {
        if (!c || c === document.body) continue
        const items = [...c.querySelectorAll(ITEMS)].filter((x) => x !== el && !x.contains(el) && seen(x))
        if (items.length < 3) continue
        const r = seen(c)
        if (!r) continue
        const selector = name(c)
        if (!listed.has(selector)) {
          listed.add(selector)
          found.push({ kind: 'personal-list', heading: word, selector, items: items.length, rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } })
        }
        break
      }
      if (listed.size >= 5) break
    }
    return found
  }
  // Read before any selector is made, so none of them quotes the name.
  const noticeList = notices()`

/**
 * The scan: visible text in the viewport, plus the values of text inputs.
 * Skips anything inside a masked element, password fields, and text the eye
 * cannot see. Reports kind + a selector-ish name for the element + its rect.
 */
export const EXPOSURE_PROBE = `(() => {
  const { kindsIn } = ${EXPOSURE_MATCHERS_SRC}
  const vw = innerWidth, vh = innerHeight
  // A selector that reaches THIS element and no other, so it can be pasted
  // into "mask" as it is: climb until the path is unique, and say which
  // sibling wherever a tag-and-class alone would match several. What the
  // page wrote for people and tests comes first (an id, a test id, an
  // aria-label, a field's name or placeholder); utility classes are a
  // layout's, and they come last. A value that itself holds what the scan
  // looks for is never used: the selector would quote it.
  const attr = (v) => '"' + v.replace(/\\\\/g, '\\\\\\\\').replace(/"/g, '\\\\"') + '"'
  // The signed-in account's own name, once the notices have read it: a
  // selector never quotes it either.
  let acct = null
  const quiet = (v) => !!v && v.length <= 80 && !kindsIn(v).length && !(acct && v.toLowerCase().includes(acct.toLowerCase()))
  const segment = (el) => {
    const tag = el.tagName.toLowerCase()
    if (el.id && /^[A-Za-z_][\\w-]*$/.test(el.id) && !/\\d{2,}/.test(el.id) && quiet(el.id)) return tag + '#' + el.id
    const tid = el.getAttribute('data-testid')
    if (quiet(tid)) return tag + '[data-testid=' + attr(tid) + ']'
    const label = el.getAttribute('aria-label')
    if (quiet(label)) return tag + '[aria-label=' + attr(label) + ']'
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
      const nm = el.getAttribute('name')
      if (quiet(nm)) return tag + '[name=' + attr(nm) + ']'
      const ph = el.getAttribute('placeholder')
      if (quiet(ph)) return tag + '[placeholder=' + attr(ph) + ']'
    }
    const cls = [...el.classList].filter((c) => /^[A-Za-z_-][\\w-]*$/.test(c)).slice(0, 2)
    let seg = el.tagName.toLowerCase() + (cls.length ? '.' + cls.join('.') : '')
    const p = el.parentElement
    if (p && [...p.children].filter((c) => c.matches(seg)).length > 1)
      seg += ':nth-child(' + ([...p.children].indexOf(el) + 1) + ')'
    return seg
  }
  const name = (el) => {
    const parts = []
    for (let cur = el; cur && cur !== document.body && cur !== document.documentElement; cur = cur.parentElement) {
      parts.unshift(segment(cur))
      let n = 2
      try { n = document.querySelectorAll(parts.join(' > ')).length } catch {}
      // a bare tag is unique HERE and nowhere else: give it its parent too
      const bare = parts.length === 1 && !/[#.\\[]/.test(parts[0])
      if ((n === 1 && !bare) || parts.length >= 5) break
    }
    return parts.join(' > ')
  }
  const seen = (el) => {
    if (el.closest('[data-vos-masked]')) return null
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return null
    if (r.bottom <= 0 || r.right <= 0 || r.top >= vh || r.left >= vw) return null
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return null
    return r
  }
  ${NOTICE_SRC}
  const out = [], keys = new Set()
  const add = (el, text) => {
    const kinds = kindsIn(text)
    if (!kinds.length) return
    const r = seen(el)
    if (!r) return
    const selector = name(el)
    for (const kind of kinds) {
      const k = kind + '|' + selector
      if (keys.has(k) || out.length >= 40) continue
      keys.add(k)
      out.push({ kind, selector, rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } })
    }
  }
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
  for (let n; (n = walker.nextNode()); ) {
    const el = n.parentElement
    if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue
    add(el, n.nodeValue)
  }
  for (const el of document.querySelectorAll('input, textarea')) {
    if (/^(password|hidden|file|checkbox|radio)$/.test(el.type)) continue
    add(el, el.value)
  }
  const hits = {}
  for (const [sel, n] of Object.entries(window.__vosMaskHits || {})) hits[sel] = n
  return { exposures: out, maskHits: hits, notices: noticeList }
})()`

/**
 * The mask, as an init script: it runs at document start on EVERY navigation,
 * so a masked value is hidden before the page's first paint, and a
 * MutationObserver re-applies it after a client-side re-render. A form
 * control is blurred even when `as: 'text'` was asked for: writing into an
 * input would change what the app submits.
 *
 * The blur's rule is keyed on the MARK alone (`data-vos-masked="blur"`),
 * never on the mask's selector: a selector with a mark appended is a
 * different selector when it is a list (`.toast, .banner` + the mark blurs
 * every `.toast` marked or not, so one swapped for words was blurred too),
 * and one a stylesheet cannot parse would drop the rule and blur nothing.
 *
 * A FILL is a filter too, never a restyle: an SVG flood over the element's
 * own box, one filter a colour. A filter covers whatever the element
 * paints (words, a picture, a frame, a canvas, a field's value, its
 * children) without touching its layout, its style attribute or what the
 * app reads back, where "background + transparent text" leaves an image,
 * a canvas and a frame showing. The colour is the rule's, else the colour
 * BEHIND the element (its own background, else the nearest ancestor's),
 * read again on every pass, and on a theme switch, so the cover follows it.
 * The filters live in one zero-size <svg> on the root element, outside
 * <body>, where an app that re-renders its body does not remove them, and
 * are put back if a document swap does.
 */
export function maskInitScript(masks: MaskRule[]): string {
  const rules = masks.map((m) => ({
    selector: m.selector,
    as: m.as === 'text' ? 'text' : m.as === 'fill' ? 'fill' : 'blur',
    text: m.text ?? '',
    color: m.as === 'fill' && isFillColor(m.color) ? m.color : '',
  }))
  return `(() => {
  const RULES = ${JSON.stringify(rules)}
  const hits = (window.__vosMaskHits = window.__vosMaskHits || {})
  for (const r of RULES) hits[r.selector] = hits[r.selector] || 0
  const BASE = '[data-vos-masked="blur"]{filter:blur(7px) !important;user-select:none !important}[data-vos-masked="fill"]{user-select:none !important;clip-path:border-box}'
  const SVG = 'http://www.w3.org/2000/svg'
  // Every colour a fill has used, in order: its place is its filter's number.
  const fills = []
  const fillOf = (color) => {
    let n = fills.indexOf(color)
    if (n < 0) n = fills.push(color) - 1
    return String(n)
  }
  // The colour behind an element: the first background up from it that is
  // not see-through. Where the page declares none it is the browser's own
  // ground, white or (a page that asked for the dark scheme) near black.
  const behind = (el) => {
    try { return ground(el) } catch { return 'rgb(255,255,255)' }
  }
  const ground = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor
      if (!c || c === 'transparent') continue
      const m = /^rgba?\\(([^)]+)\\)$/.exec(c)
      if (!m) { if (!/\\/\\s*0(\\.0+)?\\s*\\)$/.test(c)) return c; continue }
      const p = m[1].split(/[\\s,\\/]+/).filter(Boolean).map(Number)
      if (p.length < 4 || p[3] >= 0.5) return 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')'
    }
    const scheme = getComputedStyle(document.documentElement).colorScheme || ''
    const dark = /dark/.test(scheme) && (!/light/.test(scheme) || matchMedia('(prefers-color-scheme: dark)').matches)
    return dark ? 'rgb(18,18,18)' : 'rgb(255,255,255)'
  }
  const paint = () => {
    const root = document.head || document.documentElement
    if (!root) return
    const css = BASE + fills.map((_, n) => '[data-vos-fill="' + n + '"]{filter:url(#__vos-fill-' + n + ') !important}').join('')
    let style = document.getElementById('__vos-mask-style')
    if (!style) {
      style = document.createElement('style')
      style.id = '__vos-mask-style'
      root.appendChild(style)
    }
    if (style.textContent !== css) style.textContent = css
    if (!fills.length || !document.documentElement) return
    let svg = document.getElementById('__vos-mask-fills')
    if (!svg) {
      svg = document.createElementNS(SVG, 'svg')
      svg.id = '__vos-mask-fills'
      svg.setAttribute('aria-hidden', 'true')
      svg.setAttribute('width', '0')
      svg.setAttribute('height', '0')
      svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none')
      document.documentElement.appendChild(svg)
    }
    for (let n = svg.childElementCount; n < fills.length; n++) {
      const f = document.createElementNS(SVG, 'filter')
      f.id = '__vos-fill-' + n
      f.setAttribute('x', '0'); f.setAttribute('y', '0')
      f.setAttribute('width', '1'); f.setAttribute('height', '1')
      f.setAttribute('color-interpolation-filters', 'sRGB')
      const flood = document.createElementNS(SVG, 'feFlood')
      flood.setAttribute('flood-color', fills[n])
      flood.setAttribute('flood-opacity', '1')
      f.appendChild(flood)
      svg.appendChild(f)
    }
  }
  // A cover that takes the colour behind it follows a theme switch: that is
  // a class or an attribute on the root or the body (or the system's
  // setting), which adds and removes nothing, so no pass would run. Watched
  // from every pass, since a document written again has a new root.
  const AUTO = RULES.some((r) => r.as === 'fill' && !r.color)
  let themed = null
  const watch = () => {
    if (!AUTO) return
    if (!themed) {
      // Once more a moment later, for a background that fades over.
      const again = () => { apply(); setTimeout(apply, 350) }
      // Never for a mark of our own: a rule that matches the root or the
      // body would otherwise call this pass from inside itself, for ever.
      themed = new MutationObserver((seen) => { if (seen.some((m) => !/^data-vos-/.test(m.attributeName || ''))) again() })
      try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again) } catch {}
    }
    for (const n of [document.documentElement, document.body]) if (n) themed.observe(n, { attributes: true })
  }
  const apply = () => {
    watch()
    // What any fill names stays a fill: where two masks reach one element
    // the stronger one holds, whichever the script wrote first.
    const filled = new Set()
    for (const r of RULES) {
      if (r.as !== 'fill') continue
      try { for (const el of document.querySelectorAll(r.selector)) filled.add(el) } catch {}
    }
    for (const r of RULES) {
      let found
      try { found = document.querySelectorAll(r.selector) } catch { continue }
      if (found.length > hits[r.selector]) hits[r.selector] = found.length
      for (const el of found) {
        if (r.as !== 'fill' && filled.has(el)) continue
        const form = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
        const mode = r.as === 'fill' ? 'fill' : r.as === 'text' && !form ? 'text' : 'blur'
        if (el.getAttribute('data-vos-masked') !== mode) el.setAttribute('data-vos-masked', mode)
        if (mode === 'fill') {
          const n = fillOf(r.color || behind(el))
          if (el.getAttribute('data-vos-fill') !== n) el.setAttribute('data-vos-fill', n)
          continue
        }
        if (mode !== 'text') continue
        const texts = []
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n; (n = w.nextNode()); ) texts.push(n)
        if (!texts.length) { if (el.textContent !== r.text) el.textContent = r.text; continue }
        texts.forEach((n, i) => { const want = i === 0 ? r.text : ''; if (n.nodeValue !== want) n.nodeValue = want })
      }
    }
    // After the marks: a fill names its colour while it is marked, and the
    // rule and the filter for a colour first seen in this pass are made here.
    // In this same turn, so no frame is drawn between a mark and its filter.
    paint()
  }
  new MutationObserver(apply).observe(document, { childList: true, subtree: true, characterData: true })
  document.addEventListener('DOMContentLoaded', apply)
  apply()
})()`
}

/**
 * Accumulates scans across a take: an exposure is reported ONCE, at the
 * first step it was seen, with how many scans saw it.
 */
export class ExposureLog {
  private byKey = new Map<string, Exposure>()
  private maskHits = new Map<string, number>()

  constructor(masks: MaskRule[] = []) {
    for (const m of masks) this.maskHits.set(m.selector, 0)
  }

  add(
    step: number,
    scan: {
      exposures?: Omit<Exposure, 'step' | 'seen'>[]
      maskHits?: Record<string, number>
    } | null,
  ): void {
    if (!scan) return
    for (const e of scan.exposures ?? []) {
      const key = `${e.kind}|${e.selector}`
      const had = this.byKey.get(key)
      if (had) had.seen += 1
      else this.byKey.set(key, { step, ...e, seen: 1 })
    }
    for (const [sel, n] of Object.entries(scan.maskHits ?? {})) {
      if (n > (this.maskHits.get(sel) ?? 0)) this.maskHits.set(sel, n)
    }
  }

  exposures(): Exposure[] {
    return [...this.byKey.values()]
  }

  masks(rules: MaskRule[]): MaskReport[] {
    return rules.map((m) => ({
      selector: m.selector,
      as: m.as === 'text' ? 'text' : m.as === 'fill' ? 'fill' : 'blur',
      hits: this.maskHits.get(m.selector) ?? 0,
      ...(m.optional ? { optional: true as const } : {}),
    }))
  }
}

const KIND_WORDS: Record<ExposureKind, string> = {
  email: 'an email address',
  key: 'something shaped like an API key or token',
  card: 'a card number',
  'card-tail': "a card's last digits",
}

/** One exposure, in words. `step` -1 is the page as it opened. */
export function exposureLine(e: Exposure): string {
  const when = e.step < 0 ? 'as the page opened' : `at step #${e.step}`
  return `${KIND_WORDS[e.kind]} in ${e.selector} (${when}, ${e.rect.x},${e.rect.y} ${e.rect.w}×${e.rect.h})`
}

export const EXPOSURE_ADVICE =
  'The recording shows these. Record from a demo account, or hide them before the camera rolls with "mask" in actions.json: { "selector": "…", "as": "text", "text": "demo@acme.test" } swaps the words, "as": "blur" blurs. Then re-record.'

/**
 * Accumulates the notices across a take: the account's name is ONE notice,
 * its places gathered from every scan; a recent-items list is one notice
 * per list. Each keeps the first step it was seen at.
 */
export class NoticeLog {
  private byKey = new Map<string, Notice>()

  add(step: number, notices: ScannedNotice[] | undefined | null): void {
    for (const n of notices ?? []) {
      const key =
        n.kind === 'account-name' ? n.kind : `${n.kind}|${n.selector ?? ''}`
      const had = this.byKey.get(key)
      if (!had) {
        this.byKey.set(key, { step, ...n, seen: 1 })
        continue
      }
      had.seen += 1
      if (n.kind !== 'account-name') continue
      if (n.sure) had.sure = true
      const places = had.places ?? []
      for (const p of n.places ?? [])
        if (
          places.length < 20 &&
          !places.some((q) => q.selector === p.selector)
        )
          places.push(p)
      had.places = places
    }
  }

  notices(): Notice[] {
    return [...this.byKey.values()]
  }
}

/**
 * One notice, in words. The account's name is never printed: the line says
 * where it showed, so each place can be masked.
 */
export function noticeLine(n: Notice): string {
  const when = n.step < 0 ? 'as the page opened' : `from step #${n.step}`
  if (n.kind === 'account-name') {
    const places = n.places ?? []
    return `${n.sure ? '' : 'what may be '}the account's name (${places.length} ${places.length === 1 ? 'place' : 'places'}, ${when}): ${places.map((p) => p.selector).join('; ')}`
  }
  const mask = JSON.stringify({ selector: n.selector, as: 'blur' })
  return `a "${n.heading}" list of the account's own items (${n.items} items, ${when}) in ${n.selector}; to hide it, add to "mask": ${mask}`
}

/**
 * What to do about the notices, in one line: the swap hint is about the
 * account's name, so it is said only when the name was noticed.
 */
export function noticeAdvice(notices: readonly Pick<Notice, 'kind'>[]): string {
  const name = notices.some((n) => n.kind === 'account-name')
  return `These are the signed-in account's own: fine for a demo account, worth a mask on a real one.${name ? ' The name reads better swapped than blurred: { "selector": "…", "as": "text", "text": "Jane Doe" }.' : ''}`
}
