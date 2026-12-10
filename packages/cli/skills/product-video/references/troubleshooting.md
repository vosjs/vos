# Troubleshooting

## Exit codes

| Code | Meaning | Fix |
|---|---|---|
| 0 | ok | |
| 1 | error | read stderr; `--json` puts the message in the done event |
| 2 | usage error, or `--strict` failure | see below |
| 3 | no browser | `npx playwright install chromium`, or set `VOS_BROWSER_PATH` to a Chrome/Chromium binary |
| 4 | the recorder met a sign-in instead of the page (`@vosjs/cli` 0.41 and later) | it needs a SESSION, not a new script: walk `sessions.md`, then pass `--storage-state <file>`. Nothing was recorded and nothing was cleared. `--allow-wall` only when the sign-in page IS the take |

## The wall (exit 4)

`vos record`, `create` and `--dry-run` check where the first navigation
landed before a frame is captured. Refused always: a 401 or 403, a redirect
to an identity provider or a sign-in path, a sign-in form rendered in place.
Refused under `--strict` and in a rehearsal, warned otherwise: a redirect
somewhere else with no sign-in in sight, which is what a site that shows
strangers its marketing page looks like.

- Do not touch `actions.json`. The script is fine; the browser is a
  stranger. One `curl -sI <url>` before you script tells you the same thing
  sooner: a 30x away from the page you asked for is a wall.
- A re-record that worked last week and exits 4 today is an EXPIRED session.
  Mint it again; the old footage is still there, the refusal clears nothing.
- A digest that prints `WALL` is footage recorded past a wall
  (`--allow-wall`, or a redirect without `--strict`): it may be the wrong
  page. Re-record with a session before cutting it.

## `setup #N … the selector never appeared` (exit 2)

The off-camera sign-in did not finish, so the take did not start. A
selector in `setup` is checked the same way a step's is: rehearse with
`--dry-run`. `the environment variable NAME is not set` means the shell
that ran `vos record` did not export it; the value is never read from a
file. A setup that ran and then met the wall (exit 4) signed in with the
wrong credentials or into the wrong place.

## `EXPOSED in the frame`

Not an error: the take recorded. The recorder read the visible text after
each step and saw something shaped like an email address, a key or a card.
It reports the kind and the place, never the string. Fix it in the script
(`mask`, or a demo account) and re-record; a blur added afterwards in
`doc.json` still leaves the real value in `recording.webm`, which is what
`vos push` uploads. `MASK hid nothing: <selector>` (exit 2) means the
selector matched no element, so whatever it was for may be showing.

## The encode failed, or the take has no `recording.webm`

A browser take is on disk BEFORE it is encoded: its frames, cursor track,
`meta.json` and script are written first and `recording.webm` is made from
them last. So an encode that crashed, was stopped or ran out of time cost
no footage. Do not record again:

```bash
vos encode take      # 0.105 and later: makes recording.webm from the frames the take holds
vos plan take        # then the plan the take never got
```

`vos encode` refuses a take that already has its recording (`--force`
replaces it) and one with no frames left, and says which. `vos open`,
`vos digest` and `vos push` name the same command when they meet a take
with frames and no recording. Before 0.105 a long take at 2K could die in
the encode with `Cannot create a string longer than 0x1fffffe8
characters`: upgrade, then `vos encode` the take you already have.

## `could not reach <origin>`

The network, not the take. A read of vos.so (the music catalog, the
backdrops, a pull) is tried twice before it says this (0.107 and later;
before that one dropped connection was a bare `fetch failed`). Run the
command again; if it names an origin you did not mean, that is `--origin`
or `VOS_ORIGIN`.

## Strict-mode failures (exit 2)

`vos record --strict` exits 2 when a selector was skipped, an `expect`
failed, a click landed on a disabled control, an `await` timed out or the
take hit its cap, with `skipped[]` in the `--json` done event.

- **The take stops at the first skipped step** (`@vosjs/cli` 0.109 and
  later): a selector that never appeared, an `expect` that never held, a
  download that never came. The last line says which and what it cost,
  `STRICT: #5 save click: '#save' never appeared, so the take stopped
  there and the 20 steps after it did not run`; `--json` carries
  `stopped: { step, id, reason, cause: "skip", notRun }`; the footage up
  to that step is in the take, which is worth a frame to see what the
  page showed instead. It names ONE miss, because the steps after it were
  never tried: fix that step, then run the script with `--dry-run`, which
  always runs every step and lists every miss, and record only a script
  that rehearses clean. Never drop `--strict` to get a take past a miss.
  On an older CLI the take ran every remaining step, each waiting 8 s on
  its own miss, and failed at the end.
- A skipped selector means the flow is broken: the element wasn't there, the
  selector is unstable (nth-child chains), or the page needed more settle
  time. Fix the actions.json — never ship a take that silently skipped steps.
- A first load that never goes network-idle (long-polling, websockets: most
  SaaS) is a note (`navTimeout`), never a strict failure, since `@vosjs/cli`
  0.78, and since 0.79 a take starts once the DOM has stopped changing
  (`ready: "dom"`, the default; `networkidle` is the opt-in). On an older
  CLI, add explicit `wait` steps after navigation instead of relying on it.
- Always pass `--strict`. The lenient default exits 0 over broken flows,
  which is how bad takes ship.

## A zoom lands beside what it frames

A span's `cx`/`cy` are fractions of the VIDEO, and the video sits inside
the frame's padding, where the camera also holds the padding line. A
centre measured on a rendered frame, or converted from the frame's
pixels, is therefore a few hundredths off, and correcting it by eye is a
loop. Let the verb do the arithmetic (`@vosjs/cli` 0.108 and later):

```bash
vos zoom take --step save                 # the span over `save`, aimed at its element
vos zoom take --span z3 --on chip         # re-aim a span at another step's element
vos zoom take --in 5.7 --out 7.7 --rect 200,150,480,270 --px --level 1.6
```

It prints the level, the centre it wrote, and the box the target fills on
screen; a note says when the target cannot reach the middle at that level
(it is near the recording's edge) or part of it falls outside. `--dry-run`
writes nothing. Then one `vos frames take --at-zooms` to look.

**The zoom is on the button and the point is beside it.** The planner
aims at what was pressed. When a step's subject is something else, name it
on the step and record again (`@vosjs/cli` 0.114 and later):

```json
{ "id": "play", "do": "click", "selector": "#play", "frame": "#video" }
```

`frame` goes on a gesture (`click`, `drag`, `type`, `paste`, `press`,
`hover`), never on a `wait`, a `scroll` or an `expect`, and never beside
`"zoom": false`. It aims the zoom that step already earns and adds none. If
the done line says `NOT FRAMED: #3 play #video`, nothing on screen matched
after the step: the take is still good, but its zoom is on the button, so
check the selector with `vos look`, or give the step the `ms` its subject
takes to appear, and record again (this is not a skip, and `--strict` does
not fail on it: read the line). On a take already recorded without it the
page is gone, so aim by hand: `vos zoom take --step play --rect x,y,w,h --px`.
Do not add a `hover` whose only job is to be measured.

## The browser bar shows the wrong address

The bar's address follows the page (`@vosjs/cli` 0.110 and later): the
take keeps every address its page was at (`source.meta.pages`, origin and
path, never a query or a hash), and the pill names the one the footage is
at, through cuts and speed changes. Three things change what it says, all
data in `doc.json`, so none needs a re-record:

- **It reads `localhost/…`** — the take was recorded on a local or staging
  app. Set `frame.browserBar.host` to the product's host
  (`app.acme.com`): every page of that app reads under it and the path
  still follows (`app.acme.com/settings`, then
  `app.acme.com/settings/billing`). A page on another site keeps its own
  name.
- **It never changes** — `frame.browserBar.url` was typed over. A typed
  `url` is what the pill says for the whole take, and a `host` beside it
  does nothing; `vos validate` says so and names the address to set `url`
  back to. Prefer `host` to a typed `url` on any take that leaves its
  first page.
- **A path should not be on screen** (an id, an invite code in the
  path) — type a `url`, or set `frame.browserBar.showUrl` to `false`.
  The footage holds no browser chrome of its own, so the pill is the
  only place the path appears.

On a take recorded with an older CLI the bar turns at the end of the
step that navigated, a moment after the page; re-record for it to turn
with the page. A take performed by hand in the extension keeps one
address. Check with a still either side of a navigation:
`vos frames take --frame <t> --set 'zoom=[]'`.

## Dead time

The record done event reports `dead` (`@vosjs/cli` 0.46 and later): a
still frame under a parked cursor past the beat it takes to read what
changed, per step, with how long the hold ran after the page settled.
`freezePct` beside it is the plain fact of stillness and is not a defect
on its own (a page being read is content). Budget: ≤20% dead, no single
dead hold >1.5s. The take-ready line names the steps.

1. Cut the named steps' `ms` to their beat: about 1 s after a page
   changed, 0.6 s after a control did.
2. Where the flow allows, keep something alive in frame, and hover things
   that respond with motion — those dwells become zooms too.
3. Trim dead heads/tails with `segments`; compress slow stretches with
   `speed` spans.

Never choose a flow to make `freezePct` smaller.

## Browser and environment

- **MP4 output needs system Chrome** (`--format mp4`); Playwright's bundled
  Chromium lacks the H.264 encoder. WebM works everywhere.
- **Headless WebGL**: if a render hangs at scene init on a CI box, the
  browser may lack GPU/SwiftShader flags. Prefer system Chrome; file an
  issue with the `--json` output if it persists.
- **Network**: the render page imports three/mediabunny from esm.sh —
  rendering needs outbound network. A fully offline sandbox can record
  nothing and render nothing; surface that limitation rather than shipping a
  broken artifact.
- Recordings served to a render page must come from a server that supports
  HTTP Range/206 (the CLI's own take server does) — video seeking hangs
  forever without it.

## Performance expectations

- Recording is always real-time (it drives a real browser).
- Render ≈ 1.5× real-time at 1080p with ~5s fixed startup; 2K is ~2× the
  per-frame cost; `--parallel N` pays off past ~30s of footage (ignored when
  audio is muxed).

## Take directory anatomy

| Path | What | Keep? |
|---|---|---|
| `recording.webm` | the re-render source footage | KEEP |
| `doc.json` | every editable decision | KEEP — this is the document |
| `actions.json` | the recipe that recorded it | keep for re-records |
| `frames/` | encode intermediate (~1GB at 2K) | deletable once `recording.webm` exists; before that it IS the take (`vos encode`) |
| `meta.json` | capture geometry | keep |

## Determinism

Renders are deterministic: same take + same doc.json = same frames, on any
machine. If two renders differ, the doc changed (diff it) — not the weather.
