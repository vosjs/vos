# @vosjs/render-core

## 0.23.1

### Patch Changes

- 3a509ff: The audio page's core pin follows @vosjs/core 0.31.6.

## 0.23.0

### Minor Changes

- af79cdb: Time pointer approaches using the target size, protect contacts and drag paths on new takes, and flag repeated delays or rushed approaches during validation. Preserve selected source ranges with cursor.precision. Existing cuts keep their original contact behavior.

  Ease into verified button and link targets and check the hit again before pressing. Keep explicit coordinates, precision controls and drag endpoints exact.

  Vary button approaches with recent travel, nearby controls and new choices. Each participant keeps a separate, short history of successful actions.

  On new recordings, cursor.preserveTiming uses local smoothing between protected contacts to retain changes of speed. Existing cuts keep their previous response.

### Patch Changes

- Updated dependencies [af79cdb]
  - @vosjs/studio-core@0.64.0

## 0.22.0

### Minor Changes

- 72e121f: A step says what the camera frames. A gesture step in `actions.json` (`click`, `drag`, `type`, `paste`, `press`, `hover`) takes `frame: "<selector>"` for the step whose subject is not the control it presses: `{ "do": "click", "selector": "#play", "frame": "#video" }` zooms on the video the button starts, where the planner used to zoom on the button and follow the cursor.

  - **Recording**: the subject is measured once the step has settled, so one the press brings up is found (`meta.steps[].frame`, in the recording's px; the part on screen, never scrolled to). A desktop take measures it through the same selector dialect its steps use, and a selector that is not one in that dialect is refused before anything is recorded. A selector nothing on screen matches is reported (`NOT FRAMED: #3 play #video`, `unframed` on the `--json` done event; on a desktop take, in the step's own log line) and the zoom keeps to what was pressed. `frame` is refused on a step with no zoom to aim (`wait`, `scroll`, `expect`), beside `"zoom": false`, and on a peer.
  - **Planning**: `planAutoZoom` aims the zoom over such a step at the subject: its centre, as close as keeps the whole of it in the frame, up to the camera style's ceiling and as far back as 1.1× (`FRAME_MIN_LEVEL`), held and not following the cursor. A subject that already fills the frame gets no zoom at all, and no dwell is proposed in its place. Presses of one framed step are one beat; typing and a drag inside a framed step hold the subject too. On a stage the subject is read in its window. It aims a zoom and never invents one.
  - **`PlanOptions.view`** (`planView(doc)`): the frame the take plays in. With it a named subject is aimed through the functions the lowering renders with, so a camera that zooms about its focus comes down until the whole subject is in the frame. `vos plan`, `vos record`'s first plan, the digest's proposals and the hosted recorder's plan pass it.
  - **The hosted recorder's first plan** now hands the planner the step timeline and a stage's windows, as the CLI's own plan does: presses in one step are one beat there too.
  - **`vos validate`** holds a zoom over such a step to the subject (`points beside what its step frames`), not to the pressed control, and **`vos zoom --step <id>`** and `--on <id>` frame it (`what step play frames`).

### Patch Changes

- Updated dependencies [35711c2]
- Updated dependencies [72e121f]
  - @vosjs/studio-core@0.63.0

## 0.21.3

### Patch Changes

- Updated dependencies [7476f04]
  - @vosjs/studio-core@0.62.0

## 0.21.2

### Patch Changes

- 53a980a: Music ducks under a voice that is a clip. `duck` followed the recording's mic alone, and only where a host had decoded the recording, so music under a voice-over file or under a voice the recorded page played could not be lowered by the document: the way to do it was to cut the music in two and lower one piece by hand.

  - **`duck: true` lowers a clip while a voice clip plays**: a clip whose `kind` is `voice`, or a `source: "page"` clip that states no kind. The clip is at a quarter of its level under the voice, down over the 0.2 s before the voice starts and back over the 0.5 s after it ends. Voices less than 0.7 s apart keep it down between them, a voice at gain 0 lowers nothing, and a clip that is itself a voice never ducks.
  - **The lowering writes the curve**, as the studio entry's `duckEnv`, from the document alone. Every player and every export that reads the entry lowers the music with no host in between: a render, a watch page and an embed alike. A document with no voice clip, or with nothing that ducks, lowers byte for byte as before.
  - **A host that derives the mic's curve joins the two** with `mergeDuckCurves`, the lower value at every moment, so music under a voice clip while the mic also speaks is ducked once.
  - **`vos score` and the launch plan turn `duck` on** when the take has a mic, a voice clip or page sound, where they read the mic alone.
  - **`vos info <take>`** says what each ducking clip goes under (`ducks: { clips, mic }` in `--json`), or that the video has no voice for it to go under.
  - **A re-plan keeps what a page clip was said to be.** Placing a page's sound again replaced the clip and dropped a `kind` written on it; the kind is now carried to the clip placed for the same stretch of the same file.

  The feature table gains `duck-under-voice-clip` (since 0.61.0), so a tool that hands a document to an older renderer says the music would play at its full level there. `@vosjs/studio-core` exports `voiceDuckCurve`, `voiceStretches`, `mergeDuckCurves`, `isVoiceSound`, `hasVoice` and the `VoiceStretch` type.

- Updated dependencies [53a980a]
  - @vosjs/studio-core@0.61.0

## 0.21.1

### Patch Changes

- Updated dependencies [f6b480a]
  - @vosjs/studio-core@0.60.0

## 0.21.0

### Minor Changes

- e7022ee: The browser bar's address follows the page. A take that went from one address to another used to show the first one for its whole length; now the pill names the page the footage is at, moment by moment.

  - **The recorder keeps where the page was.** `source.meta.pages` holds every address the page reached and the second it got there: the origin and path, never a query or a hash, so a change of either is no new page. A route change inside one document counts; an iframe's does not.
  - **The bar reads it.** While `frame.browserBar.url` is still the address the take opened with, the pill follows the page. It is anchored to the footage, so a cut or a speed change moves it with the picture. It holds for the take's own card, for each joined media, and for a layer that shows a recording in a card.
  - **`frame.browserBar.host`** names another host in place of the recorded one and keeps the path following, for a take of a local or staging app shown at the product's address: `--set frame.browserBar.host=app.acme.com` reads `app.acme.com/settings`, then `app.acme.com/settings/billing`. It stands in for the app's own origin only, so a page on another site keeps its name.
  - **A typed address still wins.** A `url` that is anything but the seed is what the pill says for the whole take, as before, and `showUrl: false` draws none. `vos validate` says when a `host` sits beside a typed `url`, where it does nothing.
  - A take recorded before this is read from its steps, each of which says where the page stood when it ended, so its bar turns at the end of the step that navigated.

  `@vosjs/studio-core` exports `barPages`, `pageVisits`, `barHost` and the `PageVisit` type; `pageDisplayUrl` takes an optional host.

### Patch Changes

- Updated dependencies [e7022ee]
  - @vosjs/studio-core@0.59.0

## 0.20.0

### Minor Changes

- 4f6965d: `vos record --strict` and `vos create --strict` stop the take at the first step that is skipped: a selector that never appeared, an `expect` that never held, a download that never came, a paste that could not be made. Before, the take ran every remaining step, each waiting out its own miss (8 s for a selector), and only failed at the end; the steps after a miss were written for the page that step would have left, so a script with twenty of them spent minutes on a take that was already thrown away. Now the take ends there, the done line names the step and how many after it did not run, `--json` carries `stopped: { step, id, reason, cause: "skip", notRun }` beside `strictFailed: true`, the footage up to that step is kept, and the exit is still 2.

  Without `--strict` nothing changes: a skip is a skip and the take goes on. `--dry-run` always runs every step, so one rehearsal lists every miss. A click on a disabled control, a peer's miss and an `await` that went on are reported at the end, as before.

  The recorder takes `stopOnSkip`, and a stopped take says why in `stopped.cause` (`await`, `hang` or `skip`).

## 0.19.3

### Patch Changes

- Updated dependencies [08dc817]
  - @vosjs/studio-core@0.58.0

## 0.19.2

### Patch Changes

- Updated dependencies [f671f93]
- Updated dependencies [f671f93]
  - @vosjs/studio-core@0.57.0

## 0.19.1

### Patch Changes

- Updated dependencies [8e4732b]
  - @vosjs/studio-core@0.56.0

## 0.19.0

### Minor Changes

- 7f6f168: A page mask can cover with one flat colour: `"as": "fill"`.

  A blurred element still shows shapes: how long a number is, the outline of a face, the rows of a list. `{ "selector": ".avatar, .qr", "as": "fill" }` covers every match with one flat colour instead, over anything the element paints (words, a picture, a canvas, a frame, a field's value, its children). It is a filter on the element in the page, as the blur is, so the layout does not move, a field keeps its value, and what is under the cover is in no frame of the recording. The colour is the colour behind the thing (the element's own background, else the nearest ancestor's) and follows a theme switched mid-take; `"color": "#rgb"` or `"#rrggbb"` names one instead. A rounded element keeps its corners. `meta.masks[].as` reports `fill`, and `optional` works as on any mask.

  A desktop take's mask was always a flat cover: it accepts `"as": "fill"` as the name of what it does, and refuses a `color` in words, since its colour is read from the frame.

  `@vosjs/render-core/record`: `MaskRule` gains `as: 'fill'` and `color`, and exports `isFillColor`. `@vosjs/studio-core`: `RecordingMeta.masks[].as` admits `fill`.

### Patch Changes

- Updated dependencies [7f6f168]
  - @vosjs/studio-core@0.55.1

## 0.18.5

### Patch Changes

- Updated dependencies [226004a]
  - @vosjs/studio-core@0.55.0

## 0.18.4

### Patch Changes

- Updated dependencies [c5929b9]
  - @vosjs/studio-core@0.54.0

## 0.18.3

### Patch Changes

- 65506b8: A long take's encode no longer kills the command, and a take whose encode failed is finished, not recorded again.

  - The encode page handed its recording to the take server as raw bytes in one request. A browser driven over the debugging protocol reports such a body to its driver whole, and past about 95 MiB the driver died with `ERR_STRING_TOO_LONG` (larger still, it hung), with the recording never written: about 100 seconds of busy footage was enough. The recording is now sent as a Blob, which is not reported, and a parallel render's chunks go the same way.
  - The take server writes what it is sent to a file beside its place and renames it once whole, so a large recording never sits in the CLI's memory and an upload cut short leaves the recording a take already has.
  - An encode is given six times the take's length, and never under ten minutes; a fixed ten minutes could cut off a long take that was encoding well.
  - New: `vos encode <take>` makes `recording.webm` from the frames a take still holds (`--force` over an existing recording, `--keep-frames`). A recording's frames, cursor track, meta and script are on disk before the encode begins, so a failed encode costs no footage; `record` now says so and names the command, and `open`, `digest` and `push` point at it when they meet a take with frames and no recording.

## 0.18.2

### Patch Changes

- Updated dependencies [d667ce1]
  - @vosjs/studio-core@0.53.0

## 0.18.1

### Patch Changes

- Updated dependencies [43038a9]
  - @vosjs/studio-core@0.52.0

## 0.18.0

### Minor Changes

- 80f783f: `vos validate` names a page's sound that an edit to the cut left behind. An audio clip is placed in output seconds, and a page's sound is placed when the take is planned, at the output time its footage moment has then. A speed span, a trim or a moved segment made afterwards moves that moment and leaves the clip where it was: the sound lands early or late, and until now nothing said so (after one rate change a clip sat 3.5 s late and was recomputed by hand). `vos validate <take>` now warns for each such clip, with where it starts, where the cut now plays the moment it was heard, and how far apart in which direction, and points at `vos plan <take>`, which places a page's sound again and keeps every clip a person added. A clip whose moment the cut no longer holds is named too. A clip that was never placed (left out, or deleted) is not: that is a choice.

  `@vosjs/render-core/record` exports `stalePageSound(doc, media)`, the read behind it, judged by the same placement `withPageSound` runs.

### Patch Changes

- 80f783f: A mask for something that may not appear is marked `"optional": true`, and a list selector with replacement words is no longer blurred. A mask whose selector reached nothing fails `--strict`, which is right for what is always on the page and wrong for a toast or a banner that a given take may never raise: a rehearsal cuts the pauses, and the take failed for a thing that was never there to hide. An optional mask hides its element the moment it shows, does not fail `--strict` or a rehearsal when it never showed, and is still named in the take's last lines and by `vos validate`, as information; `meta.masks[]` carries `optional`. The refusal for a plain mask now names the flag.

  Fixed beside it: the blur's style rule was the mask's selector with the mark appended, so a list (`.account, .owner` with `as: "text"`) blurred every element of all but its last branch, the replacement words included. The rule is keyed on the mark alone. The real value was hidden either way.

- Updated dependencies [80f783f]
  - @vosjs/studio-core@0.51.2

## 0.17.1

### Patch Changes

- ed49b1c: `vos join` carries the sound every take's page played, not only the first take's. A later input's `source: "page"` clips were left behind with the sound someone had added to it, and their files were never copied, so a film of several takes went silent after its first scene. The sound a page played is part of what its footage is: each clip now lands where its footage plays in the film, named for its media (`m1-page-1-1`), keyed to its file copied under that media's directory, at the level it was given in the input; a page clip the input had removed stays removed, and `--mute <take>` leaves a take's page sound out. The sound ADDED to a later input (a score, a voice-over) still stays behind, and the note says "added".

  `withPageSound` (`@vosjs/render-core/record`) places what EVERY media's page played, each over its own footage, so `vos plan` on a joined take places those clips again instead of deleting them. No page's sound plays on into another take's scene: a clip that would outlast its take's footage is cut where the next recording starts, with a short fade (`holdPageSoundToItsFootage`; a take of one recording is never touched, and the film's last take rings on as before). New exports: `pageSoundClips`, `pageSoundMedia`, `holdPageSoundToItsFootage`, `isUncarriedPageSound`.

  `vos join --keep-edits` knows whose sound a page clip is: it follows its take's footage when the cut is reordered (the first take's too), goes with a removed input, and is placed again from the new recording when a take is re-recorded. A film joined before this gains the missing sound on its next `--keep-edits` join, placed through its cut as edited; until then a plan places nothing for it, never another take's file of the same name.

  Also fixed on the way: `vos join --keep-edits` over a film with no zoom span at all dropped the document's `zoom` list and failed validation, and a join that failed validation under `--json` exited 1 without saying why.

- Updated dependencies [ed49b1c]
  - @vosjs/studio-core@0.51.1

## 0.17.0

### Minor Changes

- 1edba1c: A stage is scripted.

  An `actions.json` is a stage's when it names `apps` where one app's names `app`. A step says which app it acts on with its own `app`; one that says none stays with the app of the step before it, and the first with the first app named. The app is brought forward when its step runs. A desktop drag may end at an element (`to`), and on a stage that element may be in another app: the thing is carried from one window into the other. A mask and a `setup` or `teardown` step say their app the same way. `viewport` and `--play` are refused on a stage, in words.

  `vos record --actions <a stage's script>` records it like any scripted desktop take: setup off camera, masks, steps into `meta.steps`, teardown, `--strict`. `vos look --app <A> --app <B>` takes one picture of the stage and lists each app's controls. It needs `@vosjs/driver` 0.6.0, and says so when the installed helper is older.

  The stage's camera shows a small window whole: when the least of the stage a beat may show would hold nearly all of a window, the beat frames the whole window instead of cutting a sliver off it.

### Patch Changes

- Updated dependencies [1edba1c]
- Updated dependencies [1edba1c]
  - @vosjs/studio-core@0.51.0

## 0.16.7

### Patch Changes

- Updated dependencies [fc2b786]
  - @vosjs/studio-core@0.50.0

## 0.16.6

### Patch Changes

- 80650f7: The audio page's core pin follows @vosjs/core 0.31.5.
- Updated dependencies [80650f7]
  - @vosjs/studio-core@0.49.7

## 0.16.5

### Patch Changes

- 03d75e7: The audio page's core pin follows @vosjs/core 0.31.4.

## 0.16.4

### Patch Changes

- d156822: The audio page's core pin follows @vosjs/core 0.31.3.

## 0.16.3

### Patch Changes

- 4e8ee6a: The audio page's core pin follows @vosjs/core 0.31.2.
- Updated dependencies [4e8ee6a]
  - @vosjs/studio-core@0.49.5

## 0.16.2

### Patch Changes

- d410e55: The audio page's core pin follows @vosjs/core 0.31.1.

## 0.16.1

### Patch Changes

- 65c9c7c: What a second film across three apps found, on the release.

  - `vos digest` looks inside a long wait. An idle of 45 s or more carries `glance` moments: the seconds where the picture changed while nothing was pressed (strongest first, kept apart), then an even pace through what is left, each with a frame. An 18 minute task used to digest to one idle moment and no picture.
  - `vos validate`: a typed field is read where its caret was, from the take's own `key` events. A terminal is pressed at its middle and typed into at its top, and typing inside a play's step is not a `type` step; both were told their zoom points beside what was clicked, and a caption anywhere over a terminal was told it sits on it.
  - `vos validate` and `vos join` warn when a film's inputs were recorded under two appearances (`meta.appearance`, which `@vosjs/driver` 0.4.1 writes).
  - A `wait` or an `expect` may carry `"zoom": false`: the wait is watched whole, and the planner proposes nothing over it, as over a play's stretch. `"zoom": true` on one is still refused.
  - `vos plan --motion --kicker "…"`: a film with no brand and no release takes the kicker as the line under its end card's title. It used to be laid nowhere.
  - The CLI bundles skills 0.32.1.

- Updated dependencies [65c9c7c]
  - @vosjs/studio-core@0.49.3

## 0.16.0

### Minor Changes

- b0e31b2: A desktop take played by a program, and what a film across several apps found.

  - `vos record --app <name> --play play.mjs`: the window is recorded while your module drives it, for what answers back and a list of steps cannot play (a game, a chart that moves, a drag that depends on where something landed). The module's default export is `async (play, { window })`; `play` has `click`, `type`, `press`, `move`, `find`, `gone`, `sleep`, `now` and `send`. `click` and `type` keep a script's rules: an element is waited for, a disabled control is not pressed, nothing is typed where keys are commands, and whatever the program throws ends the take with the step it was in. `play.step(id, fn, marks)` names a stretch as a step of the take, so captions, pins and the plan hold on to it. An optional `take` export is a desktop script's head (`app`, `viewport`, `mask`, `setup`, `teardown`). `@vosjs/render-core/record` exports `desktopPlay` for a host of its own.
  - A stretch marked as play (`zoom: false` on a play's step) is watched whole: the planner proposes nothing over it, and no zoom from either side reaches into it. A pointer that is steering is not pointing.
  - A step's `payoff` mark is kept on the recorded step, so the film's payoff is found whether or not the script travelled with the take (a joined film's first input, a play).
  - `vos validate`: a rejection of a later input's proposal is measured against that input's length. It was held to the first input's, so a proposal late in a longer take could not be rejected and every re-plan proposed it again.
  - `vos validate`: a zoom over a press that focused a field to type into it is held to the typed line, from the field's left edge to the press, not to the whole field. An address bar and a terminal are as wide as their windows, and a zoom that framed the words was told it points beside them.
  - Step captions (`vos plan --captions`, `vos join --captions`) sit at the top for an input whose lower third is where it was pressed or typed into (a chat's composer), one answer per input, and the plan says so.
  - A wait on a desktop take (`expect`, a play's `find` and `gone`) looks again when the window's tree cannot be read for a moment, up to its own deadline, so a long wait is not ended by a window that moved or was covered.

### Patch Changes

- Updated dependencies [b0e31b2]
  - @vosjs/studio-core@0.49.2

## 0.15.0

### Minor Changes

- 177b08a: A desktop script: selectors refused when it is read, masks, and its own setup and teardown. A joined take's digest covers every input. A step can say it is the film's payoff.

  - A selector that is not one in the desktop dialect is refused by `vos validate`, `vos look --app` and `vos record --app` before a step runs. A take presses the real app, and `popup[name^='Folder']` used to stop one at the step that named it, after the steps before it had run.
  - `mask` in a desktop script covers what each selector names before a frame is encoded (the helper's work, `@vosjs/driver` 0.4.0). A driver that cannot cover a mask is refused before anything is recorded.
  - `setup` and `teardown` in a desktop script run the page's verbs through a driver session that is not the take, so a rehearsal's leftovers are the script's to undo. `teardown` runs after a take that stopped early and after a look's walk.
  - `vos digest` on a joined take digests each input after the first beside it (`digest/m1/digest.json`, its own sheet and crops), with source times in that input's footage and output times in the film's. It used to list the first input's moments alone.
  - `"payoff": true` on a step says it is the film's payoff, where `vos music pick` and `vos score` land the swell. Without it the rule is unchanged (the last step marked `zoom: true`), and an end card's clips are no longer taken for the payoff when nothing is marked.
  - `vos plan` on a joined take keeps the manual spans of its other inputs. A refresh rebuilt the first input's lists and dropped every span that was another media's, the manual ones with them, then proposed over the hole: a cut of the second input did not survive `vos plan --motion`.
  - `vos look --actions --until <id>` asks for `--confirm` only for the guarded steps the walk runs. A guarded step after `<id>` is not pressed, and it used to refuse the walk; a desktop script's refusal no longer names `--dry-run`, which it has not got.
  - `vos look --app` past its 150 controls keeps what can be pressed or typed into before static text, in the window's order. An open document's lines used to fill the listing and cut off the panel beside it.

### Patch Changes

- Updated dependencies [177b08a]
  - @vosjs/studio-core@0.49.1

## 0.14.1

### Patch Changes

- 9492605: `vos validate actions.json` knows a desktop app's script. One that names its `app` is held to what a desktop take can run (a page's fields and steps are named, as `vos record --app` names them), and `--app` or `--pid` says so for a script that does not name its app. A page's `type` with `focus: false` and no selector now says how a desktop script differs, where it used to say only "type needs a selector": a cold agent's valid desktop script was refused with those words and no way to tell why.

## 0.14.0

### Minor Changes

- 476c572: A scripted desktop take is safe to get wrong: it stops at the first step that misses, checks where the keyboard is before it types, and can be aimed at one process. Found by filming VS Code end to end.

  - **A desktop take stops at the first miss.** An element that never appeared, an `expect` that never held, or a disabled control ends the take there (exit 1, the step and the reason), where it used to go on and type the rest of the script into whatever had focus. `"onSkip": "continue"` in the script goes on, and `--strict` then fails the miss.
  - **Typing checks where the keyboard is.** Before the first key of a `type`, the take asks what has focus and refuses to type onto a row, a button or anything else where a key is a command. A `type` may leave `selector` out with `"focus": false` to type where the keyboard already is, and a new line in `text` is the Return key.
  - **`--pid <n>`** on `vos record` and `vos look`: one process's window. `vos record --windows` shows each window's process. Two instances of one app share a name, and `--app` picks the largest window of that name.
  - **`vos look --app … --actions actions.json --until <step id>`** runs the script to that step, for real, then looks, and keeps no take.
  - **Electron and Chromium apps.** `vos look --app` says when such an app has not built its accessibility tree, and what to do (`--force-renderer-accessibility` at launch).
  - **`vos look --app` says when the outline carries a file path the picture does not show.**
  - The short `vos help` lists the scripted desktop take and `look --app`.
  - `@vosjs/render-core/record`: `runDesktopSteps` takes `until`; `validateActions` takes `{ desktop }`; `onSkip` on the script. Needs `@vosjs/driver` 0.3.

## 0.13.0

### Minor Changes

- c8cebab: A desktop app's take can be scripted: `vos record --app <name> --actions actions.json` runs the same `actions.json` a page's take runs, driving the app through accessibility while its window is recorded, and `vos look --app <name>` lists what the script can name.

  - **The script.** `app` names the app (so `vos record actions.json` is enough), and `viewport` is the size its window is given first. A selector is a role, then what the element is called or its accessibility identifier: `button[name='Save']`, `textfield[id='title']`, `toolbar > button[name*='Share']`, `button[name='Delete']:nth(1)`. The steps are `wait`, `hover`, `click`, `type`, `press`, `scroll`, `move`, `drag` and `expect`, with `id`, `zoom`, `caption`, `read`, `guard` and `ms` as on a page. A page's fields (`url`, `mask`, `setup`, `teardown`, `ready`, `peers`) and steps (`paste`, `download`, `await`, an `expect` on `js`, a drag `path`) are refused before anything is recorded, each in words.
  - **The take.** It keeps its script and its step spans (`meta.steps`, in the window's points), so the planner groups presses by step and pins, anchors, `--zooms per-beat` and recording again work as on a page take. A step whose element never appears is skipped and said; a disabled control is reached and not pressed; `--strict` exits 2 on either.
  - **`vos look --app`.** `look.png` of the window as a take would show it, and each control with one proposed selector, UNIQUE or AMBIGUOUS. Nothing is pressed, and what was typed into a field is never read.
  - **What it takes.** The app comes to the front and the real pointer and keyboard are used, so there is no `--dry-run` and nobody else can use the machine while it runs. If another app takes the keyboard, typing stops there. macOS, with Screen Recording and Accessibility granted to the app the CLI runs from; `vos doctor` says.
  - `@vosjs/render-core/record` gains the step loop (`runDesktopSteps`) and `desktopProblems`, over a session the host hands in; the CLI hands in `@vosjs/driver` 0.2.

## 0.12.3

### Patch Changes

- Updated dependencies [c19228f]
  - @vosjs/studio-core@0.49.0

## 0.12.2

### Patch Changes

- Updated dependencies [65a6695]
  - @vosjs/studio-core@0.48.0

## 0.12.1

### Patch Changes

- Updated dependencies [11edb27]
  - @vosjs/studio-core@0.47.0

## 0.12.0

### Minor Changes

- b17e146: `vos look --actions actions.json --until <step id>` walks the script's own steps the way a rehearsal does (its setup, its masks, its session; a spend-guarded step hovered and never pressed), stops after the step named, and looks at the page as that step left it, so the state behind a click that creates (a dialog that shows a new key) is seen without a script of your own. The steps after it never run, the script's teardown runs after the look, a step skipped on the way exits 2, and an id the script does not have is refused with the ids it has. render-core's rehearsal takes the hook as `until: { id, at(page) }`.

  `vos push <take> --desc "<sentence>"` carries the watch page's description with a recording, as `--prompt` already did: the first push creates the vos with it, a later push that names it replaces it on the vos (never on a version), on a take, a claimable take and a program alike. A description longer than 500 characters, or empty, is refused before anything uploads. A program push now takes `--desc` on an existing vos too.

## 0.11.0

### Minor Changes

- 149bf23: A `setup` or `teardown` list takes a guard, `{ "do": "if", "selector": "…" }`: when its selector is not on the page (it looks for 3 s, or its `ms`), the steps after it are skipped and the list ends there, which is never a failure. A take that deletes on camera what it created keeps its teardown as the net for a take that stops early: guarded, a good take now says `teardown: nothing to undo, <selector> is not on the page` instead of `TEARDOWN FAILED`, and the done event's teardown carries `skipped: { step, selector, rest }`. A setup that signs in can guard its sign-in the same way, so a session already signed in passes. A step that fails after a guard still fails.

## 0.10.0

### Minor Changes

- d88ea2f: `teardown` steps in actions.json: the setup's verbs, run off camera after a take or a rehearsal (and when a take stops early or throws) to remove what the take created; a failing teardown is reported on the done event and in words, and never fails the take.

### Patch Changes

- Updated dependencies [e6564af]
  - @vosjs/studio-core@0.46.0

## 0.9.0

### Minor Changes

- 1cbfe14: `expect` and `await` check what an app keeps in script rather than in the DOM. `{ "do": "expect", "js": "window.app.count() === 14" }` holds when the expression, evaluated in the page (a promise is awaited), is truthy; with `equals` (`"js": "window.app.count()", "equals": 14`) it holds when the value equals that one, compared as JSON, and a miss says what the app had: ``js `window.app.count()` was 15, not 14, for 5 s``. An expression that throws is read again until the timeout and a miss says what it threw. `await` takes the same in `until`. The value the expression last answered is kept on the step as `meta.steps[].value` (`StepSpan.value`, its JSON at most 2 KB) and printed beside the step in a rehearsal. Timeouts, skips and `--strict` are an `expect`'s and an `await`'s; the CLI refuses an expression that does not parse before a browser opens (`vos validate actions.json` too), and `hostedRefusals` refuses a `js` check, since a hosted browser runs no code a submitted script hands it. `vos actions script` says a `js` check as the console expression to run.
- e15e211: `actions.json` takes `peers`: other people on the page, off camera. Each peer is a browser context of its own (signed in from its own `storageState`, or signed out) on the take's `url` or its own, driven by its own steps: `wait`, `move`, `hover`, `click`, `type`, `press`, `scroll`, `drag` (an inline `path`) and `expect`, in the take's own step shapes. A peer step starts `with` a take step (as it starts) or `after` one (as it ends), named by id, else right after the peer's previous step. Only the take's page is filmed and only its own steps make the cursor track; what a peer does reaches the footage through the app's own sync. A peer's pointer and typing are paced on the take's clock, every peer step is bounded, and a miss is a skip listed with the take's (`peer` set), which `--strict` fails on. A peer that lands on a sign-in, or a storage state that is not there, refuses the take before anything is captured; a step still waiting when the take's steps end never runs and is said. `meta.peers[]` (`PeerTrack` in studio-core) places each peer step in the take's footage seconds, the done event carries `peers`, a rehearsal lists them, `vos actions script` says them as a second person's beats, a pushed script names a peer's storage state by its file name only, and `hostedRefusals` refuses peers. `RecordOpts.peerStorageState` resolves a peer's sign-in; `SkippedStep.peer` marks a peer's miss.
- 8602e80: `actions.json` steps take a `zoom` mark. On a gesture (click, drag, type, paste, press, hover), `"zoom": true` marks the step as its beat's payoff, the step `vos plan --zooms per-beat` keeps its zoom on, and `"zoom": false` means never zoom here. `validateActions` checks it, the recorder keeps it on `meta.steps[].zoom`, the pushed script carries it and `vos fetch` writes it back, and `vos actions script` says where the cut zooms in. A plain `vos plan` rejects the planner's proposal on a `false` step for good, and names a `true` step it proposed nothing for: a mark never invents a zoom. A mark is read from actions.json first, so one added after recording takes effect on the next plan without recording again.

### Patch Changes

- 1cbfe14: A pasted file travels with its take. `vos push` sends every file the take's `actions.json` pastes and lists them on the document as `source.scriptFiles` (the name the script pastes it by → where its bytes are): a picture through the same upload door as every other file the document names, a text file inside the document as a `data:` address (at most 256 kB). `vos fetch --media` and `vos pull --media` write each one back beside `actions.json` under that name, never over a file already there, and record a hosted one in `vos.json` like the footage, so a fetched take records again from anywhere. Only a name the document's own script pastes is written, and only from the platform's file door or the document itself. A paste file the take does not hold is said and left out; one that resolves outside the take directory is refused before anything is sent (exit 2). A claimable push carries a pasted text file and a pasted picture the take fetched unchanged, and says what it leaves out. A drag's `path` file needed nothing: the take's script already carries its points inline. The recorder's message for a missing paste file says the fetch now brings it.
- e15e211: A peer's `expect` keeps what its check last answered on its step (`meta.peers[].steps[].value`), as the take's own steps do: when the check reads the app's state, the value says what the peer saw at that moment, which no frame of the take can, since the peer's page is never filmed. JSON, at most 2 KB, else that JSON cut short as a string.
- e15e211: A `zoom` mark on a peer step is refused in words, `true` or `false`: a zoom mark picks a moment on the cursor track, and a peer's steps are never on it.
- Updated dependencies [4d4c17b]
- Updated dependencies [1cbfe14]
- Updated dependencies [4d4c17b]
- Updated dependencies [3465137]
- Updated dependencies [1cbfe14]
- Updated dependencies [e15e211]
- Updated dependencies [e15e211]
- Updated dependencies [4d4c17b]
- Updated dependencies [4d4c17b]
- Updated dependencies [8602e80]
  - @vosjs/studio-core@0.45.0

## 0.8.0

### Minor Changes

- 96fab94: The recorder's scan notes, as information and never as a strict failure, where the signed-in account's own name shows in the frame (never printing the name, not even inside a selector) and any list of the account's recent items with the mask that hides it: `meta.notices[]`, the done events, the rehearsal and `vos validate`.
- 753af27: `actions.json` speaks canvas. `press` takes `keys`: a chord (`"Shift+D"`, `"Mod+Z"`, with `Mod` Meta on macOS and Control elsewhere), a plain key (`"r"`) or a sequence (`["v", "Escape"]`), each a typing ping that never carries the key. `drag` takes `modifiers` held for the whole drag, and `path`: viewport points inline or in a file beside the actions file, replayed point by point by their own times or evenly over `ms`, drawn with a pen when the points carry pressure. `click` takes `count: 2 | 3`, `button: "right" | "middle"` and `modifiers`, and `click` and `hover` take a viewport point (`x`, `y`) instead of a selector. A new `paste` step pastes words through the browser's clipboard with a trusted chord, and an image file as its own bytes in a paste dispatched in the page (the clipboard re-encodes a picture and drops its density); a hosted take refuses it. A gesture may `settle` (per step, or for the whole script): it waits until the page has made no DOM change and painted no new frame for 300 ms since its last change, and goes on at once on a page already still. A paced gesture that ran more than a fifth past its script is reported as `meta.steps[].overrunMs`, `overruns` in the done event and one line. `vos actions script` says the new steps in words. The recorder's driver contract gains `mouse.down`/`up` options, `keyboard.down`/`up` and an optional `grantPermissions`; `RecordOpts.files` reads the files a script names. `StepSpan` gains `overrunMs` and `settleMs`. The script a take keeps is self-contained: a path a file held is written inline in the take's `actions.json` (what a push embeds, a fetch writes back and a hosted take runs), `--hosted` sends it inline, and a pasted file is kept beside the script as `paste-<name>`.
- 96fab94: Sound a page plays during a take is kept: every video or audio element heard (in the page or a same-origin frame) lands in `meta.media[]` with the footage stretches it was heard, its file is fetched with the page's cookies into the take's `page-sound/`, and the plan places one audio clip per stretch at its output time with `source: "page"`, which a re-plan replaces.
- 96fab94: The recorder starts a take once the first page has stopped changing (after load, 800 ms with no DOM change, at most 8 s) instead of waiting for network idle, which a page holding a socket open never reaches (`ready: "dom"`, the default); `ready: "networkidle"` in actions.json or `--ready networkidle` keeps the old wait, and the done event reports `ready: { mode, ms, capped }`.
- 96fab94: Every recorder step is bounded by its own timeout (an `expect`'s or an `await`'s, or a gesture's planned time plus 30 s): a page that stops answering ends the step as a skip with the real time it took, `--strict` stops the take there, `--json` reports a `step` event as each step starts and ends, and a rehearsal no longer warns of dead time it cannot have.

### Patch Changes

- 501054b: The encoder draws every frame at its own size and refuses, in words, a take whose frames changed size mid-take, instead of stretching them onto the first frame's size.
- 96fab94: A fresh plan exports at the resolution the footage holds: a 1280×720 take opens on 720p instead of a 1080p that `vos validate` then warns upscales.
- 501054b: The recorder fits the browser window to the viewport before the camera rolls, so a take on headless Chrome records the whole viewport instead of losing the bottom 87 px.
- Updated dependencies [96fab94]
- Updated dependencies [cd42672]
- Updated dependencies [753af27]
- Updated dependencies [96fab94]
- Updated dependencies [81f0fbd]
- Updated dependencies [cd42672]
  - @vosjs/studio-core@0.44.0

## 0.7.0

### Minor Changes

- 934e890: The recorder takes four new kinds of step: `expect` checks the page on camera, `await` waits off camera so the footage runs straight across a slow result, `download` keeps a file the page makes, and `"guard": "spend"` holds a step that costs something real until the recording names it; a click on a disabled control is reported, and `hostedRefusals` says what a hosted recorder cannot run.

### Patch Changes

- 23c755d: An exposure's selector names the element by what the page wrote for it (an id, a test id, an aria-label, a field's name or placeholder) before its classes, and never by a value that holds what the scan found.
- Updated dependencies [175fcd7]
- Updated dependencies [934e890]
  - @vosjs/studio-core@0.43.0

## 0.6.0

### Minor Changes

- ed34744: `buildEncodePage` takes `mediabunnyUrl`, and `coreAudioUrl(mirror)` names the bundled `@vosjs/core/audio` mixer on a host's module mirror (`<base>/@vosjs/core@<version>/audio.js`), esm.sh with none; `CORE_AUDIO_VERSION` is the pin, moved to 0.31.0.

### Patch Changes

- Updated dependencies [ed34744]
  - @vosjs/studio-core@0.42.3

## 0.5.3

### Patch Changes

- 837314c: `validateActions` and `validateSetup` refuse a script `url` or a setup `goto` on any scheme but http and https, in words (`urlSchemeProblem` is exported for a host that reads a URL of its own), so a `file:` or `javascript:` address never reaches the recorder's browser.

## 0.5.2

### Patch Changes

- 1f0a00e: The audio page's core pin follows @vosjs/core 0.30.1.

## 0.5.1

### Patch Changes

- 5e53e20: The audio build pin follows core to 0.30.0.
- Updated dependencies [5e53e20]
  - @vosjs/studio-core@0.42.2

## 0.5.0

### Minor Changes

- 90dd9f1: A take's `headers` ride the requests to the origin the take is of and no other (`headersFor`; a driver without request interception keeps the old whole-context headers and the recorder says so). The take keeps its page address without query or hash, the type step's log line counts characters instead of printing them, and the audio producer's baked plan is script-safe.

## 0.4.0

### Minor Changes

- 391cd2d: The take carries its payload. Every recorded step keeps the page it left (`meta.steps[].url`, origin and path, never a query or a hash), and a step with `read: "<selector>"` in `actions.json` keeps that element's words once the step has settled (`meta.steps[].text`, trimmed, at most 2 KB; on a click, what the click opened), so a layer quotes the take instead of a second run of the flow. `vos digest` lists the script's steps (`steps`: each with its source and output windows through the cut, the page it left and the words it kept), and `vos validate actions.json` holds `read` to a selector.
- 9b2d2d7: Three things a form needs from the recorder. `type` takes `replace: true` (the field's value is selected first, so what is typed replaces it: a form that opens filled in, a search box holding the last query) and `at: "end" | "start"` (the caret goes there after the focusing click, before the first character, so a code editor line is typed at its end). A `press` step presses one named key (`Escape`, `Enter`, `Tab`, `Backspace`, `Delete`, the arrows, `Home`, `End`, `PageUp`, `PageDown`, `Space`; never a character), recorded as a typing ping where the pointer is, or on `selector` with no click, so an Escape closes what a click opened and an Enter submits what was typed without a second click ringing on the field. `vos validate actions.json` holds all three, and `vos actions script` says them in words. And `read` on a field (an input, a textarea, a select) keeps its VALUE, what was typed, which its textContent never carried.

### Patch Changes

- Updated dependencies [3d476ab]
- Updated dependencies [5676482]
- Updated dependencies [391cd2d]
  - @vosjs/studio-core@0.42.0

## 0.3.28

### Patch Changes

- Updated dependencies [0dbbced]
  - @vosjs/studio-core@0.41.0

## 0.3.27

### Patch Changes

- c2d82b2: The audio page loads `@vosjs/core` 0.29.1's audio module.

## 0.3.26

### Patch Changes

- 7d16867: The audio page loads `@vosjs/core` 0.29.0's audio module.

## 0.3.25

### Patch Changes

- a8f9099: The audio page imports `@vosjs/core` 0.28.0's audio module, the core a host installs beside this release.

## 0.3.24

### Patch Changes

- Updated dependencies [04840e0]
  - @vosjs/studio-core@0.40.0

## 0.3.23

### Patch Changes

- b293dcf: The audio page imports `@vosjs/core` 0.27.2's audio module, the core a host installs beside this release.

## 0.3.22

### Patch Changes

- Updated dependencies [3f4c6f3]
  - @vosjs/studio-core@0.39.0

## 0.3.21

### Patch Changes

- Updated dependencies [0f45fcd]
  - @vosjs/studio-core@0.38.0

## 0.3.20

### Patch Changes

- 2a65524: The audio page imports `@vosjs/core` 0.27.1's audio module, the core a host installs beside this release.

## 0.3.19

### Patch Changes

- Updated dependencies [4415d33]
  - @vosjs/studio-core@0.37.0

## 0.3.18

### Patch Changes

- Updated dependencies [d5f0a8b]
  - @vosjs/studio-core@0.36.0

## 0.3.17

### Patch Changes

- d2d28bf: The audio page imports `@vosjs/core` 0.27.0's audio module, the core a host installs beside this release.

## 0.3.16

### Patch Changes

- Updated dependencies [f2a2230]
- Updated dependencies [53057e5]
  - @vosjs/studio-core@0.35.0

## 0.3.15

### Patch Changes

- Updated dependencies [081ac42]
- Updated dependencies [4feac4f]
- Updated dependencies [1579f50]
  - @vosjs/studio-core@0.34.0

## 0.3.14

### Patch Changes

- 8e59b72: The audio page imports `@vosjs/core` 0.26.1's audio module, the core a host installs beside this release.

## 0.3.13

### Patch Changes

- f3bb7f5: The audio page imports `@vosjs/core` 0.26.0's audio module, the core a host installs beside this release.

## 0.3.12

### Patch Changes

- da2728a: The audio page imports `@vosjs/core` 0.25.6's audio module, the core a host installs beside this release.

## 0.3.11

### Patch Changes

- e8f1f28: The audio page imports `@vosjs/core` 0.25.5's audio module, the core a host installs beside this release.

## 0.3.10

### Patch Changes

- d3ad899: The audio page imports `@vosjs/core` 0.25.4's audio module, the core a host installs beside this release.

## 0.3.9

### Patch Changes

- df479e8: The audio page imports `@vosjs/core` 0.25.3's audio module, the core a host installs beside this release.

## 0.3.8

### Patch Changes

- f4ec253: The audio page imports `@vosjs/core` 0.25.2's audio module, the core a host installs beside this release.
  - @vosjs/studio-core@0.33.1

## 0.3.7

### Patch Changes

- Updated dependencies [fca054a]
  - @vosjs/studio-core@0.33.0

## 0.3.6

### Patch Changes

- Updated dependencies [bd00ca2]
  - @vosjs/studio-core@0.32.0

## 0.3.5

### Patch Changes

- a335999: The clock-driven motion loops (`clockMotion`, `clockTyping`) yield a tick when a sample cost no clock time. On a Cloudflare Worker `Date.now()` advances only across I/O, so a scroll tick that owed no pixels yet awaited nothing, read the same instant, computed a zero wait and spun on a frozen clock for good: the fleet's first three clock-driven scrolls each held a session until they were canceled by hand. The pointer never hit it because its every sample awaits a mouse move. Pinned by a test on a clock that moves only while sleeping.

## 0.3.4

### Patch Changes

- d77f269: A scroll step moves the page's own scroll container by the clock, inside the page: each tick evaluates a `scrollBy` on the first scrollable ancestor under the cursor (else the window), which returns at once. Not wheel events, whose CDP dispatch waits for the renderer to handle them and never returns from a tab that paints no frame for a small delta, which a connected fleet browser's background tab is; not `requestAnimationFrame`, which such a tab never fires; not a page timer, which it throttles to once a second. Under a software-rasterized browser the same scroll now records every frame of its travel (44 distinct frames where the chunked wheel gave 16) and no torn composite, because a layout moved by `scrollTo` composites whole.

## 0.3.3

### Patch Changes

- 6d32377: The scroll's "painted" signal is the screencast's next frame, capped at 80 ms, never `requestAnimationFrame`: Chrome fires no animation frame in a tab that is not its window's active one, and a connected fleet browser records in exactly that tab while CDP keeps the screencast flowing, so the previous patch's scroll waited forever there. A rehearsal, which has no screencast, skips the wait.

## 0.3.2

### Patch Changes

- 8fc1560: The recorder's scroll travels by the clock, like the pointer: each tick sends the wheel delta the eased position owes (0.9 ms per px, a 240 ms floor, a 1000 ms cap) and waits for the page to paint a frame before the next, so every captured frame is a settled composite and the motion is paced by the clock rather than by whatever the browser's own smooth scroll manages to draw. On a software-composited browser the old 120 px chunks with a 40 ms sleep landed as five jumps held by the encoder, with a torn frame where the sticky nav and the content were captured at different offsets. The travel now counts as gesture time in the pace report.

## 0.3.1

### Patch Changes

- Updated dependencies [e0e8545]
  - @vosjs/studio-core@0.31.0

## 0.3.0

### Minor Changes

- e7e9e24: `@vosjs/render-core/record`: the recorder's mechanism, host-free. The step executor with its clock-driven pointer, the screencast collector, the cursor synthesis, the pace and dead-time accounting, the wall probe and verdict, the exposure scan and masks, the `setup` steps, `actions.json` validation, the frames-to-WebM encode page and the fresh plan of a take all live here now, over a structural driver that Playwright's `Browser` and `@cloudflare/playwright`'s both satisfy, with frames leaving through a `FrameSink` instead of a filesystem. Every vos.so fact (the hosted cap, the default origin, the house backdrop) is handed in by the host. The CLI wraps it with a take directory; a fleet wraps it with object storage and a connected browser.

## 0.2.9

### Patch Changes

- 7c1bb48: The audio producer decodes every source through an `OfflineAudioContext` pinned to the mix rate (48 kHz), never a bare `AudioContext`. `decodeAudioData` resamples to its context's rate, and a live context runs at the output device's, so a headset in its hands-free profile (24 kHz) handed the encoder stereo at 24 kHz, which mediabunny reads as HE-AAC v2 and Chrome's AAC encoder refuses. The offline context also holds no device and needs no gesture.

## 0.2.8

### Patch Changes

- 244c1bd: An EMPTY timeline under a declared `duration` is a carrier of that length. A program whose `createTimeline` returns a bare timeline (a ground under studio layers, a scene that only reads `ctx.time`) had a 0 s timeline the play driver never wrapped, so the studio's transport counted past the duration forever with the playhead pinned at the end. The compiled program now pads such a timeline to `duration` and marks it `vosCarrier`, so playback wraps at the duration like every program and a duration edit retimes live. render-core's `@vosjs/core/audio` pin moves with the release.

## 0.2.7

### Patch Changes

- aa86c71: Move the pinned `@vosjs/core/audio` CDN build to 0.24.0

  `CORE_AUDIO_CDN_URL` is the `mixAudio` build a render page imports, pinned by
  hand because render-core has no engine dependency. It still named 0.23.7,
  so a fleet audio page would mix with a build older than the engine its host
  runs. No behavior change beyond the version the page fetches.

## 0.2.6

### Patch Changes

- f12f2ac: The audio producer's engine pin moves to @vosjs/core 0.23.7.

## 0.2.5

### Patch Changes

- 07eaaea: The audio splice treats a segment of another media (concat) as silence of its own output length: its seconds are not this file's.

## 0.2.4

### Patch Changes

- 96aef60: The capture template takes `capture.stack` (each stack entry's data by id, the shape the bridge's LOAD carries) and hands it to `initVos` as `deps.stack`, so a host that resolves the main data's media URLs for a capture page can resolve the entries' too. Without it a program's own layers ran on the data baked into the module, and a relative key there (a studio image overlay on a hosted take) never loaded on a render page's synthetic origin: the still and the preview drew the words and lost the mark. render-core's `@vosjs/core/audio` pin follows the core patch.

## 0.2.3

### Patch Changes

- de94195: mediabunny moves from 1.27.3 to 1.55.7 everywhere it is pinned: the capture-video template's importmap, the recording composition's WebCodecs provider, the render harness's mux and the CLI's render and encode pages. Explicit bitrates render as before; a subjective quality (`QUALITY_HIGH` and friends) now means constant quality, which halves a screen recording's file for the same picture.

## 0.2.2

### Patch Changes

- 9292f58: The audio mix page imports `@vosjs/core/audio` at 0.23.3, the current engine.

## 0.2.1

### Patch Changes

- 598cec7: READMEs rewritten against the current API: every example compiles against the exported signatures, each package lists its real exports, and stale package names and moved modules are gone.

## 0.2.0

### Minor Changes

- 7b25557: The fleet's pages leave the package: `buildFinalizeConcatPage`, `buildAudioMixPage`, `buildDigestPage` and `buildImageDiffPage` were a hosted render fleet's own harness (an ingest route's part names, a finalize stage contract, an ops canary), not the render math any host needs. What stays is what the local `vos render` runs: `planChunks`, the mediabunny concat and mux, and the audio producer. A host that needs those pages keeps them beside its queue consumer, in sync with `concat.ts` for packet parity.
