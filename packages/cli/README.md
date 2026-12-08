# @vosjs/cli

> The `vos` binary. Render vos configs to video and stills, record the real product from a scripted browser flow, plan zooms and pacing from the cursor track, cut as data, deliver a release's video cuts per channel spec, and sync with vos.so. One package, every verb, MIT.

[![npm](https://img.shields.io/npm/v/@vosjs/cli)](https://www.npmjs.com/package/@vosjs/cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/vosjs/vos/blob/main/LICENSE)

Part of [vos](https://github.com/vosjs/vos), the open programmatic video engine behind [vos.so](https://vos.so). Designed to be driven by coding agents (Claude Code, Codex, Cursor) as well as by hand: logs on stderr, results on stdout, `--json` everywhere, and every editing decision in a JSON file.

```bash
npm i -D @vosjs/cli          # into the repo; npx vos … from there (or npm i -g for a shell)
npx vos setup --plan         # what setup would write, and nothing written
npx vos setup                # the skills into your agent, a browser, one rules block, then doctor
npx vos render animation.json out.webm
```

Deterministic: the preview is the render, and every edit is a data patch to `doc.json`, never a re-record. Rendering is local and free at every resolution up to 4K, no watermark. The workflow skills for agents ship inside this package (`product-video` records and cuts one video, `vos-cut` cuts an existing recording, `launch-kit` ships the media with a release), and `vos setup` copies them into your agent's directories. A coding agent gets the whole procedure from the package too: `npx vos guide` prints the steps from a clean machine to a recording open in the studio, and `npx vos guide host` the steps that put a finished video on vos.so.

Until 0.9 the take pipeline and the vos.so verbs shipped separately as `@vosso/vos-plugin`, and before that as `@vosso/cli`; those names are deprecated on npm and forward here.

## Contents

- [Requirements](#requirements)
- [Engine verbs](#engine-verbs)
- [The take pipeline](#the-take-pipeline)
- [The take directory](#the-take-directory)
- [actions.json](#actionsjson)
- [doc.json](#docjson)
- [Overrides on render and frames](#overrides-on-render-and-frames)
- [Delivering a release](#delivering-a-release)
- [The vos.so loop](#the-vosso-loop)
- [CI](#ci)
- [For scripts and agents](#for-scripts-and-agents)
- [Programmatic use](#programmatic-use)

## Requirements

Node 18 or newer and a Chromium-family browser. A system Chrome is used when present; otherwise `npx playwright install chromium` once, or set `VOS_BROWSER_PATH`. mp4 output needs Chrome (Chromium ships no AVC encoder). Recording a desktop app (`vos record --app`) is macOS 14 or later, and needs no browser. Render pages load `three` and mediabunny from a CDN, so rendering needs network access.

```bash
vos setup [--agent claude,cursor,codex,copilot|all] [--global] [--no-skills] [--skills-from-catalog] [--no-rules] [--no-browser] [--url <dev server>]
vos setup --plan [the same flags]   # what setup would do, and nothing done
vos setup --remove [--plan] [--agent …] [--global] [--no-skills] [--no-rules]   # undo it
vos doctor [--url <dev server>]     # what is ready, in words; exit 3 when no browser
vos guide [host]                    # the steps an agent follows, printed from this package
vos whoami                          # the account in use, its key's name, and every other account stored; never a key
vos switch [<handle>]               # use another stored account (with two stored, the other one)
vos logout [<handle>] [--all]       # forget the account in use, a named one, or every stored credential
vos feedback "<what happened>" [--kind problem|idea] [--dry-run]   # report a problem; no credential is sent
```

`vos setup` detects the agents present by their directories (`.claude/`, `.cursor/`, `.codex/` or `.agents/`, `.github/copilot`; the home forms under `--global`), installs the skills into them from the copy of the catalog this package ships (`skills/`, the catalog at the tag this release was cut from; `--skills-from-catalog` fetches that same tag through skills.sh instead, with the bundled copy as the fallback when it cannot be reached), finds a browser in the recorder's own order or installs Chromium, writes one block between `<!-- vos:begin -->` and `<!-- vos:end -->` markers into `AGENTS.md` (or `CLAUDE.md` when only that exists), so a second run replaces its own text and never yours, and ends with `doctor`. A skill that is already there as a symbolic link (the layout `npx skills add` writes) is left as it is: nothing is copied over it or through it, and the run says so under `left as it was:` and in `skills.kept`; the same goes for a file standing where a skill would go, and for a skills directory that is itself reached through a link. The verbs in this block except `guide` and `feedback` print NDJSON whenever stdout is not a TTY, and every `done` event of theirs carries `next_step`.

**`vos setup --plan`: see it before it happens.** The same flags, and nothing done: no file written, no directory made, nothing installed, nothing run, no network. It lists the agents found, each skills directory with the skills that would be copied, which of them are already there (they would be overwritten) and which would be left as they are (a link, or a file in the way, with the reason), the browser it found or the exact command that would install one (`npx playwright install chromium`), and the rules file with whether the block would be added, replaced or is already current, followed by the block itself. Exit 0 with or without a browser. The done event is `{ plan: { agents, global, skills: { via, version, command, targets: [{ dir, names, existing, kept: [{ name, reason }] }] }, browser: { kind, path, install }, rules: { file, action, block } }, changed: [] }`; `rules` is `null` under `--no-rules`, and `action` is `write`, `replace` or `current`.

**The receipt.** `vos setup` ends by naming every path it created or changed, before the doctor's lines: each skill directory (new or replaced), the rules file, and the browser when it had to install one. The done event carries them as `changed` (absolute paths, sorted), with `undo`, the line that takes them back out. A second run over the same files says it changed nothing. It writes no receipt file into your repository: the undo reads what is on disk.

```text
changed:
  .claude/skills/product-video (new)
  .claude/skills/vos-cut (new)
  AGENTS.md (the vos block added)
undo: npx vos setup --remove
```

**`vos setup --remove`: take it back out.** For the same agents the flags select, it removes each skill this package ships from the skills directories, and the marked block from `AGENTS.md` and `CLAUDE.md` (both are checked, since an older run may have written either). It removes a skill only when the directory has that skill's name and holds a `SKILL.md` whose frontmatter names that same skill; anything else under one of those names is kept and listed with the reason. A skill that is a symbolic link is left as it is and listed under `kept`: setup never writes a link, so the undo never removes one, and a skills directory reached through a link is left alone. A skills directory left empty goes too (one that still holds a link is not empty); the agent's own directory never does. In a rules file only the block goes, with the blank line its insertion added, so the file is byte for byte what it was; a file that held nothing but the block is deleted. It never removes a browser, this package, a credential or a take: it prints the lines only you can run (`npx vos logout` when a credential is stored, `npx vos logout --all` when several are, then `npm rm @vosjs/cli`). `--remove --plan` shows what would go and removes nothing, and a second `--remove` finds nothing to do and exits 0. The done event is `{ removed: [path], kept: [{ path, reason }], manual: [line] }`, with `plan: { remove: [path] }` beside an empty `removed` under `--plan`.

**`vos guide`: the procedure, from the package.** `vos guide` prints the steps that take a coding agent from a clean machine to a recording of the product open in the studio; `vos guide host` prints the steps that put a video someone already made on vos.so. Plain markdown on stdout, no network, exit 0; any other argument is a usage error. An agent that reads its steps here reads them from the package it installed, at the version it installed. Both texts are exported as functions, `agentGuide()` and `hostGuide()`.

**`vos feedback "<what happened>"`: a report, and only what you can read.** It posts `{ "kind": "problem", "message": "<your message>", "surface": "cli" }` to `<origin>/api/product-feedback` and nothing else: no path, no file, no machine name. It sends no credential, even when one is stored or `VOS_API_KEY` is set. Before it sends, it prints the address and the whole body; `--dry-run` prints them and sends nothing. `--kind idea` files an idea instead of a problem. A message holds 8000 characters. When vos.so does not take the report it prints the reason and exits 1; `--json` ends with `{ sent, url, body, status }`.

## Engine verbs

```bash
vos render  <config.json|url|take> [out]   # config → video; the name picks mp4/webm; a program document's sound is mixed in
vos still   <config.json|url> [out.webp]   # config → frames: --times 0,1.5,50% in one browser; .png/.jpg re-encoded
vos info    <config.json|url|take>         # inspect a config; a take: its steps and its cut in output seconds
vos check   <config.json|url>              # migrate → schema → syntax → compile → determinism, dialect and declared-file lints, all local
vos preview <config.json|url> [--port N]   # serve a local playback page
vos versions                               # installed @vosjs/* versions
```

| Verb     | Flags and defaults                                                                                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render` | `--width` `--height` (the program's `size`, else 1920x1080) `--fps 30` `--duration <config.duration>` `--format webm\|mp4` (webm); `out` defaults to `<name>.<format>` |
| `still`  | `--time 0` `--width` `--height` (the program's `size`, else 1280x720); the output is always WebP (a `.png` name is refused)                                            |
| `check`  | Exits 1 on any error. Runs the same compiler a hosted push runs, so a clean check is a config that compiles anywhere                                                   |

A program that declares `size: { width, height }` renders at that size with no flags, at any shape (1080x1920, 1080x1350, 2560x1080). One of `--width`/`--height` keeps its aspect and derives the other edge, rounded even; both set the frame outright, with a note when that changes the declared aspect (a program lays itself out in the frame it gets, so that is a different picture, not a scaled one). `vos info` prints the size and `vos preview` letterboxes to it.

Configs can be local files or URLs; a platform `{ "config": … }` envelope is unwrapped. Rendering compiles the config with `@vosjs/core`, wraps it in the engine's capture template, and encodes frame by frame (WebCodecs) in headless Chromium. Same input, same video: locally, in CI, or on a server. Every engine verb takes a directory too: a take (its `doc.json` is a recording document) renders through the take pipeline, and a program directory (`config.json`, composed with the program document beside it when there is one) renders as what the studio plays. A deterministic sniff of the document, never a flag.

An output path may name folders that do not exist yet (`vos render take out/cuts/demo.mp4`): every verb that writes a file you name makes them, and makes them BEFORE the work, so a folder that cannot be made (a file already at that name, no permission) is said in words before a render starts and nothing is written.

## The take pipeline

A **take** is a directory: the recording of a scripted browser flow, its exact cursor track, and `doc.json`, the editable cut.

```bash
vos create --actions actions.json out.webm --strict     # one shot: record, auto-plan, render
vos look https://your-app.example                       # SEE the page first: look.png + every control with a stable selector
vos record --actions actions.json --out take --dry-run  # rehearse the script first: which selectors resolve, their rects, in seconds
vos record --actions actions.json --out take --strict   # drive the page, record it with an exact cursor track, plan the cut
vos digest take                                         # SEE the recording before cutting: moments, frames, crops (an agent's eyes)
# … edit take/doc.json (zoom spans, trims, speed, overlays) by hand or by agent …
vos frames take --at-zooms --at-moments                 # PNG stills: every zoom apex on every media (each checked against its zoom-off twin), every moment
vos render take check.webm --range 4..8 --draft         # spot-check an edit in seconds (half res, low bitrate)
vos render take out.webm                                # the polished render
vos check-video take/out.webm                           # the file itself: facts, scene changes, loudness, first and last frames
vos frames take --frame 2.5 --size 1280x800             # one frame at an exact size, to check a moment
vos open take                                           # hand the take to the studio; a human drags every span
```

When the product ships again, re-record the same script and keep the cut:

```bash
vos record --actions actions.json --out take --strict --reuse   # footage replaced, the cut re-timed onto it; what could not follow is named
```

Every manual span follows the step it was made on (the gesture whose window held it, or the one just before it), keeping its offset exactly; a span whose step is missing or skipped in the new recording is dropped and named with what it framed, never re-timed to a place with nothing under it. A layer pinned to a step (`pin: { step }`) plays when that step plays in the new cut; a layer that is not pinned keeps its output second, and when the step under it moved the report names it with the step's new time and the pin to write. A take fetched from vos.so can be recorded again: the script rides the document and `vos fetch --media` writes it back as `actions.json`.

**Already have a video?** A Cursor cloud agent's PR video, a Playwright run's `video.webm`, a Loom export: `vos ingest` makes it a take. The file becomes `recording.<container>` (stream-copied into a seekable container, or copied as it is), `meta.json` comes from the file's own dimensions and duration, and a trace recorded beside it becomes `cursor.json`, so the planner has clicks to zoom on.

```bash
vos ingest video.webm --cursor trace.zip --out take     # a Playwright trace: clicks with points and times, from the page's creation
vos ingest demo.mp4 --cursor steps.jsonl --out take     # stamped records: {"ts":…,"command":["click","@e1"],"point":{"x":…,"y":…}} per line
vos ingest demo.mp4 --cursor cursor.csv --out take      # t,x,y,type (ms, viewport px; move|down|up|click|scroll)
vos ingest demo.mp4 --out take                          # no trace: no cursor track, nothing planned, and the done event says so
vos ingest reel.mp4 --out take                          # a render from HyperFrames or Remotion, a film: opens BARE
vos ingest loom.mp4 --as take --out take                # a screen demo with no trace: the card, its ground
```

**A file with no trace is finished footage by default.** Nothing but a cursor trace says a file is a screen recording, so without one the take opens bare: no card, no browser bar, no drawn cursor or webcam, exported at the footage's own frame rate. `--as take` gives a screen demo the card; `--as footage` says the opposite outright.

What a trace cannot give is named, never guessed: agent-browser's own log carries neither timestamps nor coordinates (measured), so stamp `ts` and a `point` per command when you keep one, or replay the walk with `vos actions from-agent-browser` and `vos record` instead. `--offset <ms>` shifts a trace whose zero is not the video's; `--viewport WxH` names the coordinate space when the video was scaled. A headed capture with the real pointer baked in shows two cursors under a trace's drawn one; turn the drawn cursor off in `doc.json` for those (`cursor.visible: false`; for part of the film, `cursor.off: [{ in, out? }]` in output seconds, an absent `out` running to the end, which `vos plan` also writes under its end card).

**Several takes, one film.** `vos join` cuts takes (and plain video files) into one take, in argument order, and the result is one document to edit, render and push like any other:

```bash
vos join intro-take settings-take outro.mp4 --out film --captions
```

The first input is the primary: its frame, cursor style, export, sound and cut come along as they are. Each next input becomes a media of the document (`m1`, `m2`, …): its footage and sidecars are copied under `film/m1/…`, its segments are appended (so the output plays the inputs one after the other), every source-anchored span it carries (`zoom`, `speed`, `tilt`, `camMotion`, `freeze`, `rejected`) is tagged with its media and renamed `m1-…`, and its layers move to where its footage now starts. A layer it pinned to one of its steps keeps its moment through an `anchor` to that step (a pin places a layer on the primary's footage only, so the pin itself is dropped, and the done line says so); its sound clips stay behind. A layer that starts after an input's footage ends (an end card, a closing title) is that input's ENDING: every input's ending but the last one's is dropped, named in a note, because it would land over the next clip; the last input's stays at the end of the film. A plain video file becomes a media with no cursor track, a `meta` probed from the file, a full-bleed card of its own (`inset` 0, no corners, no shadow) and one segment over its whole length; its own sound is part of what it is, so it plays as an audio clip keyed to the copied file (`<id>-sound`, starting where the file plays, trimmed to its clip, a short fade at each end), and `--mute <file>` leaves it out. A file whose audio Node cannot decode (AAC) is copied as it is and the join says so in one line; the render reads it in the browser. The joined document must pass `vos validate` before a byte is written. `--out` is refused when it exists, unless `--force` names a take directory to replace; `--out` may not overlap an input. `--captions` lands every step's `caption` (from `meta.steps` or each take's `actions.json`) as a caption anchored to its step, starting as the step BEGINS (`anchor.at: "start"`, no offset, so the words name the beat while it plays; set `at: "end"` and an `offset` on a caption to land it after its gesture instead), in the house style, marked `from: "steps"` so a second run replaces only those; each ends with the clip it starts in (never over the next input's footage, and a step in the last second of its clip gets none), a step a caption is already anchored to is left alone, and an input none of whose steps carries a caption is named. `vos plan <take> --captions` does the same for a single take (`--captions none` keeps its meaning: the plan proposes none).

**Join again without losing the cut.** Re-running a join used to rebuild the document from its inputs, so adding a cold open or a scene recorded later lost every trim, speed span, kept or rejected zoom, caption, frame, sound and still made since. `--keep-edits` joins over the edited take instead:

```bash
vos join intro-take settings-take outro.mp4 cold-open-take --out film --keep-edits --captions --zooms per-beat
```

Every join writes `join.json` beside the document: each input's path (relative to the take) and the sha256 of its footage, and the media id it became. A re-join matches inputs to media by that SOURCE FILE, never by position: the same footage at the same path is the same media (the same footage at a new path too), and a repeated input pairs in order. A kept input keeps its media id and everything on it as edited (its segments, in their edited order; every span on it, `rejected` included; the layers anchored to its steps; its sound clip; its media entry), and the film-wide fields (frame, cursor, cam, export, styles, still) are the edited document's. A new input is joined as a fresh join would join it, under an id no media of the take ever held, and `--captions` and `--zooms` act on the new inputs only (the done line counts what they did on those inputs, or says there was no new input). The done line names an input by its path from where the command runs. A RE-RECORDED input keeps its edits too, re-timed onto the new footage by its steps the way `vos plan --reuse` re-times a cut (the same mapping): a take whose footage changed at the same path, or a take at a new path that recorded the same script (more than half of the old take's named steps are in the new one, and the url agrees when both say one). It comes in under a new media id; its segments take the old ones' place in the cut, re-timed; its manual spans and rejections follow the steps they sat on (an unnamed step is found by its place beside the nearest named one); the planner's fresh proposals fill in where no kept span or rejection stands; a layer anchored to one of its steps stays on that step; a layer placed by output second over its footage keeps its place in the scene. What cannot be placed (a span or a layer on a step the new recording lacks) is dropped and named under `re-recorded …` in the done line. A plain video file has no steps to re-time by, so a changed file is a removal plus an addition. An input that is gone takes its edits with it, and the done line names them (`dropped …: 2 segments, 3 spans, layers c6, c6b went with it`). While the kept inputs keep their relative order, the edited segment list stands (a cold open moved to the front stays there) and a new input's segments go just before the first segment of the next kept input in argument order, else at the end; when the kept inputs are reordered, the segments are regrouped in argument order, each input's own segments in their edited order, and the done line says so. A layer, prop, sound clip or still placed at an output second (no anchor) follows the footage it played over; one past the footage stays past the new end; a film-wide clip such as a score keeps its seconds, and the done line names the changed length (`vos score` places a score again). An ending anchored to a step that is no longer last is named too. The first input must stay the take's primary, its footage unchanged: the primary carries the frame and the camera, and another one is another film (`--force` replaces the take). The take is updated in place, so its `vos.json` and everything else in it stays; a removed media's directory goes. A take joined before `join.json` existed is matched by the footage it holds (a take's footage is copied byte for byte); a video file joined then was re-encoded on the way in and reads as new.

**One zoom per beat.** The zoom planner proposes a span per gesture, which is right for a form and far too busy for a canvas, where every drag, label and copy is one. `vos plan <take> --zooms per-beat` (and `vos join … --zooms per-beat`) keeps at most one zoom per BEAT, and the script says where the beats are and where they pay off: a step with a `caption` starts a beat, which runs until the next captioned step of the same media starts (the last one to the media's end), and what plays before the first captioned step is one more beat, the opening. A step marked `"zoom": true` is its beat's PAYOFF: the beat keeps, for each marked step, the proposal that overlaps that step's own span (`tStart`..`tEnd` in `meta.steps`) most (ties: the one the cut plays longest, then the longer, the higher level, the earlier), never two that overlap, so a beat may keep two zooms on two marked steps. A beat with no marked step keeps NO zoom, which is how a beat stays wide. When no step of the take carries `"zoom": true`, each beat's LAST gesture (its last `click`, `drag`, `type` or `paste`; never a key press, which closes a beat more often than it pays it off) stands in for the mark, the opening keeps none, and the done line says `no step is marked "zoom": falling back to each beat's last gesture`. A step marked `"zoom": false` is never zoomed on, in either case, and a proposal on it is rejected with the note `zoom: false in the script`, whichever beat it sits in. A mark never invents a zoom: the planner still decides the level and the focus, and a marked step it proposed nothing for is named (`marked #4 click, but no proposal on it`). A span belongs to the beat its midpoint falls in. The done line names each beat, the step it zoomed on and the span kept (`beat "Draw the flow": marked #3 click, kept z1`), and lists a captioned beat the planner proposed nothing in (`beat "…": no proposal in this beat`). The kept span is promoted to `manual`, and every other proposal in the beat is written into `doc.rejected` the way a person deletes one (note `one zoom per beat`), so no re-plan brings it back. A beat that already holds a manual zoom keeps its manual ones and loses its proposals. A media with no captioned step keeps its zooms as planned, and the done line says so. A mark is read from the take's `actions.json` first, so a mark added after recording takes effect on the next `vos plan` with no re-record (and `vos plan`, `vos join` and `vos info` warn, never refuse, when the file no longer matches what was recorded: `actions.json has 122 steps and the take recorded 119 (meta.steps)`, with any recorded step whose verb or selector changed); then from the step the recorder kept (`meta.steps[].zoom`), then from the script a pushed or joined take carries. A recorded step is matched to its script step by `id`; one the recording has no id for (an id added to the script afterwards does not count, the recording never saw it) is found beside the nearest recorded named steps before and after it, else at its own index, and only where the verb (and the selector, when both say one) agrees, so a check or a step added to the script after recording hands no other step its caption or its mark. Steps with ids recorded are found wherever they move. After a join, each media's captions and marks travel in its `script`, so `vos plan` on the joined take finds them.

**Where everything lands.** `vos info <take>` prints the take's two clocks, read through studio-core's own functions (`ratedSegments`, `segmentOutputExtents`, `spanOutputExtents`, `longestOutputExtent`, `cameraSpanExtents`, `resolveOverlayAnchors`, `docOutputDuration`): per media, every step with its id, what it did, its SOURCE seconds (`meta.json`'s `tStart`..`tEnd`), its caption and where it plays in the cut; then the OUTPUT timeline after trims, speed and freezes: each segment, speed span, freeze, zoom and tilt span with its output extent (`(cut)` when the trims leave it out; on a cut that replays its seconds, a cold open, every other place it plays as `also`: a step's own place is the pass an anchor on it lands in, its longest, and a zoom's or a tilt's are the passes where it moves the camera, with `at rest in` for a clip that rests it), every layer with its anchor resolved, each sound clip, the still and the film's end. `--json` gives the same as one done event. It writes nothing.

**Music timed to the film.** `vos score` places ONE audio clip, id `score`, so that the strongest swell of a track lands on the film's payoff:

```bash
vos score film --track fresh-focus --at m1:share --dry-run   # a catalog slug, a step on media m1: print the plan and the envelope
vos score film --track ./theme.wav --at 12 --gain 0.4        # a local file (copied into film/music/), output seconds
vos score film --track best                                  # the bed vos music pick ranks first, placed on the film's payoff
```

**Choosing the bed.** An agent cannot listen, so the library says what each track is (`GET /api/music`, manifest version 2: tempo and the beat grid with a confidence, the quiet intro, the loop seam, how it ends, its sections, how busy it is; and, written by a person who listened, vocals, tags from a closed vocabulary, one sentence, loops). `vos music ls` prints it one line per track, filtered by `--mood`, `--vocals none|chops|lead`, `--loops`, `--bpm 90-120`, `--min-length <s>` and `--q <words>`. `vos music pick <take|config.json>` ranks every track against THIS film: its length, its cuts (captions landed on steps, joins, page changes, steps marked `"zoom": true`), its payoff (`--at`, else the last marked step, else the last cut) and whether a voice plays are read from the document; the hard rules go first (the track covers the film or loops, its placement does not start inside a quiet intro, no sung lead under a voice), then the scores (a swell landing on the payoff, cuts on the beat (never scored on an uncertain beat), the asked `--mood` or `--words`, a calm bed under a voice, an ending that meets the film's). The top three come back with their reasons and the exact `vos score` line that places each; `--json` carries every track, the refused ones with their reason; `--like <vos id|slug>` nudges the bed a project already uses. Ties fall to the take's own name, so two films asking the same thing get different beds and one film always gets the same answer. `LAUNCH.md`'s `music: <mood or words>` goes through the same ranking in `vos plan` (a slug stays that track), and the plan's report names the pick and the runner-up. When no bed fits, `pick` says so and a composed score (the `vos-score` skill) is the way. The payoff is `--at`, else the step the script marks `"payoff": true` (the reveal, when it plays wide and the last zoom is somewhere else), else the last step marked `"zoom": true`, else the last cut before the end card.

```bash
vos music ls --mood chill --vocals none --loops            # what the library has for a calm loop
vos music pick film --at share --words "warm piano"        # three beds for this film, the payoff on the share step
vos music pick program/config.json --json                  # a program: its scene labels are the cuts
```

The track is decoded (mediabunny in Node for PCM; a compressed track in the headless browser) and measured as a short-term loudness curve, a 1 s window every 0.5 s: K-weighted LUFS (BS.1770) for mono and stereo audio, RMS dBFS otherwise, and the output says which. Its strongest swell is the largest sustained rise to a peak (at least 3 dB, holding within 3 dB of the peak for 1.5 s), measured once the track has established its level: a rise starts no earlier than 5 s after the track first comes within 12 dB of its median level, and from no lower than that, so a fade in from silence at the top is the track starting, never its swell; it lands where it ARRIVES, within 1 dB of the peak. `--at` is where it should land: a step (its id, `step:<index>` by its index, `<media>:<step>` for another media's), resolved through the cut exactly as an anchored caption is, or output seconds. The clip's `in` is set so the swell plays there, `start` is 0, `out` is `in` plus the film's length, with `--gain` (0.5), `--fade-out` (1.5 s) and, whenever the track is entered mid-song (`in` > 0), a 0.8 s fade-in (`--fade-in` sets it, 0 for none); when the track cannot both hold the swell there and cover the film, the clamp is said in words. Without `--at` the track starts at its first moment above its median level. A second run replaces the clip; `--dry-run` writes nothing and prints the swell, the offset and the curve as one line of blocks (`--json` carries every point). The clip carries what the track measures (`loudness`, below) and a loudness target, `normalize: -16` (`--normalize <lufs>` sets another, `--normalize off` none), with `--gain` a trim on the target: a catalog track, mastered at about -16 LUFS, plays at the default 0.5 as it did before it had a target, and a file of your own lands at the same level.

**No browser here?** A cloud agent, a CI runner or a chat host records on vos.so instead: the same script goes up, the fleet records, plans and lands the take as a private vos with its doc and its digest, and the take comes home into `--out` with its media, the directory every other verb reads.

```bash
vos record --hosted --actions actions.json --out take   # needs a credential (vos login, or VOS_API_KEY); a public URL, or a preview behind --header
```

What travels: the script, the viewport, every `--header` value (a preview's bypass token), and the value of every `{ "env": "NAME" }` a `setup` or `teardown` step reads, from this shell. What never travels: a session (`--hosted` refuses `--session` and `--storage-state`, because none of a person's ever reaches vos.so). A page behind a sign-in fails on the fleet in words naming the local ladder, exit 4; a private-network URL is refused before a job exists. The fleet records up to ten minutes. `--dry-run` stays a local act. A script with a guarded step, a `download`, a `paste`, a `js` check or `peers` is refused on `--hosted` in words: nobody can confirm a step that spends on the fleet, a hosted take has no `outputs/` to keep a file in and no clipboard to paste from, a fleet browser runs no code it was handed, and it runs one browser.

**A desktop app?** `vos record --app` records one app's window on macOS. Without a script the take is performed: you, or your agent's computer use, work the app. With one (`--actions`, below) the same `actions.json` drives the app. Either way the window is recorded alone (every other application is kept out, and the capture follows the window if it moves) with no system pointer in the pixels. The pointer's path, its presses and where typing happened are in `cursor.json`, in the window's own points, so the planner zooms on them as it does on a page take. What was typed is never recorded.

```bash
vos record --windows                                          # the windows that can be recorded
vos record --app TextEdit --out take                          # Ctrl-C ends the take
vos record --app com.apple.TextEdit --seconds 20 --out take   # by bundle id, for a fixed length
vos record --window 4127 --out take                           # one window, by its id from --windows
```

It needs macOS 14 or later, and Screen Recording granted to the app the CLI runs from (the terminal, the editor, the agent's host): macOS records the grant against that app. With Accessibility granted as well, a press carries the bounds of what was pressed, so its zoom fits the control; without it a performed take still has its pointer, presses and typing. A scripted take needs Accessibility. `vos doctor` says which are granted. The footage is `recording.mp4`, and the take is cut, opened and pushed like any other.

**Several apps in one take: a stage.** Name more than one app and the take is a stage: one display with only those apps' windows in its pixels, each where it is and in its real order.

```bash
vos record --app Linear --app Terminal --out take      # a stage of two apps
vos record --app Figma --stage --out take              # one app's every window: its palettes, its second window
vos record --app Raycast --desk menubar --out take     # keep a part of the desk: menubar, dock, wallpaper
vos record --app Linear --app Terminal --float --out take   # nothing behind the windows: they stand on the backdrop, each casting its own shadow
vos record --app Terminal --pid 4100 --out take          # a process on the stage: a throwaway instance of an app you have open, and not your own windows
```

Nothing that was not named is recorded: no other app, no wallpaper, no desktop icons, no Dock, no menu bar, and there is no flag that records the screen as it is. A window of another app that opens over the stage mid-take is in no frame. A named window that something else covers on screen is recorded whole, so you can keep another app in front while the stage is filmed. An Open panel, a system prompt and a password sheet belong to their own processes and stay out. The frame is the display under its menu bar, and the pointer counts only while it is over the stage.

The take is `captureSurface: "desktop"` and says where its windows were (`meta.windows`), so a press belongs to a window. `vos plan` plans each visit to a window as a take of that window would be planned, keeps every beat's view inside its window, and rests the camera on the window between beats (spans `w0`, `w1`, …); the take opens on the whole stage. A small window is shown whole, never entered until one control fills the picture.

**A scripted stage.** A script is a stage's when it names `apps` where one app's names `app`. Look first, then write steps that say which app they act on:

```bash
vos look --app Linear --app Terminal        # one picture of the stage, and each app's controls
vos record --actions actions.json --out take --strict
```

```json
{
  "apps": ["Linear", "Terminal"],
  "mask": [{ "app": "Linear", "selector": "popup[name*='Account']" }],
  "steps": [
    { "do": "click", "app": "Linear", "selector": "button[name='New issue']" },
    {
      "do": "type",
      "selector": "textfield[name='Title']",
      "text": "Ship stages"
    },
    {
      "do": "type",
      "app": "Terminal",
      "selector": "textarea",
      "text": "git status"
    },
    {
      "do": "drag",
      "app": "Finder",
      "selector": "row[name='notes.md']",
      "to": { "app": "Linear", "selector": "textarea[name='Description']" }
    }
  ]
}
```

A step that names no `app` stays with the app of the step before it, and the first with the first app of `apps`. The app a step names is brought forward when the step runs, as a hand would bring it. A drag may end in another app (`to`), which is the hand-off a stage is for. A mask says which app its element is in. `setup` and `teardown` steps take `app` the same way and run off camera. `viewport` and `--play` are refused on a stage, and a film in which the apps never share a moment is still one take per app, joined (`vos join`).

**Scripted: the same `actions.json`, in the desktop dialect.** Look at the window, write the script, record it:

```bash
vos look --app Calculator                       # look.png + every control with ONE selector, UNIQUE or AMBIGUOUS
vos record --app Calculator --actions actions.json --out take --strict
```

```json
{
  "app": "Calculator",
  "steps": [
    { "do": "click", "selector": "button[id='Seven']" },
    { "do": "click", "selector": "button[id='Multiply']" },
    { "do": "click", "selector": "button[id='Six']" },
    {
      "do": "click",
      "selector": "button[id='Equals']",
      "id": "equals",
      "zoom": true,
      "ms": 900
    },
    { "do": "expect", "text": "42" }
  ]
}
```

A script that names its `app` needs no `--app`. Name it: `"app"` is also what tells `vos validate actions.json` the script is a desktop one (`vos validate actions.json --app <name>` checks one that does not). A selector is a role, then what the element is called or its accessibility identifier: `button[name='Save']`, `textfield[id='title']`, `button[name*='Share']` (contains), `toolbar > button[name='Share']` (`>` a child, a space any descendant), `button[name='Delete']:nth(1)`, `*[id='sidebar']`. `vos look --app` proposes one per control, the identifier first because it survives a redesign; it lists what the interface calls things and never what was typed into a field.

The steps a desktop take runs are `wait`, `hover`, `click` (`count`, `button: "right"`, `modifiers`), `type` (`replace`, `at`, `focus`), `press` (`Mod` is Command), `scroll`, `move`, `drag` (`tx`, `ty`) and `expect` (`selector`, `text`, `gone`, `enabled`, `timeout`), with `id`, `zoom`, `caption`, `read`, `guard` and `ms` as on a page; `x` and `y` are the window's points. `viewport` is the size the window is given first. A page's fields (`url`, `ready`, `peers`) and steps (`paste`, `download`, `await`, an `expect` on `js`, a drag `path`) are refused before anything is recorded, each in words, and so is a selector that is not one in this dialect (`button[name^='Save']`: `=` and `*=` are the two tests); where a page would `await`, give an `expect` a `timeout`.

**`mask` on a desktop take** (`"mask": [{ "selector": "popup[name*='Account']" }]`, needs `@vosjs/driver` 0.4.0) covers every element a selector matches BEFORE a frame is encoded, with one flat colour taken from the edge of what it covers, so what was under it is in no file. The take says what each mask covered, and a mask that matched nothing is a note. An element's bounds are read about thirty times a second: something that appears or moves mid-take is covered from the next reading, so have what must never show on screen before the take begins. `as: "text"` is a page's and is refused.

**`setup` and `teardown` on a desktop take** are the page's verbs (`wait`, `click`, `type`, `press`, `if`) pressed through the same driver, off camera: a session whose footage is deleted. `setup` puts the app where the take starts; `teardown` undoes what the take left (the text a script typed, a draft it made), and runs after a take that stopped early and after `vos look --actions --until` too, because a look's walk presses the real app. Open a `teardown` with an `if` on what only a leftover has, so a clean app says `nothing to undo`. A `setup` that misses records nothing; a `teardown` that misses is reported and never fails the take.

The app comes to the front and the real pointer and keyboard are used, so leave the machine alone until the take ends; there is no rehearsal (`--dry-run` is refused) because one would press the app's real controls.

**A desktop take stops at the first step that misses** (an element that never appeared, an `expect` that never held, a control that was disabled and so not pressed): exit 1, with the step and the reason. The steps after a miss were written for a state the app is not in, and their keys would land wherever focus is; in a file tree, Enter renames. `"onSkip": "continue"` in the script goes on as a page's take does, and `--strict` then exits 2 on the miss. Put an `expect` between a beat that opens something and a beat that types into it.

**Typing checks where the keyboard is.** Before the first key of a `type`, the take asks what has focus, and refuses to type onto a row, a button or anything else where a key is a command. A step may leave `selector` out with `"focus": false` to type where the keyboard already is, for an editor the app draws itself and names no field for. A new line in `text` is the Return key, so a few lines are one step.

**Two instances of one app share a name.** `vos record --windows` shows each window's process; `--pid <n>` records, or looks at, that process's window. Film a throwaway instance of an app (its own profile, a scratch project), never the one a person has open with real work.

**Electron and other Chromium apps** build their accessibility tree only when asked, and a running one can take a while: `vos look --app` waits ten seconds and says so when the tree is not there. Launched with `--force-renderer-accessibility`, such an app has it from the first frame.

**The second screen.** `vos look --app <name> --actions actions.json --until <step id>` runs the script up to and including that step, for real, then looks, and keeps no take: the selectors of what a click opens, without recording one. If another app takes the keyboard mid-take, typing stops there and the take stops with it: a script's text never lands in another app. The take keeps its script and its step spans (`meta.steps`), so pins, anchors, `--zooms per-beat` and recording again work as on a page take.

**A take played by a program: `--play`.** A script is a list, and a list cannot play what answers back: a game, a chart that moves, a drag that depends on where something landed. `vos record --app <name> --play play.mjs --out take` records the window while your module drives it:

```js
// play.mjs
export const take = {
  app: 'Google Chrome',
  viewport: { width: 1280, height: 800 },
}

export default async function (play, { window }) {
  await play.step('start', () => play.click("button[name='Play']"), {
    caption: 'Press play',
  })
  await play.step(
    'fly',
    async () => {
      for (let i = 0; i < 400; i++) {
        const next = await whereTheNextRingIs() // your own read of the world
        await play.move(next.x * window.w, next.y * window.h, 12)
      }
    },
    { zoom: false, payoff: true },
  )
}
```

`take` is a desktop script's head (`app`, `viewport`, `mask`, `setup`, `teardown`) and has no steps; the default export is the steps. `play` holds `click`, `type`, `press`, `move`, `find`, `gone`, `sleep`, `now` and `send` (the driver's own command, checked by nothing). `click` and `type` keep a script's rules: an element is waited for, a disabled control is not pressed, and nothing is typed where keys are commands. Whatever the program throws ends the take there, exit 1, with the step it was in. `play.step(id, fn, marks)` names a stretch as one step of the take (`meta.steps`), which is what a caption, a pin and `vos plan` hold on to; `zoom: false` marks it as play, watched whole, so the planner proposes nothing over it and no zoom reaches into it; `payoff: true` is the script's mark. The module is your own code and runs as you. A play has no rehearsal and is given no `--seconds`: it ends when the program returns.

**A long wait is one take.** An agent that works for ten minutes, a build, a render: wait inside the take (`{ "do": "expect", "gone": "button[name='Stop']", "timeout": 1200 }` in a script, `await play.gone("button[name='Stop']", 20 * 60_000)` in a play, with `--max-duration` above the wait), then cut it. A window that stands still is nearly free (about 7 KB a second, measured on a small one); an app that is working is about 120 KB a second, so eighteen minutes of a session building was 130 MB. Mark the wait `"zoom": false` and the planner proposes nothing over it, whatever the pointer does meanwhile. In `doc.json`, `segments` drop the middle and a `speed` span (up to 16) runs what is kept; `vos digest` looks inside the wait (its `glance` moments) so the cut has frames to choose from. A wait looks again when the window cannot be read for a moment (it moved, something covered it), up to its own deadline. The helper holds the display awake for the length of a take (`@vosjs/driver` 0.4.1), because a take that waits sends no input and the system would otherwise sleep the display and lock the screen; behind a locked screen a script refuses with "The screen is locked" and only a person can unlock it.

**One look across a film.** Apps follow the system's light or dark appearance. A desktop take says which it was made under (`meta.appearance`, driver 0.4.1), and `vos validate` and `vos join` warn when a film's inputs were recorded under both.

| Verb     | Flags                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `record` | `--actions <file>` (or positional) `--url` `--out take` `--strict` `--dry-run` `--allow-wall` `--keep-frames` `--storage-state <file>` or `--session <name>` `--header name=value`... `--confirm <id>`... `--env <NAME>`... `--allow-js` `--allow-state <file>`... `--browser-arg=<switch>`... `--max-duration <s>` `--ready dom\|networkidle` `--background <slug\|url\|none>` `--hosted` (record on vos.so; with `--title` `--folder <id>`); `--app <name\|bundle id>` or `--window <id>` (a desktop app's window, with `--seconds <n>` `--out` `--max-duration` `--background`; with `--actions`, scripted: `--strict` `--confirm <id>`...), `--play <file.mjs>` (played by a program), `--pid <n>` (a process's window), `--windows` |
| `create` | The `record` flags plus the render flags (`--width` `--height` `--fps` `--format` `--parallel` `--draft` `--frame` `--set`), no `--range`. With `--strict` an incomplete recording exits 2 before anything is rendered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `plan`   | `--fresh` (discard the current plan) `--reuse` `--from <doc.json>` (defaults to `<take>/doc.prev.json`) `--style <doc.json\|take\|vosId>` `--with <doc.json\|take\|vosId>[@end\|@start\|@step:<id>\|@<seconds>]` (a template, repeatable) `--background` `--motion` (re-propose the motion) `--headline` `--kicker` `--launch` `--brand` `--music` `--entrance` `--transitions slide\|fade\|scale\|none` `--end-card on\|none\|<ref>` `--captions` (bare: the step captions, anchored; `none`: no beat captions) `--clicks` `--release` `--zooms per-beat` (at most one zoom per captioned step)                                                                                                                                         |
| `digest` | `--out <take>/digest` `--full 960` `--crop 640` (image long edges, the token budget) `--no-frames` `--transcript <file>` (Whisper-shaped segments merged as `said`) `--style <ref>` (report a reference document's style fields)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `frames` | `--times 0,25%,50%,75%,100%` (the default selector, output seconds or percent) `--frame <t>` `--at-zooms` `--at-moments` `--size WxH` `--out <take>/stills` `--background` `--set …` `--strict`; writes `stills.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `render` | `--width` `--height` `--fps` `--format webm\|mp4` `--parallel N` (1..16 sessions) `--range a..b` (output seconds; keeps its audio) `--draft` `--frame <kind>` `--background` `--set …`; `out` defaults to `<take>/out.<format>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ingest` | `<video>` (positional) `--cursor <trace.zip\|steps.jsonl\|cursor.csv>` `--out take` `--offset <ms>` `--viewport WxH` `--background <slug\|url\|none>`; a `.zip` is a Playwright trace, `.jsonl`/`.json` are records (or a Playwright `.trace` by its lines), `.csv` is `t,x,y,type`                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `join`   | `<take> <take\|file.mp4>...` (positional, in order) `--out <dir>` `--keep-edits` (join again over an edited joined take, keeping its edits) or `--force` (replace a take directory) `--captions` (land the step captions, anchored) `--zooms per-beat` `--mute <file>`... (leave a file's own sound out)                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `score`  | `<take>` `--track <slug\|file>` `--at <step id\|step:<index>\|media:step\|seconds>` `--gain 0..1` (0.5) `--normalize <lufs\|off>` (-16) `--fade-in <s>` (0.8 when entered mid-song) `--fade-out <s>` (1.5) `--dry-run`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `audio`  | `measure <take>` (write every audio clip's `loudness`, the fact a `normalize` target plays it to)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `open`   | `--studio <url>` (the studio; `https://vos.so` by default, `VOS_ORIGIN` moves it) `--print` (print the URL, do not launch a browser)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

**When the take starts.** Step 1 runs once the first page is ready, and by default that means it has stopped changing: after `load`, the page must make no DOM change for 800 ms, at most 8 s (`ready: "dom"`). Network idle is the opt-in (`"ready": "networkidle"` in `actions.json`, or `--ready networkidle`), at most 45 s, because a page that holds a socket open or keeps an analytics beacon going never goes network-idle and every take of it would start after the whole timeout. The same mode opens a `setup` step's `goto`, the page after the setup, and an `await`'s reload. The done event says how the first load settled, `ready: { mode, ms, capped }`; `capped` is a page still changing at the cap (an animation, a ticker), recorded anyway, and `navTimeout: true` now means only that network idle was asked for and never came.

**The wall check.** Once the first navigation settles, and before a frame is captured, `record`, `create` and `--dry-run` ask whether the recorder landed where it was sent. A take that met a sign-in instead is refused with exit 4 and a sentence (`asked for /dashboard, landed on /login: no session for app.acme.com`): the asked URL answered 401 or 403, the recorder was sent to an identity provider or a sign-in path, or the page is a sign-in form (one password field, or a one-time-code field) rendered in place. A redirect somewhere else with no sign-in in sight, which is what a site that shows strangers a public page looks like, is refused under `--strict` and in a rehearsal, and said as a warning otherwise. The check runs before a re-record clears anything, so a session that expired since the last take never costs the footage it failed to replace. The way past a wall is a session: `--storage-state <file>`, minted from the test auth the project already has wherever that exists. `--allow-wall` records the page anyway (a video OF a sign-in page is a legitimate take), and the take's `meta.wall` and its digest then say so.

**`vos session`: takeover mode, local.** A production app behind an emailed code, SSO, a passkey or a CAPTCHA has no form to script and no test auth to mint from, so a person signs in once and the recorder reuses that session:

```bash
vos session open https://app.acme.com --name acme   # a plain Chrome window opens; sign in, set the account up, close the window (or press Enter)
vos session check acme --url https://app.acme.com/dashboard   # does it still open the page? exit 0, or 4
vos record --actions actions.json --out take --session acme --strict
vos session exec acme list-keys.mjs --url https://app.acme.com/settings   # your own Playwright code, inside the session
vos session list · vos session rm acme
```

`open` runs the SYSTEM Chrome as an ordinary child process on a profile under `~/.config/vos/sessions/<name>`, with no automation switch and no debugging pipe, so a sign-in that refuses automated browsers (Google's) goes through, and it waits for the person to finish, however they finish: the last window closed, Chrome quit (⌘Q), or Enter in the terminal. It never finishes on a sign-in it sees, because the person often is not done (a second factor or a single sign-on hop lands later, and the workspace picked and the demo data made in that window are what every take on the session finds). Chrome writes its cookie store when it quits, so a closed window or Enter quits that Chrome, by its process id (never by name: the everyday Chrome is the same app), and only then is the session read. The window is watched from outside the browser: a debugging endpoint, even one that only lists tabs, makes Chrome tell every page `navigator.webdriver === true`, which is what a sign-in that refuses automated browsers reads. So it counts the window's page renderers in the process table (they all exit when the last window closes, while a minimized window or one on another desktop keeps its own), and reads the profile's cookie store for counts only, saying `app.acme.com set 12 cookies (analytics not counted)` when the host's own cookies change, leaving out measurement cookies a stranger's visit sets too (`_ga*`, `_gid`, `ph_*`, `g_state`, `ajs_*`, `_fbp`, `_hj*`, `__stripe_*` and the like); Chrome commits that store about every thirty seconds, so the line lags a little, and it needs Node 22.5 or later, staying quiet before. A cookie count is never called a sign-in. Once the session is saved, `open` checks it the way `check --url` does: the URL opens headless on the saved profile AND for a stranger (a fresh, empty profile), through the wall check. Walled on the profile is `NOT signed in: https://app.acme.com/projects sends a stranger to /login …` with the command to try again (exit 4); open on the profile and walled for the stranger is `signed in: https://app.acme.com/projects opens as you`; open for both is `can't tell: … opens the same for a stranger`, a warning (exit 4 under `--strict`), because a public page proves nothing; and a sign-in page (`/login`, `/signin`, an identity provider) is not opened at all, since a stranger reaches it too. Name a page only a signed-in person sees. Only a session that passed is offered for recording. It also prints what the session holds as counts and dates (`holds cookies for app.acme.com (7), accounts.google.com (12); newest expires in 29 days`), never a value, and `--json` does not either. `check` reads the session through the same Chrome and, with `--url`, asks the wall check whether the page still opens signed in: a session that expired says so in words with the command to sign in again, and exits 4. `record --session` records in that profile; it is one door and `--storage-state` is the other, never both.

Measured before this was written: a profile plain Chrome signed in reopens signed in ONLY under the system Chrome with the real keychain. Playwright's bundled Chromium keeps its own keychain entry and can never decrypt Chrome's cookies, so every reader of a session here is the system Chrome (`VOS_BROWSER_PATH` overrides it) with Playwright's `--use-mock-keychain` removed. Two things `check` says because they cost real runs: an app whose session cookie has no expiry leaves nothing to reuse once the window closes, and a Chrome that was killed rather than quit never wrote its store.

**Never open a session's profile yourself.** A browser that cannot decrypt the profile's cookies does not merely fail to read them: it starts the cookie store over, and the session is signed out for good. Measured: a cookie the system Chrome kept through every reopen was gone after ONE launch of Playwright's bundled Chromium on the profile, for the system Chrome too. So a script that needs the signed-in browser (a state a step cannot reach yet, a list of what the account holds, cleaning up after a flow) runs inside the session with `vos session exec <name> <script.mjs>`: an ES module whose default export receives `{ context, page, url, name }` (the page already on `--url` when one is given), run on the profile exactly as `record` opens it, headless unless `--headed`, `--viewport WxH` when it matters. What the function returns is printed (`result` in the `--json` done event), the profile is closed cleanly whatever the script does, and a script that throws exits 1 with its error. `check` names a profile opened another way as a cause of a session that no longer opens signed in.

**One browser at a time holds a session.** `open` keeps its Chrome on the profile for as long as the person takes, so a `check`, an `exec`, a take or a look run on that session meanwhile is refused in words, as is a second `open`, and so is one of those run while another is still reading it: the message says whether a window is still open (finish there: close it, or press Enter in its terminal) or another command has it (wait for that one). It exits 2 and opens nothing. Run them one after another: `open` to its end, then the rest.

A session never enters a take directory and never reaches vos.so: `vos push` refuses a take holding a storage-state-shaped JSON, naming the file.

**`vos look`: see a page before scripting it.** An agent writing `actions.json` needs the page and a selector for each control it will touch, and behind a login the only other way to see the page is to record it. `vos look <url>` opens the page on the same browser and the same door `record` would use (`--session <name>` or `--storage-state <file>`, `--header`, `--browser-arg=`; headless unless `--headed`, `--viewport WxH` 1280x720 by default), waits until the DOM has held still for 0.8 s (never for network idle, which many apps never reach), runs any `--click <selector>` and `--type <selector>=<text>` in the order given, each followed by the same settle, and looks:

```bash
vos look https://app.acme.com/projects --session acme
vos look https://app.acme.com/projects --session acme --click '[data-testid="new-project"]' --out look
```

It writes `<out>/look.png` (the viewport; `--out look` by default) and lists every control in view (buttons, links, tabs, menu items, checkboxes, switches, options, fields, editable regions, and anything with a test id) with its tag, role, accessible name, test id, link path and query, rect in viewport px, whether it is disabled, inside an open dialog or covered by something on top of it, and ONE proposed selector: its test id; else its `aria-label`, inside the open dialog it sits in; else a link's own `href`, query kept (two tiles to `?vos=a` and `?vos=b` are two links); else role and name (`role=button[name="Continue"]`, what `page.locator` reads), narrowed by its dialog or landmark when that is what makes it one; else a field's own `name` or `placeholder`, a written id, or its words inside its dialog or landmark. Never a position in the tree. Each proposal is counted with the recorder's own selector engine and marked `UNIQUE` (it reaches this element and no other) or `AMBIGUOUS` (it reaches others too, and the recorder would take the first). A control whose words hold an address, a key or a card number is listed with those words withheld, and the frame's exposures are said the way a rehearsal says them. Looking never spends or destroys: a `--click` whose target's words begin with a stem that does (delet, remov, revok, eras, discard, publish, deploy, purchas, subscri, unsubscri, pay, buy, generat, submit, send, transfer, upgrad, confirm, leav, destroy, so `Allow deleting` and `Revoke` are caught with `Delete`), or say move to trash, empty trash or cancel subscription, is refused in words before it is pressed (exit 2), and `--type` fills a field without pressing Enter. A look cannot know every spend: `Make a video` or `Create` on a primary button may start paid work and passes, because refusing every Make would refuse half of every app. The list is a floor under looking; in a recorded flow, a step's `guard: "spend"` in `actions.json` is the fence. A sign-in in front of the page is the wall check's verdict, exit 4; the sign-in page is still looked at, since it is what a `setup` step scripts past. `--wait <ms>` adds a pause before the look for a page that animates in; `--json` prints the whole look as one done event (`url`, `screenshot`, `controls`, `exposures`, `wall`).

**Past a step that creates: `vos look --actions actions.json --until <step id>`.** The state a flow is about often exists only after a click that makes something (the dialog that shows a new key appears after Create), and `--click` takes one hand-written step. `--until` walks the script's own steps the way a rehearsal does, on the same door (its `setup`, its `mask`, `--session` or `--storage-state`, a `guard: "spend"` step hovered and never pressed), stops after the step whose `id` it names, and looks at the page as that step left it; the steps after it never run. The URL and viewport are the script's unless given. The walk clicks for real, so the script's `teardown` runs after the look and its line ends the report. A step skipped on the way is named and exits 2 (the page may not be the one the script reaches), a step that is never reached says why, and an `--until` that names no step lists the ids the script has. It never takes `--click` or `--type` beside it.

```bash
vos look --actions actions.json --until create --session acme   # the page after the step with "id": "create"
```

**`setup`: the steps that run before the camera rolls.** A sign-in form, a cookie banner, the "choose your editor" modal, an onboarding tour: things a take must get past and must not show. `actions.json` takes `setup: [...]` beside `steps`, with the verbs `goto`, `click`, `type`, `press`, `wait`, and the guard `if`. They run after the first navigation and before a frame is captured, as plain actions with no cursor, no frames, no pace and nothing in `meta.steps`; then the recorder opens `url` again and the take begins where the setup left it. A `type` step's `text` may be `{ "env": "DEMO_PASSWORD" }`, read from the shell at run time and never logged or stored (the log names the field, never the value; a literal typed into a password field is refused by `validate`, because `actions.json` is committed and pushed with the take). A selector that never appears fails the take before anything is recorded (exit 2), because a take that begins at a half-finished sign-in is the wall by another name; rehearse the setup with `--dry-run` like everything else. This is rung 2 of the session ladder made scriptable: a local or self-hosted instance with a seeded user, no state file needed.

```json
"setup": [
  { "do": "goto", "url": "http://localhost:3000/login" },
  { "do": "type", "selector": "#email", "text": "demo@acme.test" },
  { "do": "type", "selector": "#password", "text": { "env": "DEMO_PASSWORD" } },
  { "do": "press", "key": "Enter", "ms": 800 }
]
```

**`teardown`: the steps that run after it.** A flow that CREATES something in the account (an API key, a project, an invite) creates it on every rehearsal and every take, since `--dry-run` clicks for real. `teardown: [...]` beside `setup` removes it again: the same verbs and the same rules (a `{ "env": "NAME" }` text, no literal in a password field, http and https only), run off camera once the screencast has stopped, on the take's own page and session, so nothing of it is captured or lands in `meta.steps`. It runs after a rehearsal too, and when the take stops early (a failed `await`, `--strict` on a page that stopped answering, the cap) or throws once its first step ran; not when the take never began (a setup that failed, a wall). The steps together get 60 s. A teardown never fails the take or changes the exit code: it stops at the first step that fails, the done event carries `teardown: { ran, of, failed?: { step, do, selector?, error } }`, and the summary says `teardown: 3 step(s) ran` or `TEARDOWN FAILED at teardown[1] (click #confirm): <reason>. What the take created may still be in the product; remove it by hand.` A `{ env }` the shell does not hold refuses the take before it begins, since the take would create what its teardown cannot remove.

**`if`: a guard for either list.** `{ "do": "if", "selector": "…" }` looks for its selector (3 s, or its `ms`): on the page, the steps after it run; not on the page, they are skipped and the list ends there, which is never a failure. A take that deletes on camera what it created, and keeps a teardown as the net for a take that stops early, starts the undoing with one, so a good take says `teardown: nothing to undo, <selector> is not on the page` instead of a failure; the done event carries `skipped: { step, selector, rest }`. A setup that signs in guards its sign-in the same way (`if` the email field), so a session already signed in passes. A step that fails after a guard still fails.

```json
"teardown": [
  { "do": "goto", "url": "http://localhost:3000/settings/keys" },
  { "do": "if", "selector": "[data-testid=key-row]:first-child" },
  { "do": "click", "selector": "[data-testid=key-row]:first-child button[aria-label=Revoke]" },
  { "do": "click", "selector": "role=button[name=\"Revoke key\"]" }
]
```

**`vos actions script <actions.json>`: the flow as a shot list.** When no rung of the session ladder holds and a person has to record the take themselves (in their own signed-in browser, with the vosso extension), the agent hands over the flow it worked out rather than an apology: numbered beats in plain words with the holds the script asked for, the page to start on and about how long. A step's `caption` leads its beat, a `text=` or `:has-text()` selector is said as its words, and a step's `id` is said as a name (`new-order` reads as "new order"), so give steps ids and captions that a person could follow. A script's `setup` is said as what to do before pressing record, and its `teardown` as what to undo after stopping. `--json` carries the beats beside the text. The take comes back through the ordinary handoff, and the agent cuts it (`vos pull --media`, then the `vos-cut` skill).

**`--header name=value`**, repeatable: a request header on every request the recording browser makes, the way past a preview deployment protected by a bypass header alone (`--header x-vercel-protection-bypass=$TOKEN`). The rehearsal's `Next:` line carries it.

**The sound a page plays.** The recorder captures frames, so sound the product makes (a voice preview, a video playing in the page) would be lost. It watches every `<video>` and `<audio>` the page plays, in the page and its same-origin frames, `new Audio()` included: each one heard (not muted, volume above 0) lands in `meta.media[]` as `{ step, src, tag, duration, volume, intervals: [{ at, from, to }] }`, footage seconds `at` while it played media seconds `from`..`to`, split wherever an `await` took the camera away; one that played muted is listed with `muted: true` and no intervals. At the end of the take each heard source is fetched with the page's own cookies (a `blob:` or `data:` inside the page) into `page-sound/`, and the plan places one audio clip per interval at the output time the footage reaches it, `source: "page"`, at the element's volume. An auto speed span over a heard stretch is dropped, or the footage would race ahead of the sound. A re-plan, and `plan --reuse` after a re-record, replace only the `page` clips. A source that cannot be fetched is said, and its entry carries `fetchError` instead of `file`. A hosted take records `meta.media` and places nothing, since it has nowhere to keep the file. Web Audio a page synthesizes is not heard.

**What the frame shows.** Getting past a login puts the account's own data in the picture, and asking for a demo account does not hold that line: a person asked to sign in signs in as themselves. So the recorder looks. After the page opens and after every step it reads the text visible in the viewport and reports the KIND of thing it saw and where, never the string: an email address (one on `example.com` or a `.test`, `.example`, `.invalid` or `.localhost` domain is demo data and is not reported), something shaped like an API key or a JWT, a card number that passes the Luhn check, a masked card's visible tail. They land in `meta.exposures[]` (`step`, `kind`, `selector`, `rect`, `seen`), in the `record` and `create` done events, at the end of a rehearsal (before anything is recorded), as warnings in `vos validate <take>`, and in the digest's `take.exposures`. They warn; they do not fail a take, because a product may legitimately show addresses. The `selector` reaches that element and no other, so it can be pasted into a mask. Beside them the scan keeps two NOTICES, information that is never a warning, never in `exposures` and never a `--strict` failure: the signed-in account's own name, read conservatively from where apps say whose account it is (a "Signed in as …" or "Welcome back, …" line, an account menu's label, or the name-like words on the account menu's own button, the one holding the avatar; a name-like label on an avatar is reported as what MAY be the name, and a control's generic label, "Account menu" or "Profile settings", never is), with every place in the frame it showed; and a list of the account's recent items (a "Recents", "Recent" or "History" heading over three or more links) with the one-line `mask` that hides it. They land in `meta.notices[]` (`step`, `kind`: `account-name` with `places` and `sure`, or `personal-list` with `heading`, `selector`, `rect`, `items`; `seen`), the `record` and `create` done events, the end of a rehearsal, and a `noticed` section of `vos validate <take>`. The name itself is never printed, not even inside a selector: a line reads `the account's name (3 places, as the page opened): …`.

**`mask`** in `actions.json` hides a selector BEFORE the first frame is captured and keeps it hidden across navigations and re-renders, so the real value is never in a frame, never in the recording, never pushed:

```json
"mask": [
  { "selector": "nav > span", "as": "text", "text": "jane@acme.test" },
  { "selector": ".card-number" }
]
```

`as: "blur"` (the default) blurs the element; `as: "text"` swaps its words, which reads as a product where a blur reads as a redaction. Use `text` for IDENTIFIERS (an email, a name, an account id), never for product copy or numbers: the video stays true to the product. A form control is always blurred, since writing into an input would change what the app submits. A mask whose selector reached no element hid nothing, so it fails `--strict` and a rehearsal (exit 2) and is named; `meta.masks[]` records each mask's `hits`.

**Rehearse before you record.** `vos record … --dry-run` runs every step against the real page, in order, because a later selector usually exists only after an earlier click. Nothing is captured and nothing is written: the pointer lands instead of travelling, every pause is cut to a beat, and the take directory beside it keeps its footage, its cut and its script exactly as they were (a real re-record moves `doc.json` aside; a rehearsal does not). Selector lookups keep their whole timeout, so a miss here is a miss in the take. It prints each step with the rect it resolved, in capture px, which are the rects a pin or `vos callout --step` reads, and exits 2 on any miss (a first load that never went network-idle is only a note; a rehearsal captures no frames, so it says nothing of dead time). A step that spends is hovered and never pressed, so an `expect` or `await` after it is not waited on (`not waited: it follows #N (guarded, not pressed)`) and counts as resolved. Add `--dry-run` to the exact command you were about to run; `--storage-state` and `--browser-arg=` apply to it too, and the `Next:` line it prints carries them, so the command it hands you records what it rehearsed. The page's own console errors are said one line each, cut short, with a repeat counted (`[page error ×4]`) rather than printed again; `--verbose` prints every one whole, and the `--json` done event carries them all as `pageErrors` (`{ text, count }`).

**The planners read the flow's own structure.** On a scripted take the step timeline is a planner input: a `wait` step between the first and the last doing step, or a hover's dwell, in which the digest's activity measured nothing moving is proposed at 2× (`speedParams.stillRate`; the opening and closing waits are the clip's establishing and resting beats and stay at 1×), the presses inside one step (a click and the dialog it opened, a drag's presses) are one zoom while their targets share a window, and a park before the first step (the cursor arriving on the logo) is never a dwell. Manual and rejected spans stay as they are.

**Digest first.** `vos digest <take>` is how an agent sees a recording without reading the video. It writes `digest/digest.json`: one moment per thing the cursor track says mattered (click clusters, typing sessions, scroll runs, dwells, idle gaps, head, tail, and frame-diff scene changes), inside an idle of 45 s or more its `glance` moments (the seconds where the picture changed while nothing was pressed, a checklist ticking or a result arriving, then an even pace through what is left, each with a frame: a long task is cut from these), and after every click and typing run a `changed` moment, the region of the page that answered it (a dialog opening, a 200 landing, a panel re-laying out, a card going dark), with `seed` naming the moment it answers, its `rect` the changed region and its `focus` the centre, so a cut can hold on the consequence and a zoom can frame it, each with source and output extents, a normalized `focus` and `rect` you can copy into a zoom span, per-second `activity`, and the planners' `proposed` span ids; `steps`, every script step with its source and output windows, the page it left and the words its `read` kept, so a layer is placed by the table and quotes the take; plus one footage frame and a crop around the target per moment, and `sheet.png`, the contact sheet. Read the JSON, then the sheet, then a crop only where you must decide. `vos validate` then warns when a zoom does not contain what was clicked under it, and `vos frames --at-moments` renders the composed output at every moment so a still and its footage crop share an id. A joined take (`vos join`) is several recordings: `digest.json` is its first input's, and each input after it is digested beside it as the take it was (`digest/m1/digest.json`, with its own `sheet.png` and crops), its source times in that input's footage and its output times in the film's; `digest.json`'s `inputs` says where each begins.

**Many media in one take (concat).** `doc.json` may carry `media: [{ id, videoKey, cursor, meta, … }]`, the take's OTHER recordings or uploads, each the `source` shape with an `id`; a segment on one (`{ in, out, media: "m1" }`) plays it, and a zoom, tilt, speed, freeze or cam-move span names the media its source seconds belong to (absent = the primary, `source`). The Video row shows the clips in order, a span is drawn where its media plays, `vos plan` proposes zoom and speed spans on every media from its own cursor track, `vos validate` measures each span against its own media's length, and `vos push` and `vos pull --media` carry every media through the recording door. A media wears its OWN card: `media[].frame` carries the card-owned fields (its placement and size as `inset`, the browser bar, the corner, the shadow, the border, the cover fit and its focus) over the take's frame while it plays; the bar names that media's recorded page, an upload with no page wears none, and the frame-wide fields (the aspect, the padding, the ground, the backdrop, the card's animation) stay the take's. Sound: the primary's tracks play at the primary's moments; another media's own audio is not spliced into the cut yet. **Many cards**: an image or video overlay may show a document media by reference (`key: "media:<id>"`, `media:` alone the primary; its cursor track and recorded page come with it) and wear a card (`frame`: `browserBar`, a `lean` `{rx, ry}` in degrees, `shadow`, `shadowContact`, `shadowColor`, `cursor`), drawn by the card painter on its own plane above the primary card with the media's cursor dot and click rings inside it; a layer without `frame` stays the flat picture. The primary card stays primary: the sequence, the camera and the cut are its.

**A series shares its look by data.** `vos plan <take> --style <seed doc.json | vosId>` copies the seed's `zoomStyle`, `zoomParams`, `speedParams`, `tiltStyle`, `frame`, `cursor`, `cam` and `export` onto a new take (never its spans, overlays, audio or cursor-off ranges) and re-plans the automatic spans under them. A seed that is a POSTER carries its layout too: its card placement, its `stage-*` clips by id (with the release's words from LAUNCH.md's `headline` and `kicker` roles, BRAND.md's `wordmark`, or `--headline` and `--kicker` patched in; the brand's mark from BRAND.md `logoUrl` fetched into `<take>/brand/` for `stage-mark`), its rest lean, its trailing freeze. What could not follow is said in words.

**The cut's motion is the document's, in one vocabulary.** Every visual thing carries `anim` (`enter`, `exit`, `idle`; a kind, or a step with its seconds and, for words, `unit`, `direction`, `stagger`): the card (`frame.anim`, entering by `tilt-in`, `pull-out`, `rise`, `fade` or `slide` and leaving by `recede` or `fade`), a text, image or video clip, a prop, and a FOOTAGE clip at its boundaries (`segments[].anim`: `exit` is how it leaves at the boundary after it, `enter` how it arrives at the one before, by `slide`, `fade` or `scale`; a slide names its `side`, a step its `seconds`, never longer than half the shorter clip). An exit and the next clip's enter at one boundary run together as a push: the incoming clip plays live while the outgoing, frozen on its last frame, moves away, the camera rests through the window, and one cursor dot crosses from the outgoing card's last point to the incoming's. A page change inside one recording is the same primitive: two clips of one media, the load between them cut. The output lasts until the last clip ends; the card is on screen exactly while its clip runs (the footage, freezes included) and leaves at its end, so its `exit` plays over the clip's last seconds like every clip's; past the footage the clips play over the ground alone. A FREEZE (`freeze: [{id, at, seconds}]`, a source moment held for output seconds, beside the speed spans on the retime lane) freezes the footage anywhere, the middle of the take included; a segment's older `hold` is read as a freeze at its end. **The frame that STANDS for a take** is `still` (output seconds; `vos plan --still <t>`, LAUNCH.md `still:`), else the take's own last freeze (a poster's rest; a template's freezes, stamped `from`, never count), else the hero moment after the card and the opening clips have entered: the shelf's cover and `vos frames --at-still` both read that one derivation, and a plan never moves a still the author set. There is no end-card field and no entrance field. A COMPONENT is a TEMPLATE: a plain take on a shelf whose clips carry stable ids, laid onto a take at an anchor and stamped `from` with where its clips came from. A fresh `vos plan` proposes the card's enter, the templates the recipe names (`LAUNCH.md` `with: <ref>[@end|@start|@step:<id>|@<seconds>], …` or `--with`, repeatable; `endCard: <ref>` names one at the end), the END CARD when `endCard` is on or absent: the official `End card` template on vos.so (the platform's `Templates` project, promoted; any official template resolves by its title, `--with "End card"`, `--style "Split cover, landscape"`), laid at the end with the release's words and BRAND.md's mark, stamped `from: endcard`; offline, the house clips stand in (a freeze of the last frame for the card's seconds, the card receding over it, the headline, the release line, the wordmark and the mark as clips over the freeze), a caption per `actions.json` step, a music bed and click sounds, a transition at every page change the recorder marked (`meta.steps[].navigated`: the outgoing clip ends on the frame before the change, the incoming begins once the page has settled; `transitions: slide|fade|scale|none`, slide by default), from LAUNCH.md's `entrance`, `transitions`, `endCard`, `with`, `captions`, `music` and `clicks` roles (or the flags), as data in doc.json with stable ids (`bed`, `click-<n>`, `caption-<step>`), so the studio shows what the kit will render; a refresh never re-proposes (a deleted clip stays deleted) and `--motion` re-proposes on purpose, replacing only its own work. A document written in the older spellings (`frame.entrance`, `endCard`, a clip's `enter`/`exit`/`fx`, a prop's `animation`) is read into the vocabulary and `vos validate` says so.

**A fresh take opens on a backdrop.** `create`, `record` and `plan` put the first ready loop from `GET /api/backdrops` behind the card (its ground colour as `frame.background`); `--background <slug|url|none>` overrides it, and offline the frame stays bare with a note.

**The human handoff.** `vos open <take>` serves the take directory (CORS-open, ephemeral port) and opens the studio at `?take=<server>`. `doc.json` hydrates directly, so an agent's edits arrive intact and every span is draggable; it keeps serving until Ctrl-C. Inside the studio, `window.__vos` (`openTake`, `getDoc`, `edit`, `undo`, `redo`, `setSelection`) is the sanctioned scripting surface; edits go through the patch store, undoable like any user edit.

**Render time** (measured on an M-series laptop, 1080p): about 1.5x real time single-flight, of which several seconds are fixed browser launch and CDN module cost, so short takes are overhead-dominated and `--parallel` pays off on takes past roughly 30 s. 2K roughly doubles per-frame cost. Recording is real time plus a few seconds of encode.

## Bringing a finished piece

A video made in HyperFrames, Remotion or as a hand-rolled page is REWRITTEN into a vos program whose words and colours are data, so it keeps changing without code (the `vos-port` skill). Three verbs do the mechanical part:

```bash
vos port inventory ./piece          # words, palette, faces (catalog or missing), media, scenes, gaps → port/inventory.json, plus stills from its render
vos port scaffold                   # port/program/: program.mjs (every word a bound element, every colour a key, knobs, a label per scene,
                                    # a TODO per scene for the motion, a painter only when needed), doc.json (the score), config.json; port/REPORT.md
vos build port/program/program.mjs  # real functions → config.json; refuses a module-scope read, syntax the page cannot run, non-JSON data
vos compare port/program --against ./piece/renders/render.mp4   # per-frame SSIM and source | vos | difference sheets; exit 1 under 0.95
```

`inventory` reads the page as a browser renders it (computed styles, not CSS text): a HyperFrames composition's root `data-*`, its `<audio data-start data-volume>`, the scenes its timeline reveals, and each word laid out where it settles in its scene (the piece's own `window.__timelines`, seeked). A Remotion project is bundled with its own `@remotion/bundler` (its dependencies installed) and its first composition mounted the way Remotion's renderer mounts it: the `<Sequence>`s are the scenes, named by the component each holds (a sequence lying over a longer one is a transition, not a scene), the words are read nine tenths into each scene, the palette is named after the colour constants the source declares, and `<Audio>` is the score. Every scene's ground (the frame-filling colour behind it) is measured, and the scaffold stands each scene on it. A word animated one span per letter is read as one `split` word, in its letters' face. A page that paints on a canvas gets the words and faces its scripts name. When the piece needs a painter or its code reaches for a spring or noise, the scaffold writes the PAINTER STARTER into `createContent` as `content.refs.lib`: `spring` (Remotion's spring to the frame, `durationInFrames` included), `springTo` (that spring on the timeline, one linear step per frame), `interpolate`, `bezier`, seeded simplex `noise2D`/`noise3D` (`@remotion/noise`'s character, not its values) and `random`/`rng`, written from the maths, so a port never reads another engine's source for them. `compare` needs ffmpeg on PATH; it judges every frame on its own, because one missing element is a frame's failure that an average would hide.

## The take directory

```
take/
  recording.webm   encoded footage (30 fps CFR WebM; `recording.mp4` when a
                   pull brought the footage home in that container)
  frames/          raw screencast JPEGs, indexed by frames.json (kept for re-encode)
                   A desktop take (`record --app`) has `recording.mp4` and no frames/;
                   its meta.json says producer: "desktop" and captureSurface: "app".
                   A scripted one keeps its actions.json and its steps in meta.json
  cursor.json      the synthesized CursorTrack: exact coordinates, element rects
  meta.json        RecordingMeta (producer: "cli", per-step source extents)
  actions.json     the script that produced it, with the resolved url; pushed inside the document and written back by a fetch or pull with --media
  doc.json         ProjectDoc, the editable cut
  doc.prev.json    the previous cut, kept by a re-record for `--reuse`
  .doc-planned     the hash of the plan the last recording wrote, so a re-record
                   knows an unedited doc.json from a cut
  join.json        a joined take's inputs: each one's path, footage sha256 and media id, read by `vos join --keep-edits`
  outputs/         the files `download` steps kept, listed in meta.json's outputs
  page-sound/      the sound the page played during the take, listed in meta.json's media
  vos.json         hosted tracking (vos id + base version, the origin and the account it belongs to), written by push, fetch and pull
  stills/          `vos frames` output + stills.json
  digest/          `vos digest` output: digest.json, <id>.full.png, <id>.crop.png, sheet.png
  kit/             `vos deliver` output: kit.json + the cuts
  mic.webm, cam.webm   sidecar tracks, present on takes pulled from vos.so with --media
```

A take's own media is named after what it IS, not after a convention: a pull
reads the first bytes of each file it downloads and writes `recording.mp4` when
the footage is mp4, whatever the hosted asset was called or its Content-Type
claimed. Every verb resolves the name, and a push declares the container it
finds in the bytes, so a file never reaches vos.so under the wrong type.
`vos validate <take>` warns when an existing take holds one that does.

A re-record replaces the footage, the cursor track, the frames, `outputs/` and everything derived from them, moves `doc.json` to `doc.prev.json`, and keeps `actions.json` and `vos.json`. With `--reuse` the cut goes onto the new footage in the same command (what `vos plan <take> --reuse` does afterwards); without it the take is planned fresh, and its last line and its done event (`previousCut`, `next_step`) say where the cut is and how to apply it. A plan nobody edited never takes the cut's place: recording again over a take whose `doc.json` is still the plan its recording wrote keeps the cut already in `doc.prev.json`.

## actions.json

```json
{
  "url": "https://your-app.example",
  "viewport": { "width": 1280, "height": 720 },
  "steps": [
    { "do": "wait", "ms": 700 },
    { "do": "hover", "selector": "a[href='/pricing']", "ms": 700 },
    { "id": "signup", "do": "click", "selector": "#signup" },
    {
      "do": "type",
      "selector": "input[name=email]",
      "text": "demo@example.com"
    },
    { "do": "scroll", "dy": 400 },
    { "do": "move", "x": 640, "y": 320 },
    { "do": "drag", "selector": ".knob", "tx": 300, "ty": 0, "ms": 700 }
  ]
}
```

Nine verbs: `wait`, `hover` (`ms` 700, the dwell), `click` (`ms` the settle after the press, 150; `count: 2 | 3` for a double or triple click, `button: "right" | "middle"`, `modifiers` held for the press), `type` (`delayMs` 40 per key, paced by the clock; `focus: false` skips the focusing click; `replace: true` selects the field's value first so the typing replaces it; `at: "end" | "start"` puts the caret there before the first character, for a code editor line; `ms` the settle after, 150), `press` (one named key, `Escape`, `Enter`, `Tab`, `Backspace`, `Delete`, the arrows, `Home`, `End`, `PageUp`, `PageDown`, `Space`, recorded as a typing ping where the pointer is or on `selector` with no click, so an Escape closes what a click opened and an Enter submits what was typed without a second click ringing on the field; or `keys`, a chord, a plain key or a sequence, below; `ms` the settle, 150), `scroll` (`ms` the settle, 200), `move`, `drag` (press, move, release: a range input, a canvas element, a timeline clip; `ms` the travel, 700; `modifiers` and `path`, below), `paste` (below). The recorder's pace is the script's: a gesture is driven by the clock, so a page that answers each pointer sample slowly costs samples, never seconds, and the only pauses are the ones the script names (`wait`, a hover's dwell, a settle). `vos record` ends with a pace line, what the script asked, what the gestures added, what the page cost, and the steps that ran slow, and the `--json` done event carries it as `pace`. A gesture step (`click`, `drag`, `type`, `paste`, `press`, `hover`) takes `"zoom": true` to mark it as its beat's payoff, the step `--zooms per-beat` keeps its zoom on, or `"zoom": false` for never zoom here: a plain `vos plan` rejects the planner's proposal on a `false` step for good, and names a `true` step it proposed nothing for (no zoom is invented); the recorder keeps the mark on `meta.steps`, `vos push` carries it in the script and `vos fetch` writes it back. Every step takes an optional unique `id`; give steps ids so a span anchored to a step survives script edits and `vos plan --reuse` can follow it, and so a layer can name the element a step touched (`overlays[].pin.step`; the recorder keeps each hover, click, type and drag step's element rect on `meta.steps[].rect`). **The take carries its payload**: every step keeps the page it left (`meta.steps[].url`, origin and path), and a step with `read: "<selector>"` keeps that element's words once the step has settled (`meta.steps[].text`, at most 2 KB; on a click, what the click opened: the URL a share button minted, the code a dialog printed), so a layer quotes the take instead of a replay of the flow. Because the CLI issues every input itself, the cursor track is synthesized with exact coordinates, exact timing and fresh element rects, which is what powers element-aware auto-zoom and click effects downstream. The schema is [`schema/actions.schema.json`](./schema/actions.schema.json); `vos validate actions.json` checks a script without running anything.

**Canvas gestures**: what a whiteboard, a design tool or a timeline is recorded with.

```json
{
  "settle": true,
  "steps": [
    { "do": "press", "keys": "r" },
    { "do": "drag", "x": 200, "y": 160, "tx": 420, "ty": 300 },
    { "do": "press", "keys": ["v", "Escape"] },
    {
      "do": "drag",
      "selector": ".shape",
      "tx": 600,
      "ty": 300,
      "modifiers": ["Alt"]
    },
    { "do": "drag", "path": "signature.json" },
    {
      "do": "drag",
      "path": [
        [300, 400],
        [340, 420],
        [380, 400]
      ],
      "ms": 500
    },
    { "do": "click", "selector": "text=Title", "count": 2 },
    { "do": "click", "selector": ".layer", "button": "right" },
    { "do": "click", "x": 640, "y": 420, "modifiers": ["Shift"] },
    { "do": "click", "x": 300, "y": 260, "count": 2 },
    { "do": "paste", "file": "logo.svg" },
    { "do": "press", "keys": "Mod+Z" }
  ]
}
```

- **`press` `keys`** takes a chord (`"Shift+D"`, `"Meta+Shift+z"`, `"Mod+Z"`: `Mod` is Meta on macOS and Control elsewhere, wherever the browser runs), a plain key (`"r"`, a tool's shortcut) or a sequence (`["v", "Escape"]`, 150 ms apart). A key is a single character, a named key (`Escape`, `ArrowLeft`, `Space`), `F1` to `F24`, or a code (`KeyA`, `Digit1`); the modifiers are `Shift`, `Control`, `Alt`, `Meta`, `Mod`. Each key is a typing ping on the cursor track, when and where, never which key. The older `key` form still works.
- **`drag` `modifiers`** (`Alt`, `Shift`, `Meta`, `Control`, `Mod`) are held from the press to the release: Alt-drag to duplicate, Shift to constrain.
- **`drag` `path`** draws: viewport points inline (`[x, y]`, `[x, y, tMs]`, `[x, y, tMs, pressure]` or `{ "x", "y", "t", "pressure" }`, every point timed or none), or a file beside the actions file by a plain name (`"path": "loop.json"`, an array of points or `{ "points": [...] }`). The pointer travels to the first point, presses there, moves through every later point in order and releases at the last, replayed by the points' own times, or evenly over `ms` when they carry none. Every point is sent: a page that answers slowly makes the stroke late (an overrun, below), never a different stroke. A point that carries `pressure` draws the whole path with a pen, so the page's pointer events carry that pressure; without, the mouse draws it. A path takes no `selector`, `x`, `y`, `tx` or `ty`. The cursor track holds the press, every point and the release. The take keeps its script self-contained: a path a file held is written inline (with its times and pressure) in the take's `actions.json`, so the push embeds it, a fetch writes it back and a hosted take runs it, and a re-record draws the same strokes with the file gone; `--hosted` sends a path file's points inline too.
- **`click` `count`** 2 or 3 is a real double or triple click (that many presses inside the platform's double-click interval, each with its click count); `button` presses the right or middle one; `modifiers` (`Alt`, `Shift`, `Meta`, `Control`, `Mod`) are held for the press and released after it (a Shift-click adds to a selection). Every press is a down and an up on the cursor track.
- **`click` and `hover` at a point**: `x` and `y` (viewport CSS px) instead of a `selector`, for a spot no element names: a place on a canvas, a handle, empty space to click on to focus or deselect. The cursor track carries the press at that point with no element rect, so the planner treats it as a point. A drawn shape's DOM box is not always where it is drawn (an arrow's container sits at its anchor), so a point is often the truer target on a canvas.
- **`paste`** puts `text`, or a `file` beside the actions file (an image, an SVG, a text file; at most 10 MB), on the clipboard and pastes it the way a person's ⌘V does, into `selector` (clicked first) or where the focus is. The browser's own clipboard holds the item (a headless browser keeps its own, so this machine's clipboard is untouched), and the recorder presses the platform's paste chord, so the page gets a trusted keydown and a trusted `paste` event, and a page that reads `navigator.clipboard.read()` itself finds the item there. An SVG rides as its markup too. An IMAGE file is dispatched in the page with its own bytes instead (the focused element gets a `paste` event holding the file, and `navigator.clipboard.read` answers it for that paste only: shortly after it is first read, or after 3 s unread, the browser's own reads come back, so a later paste goes through the real clipboard), because the browser's clipboard re-encodes a picture and drops what it carries, a screenshot's density among it, so a 2x capture would land at twice its size; the log says which path ran, and that those events are untrusted. Words keep the trusted path, and fall back to the same dispatch in the page when the browser refuses them. A paste is a typing ping, never its contents. The take keeps a pasted file beside its script as `paste-<name>`, and its `actions.json` names the copy, so the take re-records on this machine with the original gone. **A pasted file travels with the take**: `vos push` sends each one with it and the document lists them (`source.scriptFiles`, the name the script pastes it by and where its bytes are), a picture through the same upload door as every other file the document names and a text file inside the document itself (at most 256 kB; the platform stores no text files), and `vos fetch --media` and `vos pull --media` write each one back beside `actions.json` under the name the script uses, never over a file already there, so a fetched take records again from anywhere. A paste file the take does not hold is said and left out of the push; one that resolves outside the take directory (a link out of it) is refused before anything is sent. A claimable push carries a pasted text file and a pasted picture the take fetched unchanged, and says so of any other. A drag's `path` needs none of this: the recorder writes a path file's points inline into the take's `actions.json`, so the pushed script carries the stroke itself.
- **`settle: true`** on a gesture step (or at the top of the script, for every one; a step's `settle: false` opts out) waits after the gesture until the page has made no DOM change and painted no new frame for 300 ms, counted from the page's last change (a page already still for longer goes on at once), at most 4 s: a heavy canvas that falls behind under load finishes the last stroke before the next one starts. `meta.steps[].settleMs` says how long it waited, and a page still changing at the cap is said in the log. A rehearsal captures no frames, so there it waits on the DOM alone.
- **Overruns**: a gesture the script paces (a straight drag's travel, a path's timing, typing, a key sequence, whose plan holds each key's round trip as well as its gaps) that took more than a fifth longer than planned, and at least 100 ms longer, is reported: `meta.steps[].overrunMs`, `overruns: [{ step, id, do, plannedMs, tookMs, overrunMs }]` in the done event, and one line (`3 steps ran 2.1× slower than scripted (…): the page could not keep up; add settle or raise ms`).

A hosted take (`--hosted`) refuses a `paste` (a fleet browser has no clipboard), a `path` read from a file (the script travels alone; write the points inline) and a `js` check (code a fleet browser would run on a stranger's say).

Three steps that are not gestures, and a guard:

```json
{
  "steps": [
    { "do": "expect", "selector": "text=Generate video", "enabled": true },
    {
      "id": "generate",
      "do": "click",
      "selector": "text=Generate video",
      "guard": "spend"
    },
    {
      "id": "ready",
      "do": "await",
      "until": { "text": "Your video is ready" },
      "timeout": 900
    },
    { "do": "download", "selector": "text=Download", "as": "demo.mp4" }
  ]
}
```

- **`expect`** checks the page on camera, with no cursor move: exactly one of `selector` (visible; with `enabled: true | false`, enabled or disabled), `text` (some visible text contains it), `gone` (no longer visible) or `js` (below), waiting up to `timeout` seconds (5). A condition that never holds is a skip with its reason (`#10 expect: 'text=Generate video' stayed disabled for 5 s`), and `--strict` turns it into exit 2. Separately, every `click` asks whether its target is disabled: the press still happens, and the done event lists it under `disabled: [{ step, id, selector }]`, the rehearsal marks it, and `--strict` fails on it.
- **`await`** waits OFF CAMERA for something slow: a render, a generated result, a deploy. The capture stops, the cursor clock stops with it, and `until` (`{ selector }`, `{ text }`, `{ gone }` or `{ js }`, with `equals` beside a `js`) is polled every `poll` seconds (2) for up to `timeout` (600), reloading the page between looks with `reload: true` (after a reload the recorder lets the page settle, no DOM change for 0.8 s, and wants the condition on two reads in a row, so a list drawn after the network went quiet cannot end the wait early). When it holds, the capture resumes, so the footage runs straight from the moment before the wait to the moment after: no gap, no frozen stretch. The cut is recorded in `meta.skips[]` (`{ step, id, at, ms }`: `at` the footage second of the cut, `ms` the wall time that did not reach the footage) and on the step's `meta.steps[]` entry (`offCameraMs`), and the planned `doc.json` starts a segment at every `at`. On timeout, `onTimeout: "fail"` (the default) stops the take there with exit 1 and a sentence naming the step and the time it waited, keeping the footage up to it; `"continue"` resumes and marks the skip `timedOut`. A rehearsal waits for real and prints how long it took, which is how you learn the timing. A wait that holds within 250 ms cut nothing and records no skip or segment boundary (the step still reports it). A predicate that may already be true before the action (an older item with the same text, a spinner not yet shown) holds at once: wait for something only the new result has. Under `--json` an await reports `{ event: "await", step, id, phase: "start" }`, a `phase: "wait"` heartbeat with `elapsedMs` every 30 s, and `phase: "end"` with `ms`.
- **`js`** checks what an app keeps in SCRIPT rather than in the DOM: a canvas app's shapes, a selection, a document model, so a take can say "the board has 14 shapes" the way it says "the button is enabled". `{ "do": "expect", "js": "window.app.count() === 14" }` holds when the expression, evaluated in the page (a promise is awaited), is truthy; `{ "do": "expect", "js": "window.app.count()", "equals": 14 }` holds when its value equals `equals` (compared as JSON, any key order), and is the form to prefer, because a miss then says what the app had: ``#3 board expect: js `window.app.count()` was 15, not 14, for 5 s``, where a bare comparison can only say it `was false`. An expression that throws (the app not loaded yet) is read again until the timeout, and a miss says what it threw. `await` takes the same in `until` (`{ "js": "window.app.status()", "equals": "done" }`). The value the expression last answered is kept on the step, `meta.steps[].value` (its JSON, at most 2 KB, else that JSON cut short), so the take carries the app's state at that beat as `text` carries an element's words, and a rehearsal prints it beside the step. Timeouts and `--strict` are an `expect`'s and an `await`'s; an expression that does not parse is refused before a browser opens (`vos validate actions.json` says so too). It is the script's own code run on its own page: write only what reads state, never what changes it, and a hosted take refuses it.

**Every step is bounded, and says when it runs.** A page that stops answering (a busy loop, a renderer stuck after a reload the page made itself) would leave a step waiting on it for good, so every call the recorder makes into the page is held to the step's own bound: an `expect` its `timeout` plus 5 s, an `await` its `timeout` plus 30 s, a `download` its 30 s plus 30 s, any other step its planned time plus 30 s. A step that runs into its bound ends as a skip whose reason carries the real time it took (`the page stopped answering: this expect ran 6 s, past its bound of 6 s`); under `--strict`, and always in a rehearsal, the take stops there, keeping the footage up to it. Under `--json` every step reports `{ event: "step", phase: "start", i, id, do }` as it begins and `phase: "end"` with `ms` (and `skipped`, `hung`) as it ends, so a slow take is never minutes of silence.

- **`download`** keeps a file the page makes, in the take's `outputs/`: `selector` clicks a control and waits up to 30 s for the browser's download (the name the page sends in `Content-Disposition`); `src` names a `<video>`, `<audio>` or `<img>` (any selector the other steps take: `video >> nth=0`, `text=…`) and fetches its `currentSrc` with the page's own cookies. `as` names the file (a plain file name: no path separator, no `..`); absent, the page's name is used, made plain and unique. Each file is listed in `meta.outputs[]` (`{ step, id, name, bytes, contentType }`). A download that never arrives is a skip with its reason. A rehearsal fetches the file and keeps nothing.
- **`"guard": "spend"`** marks a `click`, `press` or `type` that costs something real: credits, a purchase, a message sent. It needs an `id`. `vos record --dry-run` moves the pointer to its target and never presses it (`#9 generate: guarded (spend), hovered, not pressed`); `vos record` presses it only when the command names it with `--confirm <id>` (repeatable), and otherwise refuses before capturing anything, naming the step and the flag (under `--json` also as `{ event: "refused", reason, step, id }`). The done event's `confirmed` and the step's `meta.steps[].confirmed` say which guarded steps were pressed.

`vos actions script` says these too: `Check that … is enabled`, `Wait until … (off camera: pause the recording meanwhile)`, `Download …`, `Press ⌘/Ctrl+Z`, `Press v then Escape`, `Hold Alt/Option and drag …`, `Draw the stroke in loop.json, in one press`, `Double-click …`, `Copy the file logo.svg, then paste it (⌘/Ctrl+V)`, and a guarded step is marked as one that spends.

**A second person on the page: `peers`.** A collaboration product demos best with someone else on the canvas: their cursor gliding in, the shape they drew, the comment they left. `peers` adds other people to a take, each a browser context of its own (its own cookies, so its own user) on the same page, driven by its own steps and recorded OFF CAMERA:

```json
{
  "url": "https://app.example.com/board/42",
  "steps": [
    { "id": "open", "do": "wait", "ms": 600 },
    { "id": "see-bob", "do": "expect", "text": "Bob is here" },
    { "id": "draw", "do": "drag", "x": 300, "y": 220, "tx": 420, "ty": 300 },
    { "id": "bob-replies", "do": "await", "until": { "text": "Bob commented" } }
  ],
  "peers": [
    {
      "id": "bob",
      "storageState": "bob.json",
      "steps": [
        { "after": "draw", "do": "click", "selector": "text=Comment" },
        { "do": "type", "selector": "textarea", "text": "Ship it" },
        { "do": "press", "key": "Enter" }
      ]
    }
  ]
}
```

- **Only the take's page is filmed**, and only the take's own steps make the cursor track: a peer's page is never screencast, scanned, masked or listened to, and a peer's gestures never become a cursor event, a click ring, a zoom or a dwell. What a peer does reaches the footage the way a viewer would see it, through the app's own sync (its presence, its remote cursors, the work it made). A peer's pointer glides and its typing is paced on the take's clock, so an app that draws remote cursors shows a person, not a jump.
- **Ordering is the take's.** A peer step names a take step by id: `with` starts it as that step starts (the two run together), `after` once that step has ended (its settle and its reads included). A step naming neither follows the peer's previous step at once, and a peer's first step with neither starts as the camera rolls. The take never waits on a peer: it waits on what the peer's work SHOWS, with its own `expect` or `await`, so the footage holds exactly the moment the sync landed (above, the take's `await` cuts out however long Bob's comment takes to arrive). A trigger that has already fired when the peer reaches it runs at once, marked `late`. When the take's steps are over, a peer step still waiting never runs (said, `notRun`), and one already running finishes, bounded, before the trailing hold.
- **A peer takes the take's gestures and its check**: `wait`, `move`, `hover`, `click`, `type`, `press`, `scroll`, `drag` (a `path` inline only) and `expect`, in exactly the take's shapes and words, each bounded like a take step. A miss is a skip listed with the take's (`skipped[]` entries carry `peer`), which `--strict` fails on. A `paste`, a `download`, an `await`, a guard, a `read`, a `caption`, `settle` and a `zoom` mark belong to the filmed page and are refused on a peer.
- **Each peer is its own user**: `storageState` names a Playwright storage state of the second person's sign-in (`context.storageState({ path })`), by a path from the actions file's directory or an absolute one; absent, the peer is signed out. It is opened by the browser and nothing else: never copied into the take, never uploaded, and a pushed script keeps its file name only. A peer that lands on a sign-in refuses the take before anything is captured, and so does a storage state that is not there. `url` (the take's by default) and `viewport` (the take's) may differ per peer; `--header` applies to each peer's own origin as to the take's. At most 4 peers, 200 steps each.
- **What it records**: `meta.peers[]` (`{ id, steps: [{ step, id, do, with | after, selector, tStart, tEnd, skipped, reason, late, value }], notRun }`, in the take's footage seconds; an `expect` whose check reads the app's state keeps what it last answered in `value`, as the take's own steps do) and `peers` in the done event; a rehearsal (`--dry-run`) runs the peers too and lists their steps under the take's. `vos actions script` says a peer's steps as a second person's beats against the take's (`Once beat 3 is done: Click "Comment"`).
- **Not supported**: a peer on a `--session` profile (a peer signs in from a storage state), a peer recorded by the hosted recorder (`--hosted` refuses peers: a fleet take runs one browser), a take step that waits on a peer step directly (wait on what it shows), and determinism a network cannot give: a peer's effect lands when the app's sync delivers it, which is why the take checks for it rather than sleeping.

Verified the flow in agent-browser already? `vos actions from-agent-browser steps.jsonl [--out actions.json] [--url] [--viewport WxH]` writes the script from that walk (each command kept beside its `--json` result, the batch record shape; refs resolve through the last `snapshot -i`), and names every step the recorder cannot follow rather than dropping it.

Not sure of a selector? `vos look <url>` (with the take's `--session` or `--storage-state`) prints every control on screen with one proposed selector, counted UNIQUE or AMBIGUOUS by the recorder's own engine, and `--click` walks it to the next screen; take a UNIQUE one into a step as it is, then rehearse with `--dry-run`.

### What a script may reach

An `actions.json` is a file, and files travel: a take is fetched, a script is shared, an agent is handed one. `vos record` runs it with your own hands (as do `vos create` and a `vos look --actions`), so a script describes a walk and never widens its own reach. Four things it may ask for, each granted by you, by name, on the command line:

| A script that...                                             | runs only with                             | Why                                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| names an `app` or `apps`                                     | `--app "<name>"` (or `--window` / `--pid`) | A desktop take presses and types with your real pointer and keyboard. The file never chooses the app                                 |
| reads `{ "env": "NAME" }`                                    | `--env NAME`                               | Only the names you pass are readable; every other shell variable is absent, whatever the script asks for. A name, never `NAME=value` |
| has a `js` check                                             | `--allow-js`                               | The expression runs in the page as whoever the browser is signed in as                                                               |
| opens a peer from a `storageState` outside its own directory | `--allow-state <file>`                     | A saved sign-in is an account. One beside the script needs no flag                                                                   |

A refusal is the command that grants it:

```
actions.json reads this variable from your shell and types it into the page: DEMO_PASSWORD.
A script reads only the names you pass. If that is what you mean: --env DEMO_PASSWORD
```

So a script you wrote costs one word, and one you were handed has just told you what it wanted.

## doc.json

`doc.json` is a `ProjectDoc` from [`@vosjs/studio-core`](../studio-core), all plain JSON. Zoom is `zoom: [{ id, in, out, level, cx, cy, source }]`, trims are `segments`, pacing is `speed`. Edit and re-render; nothing re-runs the browser. The full shape ships as a JSON Schema at [`schema/doc.schema.json`](./schema/doc.schema.json) (a `oneOf`: the recording document and the program document, sharing the layer definitions), and `vos validate <dir>` lints the semantics of either (span overlap, footage bounds, coordinate ranges, export honesty) before you spend a render.

**Contracts that bite.** Time is source seconds in `zoom`, `segments`, `speed` and `tilt`, and output seconds in `overlays` and `audio`. The output plays `segments` in list order, and a segment may repeat seconds an earlier one played (a cold open of the final state, then the recording from its start, needs no second copy of the file): a zoom, tilt, cam move, speed span, freeze or click over those seconds plays in every occurrence, and a step-anchored layer starts in the pass where its step plays the longest. A segment marked `"camera": "rest"` keeps the camera at rest through its pass (no zoom, tilt, cam move or follow recenter there; the cursor, clicks, speed spans and freezes still play, and a span running into or out of it ramps at its edge), so a cold open can show the settled whole while the main play zooms; `vos validate` names, for each replay, the passes the camera rests in. Zoom `cx`/`cy`, overlay `transform.x`/`y` and a pin's `rect` are normalized fractions of the frame in `[0, 1]` (`0.5, 0.5` is the centre), never pixels. `level` is 1..5. The planners write `source: "auto"`; spans you add or edit carry `source: "manual"`, which a re-plan never touches, and a deleted automatic span is recorded in `doc.rejected` so a re-plan does not bring it back.

**Camera styles.** `doc.zoomStyle` is one of `glide` (default: one steady zoom that travels between clicks), `focus` (a zoom per click, framed and released), `cinema` (slow moves and long holds), `snappy` (quick cycles), `cut` (instant zoom-ins) or `none`. Every style times the tilt track to its own zoom tempo, so a lean lands with its zoom; how far the card leans is `tiltStyle` (`off` | `subtle` | `medium` | `strong`), which the studio stamps when a style is picked and `doc.json` sets itself, with `tilt` spans. `keynote` and `drift` are retired names that still read: `glide` + `tiltStyle: medium` and `cinema` + `tiltStyle: subtle`.

**Tilt.** `doc.tilt`: source-anchored, non-overlapping spans where the card leans to a pose and returns to rest: `[{ "id": "u0", "in": 4, "out": 8, "rx": 6, "ry": -9, "source": "manual" }]`. `rx`/`ry` are degrees (±45 hard limit; ±5..18 reads well); `+rx` brings the top edge toward the camera, `+ry` the left edge, so a lean toward a right-side focus is a negative `ry`. Rest is flat. `doc.tiltStyle` (`off`, `subtle`, `medium`, `strong`) is the intensity the planner derives automatic spans from.

**Text overlays.** `doc.overlays`: screen-space clips above the card, outside the zoom, output-anchored. `{ "id": "t0", "kind": "text", "start": 1, "duration": 3, "text": "Ship it", "preset": "title", "transform": { "x": 0.5, "y": 0.82, "scale": 1, "rotation": 0 }, "enter": "rise", "exit": "fade" }`. Presets `title`, `caption`, `label`, overridable with `size` (12..200 design px) and `color`; `\n` breaks lines; a caption (a layer with no referent) is a lower third at `y` ≈ 0.82. Enter and exit: `rise`, `fade`, `none`. Fonts load at render start, fail-open to system stacks. **Styled words are runs.** `text` is a string, or a list of runs when parts of it are set differently: `"text": [{ "text": "Ship " }, { "text": "faster", "weight": 700, "underline": true }]`. A run is a piece of text plus the fields in which it departs from the layer: `weight` (700 is bold; snapped to what the family hosts), `italic`, `color`, `underline`, `strike`, `highlight` (a colour behind it). There is no markup in the words (an asterisk is an asterisk), a style may start and end anywhere, a run may hold `\n`, and a per-word or per-character entrance keeps every unit in its own style. `vos validate` names a run field it does not know and prints the runs to write for a layer still using the retired `emphasis`.

**Callouts in the grammar.** `vos callout <take> note --step copy --kicker "index.css" --title "Every token you tuned, as CSS variables." --mark ring` writes a callout in the house grammar (three shapes a viewer learns once: `note`, a kicker, a title and a line; `tag`, one label on the accent; `code`, the payload block) from the product's REGISTER: `BRAND.md` beside the take (`bgA` the ground, `accent`, `fontBody`; a kit whose accent is RESERVED, a recorder's red that marks time and nothing else, names a `callout` role and the notes speak in that hue instead) or `--ground #hex --accent #hex --font "…"`. The card inverts the app's value in the product's hue (a light app gets a dark card, a dark app a light one), keeps the accent for the kicker, sets its title at 1.35× the app's body AS SEEN ON SCREEN at the layer's start (the camera's level is read from the document; `--body-px <n>` instead sets the body size on the DELIVERED frame and is never rescaled, which is the flag a rich capture needs, since a 2560-wide take on a padded frame sits near scale 0.6 and lands every default on the grammar's floor; the verb prints the three sizes and the scale it measured), lifts on a real shadow and a hairline, rises in and fades out, opens a beat after the step's press lands and closes before the next scroll or navigation, and is pinned to the step (`--side`, `--mark`, `--leader`, `--color` refine the pin; `--color` paints the mark and the leader, never the kicker, which is the accent). `--at <s> --seconds <n>` places one without a step; `--print` prints the clip instead of writing it. `vos validate <take> --picture` renders the footage under every html layer at its start and reports the ΔE between the card's ground and what it covers: under 8 is a problem (the card reads as one more panel), under 16 a warning. An unpinned html or media layer whose window holds a step with an element gets the pin named in a warning.

**Pinned layers.** A layer ABOUT something on the page names it, and the lowering keeps the two together: `"pin": { "step": "copy", "side": "auto", "mark": "ring", "leader": true }` on any overlay kind places the layer a gap off one side of that step's element and carries it with the element as the camera moves (the layer keeps its screen size; only its place follows). One of `step` (a recorder step's `id`, else its index), `press` (SOURCE seconds; the nearest press names the element, for a human recording) or `rect` (video fractions) names the referent. `side` is `auto` (the first of right, left, below, above whose box fits inside the frame through the layer's life) or a side by name; `gap` is design px (24); `mark` is `ring` or `underline`, a standing highlight on the referent for the layer's life; `leader` draws a hairline from the layer to the referent; `color` is their ink. `transform.x/y` stay the fallback for a pin that cannot resolve, and `vos validate` says why (an unknown step, a step that touched nothing, a scroll inside the layer's window). A layer that cannot name its referent is a caption: place it in the margin, never over the app.

**How long a caption stays.** The captions `vos plan --motion` and `--captions` land are about their steps: each lands as its step begins and leaves as the step ends, or once its words are read when that is later (17 characters a second, the subtitle standard, 1.2 to 3 s), so it never lingers over the steps after it. A caption whose words outlast its step is named in the done line with how long it stays past the step; shorter words, or more time on the step (its `ms`, then a re-record), let it leave with it. Cutting its duration instead only takes the time its words need. It gives way to the next caption 0.1 s before it and never outlives the clip it starts in; one with too little room to be read is dropped and named in the done line, with the room it needs.

**Captions anchored to a step.** A layer's TIME can name a step the way a pin names its place: `"anchor": { "step": "share", "media": "m1", "at": "end", "offset": 0.2 }` starts the layer where that step plays in the cut. The lowering maps the step's moment (its `tStart`, or `tEnd` with `at: "end"`, in `meta.steps` of the media `media` names; absent = the primary) through the segments, speed spans and freezes exactly as a source-anchored span is mapped, then adds `offset` in OUTPUT seconds, so a trim, a speed change or a re-record moves the caption with its step and nobody recomputes a `start`. `start` is the fallback when the step is missing, skipped or cut out, and an anchored layer may leave it out: one whose step then resolves nowhere plays nowhere, which `vos validate` refuses, naming the step. `duration` is the layer's own; on a cut that replays the step's seconds the layer starts in the pass where the step plays the longest (the first on a tie), so a caption about a step lands in the main play rather than a short cold open. A text layer's `{elapsed}` fills with the anchored step's off-camera wait when the recorder kept one (the entry of `meta.skips` that names it, else `offCameraMs` on the step; never a step's own `ms`, which is its reading time), and a step that waited for nothing itself (the beat that lands after an await) reads the nearest earlier wait on its media, which validate notes, as a rounded duration: `"{elapsed} later"` renders `12 minutes later`. `vos validate` says when an anchor cannot resolve (and which fallback plays), when `{elapsed}` has no wait at or before its step to fill from, when two captions are on screen at the same time, naming both, and when a layer anchored to one media's step starts over another media's footage (a caption landed after its gesture, then the footage after that step trimmed away). A document without an anchor lowers exactly as before. Not the re-record `anchor` on spans, which only `vos plan --reuse` reads.

**Image and video overlays.** Media kinds on the same lane: `{ "id": "m0", "kind": "image" | "video", "start": 2, "duration": 4, "key": "/logo.png", "width": 0.35, "radius": 12, "opacity": 1, "loop": false, "transform": { … } }`. `key` is a file inside the take directory (`"/logo.png"`) or a URL; `width` is a fraction of the frame width, height follows the media's aspect; corners in design px. Video time is clip-local and muted by design; soundtracks belong to `doc.audio`.

**HTML layers.** A UI component authored as DOM on the same lane, sharp at any export size because it is rasterized from source, not magnified from the footage: `{ "id": "h0", "kind": "html", "start": 2, "duration": 4, "html": "<div class=\"card\">Open Code</div>", "css": ".card{font-family:'Inter';background:#0b0b0d;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.45)}", "box": { "width": 452, "height": 132 }, "transform": { … } }`. The markup is well-formed XML (`<br />`, `&amp;`, quoted attributes; `vos validate` refuses the rest in words, because a malformed layer decodes to nothing and says nothing). `box` is the design box in 1080p px; `width` defaults to the design size. The CSS is the chrome (shadow, radius, border; `bleed` is derived from the shadows, or stated), a `font-family` it names resolves against the hosted catalog at every `font-weight` it names (a face outside the catalog rides `fonts: [{ family, url }]`) (a face's `url` is an https URL on `https://assets.vos.so/`, a hosted file, or a `.woff2` beside the document, which `vos push` uploads like any layer file and a local render serves; a face on any other host is refused, like an image), and an image inside is inlined for you when its URL is on `https://assets.vos.so/` (`vos asset push` puts it there; any other host paints blank, so inline it as a `data:` URI). A still layer's `animation` runs on the wall clock rather than the timeline, so animate the layer with `anim` and `motion`; a LIVE layer (`"live": true`) is re-rasterized per frame at clip-local time: its `@keyframes` are scrubbed to `t` (paused, delayed by `-t`; fold any `animation-delay` into the keyframes) and `{{t}}` / `{{data.<name>}}` placeholders in the markup and CSS fill from the clock and the clip's `data`, so a counter, a progress bar or a typed line come out on the timeline's clock in the preview and in every export chunk alike. It is never re-hosted and never an upload.

**3D props.** `doc.objects`: world-space props between the card and the overlays. `{ "id": "p0", "asset": { "kind": "primitive", "shape": "knot", "color": "#ffb03a" }, "span": { "start": 1, "duration": 3 }, "transform3d": { "x": 0.8, "y": 0.28, "z": 0.5, "rx": 0, "ry": 40, "rz": 0, "scale": 0.18 }, "animation": "spin" }`. Shapes `cube`, `sphere`, `torus`, `knot`; `kind: "gltf"` with `key` loads a GLB (bounding-box normalized so `scale` means the same for every model; a bad model fails open). `x`/`y` are frame fractions, `z` world units toward the camera from the card plane, `scale` a fraction of the frame height; `animation` is `spin` or `float`, deterministic.

**Audio.** `doc.audio` clips (music, effects, `key` a take-directory file or a URL) are mixed with gain, fade and loop envelopes and muxed into every full render: Opus for webm, AAC (Opus fallback) for mp4. Audio forces single-flight (`--parallel` is ignored with a note); a `--range` render keeps its audio.

**Loudness as a target.** `gain` is 0..1, so it cannot lift a quiet file; a clip may say how loud it should play instead: `normalize`, an integrated loudness in LUFS from -30 to -6 (`-16` sits a score under speech without burying it). The lowering plays the clip at `10^((normalize - lufs) / 20) × gain`, which may exceed 1, from what the file measures, a FACT stored beside the clip and written by tooling, never by hand:

```json
{
  "id": "score",
  "key": "music/theme.wav",
  "gain": 1,
  "normalize": -16,
  "loudness": {
    "lufs": -24.3,
    "peakDb": -9.1,
    "at": "2026-10-22T10:04:00.000Z",
    "src": "music/theme.wav"
  }
}
```

`vos audio measure <take>` decodes every clip's file and writes its `loudness`: BS.1770 integrated loudness (K-weighted, gated) over the whole file and its sample peak, by the meter `vos check-video` reads a render with. `vos score` writes it for the score and `vos join` for the sound it adds. The gain is CAPPED, never limited: no target puts the file's sample peak above -1 dBFS, none lifts more than +24 dB, and `vos validate` says when a cap holds a clip under its target. A target applies only while `loudness.src` is the clip's own `key`, so a clip pointed at another file plays at its gain alone until it is measured again (`vos validate` warns: measure it: `vos audio measure <take>`); a document with no target lowers byte for byte as before. `vos push` and `vos pull --media` move `loudness.src` with the key when a file is uploaded or brought home.

**Background.** `doc.frame.backgroundMedia` puts a looping video or a still behind the card: `{ "kind": "video", "key": "<url or /file>", "duration": 10, "dim": 0.2 }`. Time is output-anchored modulo `duration`, so trims and speed never retime the ambience; `dim` is a black scrim for legibility; `frame.parallax` (0..1, 0.6 reads well) counter-pans it with the zoom and `backgroundMedia.blur` softens it in design px. The hand-picked set is `GET https://vos.so/api/backdrops` (no auth): copy `key` from a row's `urls["1080p"]`, `duration` from the row, and `frame.background` from its `ground`. Drawn under the card, outside the zoom, fail-open to the CSS `frame.background`.

**Checking what rendered.** A still is only proof of what it shows. `vos frames --at-zooms` reads every zoom span on every media of the take through the cut to the output time it plays (a span the cut keeps none of is skipped and named), stills its apex, and stills the same time again with the zooms off (`--set zoom=[]`): a zoom whose frame matches its zoom-off twin did not render, and it is said, `zoom z3 at 4.50s did not render (its frame matches the zoom-off frame)`, with the twin kept beside it. Each zoom entry in `stills.json` and the `--json` done event carries `zoomId`, `media` when it is not the primary, `rendered` and `difference` (the mean absolute difference from the twin over a small grayscale, 0..1). `vos check-video <file>` checks the rendered file itself, decoding it in the browser the CLI already drives: duration, bytes, codecs, resolution and frame rate; full-frame scene changes (a large change that stands out from the frames around it, or a smaller one that stands alone, over at least a quarter of the frame or scattered across it, as when a camera jumps between two views of one dark picture or a light board of thin lines cuts to the empty canvas; a zoom, a pan, a cross-fade or an app's own change in one block, a panel or an embed appearing, is none of these), with the count per 5 s and a warning when any 5 s holds more than one; loudness per ITU-R BS.1770 (short-term every 3 s, integrated, the sample peak), with a warning below -23 LUFS (too quiet for a feed) or above -9, and a silent track named; and the first and last frames as PNGs, with a warning when either is near-uniform, an empty or faded open or close.

## Overrides on render and frames

Check any presentation from the command line without hand-editing `doc.json`. The file on disk is untouched; the patched document is lint-gated, so a bad override fails exactly like a bad `doc.json`.

- `--set <path>=<value>` (repeatable) patches any field. The value is JSON when it parses (numbers, booleans, `null`, objects, arrays), else a string; array indices work: `--set zoom[0].level=3`, `--set frame.padding=120`, `--set 'frame.backgroundMedia={"kind":"video","key":"…","duration":10}'`.
- `--frame <kind>` on `render` sets the browser chrome: `macos` (`mac`, `mac-light`), `mac-dark`, `windows` (`windows-light`), `windows-dark`, `minimal`, `none` (`hidden`). On `frames`, `--frame <t>` is the still's time; set the chrome there with `--set frame.browserBar.kind=…`.
- `--background <slug|url|none>`: a slug is resolved against `GET /api/backdrops` (its 1080p loop and duration); a URL or take-directory path is used as is, an image extension meaning a still and anything else a video looping every 10 s; `none` clears it.

So `vos frames take --frame 2.0 --set frame.browserBar.kind=mac-light --set tilt[0].rx=8` previews a macOS-framed, tilted card as a still, and `vos render take out.webm --frame macos --background soft-beams` renders it on a loop from the set. Verifying a document field and offering it as a feature are the same act here: reach for a flag, not a bespoke harness.

## Delivering a release

```bash
vos deliver take --to youtube,x,shorts,github --release v2.1  # a video cut per destination at its spec's pixels, verified into kit.json
vos validate take/kit/kit.json                                 # re-measure every cut from its bytes against the channel specs
vos brand https://your.app --out BRAND.md                      # the brand kit, witnessed: /design.md, /llms.txt, then the page
```

[`schema/channel-specs.json`](./schema/channel-specs.json) holds the per-channel video specs: dimensions, byte and duration ceilings, and a word policy. Channels: `youtube` (`yt`, the 16:9 demo), `x` (the feed cut), `shorts-linkedin` (`shorts`, the 9:16 cut), `github` (`gh`, the README loop), or `all`; any other channel is refused in words. `vos deliver <take> --to <channels>` loops them in one pass and writes `kit.json` beside the cuts; a cut that misses its spec (a duration floor the take cannot fill, a byte ceiling) lands in `skipped[]` with the reason, and the verb exits 1 when nothing was produced. Flags: `--release <tag>`, `--out <take>/kit`, `--range`, `--parallel`, `--look`, `--brand`, `--set`, `--background`. Deliver composes nothing: the cut's motion is the document's, written by `vos plan` (`--style <doc.json|vosId>` copies a signed-off take's layout and stage clips, with the release's words from `--headline` and `--kicker` or LAUNCH.md). It presents the card in the look (`--look`, else the BRAND.md beside the take, else the house gradient), applies each destination's mechanics (the README loop drops the card's motion, every clip a template placed, the captions and the sound; a channel that autoplays muted drops the bed; the 9:16 cut reframes and follows the camera), and verifies. `vos validate` reads a kit back from its bytes (a lying size, duration or byte count, a spec miss); `--picture` also reads each cut's first and last frames through ffmpeg (a blank open or close, a frame bled on all four sides).

`vos brand <url>` reads the site's `/design.md` first (the convention beside `/llms.txt`), then `/llms.txt`, then witnesses one page, and writes `BRAND.md`: the palette, faces, marks and the avoid list, with the provenance of every value, so a brand is resolved before any asset is authored.

## The vos.so loop

Everything that runs on your machine is open source; [vos.so](https://vos.so) is the hosted platform: a studio for the human half of an edit, version history with a typed changelog, a shelf of projects and recipes. All vos.so traffic lives behind one client: one origin (`VOS_ORIGIN`, default `https://vos.so`; `--origin` per call), one credential ladder (`--key`, then `--account <handle>`, then `VOS_API_KEY`, then `VOS_ACCOUNT`, then the account in use at `~/.config/vos/credentials`; a `vos_rg_` remix grant is just a key), one tracking file (`vos.json` beside the artifact). **A person is many accounts** (themselves, and every organization they act for), so `vos login` is additive: the approval page asks which account the terminal is signed in as (selecting the one the terminal asks for: `--account`, `VOS_ACCOUNT`, or the directory's remembered account; else the person), every account signed in is stored by name under `~/.config/vos/accounts/<host>/<id>`, the one in use is copied to `~/.config/vos/credentials` (its first line is still the key, for every older reader), `vos switch [<handle>]` changes which, `vos whoami` says which is in use and what else is stored, and `--account <handle>` or `VOS_ACCOUNT` picks a stored one for a command without switching; a name nothing is stored under is refused in words, never answered with another account. A DIRECTORY remembers whose work it is: `vos.json` carries the `origin` and the `account` of its last push or fetch, and a verb on it resolves the stored credential for that account before the active one, so switching is rarely needed; a directory whose account is not stored here says so before any request. A push to someone else's project address (`--folder <handle>/<slug>`) asks before starting your own copy of it (`--yes` headless). A key acts for exactly the account it belongs to, so switching is choosing a key. Credentials are never printed, and a stored one is sent only to the origin it was minted for (a file written before the origin line is `https://vos.so`'s): a command aimed at another origin sends no key and says so, so pass `--key` or `VOS_API_KEY` for it, or `vos login --origin <it>`. Keys can never publish: pushes are private, and humans publish on vos.so.

```bash
vos login [--key <k>] [--label <name>] [--account <handle>] [--no-browser]   # browser sign-in: a code and a vos.so/cli/auth URL, a human approves (as themselves or an org), the key stores itself beside the ones already stored; the page selects the account this terminal asks for (--account, VOS_ACCOUNT, or the account the directory's vos.json remembers), else the person; the code says how long it lasts (15 minutes), and a `vos login` that was stopped before the approval goes on with the same code when run again
vos login --handoff https://vos.so/h/<token>           # the setup link a signed-in person's line carries: exchanged once for a key, no click
vos fetch <vosId|url> [--out <slug>] [--media]         # a program writes config.json + vos.json; a take writes doc.json (+ the recording with --media)
vos check bright-loop/config.json                      # full local validation
vos push bright-loop/config.json                       # untracked: create a PRIVATE vos. Tracked (vos.json): add a version to it
vos push bright-loop/config.json --vos <id>            # add a version to a vos this directory does not track
vos push bright-loop/config.json --remix-of <id>       # create a SEPARATE vos from this config, with that lineage
vos push bright-loop/config.json --claimable           # no credential: a 72 h claim link instead
vos push take --yes --label "first pass" --note "…"    # host a take: private vos + version history (the recording uploads once)
vos push … --wait                                      # stay until the version's still renders; print absolute still and preview links
vos push config.json --still 2.5                        # a program's cover: doc.json "still", kept by every later push
vos delete <vosId|url|dir> [--yes] [--dry-run]         # move a vos to Trash: restorable until the date it prints; --dry-run only looks
vos trash                                              # what is in Trash: what, moved by whom, restorable until when
vos restore <id|url> [...]                             # bring those back, as they were
vos trash restore --since 1h [--by <key name>]         # undo everything a key moved to Trash since then
vos pull bright-loop [--since <versionId>] [--check]   # what changed on vos.so since your base; syncs config.json (backup kept), or doc.json for a take
                                                       # --check reports without writing; --since walks from a base you name
vos duplicate <vosId>                                  # a private sibling of your OWN vos (someone else's is remixed: fetch, then push --remix-of)
vos folder list | create <name> [--parent] [--desc] | move <ids…> --to <folder|none> | pull <ref> [--media]
vos folder describe <ref> "<one line>" | --clear       # change a folder's description; prints the words it replaced
vos folder order <vos> --top | --bottom | --before <vos> | --after <vos>   # place one of your videos within its folder's own order
vos asset push <file…> [--folder <slug>] | rename <id> <name.ext>   # any kind the platform takes (GET /api/limits); prints asset:<id>, the url, and the manifest line
vos asset import <url> [--license <text>] [--attribution <text>]   # fetch a file from an address and add it, with where it came from kept beside it
vos assets ls [--kind <kind>] [--q <text>] [--sort size] | usage | why <id>   # what is in the library, what holds the storage, what uses a file
vos recipe push <FILE.md> --folder <slug> | --asset <id>   # the one recipe write: create, or replace in place
```

`push` is polymorphic by a deterministic sniff, never a flag: a take directory (a `doc.json` carrying `source`) pushes recording and document through the take pipeline; a `config.json` (or a directory holding one) pushes the program, and a `doc.json` beside it that carries `program` (a program document: overlays, objects, audio, speed, tween edits, its own length; `program.config` omitted on disk) rides along, lint-gated. `fetch` and `pull` write a program document back the same way. `pull` takes `--since <versionId>` (walk the changelog from that base instead of the tracked one) and `--check` (print what changed and stop: nothing on disk moves) on both paths. A program push LANDS where `vos.json` says: a directory that tracks a vos iterates it, so the fetch, edit, check, push, pull loop needs no flags, and making something separate from the same config is the explicit `--remix-of` door. Program pushes take `--vos`, `--title`, `--slug`, `--desc`, `--tags`, `--folder`, `--remix-of`, `--base`, `--label`, `--note`, `--override <id>` (repeatable) and `--claimable`; take pushes take `--title`, `--desc`, `--prompt`, `--label`, `--note`, `--folder`, `--override`, `--yes`, `--bake` and `--claimable`. Both take `--wait`. `--desc` (up to 500 characters, checked before anything uploads) and `--prompt` are the watch page's words, kept on the vos and never on a version: a first push creates the vos with them, a later push that names them replaces them, one that names neither leaves them as they are, on a program and a take alike. A take push first asks the platform which `@vosjs/studio-core` it renders with (`GET /api/engine`, public, `{ studioCore, core }`) and refuses (exit 2), before anything uploads, a take that uses a field newer than it: the program a push compiles plays right, but the platform's studio lowers the stored document again with its own release, so it would show an anchored caption at its fallback start or play a clip with a loudness target at its gain, and every version saved from the studio would keep it that way. `--bake` sends a copy any renderer plays: every such field the take uses, said in what an older release reads (an anchored caption at the start it plays at in this cut with its `{elapsed}` filled, a loudness target as its gain, up to 1), whatever the platform answered, behind, current or nothing at all, and it never touches `doc.json`. The table of fields and their releases is `DOC_FEATURES` in `@vosjs/studio-core`. A platform that cannot say (no such endpoint, a refusal, no answer in 2 s) is warned of and pushed to. A new vos pushed without `--folder` lands unfiled, at the root of the shelf, and the done line says so. `--folder` takes a project on your own shelf (its slug or id) or anyone's project by its address, `<handle>/<slug>` as its page on vos.so names it: the server answers where the push lands, CONTINUING that project when the key is its owner's and otherwise STARTING the person's own from it (a private project made once, named after it, with the recipes they may read copied in, never its videos). The push says which.

**A program's files are declared, never typed into a function.** `config.json` names each file it uses in `assets` (`"assets": { "logo": { "ref": "./logo.png", "kind": "image" }, "shots": { "ref": ["./shots/1.png", "./shots/2.png"] } }`) and reads `ctx.assets.logo`, or `"$assets.logo"` in an element, object or font. On disk a `ref` is a path in the config's own directory or below, so `vos render`, `vos still` and `vos preview` serve the file to the page from disk. A path that climbs out of that directory (`../`, an absolute path, a link that points away) is not served and not uploaded, and a config loaded from a URL reads no local file: a program's code runs in a page, and what the page is served the program can send anywhere. `vos push` uploads each local file (content-addressed, so a re-push sends nothing: pictures, SVG, video, sound, `.glb` models, fonts and HDR environments) and what it stores names the hosted file as `asset:<id>`, the one spelling the platform resolves for every render; the config on disk keeps its paths. A file an element names as `src` or a font names as `url` is lifted into the manifest on the way (the element then names `"$assets.<name>"`), and a path in `data` that is a file beside the config is uploaded and rewritten to the hosted file's path, so every place a program can name a file crosses. A file typed inside a function cannot be rewritten: `vos push` says so, with the manifest line to write. `vos fetch --media` brings a program's hosted files home under `assets/` and re-points the manifest at them (`assets/.hosted.json` remembers which hosted file each one is, so a later fetch replaces one that changed); without `--media` the manifest keeps `asset:<id>` and a local render reads each file with your key. `vos check` says when a `"$assets.<name>"` names nothing, when a declared path is not a file, and when a function names a hosted file in code instead of the manifest: a file named only in code does not load on a render of a private program and does not follow a remix. A `--claimable` push carries them too, through the claim's own upload session (below).

**Sound is a track, never an element.** A document's added sound lives in `doc.json` (`audio: [{ id, key, name, start, in, out, duration, gain, fadeIn, fadeOut }]`) for a program as for a take: `vos push` uploads each local file its keys name and keys the hosted asset; `vos render` of a program mixes it locally; the studio shows it as a track with gain and fades. An `audio` element embedded in the config is not a track (renders do not mix it, and a `data:` source can push a config past what a claimable push carries); `vos check` says so. `vos asset push score.ogg` uploads a sound on its own and prints the url a key takes; an unfiled sound that no document uses is removed after 7 days, so pass `--folder` or reference it.

Both paths share the same base tracking and the same two 409 shapes. `stale_base` replays the platform's typed changelog: run `vos pull`, re-apply, push again. `protected_conflict` lists nodes a human edited in the studio: keep their values, or re-push with `--override <id>` only when the user asked for that exact change. The first push of a take asks before uploading (`--yes` for headless); agents never upload unprompted. The take's duration rides the upload, and the platform refuses a take over the hosted recording cap. Every push should carry `--label` (what changed, one line) and `--note` (why: the user's ask); the version history reads as a conversation, and an unlabelled push is a turn the human cannot read.

`--claimable` is the credential-free rung: no key is resolved, no `vos.json` is written, and the response is a claim URL (72 h; unclaimed work is deleted, which is deliberate cleanup). Hand the link to the user and nowhere else: it is the only reference and the only credential. Claiming moves the vos into the user's library, and iteration after claim rides their key (`vos push --vos <id>`). Limits are the platform's: config ≤ 200 KB, 5 pushes per day per network. Every local file the program names (the manifest, elements, fonts, `data`, and the document's overlays, props and sound) crosses through the claim's own upload session, which the push opens with no credential and the claim spends: at most 12 files and 50 MB in all, sound up to 5 minutes, video up to 60 seconds. Until the user claims it, the claim link is the only way to read them; at the claim they become the user's. Anything a push could not carry is a `warning` event under `--json`, never only a line on stderr. On a TAKE it is for a remix of a public take: `vos fetch <url> --media` records in `vos.json` which hosted file each downloaded file came from and its sha256, and `vos push <take> --claimable` names those originals instead of uploading anything, so a claim never carries footage. A file that is new, or changed since the fetch, is refused before anything is sent (push it with an account), and the push credits the take it was fetched from. Programs credit their source the same way: `--remix-of <id>`, else the vos the directory was fetched from. `--share` makes the claim page lead with "Claim and share", which claims it and gives it a link anyone can watch in the user's one press; it is refused on a keyed push, because a key never publishes. `--prompt "<text>"` shows the prompt that made it on the watch page, on any program push: pass only what the user wrote, and only when they said to show it.

`vos folder pull <ref>` writes a folder's context package to disk (its recipes, the inherited ones, the exemplar programs and assets), which is what an agent reads to create in the owner's style. Recipes are `.md` files named in capitals (`CUT.md`, `BRAND.md`): the server uppercases an agent-filed name.

`vos folder order <vos> --top | --bottom | --before <vos> | --after <vos>` places one of your videos within its folder's own order, which is the order the folder's page shows; its cover is the first four. A video is named by its id or its watch URL. A video filed into an arranged folder goes last, and this says so when it belongs elsewhere: the agent that makes the next one of a series knows where it goes. It takes one video and one place a call, checked before anything is sent, and prints where the video landed (`position`, `of` and the folder's whole `order` under `--json`). There is no verb for a whole order: the rest of the arrangement is the person's, on vos.so.

`vos folder describe <ref> "<one line>"` changes a folder's description, the line `create --desc` writes, and `--clear` removes it. With `order`, it is what a key may change about a folder: the name, the place on the shelf and who can read it stay the person's, on vos.so. The description is at most 200 characters, checked before anything is sent, and the words it replaced are printed, because vos.so keeps no history of them. On a folder other people can read, the description is shown to their agents, so it says what the folder is: vos.so refuses a line that reads as an instruction to an agent, and says why.

## CI

Everything above is headless, so a tag push can produce the release's media. Keep the source in the repo (`media/actions.json`, the signed-off `media/doc.json`, `media/vos.json`, `LAUNCH.md`), then on each tag:

```bash
vos record --actions media/actions.json --out /tmp/take --strict --json
vos plan /tmp/take --reuse --from media/doc.json --json     # the committed cut re-times onto the new footage; the flagged list is the release's to-do
vos deliver /tmp/take --to <channels> --release "$TAG" --json
vos push /tmp/take --label "$TAG launch" --yes --json       # VOS_API_KEY as a repository secret
```

[vosjs/action](https://github.com/vosjs/action) runs that loop as one step and keeps a comment on the pull request with the watch page and the kit; the hand-written workflow is on the docs page [vos.so/docs/guides/every-release](https://vos.so/docs/guides/every-release). GitHub's `ubuntu-latest` ships Google Chrome, which mp4 renders need. A stale-base push fails with the shelf's changelog rather than resolving a human race silently. Cloud render jobs (`POST /api/render/jobs`) take a `callbackUrl` that is POSTed the job JSON once at completed or failed: a doorbell, not the truth (poll the job for that).

## For scripts and agents

- **Output.** Logs on stderr, results on stdout. `--json` turns every verb into NDJSON events ending with `{"event":"done",…}`.
- **`vos <verb> --help`** prints that verb's usage lines and exits 0 (it used to be a usage error).
- **Exit codes.** 0 ok, 1 error, 2 usage (including `--strict` failures), 3 no browser found, 4 the recorder met a wall (a sign-in, or under `--strict` a redirect away from the asked page) and nothing was recorded or cleared. `--json` carries the verdict as a `wall` event (`kind`, `level`, `asked`, `landed`, `refused`).
- **`--strict`** on `record` and `create` (agents: always): a skipped step (a selector that never appeared, an `expect` that never held, a download that never came), a click on a disabled control, an `await` that timed out, or a take that hit `--max-duration` exits 2 and lists `skipped[]`, `disabled[]` (and `capped`) in the done event. A first load that never settles is a note, never a strict failure: `ready.capped` in the done event, and `navTimeout: true` when `ready: "networkidle"` was asked for and never came (many real apps hold a socket open and never go network-idle, which is why the default waits for the DOM instead). The default is lenient (exit 0, `skipped[]` still reported) for exploratory runs.
- **`--max-duration <s>`** on `record` and `create` defaults to the hosted recording cap, read live from `GET /api/limits` (2 s, fail-open to 30 min when the origin is unreachable): the capture stops there and the done event says so. Cut the flow rather than raising the cap; the platform refuses a longer take.
- **`create`** is the one-shot verb: record, auto-plan and render in one command and one browser session. The take directory still lands on disk, so the full loop (frames, edit `doc.json`, re-render) stays open afterwards.
- **`vos validate <thing>`** takes an `actions.json`, a take directory, a program directory (`config.json`, plus its program document when present), or a `kit.json`; exit 1 on any problem.
- **Environment.** `VOS_ORIGIN` (the platform, and the studio `vos open` opens), `VOS_API_KEY` (a key, as a CI secret; it outranks the store), `VOS_ACCOUNT` (a stored account by handle, for a shell or a runner that never holds a key), `VOS_BROWSER_PATH`, `VOS_CLIENT` (the client string a push self-reports; unset, a push names the coding agent that spawned the CLI, read from its environment the way `@vercel/detect-agent` reads it, e.g. `claude-code vos-cli`, else `vos-cli`).

## Programmatic use

The same functions are available as a library:

```ts
import { launchBrowser, loadVosConfig, renderVideo } from '@vosjs/cli'

const browser = await launchBrowser()
const { config } = await loadVosConfig('animation.json')
const { bytes } = await renderVideo(browser, {
  config,
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 5,
  format: 'webm',
})
```

Also exported: `renderStill`, `previewPages`, `configDuration`, `BrowserUnavailableError`; the take pipeline (`recordTake`, `encodeRecording`, `planTake`, `digestTake`, `parseTranscript`, `renderTake`, `renderAnimation`, `pullMedia`, `loadTake`, `takePaths`, `startTakeServer`, `validateActions`, `convertAgentBrowser`, `parseAgentBrowserLog`); the vos.so client helpers (`resolveCredential`, `platformOrigin`, `parseVosId`, `readSyncState`, `writeSyncState`, `apiJson`, `apiError`); `manifest`, the verb list `vos help` prints; `agentGuide()` and `hostGuide()`, the two texts `vos guide` prints; and `run(argv)`, which dispatches any take or platform verb.

## License

[MIT](https://github.com/vosjs/vos/blob/main/LICENSE) © vosso
