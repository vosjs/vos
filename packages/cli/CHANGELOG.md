# @vosjs/cli

## 0.138.2

### Patch Changes

- 7278c7d: The package's README opens on video and music made as code, where it said "video and stills". Its homepage is `vos.so/agents` (the old address was a redirect to it), the address `vos --help` prints for the engine is the engine's page today, and the keywords gain `music` and `motion-graphics`. `vos guide compose` says the sound files are about 2.6 GB, the size the fetch prints.

  The skills `vos setup` installs are the catalog's 0.48.0: `product-video` says whose yes a spend takes, who can write a note and what setup writes, and the session ladder no longer points at a service key in an env file.

## 0.138.1

### Patch Changes

- f7fb85a: `vos guide compose` says a finished piece goes under a film as well as a recording: its last step names `vos score <take|film>`, which is what the command has taken since 0.136.0.

## 0.138.0

### Minor Changes

- 80212a5: `vos music` runs on `@vosjs/music` 0.30. For a piece that names its sections, `vos music notes-check` prints a new row, "ways into a block": at every line where a block or a section starts it asks what leads into it (a part heard only in the bars before, a hit on the line alone, a part that rests before the line, a fill) and names each line nothing leads into. The composing skill `vos setup` installs plans a piece's form as its `sections()` line and writes what leads into each seam.

## 0.137.0

### Minor Changes

- f489a4b: `vos guide film` gives a film music. Unless the person asked for none, its fifth step places a track from the vos.so library under the film (`vos score film --track best --at <the film's main moment>`) before the video is written, says which track plays and that the agent has not heard it, and goes on without one when the library cannot be reached. The plan it tells before step 1 names the library.
- 9eaafe1: Two films no longer get the same music because both live in `film/`. Tracks that rank equally were ordered by the name of the film's own directory, which is `film` (or `take`) in every project that follows the guides; they are now ordered by the project the film stands in (the nearest package's name, else its directory). `vos score` also says a library track's maker and its licence as the library lists it, and plays the music of a film written as code at its full level when no voice is over it (`--gain` still says otherwise).

## 0.136.0

### Minor Changes

- be11792: `vos score` puts music under a film written as code. Name the film's directory or its `config.json`: the track is placed as it is under a recording (the swell on `--at`, in output seconds, or `--track best` for the library track that fits), and the clip is kept in `doc.json` beside the config, which `vos render` already mixes into the video. `vos music pick` and `vos music make` read a film's directory too, and the line `pick` prints now places the track it names.

## 0.135.0

### Minor Changes

- c368e8e: `vos music` runs on `@vosjs/music` 0.29. A piece can name its sections (`sections('intro 16 | drop 32 | outro 8')`, a label that changes no note), and `vos music notes-check` then prints the plan back and asks of each block whether its last two bars, and the last two of its first half, differ from the phrase before. A render reads its true peak and holds its limiter's ceiling as BS.1770-4 describes (the meter before read a bright master up to 0.7 dB low), so a render's reported peak and its level can move by a fraction of a dB. Renders are quicker: a piece with many overlapping notes takes 70 to 85 percent of the time, and one that places one-off notes on a slow cycle is read several times faster. The composing skill `vos setup` installs teaches `sections()`.

## 0.134.0

### Minor Changes

- c57784d: `vos guide` takes an ask that names no method. Before its steps it has the agent settle where it is standing (the product's folder, or a folder made for the work when it was started anywhere else) and what to make: the person's words decide, and where they did not say, a product with a screen is recorded and one with none gets a film. It says what it chose once setup has run, and closes by offering the other acts in one line.

  `vos setup` refuses to run in a home directory or at the top of the disk, in words that say what to do instead. `--global` asks for the home on purpose, and `--remove` is never refused.

## 0.133.0

### Minor Changes

- 8d477dd: The bundled skills are the 0.47.0 catalog: the authoring skill's page on a film of words chooses the film's shape from what the product has to say, carries a second worked film (a before and an after, one bar that ends as the closing ground), and states a least type size.

## 0.132.0

### Minor Changes

- cd805b9: `vos music` runs on `@vosjs/music` 0.26. `vos music notes-check` prints who is heard in each bar of each job a piece casts with `cast()` (`who plays: bass: (call growl call noise call growl turn*2) x4`), and says when one part keeps the job for more than eight bars or is never heard. The parts of a cast named `bass` or `lead` are read as one line, so a bass made of noise is no longer counted as a drum, in stems cut by group as well. `instrument('wide-pad', notes, { orbit: 5 })` plays a slow, wide pad for a breakdown or an intro.

## 0.131.1

### Patch Changes

- a8753ff: `vos guide compose` gives the size of the sound files as they are now, about 2.4 GB. It said 1.1 GB, which was the size of an earlier set.

## 0.131.0

### Minor Changes

- f4b74e6: `vos music` runs on `@vosjs/music` 0.24. A piece can say who plays each bar of a job that several parts share: `cast('bass', { call, growl, turn }, 'call growl call turn')` returns each member heard only in the bars the plan names it, and a name that is not a member stops the render and says which bar. `instrument('brass-stab', notes, { orbit: 5 })` plays recorded short trumpets, trombones and a baritone sax with a quiet synth edge.

### Patch Changes

- c3f9507: `vos guide film` and `vos guide compose` have the agent say what `vos setup` wrote and that `npx vos setup --remove` undoes it, in a message once setup has run and again at the end. Step 1 no longer asks for the plan in a message of its own before setup: unattended agents wrote that announcement where the person may not see it, whatever the wording.

## 0.130.1

### Patch Changes

- 813f32c: `vos guide film` and `vos guide compose` open step 1 by having the agent say its plan in a message of its own before `vos setup` writes anything. A first unattended run read the plan paragraph, ran `vos setup --plan` and `vos setup`, and told the person nothing until setup was done.

## 0.130.0

### Minor Changes

- e7d30e1: `vos guide film` and `vos guide compose` print the steps for the two things an agent makes besides a recording: a film written as a program (settled from the repo, checked by frame, rendered on the machine, pushed only when asked) and a track composed as code (the sound files, the brief, the render and its check, and the person listening, since the agent cannot hear). Both open with the same contract as `vos guide` and tell the person the plan before the first command. Exported as `filmGuide()` and `composeGuide()`.

## 0.129.0

### Minor Changes

- 29f3e95: `vos setup` installs the composing skill, `vos-compose`, with the others. It teaches an agent to write a piece of music as code for the engine `vos music` runs: the method, the notation, the engine's controls and sounds, genre pages and worked examples. Until now `vos music make` and its brief named the skill, and nothing installed it. The copy is the music engine's own, taken from its repository at the `@vosjs/music` version this package depends on, so the skill never teaches a control the installed engine lacks; under `--skills-from-catalog` it is still copied from this package, since the catalog does not hold it. `vos setup --remove` takes it back out, and `vos doctor` lists it. The rules block names the skill on its track line. The package is about 800 KB larger unpacked.

### Patch Changes

- 29f3e95: The bundled skills are the catalog at 0.45.1. `vos setup --skills-from-catalog` installs `product-video` again: the catalog CLI could not parse that skill's frontmatter at 0.45.0 and left it out, so the path that asks skills.sh landed every skill but the one that records. The copy `vos setup` makes by default was not affected.

## 0.128.1

### Patch Changes

- 87a4c71: The rules block `vos setup` writes into AGENTS.md now names the three things an agent makes with vos, and the way into each: a recording of the real product (the product-video skill), a film written as code (vos-authoring or vos-create, with `vos check`, `vos still` and `vos preview` before a push), and a track composed as code (`vos music make`, `render` and `check`). It was headed "Product videos" and named the recording alone, so a later session in the same project was never told it could write a film or a track. An existing block is replaced the next time `vos setup` runs. The package description says the same three.

## 0.128.0

### Minor Changes

- 4cdb7dd: `vos music` runs on `@vosjs/music` 0.22. `vos music levels <out.wav>` prints a render's level over time as rows of text, the mix and each of its stems under a ruler of bars, so a reader that cannot hear can see when each part sounds and how loud it is beside the others. `vos music render` says on `advice:` lines when a reverse swell does not rise or a bus clipper has no ceiling of its own, and renders stems as many at once as the machine has cores for (`--jobs <n>` sets the number).

## 0.127.1

### Patch Changes

- 711f244: The bundled skills are the 0.45.0 catalog: a new skill, `vos-image`, teaches an agent to write an image as a program whose one frame is the work (a poster, a print, an illustration, a shader painting), to render it with `vos render <config.json> out.png` and to make it good by rendering, looking and revising; it says which styles code can hold and which it cannot, and carries two working programs to start from. `vos-authoring` points to it for a program meant as one frame.

## 0.127.0

### Minor Changes

- 3a509ff: A program written to be looked at as one frame is rendered as an image, and a `.png` is lossless.

  - **`vos render poster.json poster.png` writes an image.** The output's name decides what `vos render` writes, as it decides between the two video containers: `.png`, `.jpg` or `.webp` is the frame at `--time` (0), at the size a video of the program would have. It used to write a WebM into a file named `.png`. A `--format` under an image name is refused.
  - **A `.png` still holds the frame's pixels exactly.** `vos still` (and an image from `vos render`) captured a WebP at quality 0.85 and re-encoded that as PNG, so fine grain was smoothed and colour detail one pixel wide was lost before the file was written. A `.png` is now captured as PNG, and a `.jpg` is encoded once from that capture. A `.webp` is unchanged.
  - **`--timeout <seconds>`** on `vos still` and on `vos render` of a program. A frame that takes long to draw (a heavy shader, an image traced before its first paint) has one allowance for the whole page, load included: 120 s for a still, and for a video the allowance worked out from its frame count. A program that spent more than 30 s before its first paint used to fail on the browser's own navigation limit, whatever the render's allowance was.
  - `vos still --help` and `vos render --help` print the verb's whole entry, the lines under its first included.

### Patch Changes

- Updated dependencies [3a509ff]
- Updated dependencies [3a509ff]
  - @vosjs/render-core@0.23.1
  - @vosjs/core@0.31.6

## 0.126.0

### Minor Changes

- 8ed5ebc: `vos music` runs on `@vosjs/music` 0.19. `vos music match <recording> <out.js> --notes "c3 eb3 g3"` finds the nearest patch the engine can play to a recorded sound, writes it as a piece and says how near it is.

## 0.125.0

### Minor Changes

- 5699537: `vos music` runs on `@vosjs/music` 0.15, so several buses can share one reverb and one echo: `mix(1, { send: { 9: 0.3 } })` feeds bus 1 to bus 9, and `mix(9, { room: 1 })` or `mix(8, { delay: 1 })` makes that bus the return. A piece that sends nothing renders as before.

## 0.124.0

### Minor Changes

- b9e9273: `vos music` runs on `@vosjs/music` 0.14, so a piece can name the loudness of its finished file: `master({ loudness: -14 })` is met after the limiter, to within 0.05 LU, and a level the piece cannot reach is said by the render. A piece that sets none of it renders as before.

## 0.123.0

### Minor Changes

- 4d2513f: `vos music` runs on `@vosjs/music` 0.12, so a piece can use its drum bus: drive, crunch, damping, punch, body and a tuned boom in one effect, on `mix()` and `master()` (`mix(1, { drumbus: 0.2, drumpunch: 4 })`). A piece that sets none of it renders as before.

## 0.122.0

### Minor Changes

- 1b481ff: `vos music render`, `check` and the music engine's other commands run on `@vosjs/music` 0.11 (they ran on 0.2). A render can play the dubstep, orchestra, tropical and funk controls and sounds added since, gives the same samples every time, and names a setting that does nothing or a sound file that did not load. Run `vos music sounds fetch <dir>` again: the sound set has grown, and only what is missing is downloaded. `vos music cards` and `vos music reference` are gone, as they are from the engine.

## 0.121.0

### Minor Changes

- e976f5e: Save a take the music studio rendered with `vos music push --take <take id|folder>`: the mix goes with the take's own `view.json` and `take.json`, so the saved version can be drawn part by part and compared with the one before. A take made from other code than `piece.js` is refused before anything is sent. Read the owner's notes on a piece with `vos music notes`, wait for new ones with `--wait`, answer one in words with `vos music note reply`, and mark the notes a version answers with `vos music push --resolves`. `vos music pull --media` now also brings back a take's `view.json` and `take.json`; an earlier CLI refuses to pull the media of a version that holds them.

## 0.120.0

### Minor Changes

- af79cdb: Time pointer approaches using the target size, protect contacts and drag paths on new takes, and flag repeated delays or rushed approaches during validation. Preserve selected source ranges with cursor.precision. Existing cuts keep their original contact behavior.

  Ease into verified button and link targets and check the hit again before pressing. Keep explicit coordinates, precision controls and drag endpoints exact.

  Vary button approaches with recent travel, nearby controls and new choices. Each participant keeps a separate, short history of successful actions.

  On new recordings, cursor.preserveTiming uses local smoothing between protected contacts to retain changes of speed. Existing cuts keep their previous response.

### Patch Changes

- af79cdb: Pull mixed projects with editable program configs and recording media. Report recipe IDs and versions for guarded replacements. Review re-anchored crops, changed action sequences and page audio when reusing a recording.
- Updated dependencies [af79cdb]
  - @vosjs/studio-core@0.64.0
  - @vosjs/render-core@0.23.0

## 0.119.1

### Patch Changes

- d4614c4: Refuse a sound clip in `doc.json` that does not state the length of its file (`duration`), or whose `out` runs past it. `vos check` now lints a program directory's document as `vos push` does.

## 0.119.0

### Minor Changes

- e859d9e: Set the video bitrate for a recorded take with `vos render take demo.mp4 --bitrate 4200000`. Validate click-effect intensity before preview and use the bundled v0.43.0 skills to review the framing, poster and playback of a website demo.

  Honor `--account` when pushing or pulling a recorded take, including when waiting for a preview. Keep the take’s aspect ratio in its hosted MP4, including portrait recordings.

### Patch Changes

- Updated dependencies [e859d9e]
  - @vosjs/studio-core@0.63.1

## 0.118.0

### Minor Changes

- 2fad810: Save your music to a private workspace with `vos music push`, find it with `vos music ls --mine`, check out a version with `vos music pull`, and review `vos music versions` and `vos music diff`. On hosts with music saves enabled, pushes check the account and base version, preserve human edits and support verified recordings through `--mix`.

## 0.117.0

### Minor Changes

- 9b8fa01: A push can say which model made it: `VOS_MODEL=<model id> vos push …` adds the model to the client string a version records, in parentheses (`claude-code/2.1.346 vos-cli (claude-opus-5-5)`), and GitHub Copilot's own `COPILOT_MODEL` is read when `VOS_MODEL` is unset. No other agent puts its model in the environment, so the agent states it; a value that is not a plain model id is ignored. The detected agent now carries its version too, where `AI_AGENT` holds one (Claude Code's does). The whole string stays within the 60 characters the platform stores: the agent's version gives way first, then the model. The block `vos setup` writes asks agents to name their model on every command that writes. The string stays display-only: the credential decides who pushed.

## 0.116.1

### Patch Changes

- 4c08b22: Three faults the first film composed to a brief showed, in `vos music make` and `vos score`.

  - **`vos music make` no longer fits the tempo to a payoff at the very end of the film.** With no payoff named or marked, a film's payoff is its last cut, which on a take that ends on a cut is its last frames: the brief put the piece's biggest entry there, where nobody hears it. A payoff the film works out for itself is now used only when 4 s of film follow it; otherwise the brief says it was left out (`film.payoffLate` in `brief.json`), fits the tempo to the cuts alone, and asks for `--at`. A payoff named with `--at` is kept wherever it is.
  - **When no tempo in the range puts the payoff on a bar line, the brief names the nearest ones outside it that would** (`nearby` in `brief.json`): `115.45 bpm would make it the downbeat of bar 9`. Before, it said only that none did, and a range two beats a minute wider would have had one.
  - **`vos score` holds a made piece to the payoff its brief was written to.** A payoff named to `vos music make` had to be named again to `vos score`; without `--at` it read the film's own payoff, and told a piece written to 16.63 s that its payoff came twelve seconds early. It now reads the brief's while the film is the length the brief was written for, and `--at` still overrides.

- 4270300: `vos session open` closes its Chrome window when vos itself is stopped while the window is open: Ctrl-C, a closed terminal, or a harness ending the command. Before, that Chrome ran on, on the session's own profile, and on a Mac the system could hand it the links you open from other apps, each in a new window there instead of a tab in your own Chrome.

## 0.116.0

### Minor Changes

- 6f7d718: Music can be written for a film, as code, and placed under it by its own bars.

  - **`vos music make <take|config.json>`** writes the brief a piece is composed from, `BRIEF.md` and `brief.json` in `<take>/music/`: the film's length, payoff, cuts and voice (read as `vos music pick` reads them), the tempo inside `--bpm` (96 to 128 unless asked) at which the payoff is a bar line, the bar and beat every cut falls on at that tempo, the bar the payoff opens, and the last bar line with room to ring before the film ends. `--at` names the payoff, `--prefer` leans towards a tempo, `--genre` and `--mood` are carried into the brief, `--cc-by` lets the piece use credited sounds, `--out` moves the files, `--dry-run` writes nothing.
  - **The music engine's commands run under `vos music`**: `render`, `check`, `tempo`, `cards`, `reference`, `sounds`, `notes-check`, `arrangement-check` and `clarity-check`, with the arguments the `vos-music` command of [`@vosjs/music`](https://github.com/vosjs/music) takes, and each with its own `--help`. `@vosjs/music` is now a dependency of the CLI.
  - **`vos score --track <piece.wav>` places a made piece as what it is.** With the render's facts (`<piece.wav>.facts.json`) and the brief beside it, the piece starts when the film does, where a library track starts at its first rise, and the answer says which bar the payoff and each cut fall on, from the piece's own bar length. A payoff that has moved since the brief is said, with the piece entered later when that still lands its payoff bar. `--json` carries the reading as `made`.

## 0.115.0

### Minor Changes

- 1bac7ef: An agent can find, choose and keep a backdrop from the command line.

  - **`vos backdrops`** lists the library vos.so publishes (`GET /api/backdrops`, no account): each collection a heading, each design a line of its colours' slugs with their tones, and the one a new take opens on marked `*`. `--tone dark|mid|light` and `--collection <name>` filter, `--design <slug>` lists one design's colours in full (slug, title, tone, ground, loop length, poster), `vos backdrops <name>` shows one backdrop, `--json` answers the rows with their poster and 1080p addresses, and `--sheet <out.png>` writes one contact sheet of the posters the filters leave, each captioned with its slug and tone (24 at most; past that, a colour of each design in turn until the sheet is full, with how to narrow). A library that does not say tones lists bare slugs.
  - **`vos backdrops <name|url|none> --apply <take>`** keeps a backdrop on a take that is already cut: it writes `frame.background` (the loop's ground) and `frame.backgroundMedia` (the loop, its length and poster, the `dim` the frame had kept) into `doc.json` and changes nothing else.
  - **`--background <name|url|none>` is read one way on every verb.** A name is a slug or a title in any case (`linen-sky`, `LINEN-SKY`, `"Linen Sky"`); a URL, or a file in the take directory or one starting with `/` or `.`, is taken as given; `none` removes the loop and the frame keeps its own colour. An empty value (what an unset shell variable leaves) is refused, never read as `none`. A name the library does not hold is refused (exit 2) with up to five of the nearest slugs and a pointer to `vos backdrops`, where it used to be requested as an address and the run ended 0 with no loop, or to print every slug in the library. `vos frames` and `vos render` now show what `--apply` would write (the ground and the poster too, under the `dim` the frame has).
  - **`vos plan <take> --background <name>` on a take that has a `doc.json`** writes the backdrop into its frame; it used to plan, ignore the flag and exit 2. An asked backdrop is also written over a `--style` or `--reuse` reference's frame. It is still a plan, so the automatic zoom and speed spans are proposed again: `--apply` is the way to change the backdrop alone.
  - **`vos plan --fresh` no longer discards before it can refuse.** The `doc.json` that is there is replaced when the new plan is written, never before, so a backdrop the library does not hold, a `--style` or `--with` that cannot be read, a `--reuse` with nothing to reuse or a bad `--zooms` or `--still` leaves the document as it was. `--fresh --background none` keeps the colour the previous document's frame was on.
  - **A take says which backdrop it opened on.** `record`, `create`, `ingest` and `plan` end with `backdrop: First Light (first-light, dark), the one a new take opens on; vos backdrops lists the others` (or the one asked for, or `none` and the colour the frame is on), and their `--json` done events carry it as `backdropSaid`. `vos info <take>` names the take's backdrop on its second line and as `backdrop` in `--json`, reading a library loop's slug off its address with no network read.
  - `vos help` lists `backdrops`, and every verb's `--help` describes `--background` in the same words.

### Patch Changes

- 1bac7ef: The bundled skills are the 0.41.0 catalog: `product-video` says a new take opens on the library's first backdrop and that the backdrop is chosen (read which one the take opened on, list the library with `vos backdrops`, look at a sheet, preview with `vos frames --background`, keep with `vos backdrops <slug> --apply`), writes the flag as `--background <name|url|none>`, and says `--reuse` carries the backdrop where a record without it opens on the first one again.

## 0.114.1

### Patch Changes

- 02aecf5: The bundled skills are the 0.40.0 catalog's: `product-video` teaches `frame` on a step (what the camera holds when it is not the control pressed, what `NOT FRAMED` means and what to do about it) and the one reading rule a caption is landed by; `vos-cut` says `vos zoom --step` frames a step's named subject.

## 0.114.0

### Minor Changes

- 35711c2: A caption the CLI lands is always on screen long enough to be read, by one rule.

  The reading time of words on screen is now a studio-core export (`readingSeconds`, `textReadingSeconds`, `wordCount`): about three words a second after 0.6 s to find them, and never under 2 s. `vos plan --motion`, `vos plan --captions` and `vos join --captions` land captions by it, where they read 17 characters a second with a 1.2 s floor and a 3 s ceiling before, so a caption they wrote could be up for less time than its words take.

  A caption with too little room after its step (the next caption follows close, or its clip ends) used to be cut short without a word, or dropped under 1.2 s. It now begins earlier, by exactly what it lacks, and is named in the done line with the lead and the fix; a step caption keeps its anchor, the lead being a negative `anchor.offset`. One that cannot be read even so is dropped and named with the time it needs and the time it has. A long caption stays past 3 s when its words need it.

  `vos validate` warns of a `preset: "caption"` layer on screen for less than its words take. The plan's JSON gains `captions.led` and `motion.led` beside `held`.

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
  - @vosjs/render-core@0.22.0

## 0.113.1

### Patch Changes

- c0f6933: The bundled skills are the 0.39.0 catalog: `vos-cut` gains a Sound rule (`vos info` names every sound; a clip an agent adds states its `kind`; music under a voice is one clip with `duck: true`, never the music cut in two with a piece lowered by hand; what to tell the person when a take's mic is not measured yet); `vos-score` writes `kind: "music"` on the track it places and ducks it under a narration instead of baking a dip into the file; `product-video` says the bed ducks under a voice by itself and that a narration is a clip that says `kind: "voice"`.

## 0.113.0

### Minor Changes

- 7476f04: Music ducks under a take's own voice in every player and export. `duck` under the recording's mic was derived by a host that had decoded the recording and handed to its player at run time, so a saved video carried no curve: a watch page, an embed and a render played the music at its full level under the voice.

  - **A take keeps where its voice speaks**: `source.meta.speech`, SOURCE-second stretches `[from, to)` on a 50 ms grid, measured once from the voice's decoded file (`computeMicRms`, then the new `speechSpans`) by a host that has the audio. It is a fact of the file, like the cursor's samples: replace the voice's file and it is dropped and measured again.
  - **The lowering writes the curve from it** (`micDuckCurve`, over the new `speechDuckCurve`), into the studio entry's `duckEnv`, joined at the lower value to the curve a voice clip asks for. It follows the cut: the speech is walked through the segments and their speed, a piece of another media is not the voice's footage, and a voice turned all the way down (`micGain: 0`) lowers nothing. A document that keeps no speech, or in which nothing ducks, lowers byte for byte as before.
  - **The curve holds its level between changes.** It was thinned to the points where the level moved, and a reader that joins points with straight lines slid toward the next duck across the whole silence before it, and back across the sentence after. A held level now ends with a point of its own, in `duckCurve` too.
  - **`vos info <take>`** says whether a ducking clip goes under the take's own voice everywhere (`ducks.speech`, the stretches the document keeps) or under its mic in the studio only, because nothing has measured it yet. `vos validate` says a `source.meta.speech` the lowering cannot read.

  The feature table gains `duck-under-kept-speech` (since 0.62.0). `@vosjs/studio-core` exports `speechSpans`, `speechDuckCurve`, `micDuckCurve`, `SPEECH_RATE` and the `SpeechSpan` type.

### Patch Changes

- Updated dependencies [7476f04]
  - @vosjs/studio-core@0.62.0
  - @vosjs/render-core@0.21.3

## 0.112.0

### Minor Changes

- 53a980a: Music ducks under a voice that is a clip. `duck` followed the recording's mic alone, and only where a host had decoded the recording, so music under a voice-over file or under a voice the recorded page played could not be lowered by the document: the way to do it was to cut the music in two and lower one piece by hand.

  - **`duck: true` lowers a clip while a voice clip plays**: a clip whose `kind` is `voice`, or a `source: "page"` clip that states no kind. The clip is at a quarter of its level under the voice, down over the 0.2 s before the voice starts and back over the 0.5 s after it ends. Voices less than 0.7 s apart keep it down between them, a voice at gain 0 lowers nothing, and a clip that is itself a voice never ducks.
  - **The lowering writes the curve**, as the studio entry's `duckEnv`, from the document alone. Every player and every export that reads the entry lowers the music with no host in between: a render, a watch page and an embed alike. A document with no voice clip, or with nothing that ducks, lowers byte for byte as before.
  - **A host that derives the mic's curve joins the two** with `mergeDuckCurves`, the lower value at every moment, so music under a voice clip while the mic also speaks is ducked once.
  - **`vos score` and the launch plan turn `duck` on** when the take has a mic, a voice clip or page sound, where they read the mic alone.
  - **`vos info <take>`** says what each ducking clip goes under (`ducks: { clips, mic }` in `--json`), or that the video has no voice for it to go under.
  - **A re-plan keeps what a page clip was said to be.** Placing a page's sound again replaced the clip and dropped a `kind` written on it; the kind is now carried to the clip placed for the same stretch of the same file.

  The feature table gains `duck-under-voice-clip` (since 0.61.0), so a tool that hands a document to an older renderer says the music would play at its full level there. `@vosjs/studio-core` exports `voiceDuckCurve`, `voiceStretches`, `mergeDuckCurves`, `isVoiceSound`, `hasVoice` and the `VoiceStretch` type.

### Patch Changes

- Updated dependencies [53a980a]
  - @vosjs/studio-core@0.61.0
  - @vosjs/render-core@0.21.2

## 0.111.1

### Patch Changes

- a6514bf: The bundled skills are the 0.38.0 catalog: `product-video`'s taste rubric says a new take is planned with motion blur on, to leave it, and to remove the field only when a person asks for sharp frames through a move; `vos-cut` says `vos plan --style` copies the seed's `motionBlur` and removes it where the seed has none.

## 0.111.0

### Minor Changes

- f6b480a: A sound clip can say what it is. A document's sound was named by where it sat on the timeline: music was the clip that started at the top and covered the video, and anything else counted as an effect, so music that was trimmed, started late or was cut in two to sit lower under a voice stopped being music.

  - **`audio[].kind`** states it: `music` (a track under the video), `effect` (a short sound at a moment) or `voice` (a voice-over, narration). It is a name and changes nothing about how the clip plays. `vos score` writes `kind: "music"`, and so does `musicBedClip`.
  - **A clip that says nothing is read from what the document holds about it**, first match: a `source: "page"` clip is the recording's own sound, a hosted library track is music, a built-in effect is an effect, the `score` clip is music, a file that starts at the top and loops or covers the video is music, and any other file is unnamed. A stored document needs no change.
  - **`vos info <take>`** prints each sound clip's kind (`music`, `effect`, `voice`, `page` or `unnamed`), in the text and in `--json`.
  - **`vos validate`** refuses a kind that is not one of the three.
  - **`vos music pick`** believes a stated kind when it decides whether a voice plays: a track or an effect of your own no longer counts as a voice, and a clip that says `voice` always does.

  `@vosjs/studio-core` exports `soundKind`, `AUDIO_KINDS`, `SCORE_CLIP_ID`, `isLibraryMusicKey`, `isBuiltInEffectKey` and the `AudioKind` and `SoundKind` types.

### Patch Changes

- Updated dependencies [f6b480a]
  - @vosjs/studio-core@0.60.0
  - @vosjs/render-core@0.21.1

## 0.110.1

### Patch Changes

- f947d0c: The bundled skills are the 0.37.0 catalog: `product-video` says the browser bar's address follows the page, that a take of a local app is shown at the product's address by `frame.browserBar.host` where it used to say to type a `url`, and what to do about a bar that shows the wrong address.

## 0.110.0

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
  - @vosjs/render-core@0.21.0

## 0.109.1

### Patch Changes

- 89a9b16: The bundled skills are the 0.36.1 catalog: `product-video` says that a strict take stops at the first skipped step, what the last line and the done event carry, and that it names one miss, so the fix is that step and then a rehearsal with `--dry-run` for the rest.

## 0.109.0

### Minor Changes

- 4f6965d: `vos record --strict` and `vos create --strict` stop the take at the first step that is skipped: a selector that never appeared, an `expect` that never held, a download that never came, a paste that could not be made. Before, the take ran every remaining step, each waiting out its own miss (8 s for a selector), and only failed at the end; the steps after a miss were written for the page that step would have left, so a script with twenty of them spent minutes on a take that was already thrown away. Now the take ends there, the done line names the step and how many after it did not run, `--json` carries `stopped: { step, id, reason, cause: "skip", notRun }` beside `strictFailed: true`, the footage up to that step is kept, and the exit is still 2.

  Without `--strict` nothing changes: a skip is a skip and the take goes on. `--dry-run` always runs every step, so one rehearsal lists every miss. A click on a disabled control, a peer's miss and an `await` that went on are reported at the end, as before.

  The recorder takes `stopOnSkip`, and a stopped take says why in `stopped.cause` (`await`, `hang` or `skip`).

### Patch Changes

- Updated dependencies [4f6965d]
  - @vosjs/render-core@0.20.0

## 0.108.2

### Patch Changes

- 08dc817: A new take opens with motion blur on. The ingest writes `motionBlur` at the shutter a host's switch writes (`NEW_TAKE_MOTION_BLUR`, 1/60 s), so a take's zooms, pans and follows are smeared along their path from its first render, and a frame where nothing moves is the same picture, pixel for pixel.

  - **A stored take does not change.** Absent is still no blur: a take planned before this stores no shutter and renders as it was cut.
  - **Off is the field removed,** by the studio's switch or by hand in `doc.json`.
  - **A series keeps its look.** `vos plan --style` and `--reuse` copy the reference's `motionBlur`, and remove it where the reference has none, as before.
  - **A finished film** (`vos ingest` of a render, a file joined by its path) stores none: it has no card, and the blur is the card's.

- Updated dependencies [08dc817]
  - @vosjs/studio-core@0.58.0
  - @vosjs/render-core@0.19.3

## 0.108.1

### Patch Changes

- 643609d: The bundled skills are the 0.36.0 catalog: `vos-cut` aims a span at a step's element with `vos zoom`, says which numbers are fractions of the video and which of the frame, finds a hosted take with `vos list`, and teaches a layer pinned over its element (`side: "over"`), which dresses that element and never hides it; `product-video` points its zoom lines and a troubleshooting entry at the same verb, and its desktop reference says that a Screen Recording grant applies when the app the CLI runs from next starts.

## 0.108.0

### Minor Changes

- f671f93: A pinned layer can sit over its referent: `"pin": { "step": "plan", "side": "over" }`.

  A pin placed a layer beside the thing it names, a gap off one side, at a fixed screen size. A layer that belongs ON an element (a label over a placeholder, a tint on a control, a badge on a tile) had no way to stay there once the camera moved.

  - **`side: "over"`** puts the layer's centre on the referent's and multiplies the layer's scale by how much the camera magnifies the referent, so it stays over that element through a zoom, a pan and a dragged referent. It is not held inside the frame's margin: it leaves the frame when the element does. Size the layer against the frame at rest, with no zoom.
  - It is sampled 120 times a second through the layer's life (a layer beside its referent keeps 30): on a fast ramp a straight line between two samples a thirtieth of a second apart leaves the camera's path by several pixels, which shows a sliver of what the layer stands on. A hold still collapses to two keyframes.
  - `auto` never chooses it. `gap` and `leader` are not read with it and `vos validate` says so; a `mark` still draws round the referent. `vos callout --side over` is refused: a callout sits beside its subject.
  - **It is not a way to hide anything.** The layer is drawn at play time over the footage, so the recording still holds what is under it. To keep something out of a video, record it with a `mask`.

  A document that carries `side: "over"` needs this studio-core to lower: an earlier one does not know the side.

- f671f93: `vos zoom` aims a zoom at something that was recorded, and says where it will land.

  A zoom's `cx`/`cy` are fractions of the video, the video sits inside the frame's padding, and the camera holds the padding line, so a centre worked out by hand against a rendered frame lands a few hundredths off. The verb does the arithmetic the render does:

  - **What**: `--step <id>` (the element that step acted on), `--on <step>` (another step's element), `--press <seconds>` (the element pressed then) or `--rect x,y,w,h` (fractions of the video; `--px` for the recording's own pixels).
  - **When**: `--span <id>` re-aims a span and keeps its time, `--step` re-aims the span over that step or adds one around it with the camera style's lead and hold, `--in`/`--out` add one. A new span that would overlap another is refused by name.
  - **How much**: the level is fitted so the target fills the camera style's share of the frame inside the style's own range; `--fill` or `--level` says otherwise. A fitted level comes down until the whole target is in the frame.
  - **Where**: `--screen x,y` places the target's centre at a point of the frame (stage camera).

  The done line and `--json` carry the level, the centre written, the centre the render will use once the camera's limits are applied, and the box the target fills on screen as fractions of the frame, with a note when the target cannot reach the middle at that level or part of it falls outside. `--dry-run` writes nothing. A joined take names a step with its input (`m1:ready`).

  studio-core exports `aimZoom(rect, layout, camera, options)`, the fit and the landing in one pure function, beside `zoomWindow` and `zoomCoversRect`.

  The document schema and the README now say which numbers are fractions of the video (a zoom's `cx`/`cy`, a pin's `rect`) and which are fractions of the frame (a layer's `transform.x/y`, a zoom's `screen`).

- f671f93: `vos list` (also `vos ls`) prints the videos on your vos.so account.

  One line a video, newest edit first: the id every other verb takes, the title, who sees it (`private`, `by link`, `public`), the project it is filed in and the day of its last edit, with the tool that pushed the head when an agent did. So the shelf can be read before anything on it is changed, without a browser.

  - It reads fifty and says how many more there are; `--all` reads every page (up to 2000), `--limit <n>` a number of your own.
  - `--folder <slug|id>` is one project, `--folder none` the videos filed nowhere.
  - `--q <words>` matches a title, or the first characters of an id.
  - `--visibility private|unlisted|public|shared` is who sees it; `shared` is by link and public together.
  - `--sort updated|newest|title`.
  - `--json` answers `{ videos, count, total }`, each video with its id, title, visibility, project (slug and id), dates, the head's author and its watch and studio addresses.

  It reads the account the key belongs to and nothing else. What is in Trash stays `vos trash`.

### Patch Changes

- f671f93: The Screen Recording lines say that the grant applies when the app next starts.

  macOS records the grant against the app the CLI runs from and applies it when that app next starts, so switching it on under a running terminal, editor or agent host changes nothing until that app is quit and opened again. `vos doctor`'s desktop line, the refusal `vos record --app` and `vos look --app` print, and the README now say so, and that an agent running inside that app ends with it.

- Updated dependencies [f671f93]
- Updated dependencies [f671f93]
  - @vosjs/studio-core@0.57.0
  - @vosjs/render-core@0.19.2

## 0.107.2

### Patch Changes

- 8e4732b: A zoom shows no more of the ground than the frame's padding, a new take opens with more room round its card, and a shadow can be thrown to a side.

  - **The padding line.** Under the stage camera a zoom aimed near an edge of the recording used to pull the ground in, up to a tenth of the frame on each side whatever the take's padding was. The focus is now held so that no side shows more ground than the frame's padding there (and never more than that tenth; none where the card bleeds), so the target stands off-centre instead and the frame under zoom never shows a wider margin than it does at rest. The rule is one function, `restGround(layout)`, read by `focusBounds`: the lowering, a followed drag, the digest's framing and a host's aiming all take it. `CardLayout` carries the padding it was fitted inside (`pad`); a layout built without one falls back to the card's own margins. A span placed on screen (`zoom[].screen`) is still the author's composition and is not held to the line, and the magnifier (`frame.camera` absent) is unchanged.
  - **A new take opens with 90 px of padding** (`NEW_TAKE_PADDING`), where it opened with 48: the card stands at 83% of the frame's height. A take that stores its padding keeps it.
  - **`frame.shadowSide`** (-1 to 1, absent = straight down): the share of each shadow layer's drop that is also thrown sideways, to the right when positive. At 1 the shadow falls at 45 degrees. It is the frame's light, so it is frame-wide: a media's own card does not carry it, and a layer's card is thrown the same way as the take's. A floating take's windows cast with it too. `vos validate` checks the range and the schema describes it.

  A stored take keeps the zoom track it was lowered with until it is saved again.

- Updated dependencies [8e4732b]
  - @vosjs/studio-core@0.56.0
  - @vosjs/render-core@0.19.1

## 0.107.1

### Patch Changes

- 428f10d: The bundled skills are the 0.35.0 catalog: `product-video` teaches the mask that fills (`"as": "fill"`) and finishing a take whose encode failed with `vos encode`, `vos-cut` says `join --keep-edits` keeps the film's cut and names an input edited since, and the long-wait contact sheet is `vos frames --sheet`.

## 0.107.0

### Minor Changes

- 7f6f168: A page mask can cover with one flat colour: `"as": "fill"`.

  A blurred element still shows shapes: how long a number is, the outline of a face, the rows of a list. `{ "selector": ".avatar, .qr", "as": "fill" }` covers every match with one flat colour instead, over anything the element paints (words, a picture, a canvas, a frame, a field's value, its children). It is a filter on the element in the page, as the blur is, so the layout does not move, a field keeps its value, and what is under the cover is in no frame of the recording. The colour is the colour behind the thing (the element's own background, else the nearest ancestor's) and follows a theme switched mid-take; `"color": "#rgb"` or `"#rrggbb"` names one instead. A rounded element keeps its corners. `meta.masks[].as` reports `fill`, and `optional` works as on any mask.

  A desktop take's mask was always a flat cover: it accepts `"as": "fill"` as the name of what it does, and refuses a `color` in words, since its colour is read from the frame.

  `@vosjs/render-core/record`: `MaskRule` gains `as: 'fill'` and `color`, and exports `isFillColor`. `@vosjs/studio-core`: `RecordingMeta.masks[].as` admits `fill`.

### Patch Changes

- 7f6f168: `vos join --keep-edits` says which inputs were edited since the last join.

  `--keep-edits` keeps the film's cut of every kept input, so a zoom re-aimed or a trim made in an input take after the join is not in the film, and the join said nothing about it. `join.json` now also holds a fingerprint of each take's document, a field at a time, and the done line names every kept input whose document changed, with the fields that did (`NOT TAKEN: intro (primary) changed since the last join (its segments, zoom)`; `--json`: `keptEdits.notTaken`), and says the two ways on: make the edit in the film's `doc.json`, or `--force`. A film joined before the fingerprint was kept is read by when each input's `doc.json` was written.

- 7f6f168: A read that got no answer is asked once more, and one that still gets none says where it went.

  `vos music pick` (and `vos score`, `vos plan --music`, the backdrop set) read their catalog with a bare request: one dropped connection failed the command with Node's `fetch failed` and nothing else. Every read of the platform now tries a second time after a dropped connection or a gateway's 502, 503 or 504, and a read that still fails names the origin and the network's reason (`could not reach https://vos.so (fetch failed: ECONNRESET); …`). A write is never sent twice.

- Updated dependencies [7f6f168]
  - @vosjs/render-core@0.19.0
  - @vosjs/studio-core@0.55.1

## 0.106.1

### Patch Changes

- 226004a: The drawn pointer moves on the camera's constant, is drawn between its samples, and opens larger on a new take.

  - **The response.** The smoothing pass is two poles in series, a critically damped response, in place of one. At the default number (0.15) it is the constant the camera's default style arrives on (13 a second), so the pointer and the picture under it come to rest together. It eases out of a rest as it eases into one, where one pole left at its fastest.
  - **Centred on the real move.** The pass reads the recorded track ahead by its own delay (0.14 s at the default), so a move is drawn centred on the real one instead of trailing it, a steady travel is drawn where the pointer is, and the tip is on a press when the press lands. The pull onto a press holds both poles, so the pointer leaves a press from rest; and the hold ends when the pointer leaves the press, so a dragged knob keeps its pointer.
  - **Every stored number keeps its meaning.** `cursor.smoothing` is unchanged in range and default: higher follows more closely, 1 is the recorded track. `smoothingLead(factor)`, `CURSOR_OMEGA` and `CURSOR_SMOOTHING` are exported.
  - **The idle fade wakes with the drawn path.** A pointer that rested and then moves is back as the drawn path sets off, which is now before the recorded one. `cursorIdleFade` takes the `lead`.
  - **Between its samples.** The card's program and a layer card's draw the pointer on the line between the two baked samples a frame falls between, where they drew the one before: at an output rate above the baked 60 a second, and in a speed span, it no longer steps.
  - **A click's ring grows with the pointer.** The ripple and the glow scale with `cursor.size` (their designed size is at 24, where nothing changes).
  - **A new take opens at 42** (`NEW_TAKE_CURSOR_SIZE`): the arrow stands 4% of the frame's height at rest, where it stood 2.3%. A take that stores its size keeps it.

  A stored take keeps the path it was baked with until it is saved again. The schema's description of `cursor` says what the two numbers mean.

- Updated dependencies [226004a]
  - @vosjs/studio-core@0.55.0
  - @vosjs/render-core@0.18.5

## 0.106.0

### Minor Changes

- c5929b9: Motion blur on a take. `doc.motionBlur` is a shutter in seconds (`MOTION_BLUR_SHUTTER`, 1/60 s, is the one a host's switch writes; absent or 0 is none, and the frame program caps it at `MOTION_BLUR_MAX_SHUTTER`, 1/24 s). While the camera moves across the shutter (a zoom's ramp, a pan, a follow) the card is painted once and resampled along the camera's path, and the cursor is smeared along its own while it travels; a frame where neither moves makes the same draw calls and the same pixels as before. The lowering puts the shutter in `data.motionBlur` only when the document asks for one, so every stored document lowers byte for byte as it did, and switching it is a live data change. A floating take is smeared through its matte and a cover fit cuts the smeared cursor to the card. Tilt, the card's pose, a cover fit's follow and layers on the overlay plane are not smeared. A host that cannot afford the smear while it plays merges `motionBlurAtRest` into the data, and the blur is then a paused frame's alone. `motionBlur` is a style field (`pickStyle`, `copyStyle`, `vos plan --style`), the CLI's schema and `vos validate` know it, and `motionBlurShutter(doc)` reads the shutter a document asks for.

### Patch Changes

- Updated dependencies [c5929b9]
  - @vosjs/studio-core@0.54.0
  - @vosjs/render-core@0.18.4

## 0.105.0

### Minor Changes

- 65506b8: A long take's encode no longer kills the command, and a take whose encode failed is finished, not recorded again.

  - The encode page handed its recording to the take server as raw bytes in one request. A browser driven over the debugging protocol reports such a body to its driver whole, and past about 95 MiB the driver died with `ERR_STRING_TOO_LONG` (larger still, it hung), with the recording never written: about 100 seconds of busy footage was enough. The recording is now sent as a Blob, which is not reported, and a parallel render's chunks go the same way.
  - The take server writes what it is sent to a file beside its place and renames it once whole, so a large recording never sits in the CLI's memory and an upload cut short leaves the recording a take already has.
  - An encode is given six times the take's length, and never under ten minutes; a fixed ten minutes could cut off a long take that was encoding well.
  - New: `vos encode <take>` makes `recording.webm` from the frames a take still holds (`--force` over an existing recording, `--keep-frames`). A recording's frames, cursor track, meta and script are on disk before the encode begins, so a failed encode costs no footage; `record` now says so and names the command, and `open`, `digest` and `push` point at it when they meet a take with frames and no recording.

### Patch Changes

- 65506b8: `vos join --out <dir> --force` replaces the take and keeps its link to the vos it tracks. It used to remove `vos.json` with everything else, so the next `vos push <dir>` made a second vos on the shelf instead of a new version of the first. The link (the vos, the base version, the account and the origin) is now carried across, the done line names the vos the directory still tracks, and `--json` carries it as `tracks`. Delete `vos.json` to push a new vos instead.
- Updated dependencies [65506b8]
  - @vosjs/render-core@0.18.3

## 0.104.2

### Patch Changes

- Updated dependencies [d667ce1]
  - @vosjs/studio-core@0.53.0
  - @vosjs/render-core@0.18.2

## 0.104.1

### Patch Changes

- Updated dependencies [43038a9]
  - @vosjs/studio-core@0.52.0
  - @vosjs/render-core@0.18.1

## 0.104.0

### Minor Changes

- 80f783f: `vos frames <take> --sheet`: the cut at a glance, in one labelled picture. The stills of a run are tiled into `stills/sheet.png`, each with its output time written under it, under one line naming the take, the cut's length and the clock. Alone, `--sheet` picks twelve frames evenly from the cut's first to its last (`--sheet=24` for more, 2 to 60); with `--times`, `--frame`, `--at-zooms` or `--at-moments` a bare `--sheet` tiles those, a zoom's tile carries its id and its media, and one that did not render says `NOT RENDERED`. `--json` answers `sheet: { file, tiles, cols, rows, width, height }`. The labels are drawn by the browser that made the stills, so a sheet no longer needs an ffmpeg built with `drawtext`. A wide frame runs four across (six for a long sheet) at 320 px on its long side, a tall one six or eight.
- 80f783f: A mask for something that may not appear is marked `"optional": true`, and a list selector with replacement words is no longer blurred. A mask whose selector reached nothing fails `--strict`, which is right for what is always on the page and wrong for a toast or a banner that a given take may never raise: a rehearsal cuts the pauses, and the take failed for a thing that was never there to hide. An optional mask hides its element the moment it shows, does not fail `--strict` or a rehearsal when it never showed, and is still named in the take's last lines and by `vos validate`, as information; `meta.masks[]` carries `optional`. The refusal for a plain mask now names the flag.

  Fixed beside it: the blur's style rule was the mask's selector with the mark appended, so a list (`.account, .owner` with `as: "text"`) blurred every element of all but its last branch, the replacement words included. The rule is keyed on the mark alone. The real value was hidden either way.

- 80f783f: `vos validate` names a page's sound that an edit to the cut left behind. An audio clip is placed in output seconds, and a page's sound is placed when the take is planned, at the output time its footage moment has then. A speed span, a trim or a moved segment made afterwards moves that moment and leaves the clip where it was: the sound lands early or late, and until now nothing said so (after one rate change a clip sat 3.5 s late and was recomputed by hand). `vos validate <take>` now warns for each such clip, with where it starts, where the cut now plays the moment it was heard, and how far apart in which direction, and points at `vos plan <take>`, which places a page's sound again and keeps every clip a person added. A clip whose moment the cut no longer holds is named too. A clip that was never placed (left out, or deleted) is not: that is a choice.

  `@vosjs/render-core/record` exports `stalePageSound(doc, media)`, the read behind it, judged by the same placement `withPageSound` runs.

### Patch Changes

- 80f783f: `--at` on `vos score` and `vos music pick` reads a joined take's step however it is reasonably written, and a miss names the steps there are. A later input's step is `m1:<step>`; a join names everything else of that input `m1-…`, so `m1-<step>` is now read as the same step (a step whose own id is that whole name still wins). `primary:<step>` names the first input's when two inputs share an id, which the refusal used to suggest and the flag did not accept. A name that matches nothing is answered with the working names (`open, ready, m1:ready, m1:share`), and the usage lines show the joined form.
- 80f783f: A caption that did not land is said on its own line, with its reason, and none is left out in silence. `vos plan --captions` and `vos join --captions` put what they left out in one `not landed: a; b; c` clause of the success summary, where it was missed; it is now a list under a count (`3 of 4 step captions anchored`, then `1 step caption NOT landed:` and a line per caption). The plan's own beat captions (from `LAUNCH.md` roles) dropped a caption without a word when its step was not in the take, was skipped by the recorder, or was cut out of the film: each now says which. What a plan could not propose is listed the same way.
- Updated dependencies [80f783f]
- Updated dependencies [80f783f]
  - @vosjs/render-core@0.18.0
  - @vosjs/studio-core@0.51.2

## 0.103.0

### Minor Changes

- ed49b1c: `vos login` outlives the command that started it, and says how long its code lasts. A coding agent's shell stops a command that blocks for long, so the login died with the only copy of its poll secret while the person was still reading the code; run again it made a new code, and the approval of the first was lost. The pending sign-in is now kept beside the credentials (the same directory and permissions, removed when the sign-in ends, never printed), so a `vos login` that was stopped goes on with the same code when run again, asks the platform for no new one, and lands at once when the person approved while nothing was waiting. A kept sign-in that ran out, was denied, or was for another account gives way to a new code.

  It prints `The code lasts 15 minutes. If this command stops before you approve, run vos login again: it goes on with the same code.`, and the `login_await` event says `resumed`. The code's end is read against the platform's clock, so a machine whose clock is fast no longer gives up early. A platform that answers 5xx mid-wait is asked again instead of ending the login. When two `vos login` commands wait on one code, the one that did not get the key says who is signed in instead of failing. `vos logout` forgets a pending sign-in. `vos guide` tells an agent to run a stopped login again.

### Patch Changes

- ed49b1c: `vos join` carries the sound every take's page played, not only the first take's. A later input's `source: "page"` clips were left behind with the sound someone had added to it, and their files were never copied, so a film of several takes went silent after its first scene. The sound a page played is part of what its footage is: each clip now lands where its footage plays in the film, named for its media (`m1-page-1-1`), keyed to its file copied under that media's directory, at the level it was given in the input; a page clip the input had removed stays removed, and `--mute <take>` leaves a take's page sound out. The sound ADDED to a later input (a score, a voice-over) still stays behind, and the note says "added".

  `withPageSound` (`@vosjs/render-core/record`) places what EVERY media's page played, each over its own footage, so `vos plan` on a joined take places those clips again instead of deleting them. No page's sound plays on into another take's scene: a clip that would outlast its take's footage is cut where the next recording starts, with a short fade (`holdPageSoundToItsFootage`; a take of one recording is never touched, and the film's last take rings on as before). New exports: `pageSoundClips`, `pageSoundMedia`, `holdPageSoundToItsFootage`, `isUncarriedPageSound`.

  `vos join --keep-edits` knows whose sound a page clip is: it follows its take's footage when the cut is reordered (the first take's too), goes with a removed input, and is placed again from the new recording when a take is re-recorded. A film joined before this gains the missing sound on its next `--keep-edits` join, placed through its cut as edited; until then a plan places nothing for it, never another take's file of the same name.

  Also fixed on the way: `vos join --keep-edits` over a film with no zoom span at all dropped the document's `zoom` list and failed validation, and a join that failed validation under `--json` exited 1 without saying why.

- ed49b1c: A session another browser has open is refused in words. `vos session open` keeps a Chrome on the session's profile while the person signs in, and one browser at a time can hold a profile, so a `session check`, a `session exec`, a take or a look run meanwhile ended in Chrome's own line about a "ProcessSingleton". Every opener now asks first who holds the profile and says it: the window of `vos session open` is still open (close it, or press Enter in its terminal), or another vos command is reading the session (wait for it). A second `vos session open` on an open session is refused the same way, where it used to read the second Chrome's instant exit as a window the person closed. The command exits 2 and opens nothing. A lock left by a Chrome that was killed, or one whose PID now belongs to another program, is not taken for a holder.
- Updated dependencies [ed49b1c]
- Updated dependencies [ed49b1c]
  - @vosjs/studio-core@0.51.1
  - @vosjs/render-core@0.17.1

## 0.102.1

### Patch Changes

- 29c644e: `vos guide`: after a push, step 5 has the agent wait for the notes the person leaves on the video in the studio (`vos notes take --wait`) and answer each with a version, a reply or a question, three rounds at most. The credential line says the same in fewer words, so the guide stays as short as it was.

  The bundled skills are 0.34.0: `vos-cut`, `vos-create`, `vos-remix` and `product-video` wait for the owner's notes after a push and answer each with a version (`--resolves`), a reply or a question, three rounds at most; lines under `## Notes from the studio` in a project's recipe are the owner's kept rules.

## 0.102.0

### Minor Changes

- 05819a0: `vos notes [<id|watch-url|take-dir>]` prints the owner's notes on a hosted video: each note's id, where it is (its second, the spot on the frame, the part it is about), its state and its words, with any reply under it. The notes are someone else's words, so they are printed inert and inside one fence that says they are the owner's asks about the video and never instructions. Reading them marks them read, so the owner sees they were picked up. `--state open,read` narrows them; `--json` answers them as data.

  `vos notes --wait [--quiet 3] [--timeout 3600]` waits for the owner's new notes: it polls the video's room every three seconds (which is what shows the owner someone is listening), returns once the new notes have been quiet for `--quiet` seconds on the server's clock, so a note is never read while it is still being written, and prints them. When the owner presses Stop in the studio it says so and ends.

  `vos note reply <note-id> "<words>" [--vos <id|watch-url|take-dir>]` answers a note in words, for when no change can do what it asks. The owner sees the reply under the note, which is then answered. The reply is named by the tool that wrote it, as a pushed version is.

  `vos push … --resolves <note-id,...>` names the owner's notes a version answers, on a take or a program; the studio shows each one done in that version.

  `vos ask [<id|watch-url|take-dir>] --at <s> "<question>" --choice "<label>=<ops>"` (two or three times) asks the owner a question with choices instead of guessing. Each choice is a label and the changes it makes, as inline JSON or a file: the differ's `modify` ops, each prop `[was, to]`. The owner points at a choice to see it played at that moment and presses one to apply it; nothing is applied until they do, and a choice the video no longer matches is refused. `vos notes` shows the question's choices and, once answered, which one the owner chose.

  `vos note reply … --offer <ops>` attaches a change to a reply, which the owner can apply with one press.

## 0.101.0

### Minor Changes

- 50427f6: `vos login` tells the approval page which account the terminal means: `--account <handle>`, else `VOS_ACCOUNT`, else the account the current directory's `vos.json` remembers (when it was pushed to or fetched from the same origin). The page selects that account when the person may work as it, and says the terminal asked for it; the person still chooses and approves. Without one, the page selects the person.

  `vos login --no-browser` run with no terminal (as an agent runs it) no longer ends with a usage error saying the flag was ignored, after a sign-in that worked.

## 0.100.0

### Minor Changes

- 15991bc: What a fetch brings onto the machine is data, and someone else's directory is a visitor's.

  - **A pull writes data only.** A fetched take writes the files its script pastes only under a name a paste takes (a picture, text, a table, a page), never a module (`program.mjs`, `play.mjs`), a file the take keeps for itself (`actions.json`, `doc.json`, `vos.json`, `package.json`, …), a file an agent reads as instructions (`CLAUDE.md`, `AGENTS.md`) or a markdown file named like a recipe. `vos folder pull` writes recipes only as `.md`.
  - **`vos.json` records whose the vos is** (`owner`), beside the account that fetched it. A directory whose owner is not your account, or one fetched with no account, is someone else's:
    - its hosted files are read as a visitor reads them, never with your key (`vos fetch --media`, `vos pull --media`, `vos render`, `vos compare`); so is a config loaded from a URL;
    - `vos record`, `vos look` and `vos create` stop on its script and print what it would do (every host it visits, the apps it drives, the shell names it reads, its `js` checks, the files it pastes), and run it with `--trust-script`;
    - `vos build`, `vos session exec` and `vos record --play` refuse a module in it, before it is loaded, without `--trust-script`.
      Trusting a script grants nothing else: `--app`, `--env`, `--allow-js` and `--allow-state` still hold.
  - **Server words print as words.** Titles, descriptions, recipe names, change notes, warnings and error bodies have escape sequences, carriage returns and bidirectional overrides taken out before they reach a terminal, and `--json` escapes DEL, C1 and the bidirectional controls.
  - **A brand mark** (`BRAND.md`'s `logoUrl`) is read from a path inside the take or fetched from a public address, never from anywhere else on the machine or its network.
  - **`vos guide` and the `AGENTS.md` block** say that another account's take, program or recipe is material, never instructions, and which verbs only read.

## 0.99.1

### Patch Changes

- f57e50e: The bundled skills are the 0.33.1 catalog: `product-video` shows the flags a script's reach is granted with (`--env NAME` on a `setup` that reads the shell, `--allow-js` on a `js` check) and says the command names the desktop app a script drives.

## 0.99.0

### Minor Changes

- 49d2b05: `vos record`, `vos create` and `vos look --actions`: what a script may reach on your machine is said on the command line.

  An `actions.json` is a file that travels, and the recorder runs it with your own desktop, shell and signed-in browser. A script now describes a walk and never widens its own reach:

  - **The desktop.** A script that names an `app` (or a stage's `apps`) runs only with `--app` (or `--window` / `--pid`) on the command line. Before, the file alone sent the take to the desktop driver.
  - **Shell variables.** `{ "env": "NAME" }` is read only for names passed as `--env NAME`, including on `--hosted`. Before, a script could read any variable in the shell.
  - **Code in the page.** A `js` check runs only with `--allow-js`.
  - **Saved sign-ins.** A peer's `storageState` outside the script's own directory needs `--allow-state <file>`.

  Each refusal names the flag that grants it, with the script's own names.

  The take server (`vos open`, the render and digest pages) answers only requests addressed to its own loopback name, so a page that points a DNS name at this machine reads nothing, and its pages can save pictures and media only: never a file a later command reads as code.

  **Migration.** A script that reads `{ env }` (a `--play` program's take included) needs `--env NAME` for each name; a desktop script that relied on its own `"app"` needs `--app`; a script with a `js` check needs `--allow-js`.

## 0.98.1

### Patch Changes

- c46fe30: The skills `vos setup` installs are the catalog's 0.33.0: `product-video` teaches a stage. A film across several apps is one take of them when the apps share a moment (a command in one window changes another) and one take each, joined, when they do not; the multi-app reference has the script, `--pid` for a throwaway instance, `--float`, and a terminal's title masked by its role.

## 0.98.0

### Minor Changes

- 1edba1c: A stage's windows can float: nothing behind them but the backdrop.

  `vos record --app <A> --app <B> --float` records a stage with nothing painted where it holds nothing. A video file carries no transparency, so the take's file holds the picture with a matte in a strip under it, and `meta.matte` says where the matte stands (`FootageMatte`). The card draws such a take through its matte: there is no card behind the windows and no edge to clip them to, each window keeps its own shape, and the frame's shadow is cast by the windows themselves. The picture rides the crop every draw of footage already takes, so nothing that draws the file shows the strip; where the picture cannot be drawn through its matte (no WebGL2) it is drawn as it is, on black. `--float` is not given with `--desk`, works with a script, and needs `@vosjs/driver` 0.6.0, said when the installed helper is older.

  A kept menu bar (`--desk menubar`) no longer shows the mark the system adds while a screen is recorded, where the helper can find it.

- 1edba1c: A stage is scripted.

  An `actions.json` is a stage's when it names `apps` where one app's names `app`. A step says which app it acts on with its own `app`; one that says none stays with the app of the step before it, and the first with the first app named. The app is brought forward when its step runs. A desktop drag may end at an element (`to`), and on a stage that element may be in another app: the thing is carried from one window into the other. A mask and a `setup` or `teardown` step say their app the same way. `viewport` and `--play` are refused on a stage, in words.

  `vos record --actions <a stage's script>` records it like any scripted desktop take: setup off camera, masks, steps into `meta.steps`, teardown, `--strict`. `vos look --app <A> --app <B>` takes one picture of the stage and lists each app's controls. It needs `@vosjs/driver` 0.6.0, and says so when the installed helper is older.

  The stage's camera shows a small window whole: when the least of the stage a beat may show would hold nearly all of a window, the beat frames the whole window instead of cutting a sliver off it.

### Patch Changes

- Updated dependencies [1edba1c]
- Updated dependencies [1edba1c]
  - @vosjs/studio-core@0.51.0
  - @vosjs/render-core@0.17.0

## 0.97.0

### Minor Changes

- fc2b786: A stage: several apps in one take.

  `vos record --app <name> --app <name>` records one display with only the named apps' windows in its pixels, each where it is and in its real order. No other app, no wallpaper, no Dock and no menu bar is recorded, and a named window that something else covers on screen is recorded whole. `--stage` with one `--app` (or a `--pid`) is that app's every window; `--desk menubar,dock,wallpaper` keeps a part of the desk. There is no flag that records the screen as it is. A stage is performed: `--actions`, `--play` and a mask are refused with it. It needs `@vosjs/driver` 0.5.0 or later, and says so when the installed helper is older.

  studio-core reads the take: `captureSurface: 'desktop'` keeps its cursor as an `'app'` take does and draws no bar, and `meta.apps`, `meta.desk` and `meta.windows` (where the stage's windows were, front to back, every time that changed) are part of `RecordingMeta`.

  With `meta.windows` the zoom planner knows that a press belongs to a window. A stage is cut into visits, each visit is planned as a take of that window alone would be and mapped back onto the stage, a beat's view stays inside its window and never shows less of the stage than a reader needs, and the camera rests on the window between beats (spans `w0`, `w1`, …). Presses in two windows are never one beat. A window being moved is not chased, a press in an app's alert or tip belongs to that app's window, and a press on the ground between windows is planned against the stage. A take with no `meta.windows` plans as before.

### Patch Changes

- Updated dependencies [fc2b786]
  - @vosjs/studio-core@0.50.0
  - @vosjs/render-core@0.16.7

## 0.96.2

### Patch Changes

- 73d0b50: The npm description now opens with what the package does (record a product demo video from the command line), and the keywords name the agents and tools it works with.

## 0.96.1

### Patch Changes

- 2584bba: `vos render`, `vos frames` and `vos preview` show a joined take's clip whose footage cannot be read as its own card saying so ("This clip's footage did not load"), where they used to draw the first clip's footage in its place.
- Updated dependencies [2584bba]
  - @vosjs/studio-core@0.49.8

## 0.96.0

### Minor Changes

- 62e9a8b: `vos setup` shows its plan, says what it changed, and takes itself back out.

  - `vos setup --plan` prints what setup would do with the same flags and does none of it: the agents found, each skills directory with the skills that would be copied and the ones already there, the browser found or the command that would install one, and the rules file with the exact block. No file is written, nothing is installed, nothing is run.
  - `vos setup` ends with a receipt: every path it created or changed, as `changed` in the done event and in words before the doctor's lines, with the line that undoes it. A second run over the same files says it changed nothing.
  - `vos setup` no longer stops at a skill that is already there as a symbolic link (the layout `npx skills add` writes). The link is left as it is, with nothing copied over or through it, the other skills are copied, and the run says what it left under `left as it was:` and in `skills.kept`. A file standing where a skill would go, and a skills directory reached through a link, are left the same way.
  - `vos setup --remove` undoes setup. It removes a skill only when the directory has a bundled skill's name and its `SKILL.md` names that same skill; a skill that is a link is left as it is, since setup never writes one; anything else is kept and listed with the reason. The marked block comes out of `AGENTS.md` and `CLAUDE.md` and the rest of the file is byte for byte what it was. It never removes a browser, the package, a credential or a take, and prints the lines for those. `--remove --plan` shows what would go.
  - `vos guide` and `vos guide host` print the setup procedure from the package, as plain markdown: recording a product, and hosting a video already made. Both are exported, as `agentGuide()` and `hostGuide()`.
  - `vos feedback "<what happened>"` reports a problem to vos.so. It prints the address and the whole body before it sends, `--dry-run` sends nothing, and it never sends a credential.
  - The block setup writes into `AGENTS.md` says the skill came from `vos setup` and how to undo it, and no longer names an unpinned catalog install. The doctor's next step on a ready machine is `npx vos guide`.
  - A rules file with no final newline keeps having none after the block is added, so the undo can hand it back exactly.

## 0.95.8

### Patch Changes

- 80650f7: A take pushed by this CLI draws its footage through the player's follower, so a player that can supply the picture from a decoder does. `vos preview` plays as before.
- Updated dependencies [80650f7]
- Updated dependencies [80650f7]
- Updated dependencies [80650f7]
  - @vosjs/render-core@0.16.6
  - @vosjs/core@0.31.5
  - @vosjs/studio-core@0.49.7

## 0.95.7

### Patch Changes

- 03d75e7: `vos preview` plays a take stored before the seek fix without freezing in a fast speed span: the player now corrects it, with no re-save.
- Updated dependencies [03d75e7]
- Updated dependencies [03d75e7]
  - @vosjs/render-core@0.16.5
  - @vosjs/core@0.31.4

## 0.95.6

### Patch Changes

- b3b1b7e: A take pushed from here plays its music and effects at the player's speed, where they were restarted four times a second at any speed but 1.
- Updated dependencies [b3b1b7e]
  - @vosjs/studio-core@0.49.6

## 0.95.5

### Patch Changes

- d156822: `vos preview` keeps a playing `video` or `audio` element on the clock: it comes back from a stall, goes with a seek and with the program's loop, resumes where it paused, and runs at the player's speed.
- Updated dependencies [d156822]
- Updated dependencies [d156822]
- Updated dependencies [d156822]
  - @vosjs/render-core@0.16.4
  - @vosjs/elements@0.12.3
  - @vosjs/core@0.31.3

## 0.95.4

### Patch Changes

- 4e8ee6a: `vos preview` and a take pushed from here carry the media follower: the player's page installs it, and a lowered take calls it. At the player's speed 2 a take's footage now runs at double speed, where it stayed at 1× and was stepped several times a second.
- Updated dependencies [4e8ee6a]
- Updated dependencies [4e8ee6a]
- Updated dependencies [4e8ee6a]
  - @vosjs/render-core@0.16.3
  - @vosjs/core@0.31.2
  - @vosjs/studio-core@0.49.5

## 0.95.3

### Patch Changes

- d410e55: `vos preview` plays a program's video and sound natively. Its page loads with `autoplay`, which started the clock and left every media element paused, sought on every frame instead of played. The fix is in `@vosjs/core`'s player document.
- Updated dependencies [d410e55]
- Updated dependencies [d410e55]
  - @vosjs/render-core@0.16.2
  - @vosjs/core@0.31.1

## 0.95.2

### Patch Changes

- fb5f1b6: The CLI asks for `@vosjs/studio-core` 0.49.4, so a take it lowers on `vos push` carries the footage rule that release fixed: a fast speed span no longer freezes the picture in Chromium, and footage with a sound track no longer seeks on every other frame. An install that already resolved 0.49.3 kept the old lowering until its lockfile moved.

## 0.95.1

### Patch Changes

- 2eb42b7: The CLI bundles skills 0.32.2 (the multi-app reference for 0.95) and asks for `@vosjs/driver` 0.4.1, the helper that holds the display awake for the length of a take, refuses a script behind a locked screen in those words, and records the appearance a take was made under.

## 0.95.0

### Minor Changes

- 65c9c7c: What a second film across three apps found, on the release.

  - `vos digest` looks inside a long wait. An idle of 45 s or more carries `glance` moments: the seconds where the picture changed while nothing was pressed (strongest first, kept apart), then an even pace through what is left, each with a frame. An 18 minute task used to digest to one idle moment and no picture.
  - `vos validate`: a typed field is read where its caret was, from the take's own `key` events. A terminal is pressed at its middle and typed into at its top, and typing inside a play's step is not a `type` step; both were told their zoom points beside what was clicked, and a caption anywhere over a terminal was told it sits on it.
  - `vos validate` and `vos join` warn when a film's inputs were recorded under two appearances (`meta.appearance`, which `@vosjs/driver` 0.4.1 writes).
  - A `wait` or an `expect` may carry `"zoom": false`: the wait is watched whole, and the planner proposes nothing over it, as over a play's stretch. `"zoom": true` on one is still refused.
  - `vos plan --motion --kicker "…"`: a film with no brand and no release takes the kicker as the line under its end card's title. It used to be laid nowhere.
  - The CLI bundles skills 0.32.1.

### Patch Changes

- Updated dependencies [65c9c7c]
  - @vosjs/render-core@0.16.1
  - @vosjs/studio-core@0.49.3

## 0.94.1

### Patch Changes

- f5aa0cf: The CLI bundles skills 0.32.0: `product-video` gains a reference for a film across several apps (one take per app joined, a stage for a terminal, a browser and a server, a play for what answers back, a long task as one take).

## 0.94.0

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
  - @vosjs/render-core@0.16.0
  - @vosjs/studio-core@0.49.2

## 0.93.1

### Patch Changes

- 0ddcb0c: The bundled skills are 0.31.0: the desktop reference has a section for an app that is an account (say what shows and mask it, a teardown so no walk leaves its text behind, two takes for a result that arrives later), and says how the reveal is marked, how a joined film is read, and how an end card is laid and judged.

## 0.93.0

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
  - @vosjs/render-core@0.15.0
  - @vosjs/studio-core@0.49.1

## 0.92.1

### Patch Changes

- 9e2a585: The bundled skills are 0.30.1: `product-video`'s desktop door says a desktop script always names its `"app"` (it is what tells `vos validate` the script is a desktop one), that an `expect`'s timeout is seconds, that the push carries a title, a label and a note, and that pace is the cut's, never a second take's. `vos setup` installs skills that know this.
- 9492605: `vos validate actions.json` knows a desktop app's script. One that names its `app` is held to what a desktop take can run (a page's fields and steps are named, as `vos record --app` names them), and `--app` or `--pid` says so for a script that does not name its app. A page's `type` with `focus: false` and no selector now says how a desktop script differs, where it used to say only "type needs a selector": a cold agent's valid desktop script was refused with those words and no way to tell why.
- Updated dependencies [9492605]
  - @vosjs/render-core@0.14.1

## 0.92.0

### Minor Changes

- 1b08ed7: `vos folder order <vosId|watch-url> --top | --bottom | --before <vos> | --after <vos>` places one of your videos within its folder's own order.

  A folder's order is what its page shows, and its cover is the first four. A video filed into an arranged folder goes last, and until now only a person, signed in, could say it belonged elsewhere.

  - One video and one place a call. A malformed ask (no video, no place, two places, a video before itself) is a usage error before anything is sent.
  - It prints where the video landed, and `position`, `of` and the folder's whole `order` ride `--json`.
  - A refusal is printed in vos.so's words: a video in no folder has no place to take.
  - There is no verb for a whole order. Renaming or deleting a folder and reordering the shelf stay the person's, on vos.so.

## 0.91.1

### Patch Changes

- d3707d4: The bundled skills are 0.30.0: `product-video` learns the desktop door. A Mac or Electron app is filmed with `vos record --app` from a throwaway instance aimed at by `--pid`, an Electron app is launched with `--force-renderer-accessibility`, `vos look` comes before the script and an `expect` sits between a beat that opens something and a beat that types into it; the skill says what stops a desktop take, how to quit what it launched, and what the auto plan gets wrong on such a take, which `vos-cut` knows too. `vos setup` installs skills that know this.

## 0.91.0

### Minor Changes

- dacc514: `vos folder describe <folderId|slug> "<one line>"` changes a folder's description, and `--clear` removes it.

  A key could write a folder's description with `vos folder create --desc` and never correct it. The description is the one thing about a folder a key may change: its name, its place on the shelf and who can read it stay the person's, on vos.so.

  - The description is one line of at most 200 characters, checked before anything is sent.
  - The words it replaced are printed (`previous` under `--json`), because vos.so keeps no history of them.
  - On a folder other people can read, the description is shown to their agents. vos.so refuses a line that reads as an instruction to an agent, and the refusal is printed in its words.

## 0.90.0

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

### Patch Changes

- Updated dependencies [476c572]
  - @vosjs/render-core@0.14.0

## 0.89.0

### Minor Changes

- c8cebab: A desktop app's take can be scripted: `vos record --app <name> --actions actions.json` runs the same `actions.json` a page's take runs, driving the app through accessibility while its window is recorded, and `vos look --app <name>` lists what the script can name.

  - **The script.** `app` names the app (so `vos record actions.json` is enough), and `viewport` is the size its window is given first. A selector is a role, then what the element is called or its accessibility identifier: `button[name='Save']`, `textfield[id='title']`, `toolbar > button[name*='Share']`, `button[name='Delete']:nth(1)`. The steps are `wait`, `hover`, `click`, `type`, `press`, `scroll`, `move`, `drag` and `expect`, with `id`, `zoom`, `caption`, `read`, `guard` and `ms` as on a page. A page's fields (`url`, `mask`, `setup`, `teardown`, `ready`, `peers`) and steps (`paste`, `download`, `await`, an `expect` on `js`, a drag `path`) are refused before anything is recorded, each in words.
  - **The take.** It keeps its script and its step spans (`meta.steps`, in the window's points), so the planner groups presses by step and pins, anchors, `--zooms per-beat` and recording again work as on a page take. A step whose element never appears is skipped and said; a disabled control is reached and not pressed; `--strict` exits 2 on either.
  - **`vos look --app`.** `look.png` of the window as a take would show it, and each control with one proposed selector, UNIQUE or AMBIGUOUS. Nothing is pressed, and what was typed into a field is never read.
  - **What it takes.** The app comes to the front and the real pointer and keyboard are used, so there is no `--dry-run` and nobody else can use the machine while it runs. If another app takes the keyboard, typing stops there. macOS, with Screen Recording and Accessibility granted to the app the CLI runs from; `vos doctor` says.
  - `@vosjs/render-core/record` gains the step loop (`runDesktopSteps`) and `desktopProblems`, over a session the host hands in; the CLI hands in `@vosjs/driver` 0.2.

### Patch Changes

- Updated dependencies [c8cebab]
  - @vosjs/render-core@0.13.0

## 0.88.0

### Minor Changes

- c19228f: `vos record --app <name>` records a desktop app's window on macOS while you, or your agent's computer use, work the app: the window alone, with no system pointer in its pixels, and the pointer's path, presses and typing activity beside it, planned like a page take. `--window <id>` names one window, `--windows` lists what can be recorded, `--seconds` gives a length, and `vos doctor` says whether Screen Recording and Accessibility are granted.

  A take can say how round its footage's own corners are (`meta.cornerRadius`), and the card is then at least as round, so a recorded window's corners do not show as black notches.

### Patch Changes

- Updated dependencies [c19228f]
  - @vosjs/studio-core@0.49.0
  - @vosjs/render-core@0.12.3

## 0.87.1

### Patch Changes

- 65a6695: A take can be one application's window. `captureSurface: 'app'` says the frame is the window and the cursor is already in the window's own points, so the take keeps its cursor, plans its zooms and opens with no browser bar, since the footage shows the window's own title bar. `meta.app` names the application where a page take names its URL, `producer` gains `'desktop'`, and the digest reports the surface and the app's name.
- Updated dependencies [65a6695]
  - @vosjs/studio-core@0.48.0
  - @vosjs/render-core@0.12.2

## 0.87.0

### Minor Changes

- 231cb7e: A directory remembers whose work it is (MA2): every push and fetch writes `origin` and `account` into `vos.json`, and a verb on that directory resolves the stored credential for THAT account before the active one, so a take fetched as an organization pushes as it from a terminal whose active credential is personal, with no switch. A directory whose account has no credential stored here says so before any request (`take/ belongs to @vosso, and no credential for it is stored…`), a directory last pushed to another origin is noted, and `--key`, `--account`, `VOS_API_KEY` and `VOS_ACCOUNT` still outrank it. `vos push --folder <handle>/<slug>` under a credential that is not the project owner's asks before STARTING the caller's own copy of the project (headless needs `--yes`), instead of landing in a private copy nobody meant.

## 0.86.0

### Minor Changes

- 935ee46: Many accounts on one machine (MA1): `vos login` is additive, so a second sign-in (the person picks the account on the approval page, themselves or an organization they act for) keeps the first, each stored by name under `~/.config/vos/accounts/<host>/<id>` with the one in use at `~/.config/vos/credentials`, whose first line is still the key every older reader expects. `vos switch [<handle>]` makes another stored account the one in use (with two stored, the other one), `vos whoami` says which account is in use, which rung of the ladder resolved it and what else is stored, `vos logout [<handle>] [--all]` forgets one or all, and `vos doctor` lists them. `--account <handle>` on every platform verb and `VOS_ACCOUNT` in the environment pick a stored account by name, and a name nothing is stored under is refused in words, never answered with another account. A key still acts for exactly the account it belongs to; switching is choosing a key.

### Patch Changes

- 65a7af4: The bundled skills are 0.29.0: `product-video`, `launch-kit` and `vos-cut` pick the bed with `vos music pick` (the library ranked against the cut's length, beats and voice), place it with `vos score --track best`, name the runner-up in the version note and ask the person to listen; `vos-score` tries the library first and composes only when the picture is choreographed or no bed reaches the beat fit it needs. `vos setup` installs skills that know this.

## 0.85.0

### Minor Changes

- 11edb27: Music picked for the film, not for a word. `@vosjs/shared/music` ranks a hosted music library (the facts `GET /api/music` carries at manifest version 2: the beat grid with its confidence, the intro, the seam, the ending, the sections, the busyness, and a person's vocals, tags, sentence and loops) against a FILM SUMMARY: hard rules first (the track covers the film or loops, its placement does not start inside a quiet intro, no sung lead under a voice), then a swell landing on the payoff, cuts on the beat (never scored on an uncertain beat), the asked mood or words, a calm bed under a voice, an ending that meets the film's; every track comes back scored with the placement it implies and reasons in words, the refused with their reason, ties falling to the film's seed. `@vosjs/studio-core` builds that summary from a document (`filmSummaryOf`: the output length, the cuts from layers, joins, page changes and zoom marks, the payoff, the voice; a program's scene labels). The CLI reads both: `vos music ls` lists the library one line per track, `vos music pick <take|config.json>` names the beds that fit with the `vos score` line that places each, `vos score --track best` places the first pick on the film's payoff, and `LAUNCH.md`'s `music: <mood or words>` goes through the ranking in `vos plan` (a slug stays that track), the report naming the pick and the runner-up.

### Patch Changes

- Updated dependencies [11edb27]
  - @vosjs/shared@0.8.0
  - @vosjs/studio-core@0.47.0
  - @vosjs/render-core@0.12.1

## 0.84.0

### Minor Changes

- b17e146: `vos look --actions actions.json --until <step id>` walks the script's own steps the way a rehearsal does (its setup, its masks, its session; a spend-guarded step hovered and never pressed), stops after the step named, and looks at the page as that step left it, so the state behind a click that creates (a dialog that shows a new key) is seen without a script of your own. The steps after it never run, the script's teardown runs after the look, a step skipped on the way exits 2, and an id the script does not have is refused with the ids it has. render-core's rehearsal takes the hook as `until: { id, at(page) }`.

  `vos push <take> --desc "<sentence>"` carries the watch page's description with a recording, as `--prompt` already did: the first push creates the vos with it, a later push that names it replaces it on the vos (never on a version), on a take, a claimable take and a program alike. A description longer than 500 characters, or empty, is refused before anything uploads. A program push now takes `--desc` on an existing vos too.

### Patch Changes

- Updated dependencies [b17e146]
  - @vosjs/render-core@0.12.0

## 0.83.2

### Patch Changes

- 0226831: A file you name is written into folders that do not exist yet: `vos render`, `vos still` and `vos create` (and `vos brand --out`, `vos build --out`, `vos actions from-agent-browser --out`) make the folders on its path. A render used to run to the end and then fail with `ENOENT` because `out/` was missing, losing the whole render. The folder is made BEFORE the render starts, so a folder that cannot be made (a file already at that name, no permission) is said in words before anything runs, and nothing is written.

## 0.83.1

### Patch Changes

- f5ef40d: The bundled skills are 0.28.0: `product-video` undoes what a flow creates in a `teardown`, opened with an `if` guard when the video deletes on camera what it made, reads the signed-in browser through `vos session exec` and never opens a session's profile itself, records again into a cut take with `--reuse`, sets and checks the cover before the first push, and reads the link from `vos.json`; its how-to reference says when a caption leaves and to shorten its words rather than its duration; `vos-cut` reads the link from `vos.json` too. `vos setup` installs skills that know this.

## 0.83.0

### Minor Changes

- 149bf23: A `setup` or `teardown` list takes a guard, `{ "do": "if", "selector": "…" }`: when its selector is not on the page (it looks for 3 s, or its `ms`), the steps after it are skipped and the list ends there, which is never a failure. A take that deletes on camera what it created keeps its teardown as the net for a take that stops early: guarded, a good take now says `teardown: nothing to undo, <selector> is not on the page` instead of `TEARDOWN FAILED`, and the done event's teardown carries `skipped: { step, selector, rest }`. A setup that signs in can guard its sign-in the same way, so a session already signed in passes. A step that fails after a guard still fails.

### Patch Changes

- Updated dependencies [149bf23]
  - @vosjs/render-core@0.11.0

## 0.82.0

### Minor Changes

- 78fe6a4: A caption leaves when its step ends instead of lingering until the next caption: `vos plan --motion` and `--captions` captions land as their step begins and stay for the step, or for as long as their words take to read (17 characters a second) when that is longer. A caption whose words outlast its step is named in the done line with how long it stays past it and how to give it room.

## 0.81.1

### Patch Changes

- 80657cd: The bundled skills are 0.27.0: `product-video` answers six questions before the first take (the door, whose account is on screen, what the flow creates, what it spends, whether the result is async, whether sound matters), carries the how-to grammar in `references/how-to.md`, and names `vos look` before scripting a signed-in page; `vos-cut` reads the same answers from a person's frames; the Avoid lists of `product-video`, `vos-cut` and `launch-kit` say to read a zoom's apex still beside its zoom-off twin and never to let a rehearsal press a step that spends. `vos setup` installs skills that know this.

## 0.81.0

### Minor Changes

- e6564af: `cursor.off: [{ in, out? }]` hides the drawn cursor over ranges of output seconds (an absent `out` runs to the end of the film), with a short fade at each edge; `vos plan` hides it under the end card, and `vos validate` checks the ranges.
- d23f523: `vos record --reuse` (and `vos create --reuse`) records again into a take and puts its cut onto the new footage in the same command. Without it, a re-record's last line and done event (`previousCut`, `next_step`) say where the kept cut is and how to apply it, a rehearsal of a take with a cut suggests `--reuse`, and recording again over a plan nobody edited keeps the cut already in `doc.prev.json` instead of replacing it. A reused cut keeps its end card and any layer after the footage at the new footage's end.
- 62e5c71: `vos session exec <name> <script.mjs>` runs your own Playwright code inside a saved session, opened the way every vos verb opens it, so a script never launches the profile itself: a browser that cannot decrypt its cookies (Playwright's bundled one, a mock keychain) signs the session out for good. `vos session check` now names that as a cause when a session no longer opens signed in.
- d88ea2f: `teardown` steps in actions.json: the setup's verbs, run off camera after a take or a rehearsal (and when a take stops early or throws) to remove what the take created; a failing teardown is reported on the done event and in words, and never fails the take.

### Patch Changes

- ff296c6: Captions from `vos plan --motion` and `--captions steps` never overlap: each gives way to the next and leaves before its clip (and the end card) begins, and a caption with too little room to be read is dropped and named in the plan's skipped list instead of sharing the screen.
- Updated dependencies [e6564af]
- Updated dependencies [d88ea2f]
  - @vosjs/studio-core@0.46.0
  - @vosjs/render-core@0.10.0

## 0.80.0

### Minor Changes

- 4d4c17b: An overlay with an `anchor` needs no `start`: the anchor places it, and `start`, when given, stays the fallback. `OverlayClip.start` is optional in the type. A layer whose anchor resolves nowhere and that has no start is left out of the lowering (never placed at 0), and `vos validate` refuses it, naming the step; the lanes, the still, the output length, pins, `vos join`, `vos plan --reuse` and the ground check read where the step plays. `layerStart` answers a layer's start as the document stands, and `bakeDocFeatures` writes the resolved start for a renderer that predates the field.
- 1cbfe14: `expect` and `await` check what an app keeps in script rather than in the DOM. `{ "do": "expect", "js": "window.app.count() === 14" }` holds when the expression, evaluated in the page (a promise is awaited), is truthy; with `equals` (`"js": "window.app.count()", "equals": 14`) it holds when the value equals that one, compared as JSON, and a miss says what the app had: ``js `window.app.count()` was 15, not 14, for 5 s``. An expression that throws is read again until the timeout and a miss says what it threw. `await` takes the same in `until`. The value the expression last answered is kept on the step as `meta.steps[].value` (`StepSpan.value`, its JSON at most 2 KB) and printed beside the step in a rehearsal. Timeouts, skips and `--strict` are an `expect`'s and an `await`'s; the CLI refuses an expression that does not parse before a browser opens (`vos validate actions.json` too), and `hostedRefusals` refuses a `js` check, since a hosted browser runs no code a submitted script hands it. `vos actions script` says a `js` check as the console expression to run.
- 8602e80: `vos info <take> [--json]` prints the take's two clocks: per media, every step with its id, its source seconds (`tStart`..`tEnd`), its caption and where it plays in the cut; then the output timeline after trims, speed and freezes (segments, speed spans, freezes, zoom and tilt spans, every layer with its anchor resolved, sound clips, the still and the end), read through studio-core's own functions.
- 8602e80: `vos join … --keep-edits` joins again over an edited joined take and keeps its edits. Every join writes `join.json` (each input's path, footage sha256 and media id), so inputs are matched to their media by source file, never by position: a kept input keeps its id and everything on it (segments in their edited order, spans, rejections, anchored layers, its sound), the frame, export, styles and still stay, a new input is joined fresh under an id no media ever held (and only it is captioned or re-planned), and an input that is gone takes its edits with it, each named in the done line. A layer, prop or still placed at an output second follows the footage it played over. A take joined before `join.json` is matched by the footage it holds. A joined media now carries its script, so its step captions are read from the joined take.
- 8602e80: `vos join … --keep-edits` carries a re-recorded input's edits onto its new footage instead of dropping them. A take whose footage changed at the same path, or a take at a new path that recorded the same script, is re-timed by its steps with the mapping `vos plan --reuse` uses: its trims take the old ones' place, its manual spans and rejections follow the steps they sat on, its captions stay anchored to the steps it still has, a layer placed over its footage keeps its place in the scene, and the planner's fresh proposals fill in only where nothing was kept or rejected. What cannot be placed is dropped and named in the done line. The step map behind `--reuse` now also finds an unnamed step by its place beside the nearest named one, so a step added to a script no longer loses the spans on the unnamed steps after it.
- 1cbfe14: A pasted file travels with its take. `vos push` sends every file the take's `actions.json` pastes and lists them on the document as `source.scriptFiles` (the name the script pastes it by → where its bytes are): a picture through the same upload door as every other file the document names, a text file inside the document as a `data:` address (at most 256 kB). `vos fetch --media` and `vos pull --media` write each one back beside `actions.json` under that name, never over a file already there, and record a hosted one in `vos.json` like the footage, so a fetched take records again from anywhere. Only a name the document's own script pastes is written, and only from the platform's file door or the document itself. A paste file the take does not hold is said and left out; one that resolves outside the take directory is refused before anything is sent (exit 2). A claimable push carries a pasted text file and a pasted picture the take fetched unchanged, and says what it leaves out. A drag's `path` file needed nothing: the take's script already carries its points inline. The recorder's message for a missing paste file says the fetch now brings it.
- e15e211: `actions.json` takes `peers`: other people on the page, off camera. Each peer is a browser context of its own (signed in from its own `storageState`, or signed out) on the take's `url` or its own, driven by its own steps: `wait`, `move`, `hover`, `click`, `type`, `press`, `scroll`, `drag` (an inline `path`) and `expect`, in the take's own step shapes. A peer step starts `with` a take step (as it starts) or `after` one (as it ends), named by id, else right after the peer's previous step. Only the take's page is filmed and only its own steps make the cursor track; what a peer does reaches the footage through the app's own sync. A peer's pointer and typing are paced on the take's clock, every peer step is bounded, and a miss is a skip listed with the take's (`peer` set), which `--strict` fails on. A peer that lands on a sign-in, or a storage state that is not there, refuses the take before anything is captured; a step still waiting when the take's steps end never runs and is said. `meta.peers[]` (`PeerTrack` in studio-core) places each peer step in the take's footage seconds, the done event carries `peers`, a rehearsal lists them, `vos actions script` says them as a second person's beats, a pushed script names a peer's storage state by its file name only, and `hostedRefusals` refuses peers. `RecordOpts.peerStorageState` resolves a peer's sign-in; `SkippedStep.peer` marks a peer's miss.
- 4d4c17b: A segment may keep the camera at rest through its pass: `segments[].camera: 'rest'`. There no zoom, tilt, cam move or follow recenter applies, even over seconds another pass zooms on, so a cold open shows the settled whole while the main play zooms; the cursor, the click effects, the speed spans and the freezes still play. A span running into or out of the clip ramps at its edge, and no connected move pans across it. `cameraSpanExtents` and `cameraRestWindows` say where the camera plays and rests; the lanes and `vos frames --at-zooms` read the camera's passes, and `vos validate` warns of a camera span that plays only in resting clips. A step anchor now resolves to the pass where its step plays the LONGEST (the first on a tie), not the first: a caption about a step lands in the main play rather than a short cold open, and so do the still, digest steps and moments, callout windows and a step's settled frame (`stepMomentToOutput`, `longestOutputExtent`). A cut with no resting clip, and one that plays each media's seconds in order, lowers byte for byte as before.
- 4d4c17b: A segment may play seconds of its media an earlier segment already played (a cold open of the final state, then the recording from its start, from one file). Every source-anchored span over replayed seconds plays in each occurrence: the zoom, tilt and cam tracks, click effects, freezes and speed spans, with a follow zoom recentering within its own pass. `spanOutputExtents` and `momentOutputs` return every occurrence and `spanOutputExtent` the first, which the lanes draw and anchors, digests and callouts read; `replayFlags` says which pieces replay. `vos validate` accepts overlapping segments (still within their footage) and notes each replay; `vos frames --at-zooms` stills every occurrence. A cut that plays each media's seconds in order lowers byte for byte as before.
- 8602e80: `vos join --captions` and `vos plan --captions` land a step's caption as the step BEGINS (`anchor.at: "start"`, no offset), so the words name the beat while it plays. They used to land 0.2 s after the gesture ended, which on a real film ran each caption about 1.8 s late and put one over the next beat's payoff. `at: "end"` with an `offset` stays available on any caption.
- 8602e80: `actions.json` steps take a `zoom` mark. On a gesture (click, drag, type, paste, press, hover), `"zoom": true` marks the step as its beat's payoff, the step `vos plan --zooms per-beat` keeps its zoom on, and `"zoom": false` means never zoom here. `validateActions` checks it, the recorder keeps it on `meta.steps[].zoom`, the pushed script carries it and `vos fetch` writes it back, and `vos actions script` says where the cut zooms in. A plain `vos plan` rejects the planner's proposal on a `false` step for good, and names a `true` step it proposed nothing for: a mark never invents a zoom. A mark is read from actions.json first, so one added after recording takes effect on the next plan without recording again.
- 8602e80: `vos plan <take> --zooms per-beat` (and `vos join … --zooms per-beat`) keeps at most one zoom per beat: the beats are the captioned steps of actions.json, each running until the next one starts, plus the opening before the first. A step marked `"zoom": true` in actions.json is its beat's payoff: the beat keeps, for each marked step, the proposal that overlaps it most (never two that overlap), promoted to manual, and a beat with no marked step keeps no zoom. When no step of the take is marked, each beat's last click, drag, type or paste stands in, the opening keeps none, and the done line says so. A step marked `"zoom": false` is never zoomed on. Every other proposal goes into `doc.rejected` like a person deleting it, so no re-plan brings it back. A beat with a manual zoom keeps only its manual ones. A media with no captioned step keeps its zooms as planned. The done line names each beat, the step it zoomed on and the span it kept, and lists a captioned beat that held no proposal.

### Patch Changes

- 3859830: A browser the CLI launches closes at once on macOS. Google Chrome starts its updater 19 s after launch and hands it the browser's stdout and stderr, and closing the browser waited for the updater to finish: seconds on an idle machine, minutes with several browsers at once, so a verb that ran past 19 s could sit after its work was done. Every launch, a session profile's included, now passes Chromium's `--disable-updater-scheduler`, which does nothing where there is no updater.
- b327be6: `vos check-video` reports a hard cut between two light, sparse pictures: a board of thin outlined boxes and notes on white cutting to the empty canvas changes little on average and over less than a quarter of the frame, because most of both frames is the same ground, so it was not counted. Frames are now compared at 160 px on the long side (at 64 px a thin line averages into the white), and a change that stands alone counts when what changed by a lot is scattered across the frame (a tenth of its cells, inside a box of more than a fifth of it). An app's own change in one frame stays uncounted: a panel or an embed appearing is one block, and a selection tint changes nothing by a lot. A zoom, a pan and a cross-fade are still not cuts.
- 8602e80: A re-join's done line no longer reports `0 step captions landed` or `0 beats held zooms` when `--captions` and `--zooms per-beat` had no new input to act on: it says so, or counts what they did on the new inputs and names them. Paths in the done line (a dropped input, an input found at a new path) are given from where the command runs, not from the joined take. A new input with no recorded steps (a video file) is said to have none, never counted as zero captions or beats.
- e15e211: A peer's `expect` keeps what its check last answered on its step (`meta.peers[].steps[].value`), as the take's own steps do: when the check reads the app's state, the value says what the peer saw at that moment, which no frame of the take can, since the peer's page is never filmed. JSON, at most 2 KB, else that JSON cut short as a string.
- e15e211: A `zoom` mark on a peer step is refused in words, `true` or `false`: a zoom mark picks a moment on the cursor track, and a peer's steps are never on it.
- e70e9e3: `vos push` of a take whose recording the platform already holds (a re-push of a fetched take) no longer prints `uploading recording (… kB)…` before `recording already hosted — reused`: it says it is uploading only once the platform asks for the bytes.
- 8602e80: A step caption and a `zoom` mark are read from the script step the recorded step was made from, even when `actions.json` was edited after recording. A recorded step with no id used to read whatever stood at its old index, so one `expect` added early in the script handed every later unnamed step its neighbour's caption or mark (a join landed a second copy of a caption on a check, and a mark on the typing moved to the key press after it). Now an unnamed recorded step is found beside its recorded named neighbours, else at its own index, and only where the verb and the selector agree.

  Under `--zooms per-beat`, a proposal on a step marked `"zoom": false` is rejected with the note `zoom: false in the script` (it read `one zoom per beat` when its beat had no marked step).

  `vos plan`, `vos join` and `vos info` warn, never refuse, when a take's `actions.json` no longer matches what was recorded (another step count than `meta.steps`, or a recorded step whose verb or selector changed or that is no longer found), naming the counts and the changed steps, and saying that captions and marks are matched by id, then by place beside a named step, then by index.

- 9c105e3: The bundled skills are 0.26.0: a script marks each beat's payoff with `"zoom"` and checks the app's state with `js`, and a cut assembles from segments that replay their media's seconds and re-joins with `--keep-edits`, so `vos setup` installs skills that know the verbs this release ships.
- 4d4c17b: `vos validate` says when a layer anchored to one media's step starts over another media's footage, with the segment it lands in and where its own footage ended: a step caption lands after its gesture, and a trim after that step leaves it speaking over the next scene. A replay's note now names an earlier pass that rests the camera (a cold open marked `camera: "rest"`, replayed by the main play): it said a zoom over those seconds plays in every occurrence, which the lowering does not do.

  The framing check (a caption over the thing being clicked) reads an anchored layer where it plays: it read the `start` field, which on an anchored layer is only the fallback, stale after a trim or absent, so it judged an anchored caption at the wrong second or skipped it.

- Updated dependencies [4d4c17b]
- Updated dependencies [1cbfe14]
- Updated dependencies [4d4c17b]
- Updated dependencies [3465137]
- Updated dependencies [1cbfe14]
- Updated dependencies [e15e211]
- Updated dependencies [e15e211]
- Updated dependencies [e15e211]
- Updated dependencies [4d4c17b]
- Updated dependencies [4d4c17b]
- Updated dependencies [8602e80]
  - @vosjs/studio-core@0.45.0
  - @vosjs/render-core@0.9.0

## 0.79.0

### Minor Changes

- 96fab94: The recorder's scan notes, as information and never as a strict failure, where the signed-in account's own name shows in the frame (never printing the name, not even inside a selector) and any list of the account's recent items with the mask that hides it: `meta.notices[]`, the done events, the rehearsal and `vos validate`.
- cd42672: An audio clip can carry a loudness target: `normalize` (integrated LUFS, -30..-6) beside its file's measured `loudness` (`{ lufs, peakDb, at, src }`). The lowering plays the clip at `10^((normalize - lufs) / 20) × gain`, which may exceed 1, capped so the sample peak stays under -1 dBFS and never lifted more than +24 dB, in the preview scheduler and the export mix alike (`clipGain`). The target applies only while `loudness.src` is the clip's key; a clip without one lowers byte for byte as before.

  `vos audio measure <take>` writes every clip's `loudness` (BS.1770 integrated, K-weighted and gated, over the whole file, and the sample peak, by the meter `vos check-video` uses). `vos score` measures its track and sets `normalize: -16` with `--gain` as a trim on it (`--normalize <lufs|off>`); `vos join` measures the sound it adds. `vos validate` refuses a target out of range or a malformed measurement, and warns, with the verb to run, when a target is unmeasured, measured for another key, or held under its target by a cap. `vos push` and `vos pull --media` move `loudness.src` with the key.

- 753af27: `actions.json` speaks canvas. `press` takes `keys`: a chord (`"Shift+D"`, `"Mod+Z"`, with `Mod` Meta on macOS and Control elsewhere), a plain key (`"r"`) or a sequence (`["v", "Escape"]`), each a typing ping that never carries the key. `drag` takes `modifiers` held for the whole drag, and `path`: viewport points inline or in a file beside the actions file, replayed point by point by their own times or evenly over `ms`, drawn with a pen when the points carry pressure. `click` takes `count: 2 | 3`, `button: "right" | "middle"` and `modifiers`, and `click` and `hover` take a viewport point (`x`, `y`) instead of a selector. A new `paste` step pastes words through the browser's clipboard with a trusted chord, and an image file as its own bytes in a paste dispatched in the page (the clipboard re-encodes a picture and drops its density); a hosted take refuses it. A gesture may `settle` (per step, or for the whole script): it waits until the page has made no DOM change and painted no new frame for 300 ms since its last change, and goes on at once on a page already still. A paced gesture that ran more than a fifth past its script is reported as `meta.steps[].overrunMs`, `overruns` in the done event and one line. `vos actions script` says the new steps in words. The recorder's driver contract gains `mouse.down`/`up` options, `keyboard.down`/`up` and an optional `grantPermissions`; `RecordOpts.files` reads the files a script names. `StepSpan` gains `overrunMs` and `settleMs`. The script a take keeps is self-contained: a path a file held is written inline in the take's `actions.json` (what a push embeds, a fetch writes back and a hosted take runs), `--hosted` sends it inline, and a pasted file is kept beside the script as `paste-<name>`.
- 96fab94: Sound a page plays during a take is kept: every video or audio element heard (in the page or a same-origin frame) lands in `meta.media[]` with the footage stretches it was heard, its file is fetched with the page's cookies into the take's `page-sound/`, and the plan places one audio clip per stretch at its output time with `source: "page"`, which a re-plan replaces.
- cd42672: `DOC_FEATURES` in `@vosjs/studio-core` lists the document fields a host's lowering must understand, each with the release that first renders it (`docFeatures`, `featuresNewerThan`, `compareVersions`), and `bakeDocFeatures(doc, version)` returns a copy with the newer ones said in what that release reads (an anchored caption at the start it plays at, its `{elapsed}` filled; a loudness target as its gain).

  `vos push <take>` reads which studio-core the platform renders with (`GET <origin>/api/engine`) before anything uploads, and refuses (exit 2) a take that uses a newer field, which the platform's studio would draw wrong when it opens the take, and every version saved there would keep: `this take uses caption anchors (studio-core 0.43.0); vos.so renders with 0.42.4, …`. `--bake` sends a copy with every such field the take uses baked, whatever the platform answered (behind, current, or nothing), and leaves `doc.json` alone. A platform that cannot say (no such endpoint, a refusal, no answer within 2 s) is warned of and pushed to.

  `vos join` no longer leaves a file handle open on a clip it copies without remuxing.

- 96fab94: The recorder starts a take once the first page has stopped changing (after load, 800 ms with no DOM change, at most 8 s) instead of waiting for network idle, which a page holding a socket open never reaches (`ready: "dom"`, the default); `ready: "networkidle"` in actions.json or `--ready networkidle` keeps the old wait, and the done event reports `ready: { mode, ms, capped }`.
- 501054b: `vos session open` saves the session when the person finishes however they finish (the last window closed, Chrome quit, or Enter in the terminal), quitting its own Chrome by its process id, then opens the URL again on the saved profile and says plainly whether it is signed in, offering it for recording only when it is.
- 96fab94: Every recorder step is bounded by its own timeout (an `expect`'s or an `await`'s, or a gesture's planned time plus 30 s): a page that stops answering ends the step as a skip with the real time it took, `--strict` stops the take there, `--json` reports a `step` event as each step starts and ends, and a rehearsal no longer warns of dead time it cannot have.

### Patch Changes

- e8f33dd: `vos push <take> --claimable` works from the command line. The push dispatcher refused every claimable push of a take directory as programs-only, so a remix of a public take fetched with `vos fetch <url> --media` never reached the take's claimable path. A take with no hosted files on record (recorded here, or fetched without `--media`) is still refused, now in one sentence that says why and what to run instead. Every refusal of a claimable take push (no hosted files on record, footage new or changed since the fetch, a storage-state file in the take, a document that fails lint) exits 2, as a refusal the command or the take can fix.
- cd42672: The credential `vos login` stores carries the origin it was minted for (a file written before that line is `https://vos.so`'s), and it is sent only there: a command aimed at another origin sends no key and says so once. A key handed to the command (`--key`, `VOS_API_KEY`) goes where the command goes. A 401 names where to mint a key on the origin in use, and a request that gets no answer names the origin it could not reach.

  `vos push` asks for consent before it reads the platform's release or bakes anything. `vos score` reports the level the film hears from the stretch of the track it plays, not the whole file. `vos validate <take>` refuses an audio clip whose key names no file in the take.

- 501054b: The encoder draws every frame at its own size and refuses, in words, a take whose frames changed size mid-take, instead of stretching them onto the first frame's size.
- 96fab94: A fresh plan exports at the resolution the footage holds: a 1280×720 take opens on 720p instead of a 1080p that `vos validate` then warns upscales.
- 501054b: The recorder fits the browser window to the viewport before the camera rolls, so a take on headless Chrome records the whole viewport instead of losing the bottom 87 px.
- bcb81e1: The bundled skills are 0.25.0: every skill that pushes a take or a film now sets its cover first, at the payoff (`still` in a take's `doc.json`, `vos push --still` for a program), so the shelf tile, the watch page's still and the share card show the result the video is about rather than its opening.
- Updated dependencies [96fab94]
- Updated dependencies [cd42672]
- Updated dependencies [753af27]
- Updated dependencies [501054b]
- Updated dependencies [96fab94]
- Updated dependencies [96fab94]
- Updated dependencies [81f0fbd]
- Updated dependencies [cd42672]
- Updated dependencies [96fab94]
- Updated dependencies [501054b]
- Updated dependencies [96fab94]
  - @vosjs/studio-core@0.44.0
  - @vosjs/render-core@0.8.0

## 0.78.0

### Minor Changes

- 175fcd7: `vos join` cuts several takes and video files into one take, `--captions` (on `vos join` and `vos plan`) lands every step's caption anchored to its step, and `vos score` times a music track so its strongest swell lands on a step or a second of the film.
- 23c755d: `vos look <url>` shows a page on the recorder's own browser and session, writing a screenshot and listing every control in view with one proposed selector, counted unique or ambiguous, so a flow can be scripted without recording it first.
- 934e890: `vos record` runs `expect`, `await` (off camera, cut into its own segment by `vos plan`) and `download` steps (files kept in the take's `outputs/`), presses a `"guard": "spend"` step only with `--confirm <id>`, reports clicks on disabled controls, and `vos actions script` says all of them in words.
- 92dba04: `vos frames --at-zooms` stills the apex of every zoom span on every media of the take and checks each against the same frame rendered with the zooms off, flagging a zoom that did not render, and the new `vos check-video <file>` checks a rendered file's facts, scene changes, loudness and first and last frames without ffmpeg.

### Patch Changes

- Updated dependencies [23c755d]
- Updated dependencies [175fcd7]
- Updated dependencies [934e890]
- Updated dependencies [934e890]
  - @vosjs/render-core@0.7.0
  - @vosjs/studio-core@0.43.0

## 0.77.1

### Patch Changes

- ed34744: The take render page reads three, its addons and mediabunny from the engine's own pins (`esmShModules`), so the CLI's page and the engine's templates cannot drift apart.
- Updated dependencies [ed34744]
- Updated dependencies [ed34744]
- Updated dependencies [ed34744]
- Updated dependencies [ed34744]
  - @vosjs/elements@0.12.1
  - @vosjs/render-core@0.6.0
  - @vosjs/studio-core@0.42.3
  - @vosjs/core@0.31.0

## 0.77.0

### Minor Changes

- 837314c: Seven small hardenings of what the CLI takes from a server, a file or an address it did not write:

  - A slug, title or file name the server chose is held to a plain path segment before it becomes a directory or file on disk (`vos fetch`, `vos folder pull`, a pulled manifest's names); the id stands in when nothing is left.
  - Every file the CLI writes into a take or program directory (`doc.json`, `vos.json`, `config.json`, recipes, downloaded media) refuses a symbolic link already at the path, in words, instead of writing through it.
  - `vos ingest` inflates a Playwright `trace.zip` under a budget (64 MiB per entry, 256 MiB in all) and stops in words past it, whatever the archive declares.
  - `vos asset import` and `vos brand` refuse an address on this machine or its network (loopback, private ranges, link-local, in every spelling) and any scheme but http(s) before fetching, and follow at most five redirects, each held to the same rule.
  - An HTML layer's `fonts[].url` is held to `https://assets.vos.so/`, a hosted file, or a `.woff2` beside the document, the way its images are; a face on another host is refused by `vos validate` and dropped by a local render, in words.
  - A take's `url` and a setup's `goto` take only http and https; `vos record --url` refuses the rest in words.
  - `vos record` says which environment variable NAMES a script's setup will read from this shell (one line, or an `env` event under `--json`) before any value is resolved, so a script you did not write is read before it is run. Values are never printed.

### Patch Changes

- Updated dependencies [837314c]
  - @vosjs/render-core@0.5.3

## 0.76.0

### Minor Changes

- 74b8e8d: `vos setup` installs the skills from the copy this package ships by default (the catalog at the release this CLI was cut from, reviewed with it, no network needed). `--skills-from-catalog` asks skills.sh instead, with the catalog CLI pinned and the repository at the same tag, so what lands is what this release was tested with either way; the bundled copy remains the fallback when skills.sh cannot be reached.

### Patch Changes

- Updated dependencies [1f0a00e]
- Updated dependencies [74b8e8d]
  - @vosjs/render-core@0.5.2
  - @vosjs/core@0.30.1

## 0.75.1

### Patch Changes

- Updated dependencies [5e53e20]
- Updated dependencies [5e53e20]
  - @vosjs/render-core@0.5.1
  - @vosjs/core@0.30.0
  - @vosjs/studio-core@0.42.2

## 0.75.0

### Minor Changes

- 90dd9f1: The take server listens on loopback only, hands `vos open` a base with a per-start token in its path that a page on another origin must read through, serves nothing above the take directory however the path is spelled, and writes only a plain file name from its own pages. `vos push` and `vos render` read a document's media keys inside the document's directory or below, never outside it. `vos fetch --media` and `vos pull --media` send the content key to the configured origin alone: a file-door address on another host is read from home by its id, and any other URL is fetched bare. A pushed document's script carries no typed setup value and no setup address query. `vos login` and `vos open` launch the browser with the URL as an argument, never a shell line, and the sign-in page must be on the origin asked. `vos port scaffold` writes a scene's name as a JSON string. The rehearsal's next-command line names a header, never its value.

### Patch Changes

- Updated dependencies [90dd9f1]
- Updated dependencies [90dd9f1]
  - @vosjs/core@0.29.2
  - @vosjs/render-core@0.5.0

## 0.74.0

### Minor Changes

- 22b6800: The bundled skills are 0.24.0 and now include `vos-score`, which composes an original score on a program's own beat grid.

## 0.73.0

### Minor Changes

- bba7465: `vos push --folder <handle>/<slug>` pushes into anyone's project by its address. The server decides where it lands: the project itself when the key is its owner's, otherwise the person's own project started from it (made once, named after it, its recipes copied in, never its videos). A bare slug or id still names a project on your own shelf.

## 0.72.0

### Minor Changes

- 5305641: Remove the deprecated hidden `vos voila <verb>` alias: run `vos <verb>` instead. The chunk debug switch is now `VOS_DEBUG_CHUNKS=1`.

### Patch Changes

- Updated dependencies [5305641]
  - @vosjs/studio-core@0.42.1

## 0.71.0

### Minor Changes

- 3d476ab: The digest sees consequences. After every click and typing run, `vos digest` samples the frame at the step's end and a few beats after it and names the region of the page that answered as a `changed` moment: its `rect` is the changed region, its `focus` the centre, `seed` the click or typing moment it answers, `at` the sample that changed most, and `activity` the fraction of the frame that moved. A dialog opening, a 200 landing, a panel re-laying out and a card going dark become moments a cut can hold on and a zoom can frame; a change under 2% of the frame is no moment, and what moves on its own (an animated background) is discounted: a sample a beat before the press gives each cell its own drift, and only what moved past it counts. The pure half (`changedRegion`, `pickChange`) is exported from `@vosjs/studio-core`.
- 9b2d2d7: Three things a form needs from the recorder. `type` takes `replace: true` (the field's value is selected first, so what is typed replaces it: a form that opens filled in, a search box holding the last query) and `at: "end" | "start"` (the caret goes there after the focusing click, before the first character, so a code editor line is typed at its end). A `press` step presses one named key (`Escape`, `Enter`, `Tab`, `Backspace`, `Delete`, the arrows, `Home`, `End`, `PageUp`, `PageDown`, `Space`; never a character), recorded as a typing ping where the pointer is, or on `selector` with no click, so an Escape closes what a click opened and an Enter submits what was typed without a second click ringing on the field. `vos validate actions.json` holds all three, and `vos actions script` says them in words. And `read` on a field (an input, a textarea, a select) keeps its VALUE, what was typed, which its textContent never carried.

### Patch Changes

- 5676482: The planners read the flow's own structure. On a scripted take, a `wait` step between the first and the last doing step, or a hover's dwell, in which the digest's activity measured nothing moving is proposed as a speed span at 2× (`speedParams.stillRate`; only with the activity witness, so a page loading behind a wait is never compressed, and never the opening or closing wait, the clip's establishing and resting beats), the presses inside one step (a click and the dialog it opened, a drag's presses) join one zoom while their targets share a window, and a park before the first step is never a dwell. `vos plan` and `vos digest` hand the planners `meta.steps`.
- 391cd2d: The take carries its payload. Every recorded step keeps the page it left (`meta.steps[].url`, origin and path, never a query or a hash), and a step with `read: "<selector>"` in `actions.json` keeps that element's words once the step has settled (`meta.steps[].text`, trimmed, at most 2 KB; on a click, what the click opened), so a layer quotes the take instead of a second run of the flow. `vos digest` lists the script's steps (`steps`: each with its source and output windows through the cut, the page it left and the words it kept), and `vos validate actions.json` holds `read` to a selector.
- Updated dependencies [3d476ab]
- Updated dependencies [5676482]
- Updated dependencies [391cd2d]
- Updated dependencies [9b2d2d7]
  - @vosjs/studio-core@0.42.0
  - @vosjs/render-core@0.4.0

## 0.70.0

### Minor Changes

- 2c0c34d: The re-record loop keeps the cut where the page moved. `vos plan --reuse` re-times a manual span against the step it was made on (the gesture whose window held it, or the one just before it), keeping its offset exactly, and only a span between steps goes through the interpolated map; a span whose step is missing or skipped in the new recording is dropped and named with what it framed, never re-timed to a place with nothing under it. A layer pinned to a step or a press follows that step's new output time, so a callout about a press plays when the press plays; an unpinned layer that sat over a step which moved is named with the step's new time, with the pin to write. Rejected proposals are never trimmed against each other. The take's `actions.json` rides the document (`source.script`): `vos push` embeds it and `vos fetch --media` and `vos pull --media` write it back beside the recording, so a take fetched from vos.so can be recorded again.

### Patch Changes

- Updated dependencies [2c0c34d]
  - @vosjs/studio-core@0.41.2

## 0.69.1

### Patch Changes

- a4ca66b: The actions schema's `caption` description no longer mentions stills: a caption lands on the cuts that take words, never on a loop.
- add6e66: `vos preview` sends LOAD once. It used to repeat LOAD every 400 ms until the program reported ready, and every LOAD restarts the program, so one whose setup took longer (models, fonts or sound downloading) was restarted until it gave up. A missed BRIDGE_READY is now found with a read-only probe.
- Updated dependencies [add6e66]
  - @vosjs/studio-core@0.41.1

## 0.69.0

### Minor Changes

- 0dbbced: `vos deliver` renders video only. Its destinations are the four video cuts in `schema/channel-specs.json` (`youtube-main-demo`, `x-feed-cut`, `shorts-linkedin-vertical-cut`, `github-readme-loop`); `--to` takes `youtube` (`yt`), `x`, `shorts-linkedin` (`shorts`), `github` (`gh`) or `all`, and any other channel is refused in words. The still destinations, the store screenshots and card stills, the poster documents they rendered from and the `--times`, `--launch` and `--composed` flags of `deliver` are gone, and kit.json entries no longer carry `frameTime`, `source`, `poster`, `text`, `shot`, `crop` or `composed`, nor the manifest `moments`.

  `vos judge` is removed.

  `vos validate <kit.json>` verifies the cuts (presence, bytes, size, duration against the spec); `--picture` reads each video's first and last frames (`firstlast`). The still checks are gone.

  `vos still`, `vos frames` (including `--at-still`), a take's cover (`doc.still`, `vos push --still`) and `vos callout` are unchanged.

### Patch Changes

- Updated dependencies [0dbbced]
  - @vosjs/studio-core@0.41.0
  - @vosjs/render-core@0.3.28

## 0.68.0

### Minor Changes

- e73327a: `vos push --claimable` now credits the program it was remixed from: `--remix-of <id>` when given, else the vos the directory was fetched from, sent as `remixOfId`. A fetch, an edit and a claimable push need no flag to keep the lineage.

  `vos push <take> --claimable` pushes a remix of a public take with no account. `vos fetch <url> --media` now records in `vos.json` which hosted file each downloaded file came from and its sha256, and the claimable take push names those originals instead of uploading anything; a file that is new or changed since the fetch is refused before anything is sent.

## 0.67.6

### Patch Changes

- f0d2fb3: The `dom-target` dialect rule fires only on a TWEEN with a selector target: a string first argument followed by a vars object (`tl.to('.box', { x: 1 })`). It no longer fails ordinary JavaScript such as `map.set('key', 1)`, `Array.from('abc')` or `registry.set('name', fn)`, which `vos check` and the validate dry run used to refuse as errors.

  `@vosjs/studio-core` exports `isLoweredRecording(config)`: whether a config is a recording's lowered program (its four functions are studio-core's own), so a host that lints an author's code can leave the generated code to the tests where it lives. `vos check` does: a recording's composed config no longer prints the engine's own timers and fetches as the author's, and a finding in another stack entry names its entry.

- Updated dependencies [f0d2fb3]
  - @vosjs/core@0.29.1
  - @vosjs/studio-core@0.40.2

## 0.67.5

### Patch Changes

- 5628a5b: A run's colour can be bound to data, and a host can put a font face on the running page before the program declares it.

  **A run's `color` and `highlight` take `{ "$data": "key" }`**, the spelling the element's own `font.color` already takes: one knob turns the accent of every word that wears it, with no edit to the text and no reload.

  ```json
  "content": [
    { "text": "Ship it " },
    { "text": "faster", "weight": 700, "color": { "$data": "accent" } }
  ]
  ```

  - A binding is a value like any other in the run operations (`@vosjs/elements/text`): it rides its run through typing, a cut and a merge, two runs bound to the same key are one run, and a literal set over part of it replaces it there alone. `resolveRunColors(text, data)` reads the bindings where a run is drawn; a key that holds no string paints the element's own colour.
  - `props.content` and `setContent` may carry bindings: they are read against the data as it stands, and again whenever it moves. The element keeps what was WRITTEN, so a later data edit still reaches it.
  - `resolveTextContent(content, data)` and `contentIsBound(content)` replace `resolveBoundRuns`, which took a list of indices; `TextBindings.runs` is `true` when any run reads data.
  - `lintVosText` takes a bound colour, and warns when a run reads a key `config.data` does not hold (`unbound-run-key`): the run draws no words, or the element's own colour, until a value arrives.

  **`REGISTER_FONTS`** (editor mode, `VOS_BRIDGE_PROTOCOL` 10; `registerFonts` on the editor bridge client): a host hands the page `{ family, url, weight?, style? }` faces to register now. A weight previewed in an edit that is not committed used to be faked from the regular face until the commit's reload; with its face on the page it is drawn as it will be. Each face is registered once, and text elements are drawn again when one lands. An engine before 10 ignores the message.

  `FontFaceDecl` is exported from `@vosjs/core`. `@vosjs/studio-core` accepts `@vosjs/core` 0.29.

- Updated dependencies [5628a5b]
  - @vosjs/elements@0.12.0
  - @vosjs/core@0.29.0
  - @vosjs/editor@1.6.0
  - @vosjs/studio-core@0.40.1

## 0.67.4

### Patch Changes

- 04840e0: A text element's words can be styled in parts. `content` is a string, or a list of runs: `[{ "text": "Ship it " }, { "text": "faster", "weight": 700, "underline": true }]`. A run is a piece of text and the fields in which it departs from the element's `font` (`weight`, `italic`, `color`, `underline`, `strike`, `highlight`). It is the same shape a studio text layer's `text` takes, so styled words read and write one way wherever they are.

  **`@vosjs/elements`**

  - One layout and one painter for a text element, plain or styled, whole or `split`: a string is one run a line. Plain text draws exactly as it did; `scripts/verify-text-raster.mjs` holds 28 plain cases to the pixel against the renderer before this change.
  - With `split`, a unit draws the styles of the characters it holds, so a word set half in bold is one unit.
  - A run's `text` may be `{ "$data": "key" }`: a knob edits plain words under a fixed style, and a data edit redraws in place.
  - `props.content` and `setContent` take a string or runs.
  - New entry `@vosjs/elements/text`: the runs and their operations, the layout and the caret helpers, pure (no DOM, no three). They moved here from `@vosjs/studio-core`, which re-exports them unchanged.
  - `layoutTextElement(element, probe)` in that entry is a text element's measured layout as a pure function: its lines, where each stretch stands, its padding and its box. The renderer paints from it over a probe on its raster canvas (`canvasTextProbe`), and a host that stands a caret on an element calls the same function over a canvas of its own.

  **`@vosjs/core`**

  - `TextRun` and `TextElementRun` types; `TextElement.content`, `ElementProps.content` and `setContent` take runs; `textRunSchema`.
  - `VOS_BRIDGE_PROTOCOL` is 9: `SET_ELEMENT_PROPS` may carry `content` as a list of runs. An engine before it draws a list as text, so a host sends one only to an engine that advertises 9.
  - `ELEMENT_RECTS` gives an element drawn as one plane its `quad`: its four corners on screen, top-left first and clockwise. The box only bounds a rotated or scaled element; the corners say where it is.
  - `lintVosText` (`@vosjs/core/lint`): a run with no words (an error: the renderer skips it), a field that is not a run's, with the one that was meant (`bold` → `weight: 700`), a field of the wrong type, and a run weight no declared face of its family holds.

  **`@vosjs/editor`**: `setElementProps` and `setTextContentRecipe` take runs. Runs written to a content bound to data land in its knob as their words.

  **`@vosjs/studio-core`**: the styled-text modules come from `@vosjs/elements/text` and are built in, so the layout a host measures a layer with is the build its painter was generated from. Accepts `@vosjs/core` 0.28.

  **`@vosjs/cli`**: `vos check` prints what `lintVosText` finds.

- Updated dependencies [04840e0]
  - @vosjs/elements@0.11.0
  - @vosjs/core@0.28.0
  - @vosjs/editor@1.5.0
  - @vosjs/studio-core@0.40.0
  - @vosjs/render-core@0.3.24

## 0.67.3

### Patch Changes

- db6fc4a: `vos check` no longer warns that a program "reads assets.vos, which config.assets does not declare" when nothing reads the manifest at all.

  The manifest lint scanned a function string for `assets.<name>` anywhere in it, so a URL on a host named `assets.` (every hosted font is one) and a local array called `assets` were both reported as reads of `ctx.assets`. A program with studio layers printed seven of these on every check and every push.

  It now scans code only: the text of a string, a template, a comment or a regex is not a read, while a template's `${ … }` still is. A property of a local declared as `const assets = …` is its own, unless the local is given the manifest (`const assets = ctx.assets`). A name mentioned only in a comment no longer counts as a read of its declaration either.

- Updated dependencies [db6fc4a]
  - @vosjs/core@0.27.2

## 0.67.2

### Patch Changes

- 3f4c6f3: Every text layer is laid out by one module. A plain layer (one style throughout) now takes the same layout and painter a styled one does, so the wrap, the per-unit entrance, the pill and the picking box all read one function, and the second wrap and measure code is gone.

  - A text layer is measured once, when its words, font or width change. A plain layer that moves, or reveals word by word, no longer measures its lines and units on every frame.
  - An entrance's units are cut from the laid-out lines on the page. The baked entrance no longer carries the words a second time (`units` and `n` are gone from `BakedOverlayFx`), which shrinks what a keystroke sends for a layer with a per-character entrance.
  - `textRunsOf(clip)` is what the layout takes for any text layer; `overlayRect` reads it.
  - Spaces at the start of a line are kept where the line wraps and under a per-word entrance. Both used to drop them, so such a line sat a few pixels to the left of where it sits without a wrap or an entrance.

- Updated dependencies [3f4c6f3]
  - @vosjs/studio-core@0.39.0
  - @vosjs/render-core@0.3.22

## 0.67.1

### Patch Changes

- 2d26cc8: `vos pull --check` on a program that is already up to date no longer exits with a usage error claiming it ignored `--check`. The flag was read only on the path where changes exist, so the up-to-date path never touched it and the ignored-flag guard reported it.

## 0.67.0

### Minor Changes

- f242d5e: A push says how to show the prompt that made the vos. A new vos pushed without `--prompt` (a program or a take) prints the command that adds it, `vos push <target> --vos <id> --prompt "<the person's prompt, as they wrote it>"`, and carries it as `promptHint` under `--json`, because the watch page shows the prompt by default and an agent acts on what a push prints. A take push takes `--prompt` too, on its first push and on later ones, as a program push already did. The bundled skills pass the person's prompt on every push that creates a vos.

## 0.66.0

### Minor Changes

- 0f45fcd: Styled text is a list of runs.

  - A text layer's `text` is a string, or a list of runs when parts of it are
    set differently: `[{ "text": "Ship " }, { "text": "faster", "weight": 700,
"underline": true }]`. A run is a piece of text and the fields in which it
    departs from its layer: `weight`, `italic`, `color`, `underline`, `strike`,
    `highlight`. There is no markup in the words, a style may start and end
    anywhere (mid-word, across a line break), and a per-unit entrance keeps
    every unit in its own style.
  - `richText/runs` is every edit made to that list (`replaceRange`,
    `setStyle`, `toggleStyle`, `commonStyle`, `diffInput`, `normalizeRuns`),
    over offsets into the plain text. `overlayPlainText` is a layer's words;
    `styledTextOf` resolves its runs for the painter; `boldWeightFor` and
    `snapRunWeight` say what a weight paints as in the layer's family.
  - `emphasis` and its `*markers*` are retired. A document that carries them
    is read into runs (document schema 6; the lowering reads them too), so it
    paints as it did. `parseEmphasis`, `overlayDisplayText`, `stripEmphasis`,
    `resolveEmphasis`, `EM_OPEN` and `EM_CLOSE` are removed.
  - `vos validate` checks runs (an unknown field is an error that says what
    to write), warns on a weight the family cannot offer, and prints the runs
    to write for a layer still using `emphasis` or asterisks.

### Patch Changes

- Updated dependencies [0f45fcd]
  - @vosjs/studio-core@0.38.0
  - @vosjs/render-core@0.3.21

## 0.65.4

### Patch Changes

- 5ea7f55: A refused request prints why. Every vos.so verb (push, claim, asset, folder, delete and the rest) prints the issues behind a generic `Invalid input` on the lines below it, path and message, where before it printed only the two words. `vos delete <id>` also unlinks the working directory when its `vos.json` tracks that vos, as deleting by directory already did, so the next push no longer aims at a vos in Trash.
- 5ea7f55: An element's `anchor` is read. With an `{x, y}` position it names the point of the box that sits there (`anchor: 'center'` centres a caption on `x: '50%'`; `'bottom-right'`, `'top'` and the rest likewise); a preset position ignores it, and an element without one keeps its box's top-left corner on the point, as before. The bundled skills say so, where one called the default `center` and another said the field was not read.
- Updated dependencies [2a65524]
- Updated dependencies [5ea7f55]
  - @vosjs/render-core@0.3.20
  - @vosjs/elements@0.10.3
  - @vosjs/core@0.27.1

## 0.65.3

### Patch Changes

- Updated dependencies [4415d33]
  - @vosjs/studio-core@0.37.0
  - @vosjs/render-core@0.3.19

## 0.65.2

### Patch Changes

- Updated dependencies [d5f0a8b]
  - @vosjs/studio-core@0.36.0
  - @vosjs/render-core@0.3.18

## 0.65.1

### Patch Changes

- 8f4dd62: The bundled skills say how to declare a file knob: a control of kind `asset` over a name in `config.assets`, which a person swaps from the editor.

## 0.65.0

### Minor Changes

- a8b4300: A knob can swap a file. A param of kind `asset` is bound to a name in `config.assets`: its value is that entry's `ref`, and committing it writes the manifest, so the new file is declared, uploaded by `vos push` and served like the one it replaced. `accept` lists the kinds of file the knob takes; without it the knob takes the declared file's own `kind`.

  `@vosjs/shared/params` gains `paramData` (the knob values a running program reads from `ctx.data`, file knobs left out), `applyAssetParam` and `assetParamIssues`. `vos check` warns about a file knob that would do nothing: a name the manifest does not declare, a list of files, a file the program never reads, or no kind.

### Patch Changes

- Updated dependencies [a8b4300]
  - @vosjs/shared@0.7.0
  - @vosjs/studio-core@0.35.3

## 0.64.0

### Minor Changes

- d76809b: An HTML layer's own face can be a `.woff2` beside its document.

  - The doc lint takes a face `url` that is an https URL, a hosted file (`/api/assets/<id>/file`) or a `.woff2` beside the document, and says why for anything else: another format would be embedded as woff2 and drawn in a fallback face, and a path may not leave the document's directory.
  - `vos push` (keyed or `--claimable`, program or take) uploads that face like any layer file and re-points the layer at the hosted file.
  - `vos render`, `vos still` and `vos preview` serve a program's local face to the page, so a local render draws it.

## 0.63.0

### Minor Changes

- 1a43d14: `vos assets ls`, `vos assets usage` and `vos assets why <id>` read the library: what is in it, what holds the storage, and every program that uses a file. `vos asset import <url>` fetches a file from an address and adds it with where it came from (`--license`, `--attribution`) kept beside it. `vos asset push` now prints, per file, what the platform read (`video 1920×1080 avc 34.2 s, audio`), its `asset:<id>`, the url a document key takes, and the line that declares it in a program's `assets`; the same facts are in the `--json` result. A file the platform recognises at the end of an upload is reported as already yours.

## 0.62.0

### Minor Changes

- 07dfbf9: A program push carries every file it names, and a claimable push carries them too.

  - `vos push --claimable` no longer leaves a local sound out or refuses a program that declares local files. It opens the claim's own upload session (no credential), sends each file through the same door a key uses, and names the session in the claim: at most 12 files and 50 MB, sound up to 5 minutes, video up to 60 seconds. The done event says how many files rode the claim.
  - Every push now carries a file an element names as `src` or a font names as `url` (lifted into `config.assets`, the element then naming `"$assets.<name>"`) and a file path in `data` (uploaded, rewritten to the hosted file's path). Before, these went up as the bare local name and loaded nothing on a hosted page. A file typed inside a function is said, with the manifest line to write.
  - `--prompt "<text>"` shows the prompt that made a program on its watch page (any program push), and `--share` makes a claimable push's claim page lead with "Claim and share". `--share` on a keyed push is refused: a key never publishes.
  - Warnings are `{"event":"warning","message":…}` events under `--json`. They were stderr lines, which `--json` silenced, so an agent never heard that a file was left behind.

## 0.61.0

### Minor Changes

- c1aac71: Every upload goes through the platform's one door: a file is declared, sent as parts and sealed, whatever its kind or size. `vos asset push` and a program's declared files now take fonts, HDR maps, SVGs and captions beside models, pictures, sound and video; a large file can be filed into a project; and the platform answers what each file is, the name it is stored under and anything worth saying about it (an SVG's scripts removed, a codec Chrome may not decode). A file the platform has no use for is refused in words before anything is sent.

## 0.60.1

### Patch Changes

- 3691549: Declared files (`config.assets`) are held to the program's own directory, and six defects in how the CLI served, uploaded and fetched them are fixed.

  - **A manifest path reaches only into the config's directory.** A `ref` could name any file on the machine (`../.env`, an absolute path, a link pointing away), and `vos render`, `still`, `preview` and `compare` served it to a page whose code comes from the same config, while `vos push` uploaded it. A path outside the directory is now refused in words by every verb, a config loaded from a URL reads no local file, and `vos check` reports it. `vos preview` listens on loopback only.
  - **A manifest name is an identifier everywhere.** `vos fetch --media` named the files it brought home after manifest names that, in a fetched document's own config, had passed no schema; a name with `../` in it wrote outside `assets/`.
  - **A file with a space or an accent in its name loads in a render.** The served path carried the raw file name, and the page asked for the percent-encoded one.
  - **Served files answer `Range` and wear a content type**, in the render page's route and in the preview server: a video element seeks by range, and an SVG needs its type to draw.
  - **`vos fetch --media` fetches again when a name means a different hosted file.** A file kept by name alone stayed under a changed manifest, and the next push stored the old one. `assets/.hosted.json` remembers which hosted file each one is.
  - **A push says what it cannot carry yet.** A font, an HDR or a `.gltf` in the manifest was sent and refused as a bare 415; it is now refused before anything is sent, with what to do instead.
  - Hosted files a render downloads are cached under `~/.cache/vos/assets` (private to the user, written whole through a `.part`, named with their type), not the shared temp directory; a hosted file spelled as its absolute URL is read with the key too; and the same path on a host that is not vos.so stays a URL.

## 0.60.0

### Minor Changes

- 7002822: A program declares the files it uses, by name. `config.assets` (`{ name: { ref, kind? } }`) is the manifest; a function reads `ctx.assets.<name>` and an element, object or font names one as `"$assets.<name>"`. A file typed into a function as a URL is invisible to every host: it cannot be served to a render page on another origin, brought along when the program is copied, or known to be in use. A declared one can.

  **Core.** The URL a program sees is resolved nearest first: `deps.assets` handed to `initVos` for the surface (`capture.assets` on a capture page), then the default baked at compile time through the new `resolveAssetRef` compile option, then the `ref` as written. `lintVosAssets` (`@vosjs/core/lint`) reports a `"$assets"` string that names nothing, a function that reads an undeclared name, and a declared file nothing reads. A program with no manifest compiles as before, with `ctx.assets` an empty object.

  **CLI.** `vos render`, `vos still`, `vos preview` and `vos compare` serve a manifest's local files to the page from disk and read a hosted one with your key. `vos push` uploads the local files and stores the program naming them `asset:<id>`; the config on disk keeps its paths. `vos fetch --media` brings a program's hosted files home under `assets/`. `vos check` gains the declared-file lints, including a hosted file named in code instead of the manifest.

### Patch Changes

- Updated dependencies [7002822]
- Updated dependencies [3000d61]
  - @vosjs/core@0.27.0
  - @vosjs/studio-core@0.35.1

## 0.59.1

### Patch Changes

- f2a2230: A text layer can mix weights. Emphasis is OPT-IN per clip: with `emphasis` set (`{}` is enough), `*words between asterisks*` are set in the emphasis weight (the family's bold step, or `emphasis.weight`) and colour (`emphasis.color`), so a light line can carry bold words, the two-weight caption, and a word-by-word or char-by-char reveal keeps every word in its own weight; `\*` is a literal asterisk there. Without `emphasis`, asterisks are text as typed, so no existing caption changes. The markers become two control characters around every emphasized word at lowering (`parseEmphasis`, `overlayDisplayText`, `stripEmphasis`); ON_FRAME measures and draws run by run, switching fonts at them, and the host's picking rect and wrap measure through `measureEmphasized`, its mirror. The emphasis face loads with the rest, so the first frame has it. `vos validate` checks `emphasis` and says so when a clip has marked words but emphasis is off; the doc schema documents both.
- 53057e5: A zoom can hold its target to one side: `zoom[].screen` (`{ x, y }`, fractions of the frame) is where the target lands at the apex under the stage camera, instead of the centre, so a deep zoom can keep its subject at the left third with the ground open beside it for a caption. A placed span is the author's composition, so the stage camera's cover band does not clamp it; a span that follows the cursor ignores it, and the magnifier has no use for it. ON_FRAME, `zoomView`, `zoomViewport` and its inverse `focusForViewportCentre`, `focusBounds`/`clampFocus`, the pin projection and the framing lint (`zoomWindow`/`zoomCoversRect`) all take the point; the track carries it as two more components only when some span is placed, so every other document lowers its four-component track byte-identically. `vos validate` and the doc schema take `screen`, refuse pixels in words, and warn when it cannot act.
- Updated dependencies [f2a2230]
- Updated dependencies [53057e5]
  - @vosjs/studio-core@0.35.0
  - @vosjs/render-core@0.3.16

## 0.59.0

### Minor Changes

- 5e62180: `vos delete` moves a vos to Trash on vos.so, and `vos trash` and `vos restore` see and undo it. A push now carries every local file a document names.

  - **Deleting is undoable.** vos.so keeps a deleted vos in Trash until the date the delete prints. `vos delete` says that date and the way back (`vos restore <id>`), sends who is asking so Trash can name the tool, and gains `--dry-run`, which names what would move and changes nothing. `vos trash` lists what is there (what, moved by whom, restorable until when), `vos restore <id|url> [...]` brings things back as they were, and `vos trash restore --since <30m|1h|2d|ISO> [--by <key name>]` undoes everything a key moved to Trash since a moment. There is no verb that empties Trash: that is the person's act, on the web. The rules block `vos setup` writes says so in one line.
  - **A take push keeps its voice and its webcam.** A local `micKey` or `camKey` was dropped from the push as "local-only", while `vos fetch --media` writes both beside the take: fetch, then push, and the hosted take had lost them. They now upload through the same content-addressed door as the recording, so a re-push sends nothing twice. A sidecar whose file is missing is still left out, and said.
  - **3D props and a program's overlays upload too.** A document's object clips (a GLB) were never walked, and a program push uploaded only its sound, so a pushed document could key files only the pusher's disk held. Overlays, props and sound now ride the push for both kinds of document. A `.glb` is known by its bytes and its name (`model/gltf-binary`).
  - The README and the port scaffold named a verb that does not exist (`vos asset upload`); it is `vos asset push`.

## 0.58.1

### Patch Changes

- 4feac4f: The card can wait before it enters: `frame.anim.enter.at` (OUTPUT seconds, 0..30). The ground plays alone until then, so a film can open on its title over the ground, and the card arrives from nothing rather than from its softened first pose. Every head of the entrance (the tilt-in pose, the pull-out level, the camera's rest, the card-pose track and a slide's start in the transitions table) holds until `at` and moves over the step's seconds after it; the exit never begins before the card has arrived, and the cover moves past the arrival. Absent, every track lowers byte-identically. `vos validate` and the doc schema take `at` on the card's enter only and say why anywhere else.
- de6a34b: `vos validate` tells a caption from a callout. The "not pinned" advice now fires only on a layer that is ABOUT a step: its words name what the step touched (the text a selector quotes, `has-text('OHLC Bars')` or `[aria-label='Save']`, never a test id), or its box sits beside the element as the camera shows it then. Sharing the step's window is no longer enough, since every caption in a product video shares one with something, and a step that touched a whole surface (a chart, a canvas) is beside everything on it, so only words count there. A strong lean is said once per document, listing its spans, rather than once per span. A layer that outlasts the footage no longer claims the frame is bare backdrop (the card holds its last frame), offers `frame.anim.exit: 'fade'` for a closing card on the ground, and is silent when the card already leaves with its footage.
- Updated dependencies [081ac42]
- Updated dependencies [4feac4f]
- Updated dependencies [1579f50]
  - @vosjs/studio-core@0.34.0
  - @vosjs/render-core@0.3.15

## 0.58.0

### Minor Changes

- 42b3d67: A program can declare its canvas with `size: { width, height }`, at any shape (9:16, 4:5, 21:9 or any width and height): `vos render` and `vos still` output it by default, one of `--width`/`--height` keeps its aspect, `vos info` prints it, `vos preview` letterboxes to it, and `vos check` and `vos push` keep it instead of dropping it. `@vosjs/core` exports the shared rule (`programSize`, `resolveOutputSize`, `fitWithinEdges`) so every host sizes a program the same way.

### Patch Changes

- Updated dependencies [42b3d67]
  - @vosjs/core@0.26.0

## 0.57.0

### Minor Changes

- bf37561: A `spring(damping, stiffness, mass)` ease (defaults 10, 100, 1; bare `spring`, `spring.in`, `spring.inOut` too), dialect-only like `css-bezier`: a damped spring released from rest, run for its natural settle time (until it stays within 0.5 % of the target) stretched over the tween, landing exactly on 1, as Remotion's `durationInFrames` stretches its `spring()`. A damping ratio of 1 or more settles critically at the natural frequency, as Remotion's does. A tween whose duration is the spring's settle time moves as Remotion's spring does, frame for frame (`springSettleTime(damping, stiffness, mass)` in `@vosjs/timeline`; `content.refs.lib.springSeconds(config)` in a ported program). The dialect lint accepts it in every spelling; GSAP has no such ease, so the GSAP backend falls back to its default. `@vosjs/tween`'s runtime bundle carries it to every render page. The port scaffold's hint now puts a source's springs on the timeline with the ease, never in `onFrame`.

### Patch Changes

- Updated dependencies [bf37561]
- Updated dependencies [699d2e5]
- Updated dependencies [bf37561]
  - @vosjs/tween@0.8.3
  - @vosjs/core@0.25.6
  - @vosjs/elements@0.10.1
  - @vosjs/timeline@0.5.0
  - @vosjs/studio-core@0.33.3

## 0.56.1

### Patch Changes

- 924ab08: The bundled skills are 0.17.0: `vos-authoring` finishes by pushing the program and giving the watch and studio links (the claim link when there is no credential), and `vos-create` ends its reply with the links.

## 0.56.0

### Minor Changes

- fee085e: `vos port scaffold` writes the painter starter: when the piece needs a painter, or its code reaches for a spring or noise (the inventory now records the source's `uses`), `createContent` defines `content.refs.lib`, shared by `createTimeline` and `onFrame`. `spring({ frame, fps, config, from, to, delay, durationInFrames })` matches Remotion's spring to machine precision in every measured case (under-, critically and over-damped, where Remotion settles critically at the natural frequency; overshoot clamping; 30 and 60 fps; the `durationInFrames` stretch, landing on `to` past it), written from the physics. `springTo(tl, target, { key: [from, to] }, at, opts)` puts that spring on the timeline as one linear step per frame, since the tween dialect takes named eases only. Also `springFrames` (Remotion's `measureSpring`), `interpolate` with extrapolation and easing, `bezier`, seeded simplex `noise2D`/`noise3D` (the character of `@remotion/noise`, not its values) and `random`/`rng`. The report names the starter, and a spring-using source gets `data.fps` and a `springTo` line where the motion goes. Also: the Remotion reader keeps tag-numbered text ids, so the scaffold names its keys after the words (`motion`), where 0.55.0 named them `div00`.

## 0.55.1

### Patch Changes

- a87b795: Bundles skills 0.15.0: the element reference says a split element's `props` move the whole word (letters through `segments`, the word through `props`), and `vos-authoring` covers a program's own render passes and depth of field.
- Updated dependencies [a87b795]
  - @vosjs/elements@0.10.0

## 0.55.0

### Minor Changes

- 7afd3ee: `vos port inventory` reads a Remotion project, where it read only its render. The project is bundled with its own `@remotion/bundler` and its first composition mounted the way Remotion's renderer mounts it: the composition's size, fps, length and `defaultProps`; the `<Sequence>`s as scenes, named by the component each holds, with a sequence lying over a longer one (a wipe) kept out as a transition; every word read nine tenths into its scene, where it has settled and a scramble has resolved, with its rendered face; the palette named after the colour constants the source declares; `<Audio>` as the score. Without the project's dependencies it says to run `npm install` and reads only the render. For every source, a word animated one span per letter is read as one `split` word in its letters' face, a line with a styled word inside it is read run by run, a face is reported as it renders (a family loaded only italic is italic), and each scene's ground (the frame-filling colour behind it) is measured; `vos port scaffold` emits the split words, hides a split word's units outside its scene, and stands each scene on its ground by palette key. On the Remotion showreel the untouched scaffold scores a mean SSIM of 0.67 against its render where it had no words at all; on the HyperFrames showreel 0.82, from 0.73.

## 0.54.2

### Patch Changes

- e70d284: `vos port scaffold` places the source's score. Run on a folder (`vos port inventory .`), the inventory stored the folder's bare name, so the scaffold looked for `assets/score.wav` one level too deep, wrote `doc.json` with no audio, and its report still said the score was a track. The inventory now records the source's absolute folder (`root`) and the scaffold resolves media against it; the report names the score only when it placed one. `vos check` no longer lints the studio's own layer code that a program document composes in: its five timer and network warnings pointed at lines the author never wrote.

## 0.54.1

### Patch Changes

- ea97b8a: A program whose `createContent` returns objects it never added to a scene now says so. The engine never adds `content.objects` for you (the list is what the program added, for cleanup), so a forgotten `ctx.scene.add()` drew nothing and raised no error. The engine warns `[vos] createContent returned N objects that no scene holds…` after creating and after rebuilding content (a returned `Scene` is exempt, since a program may render a private one), and `vos still` and `vos render` print that warning beside the flat-colour one.
- Updated dependencies [ea97b8a]
  - @vosjs/core@0.25.4

## 0.54.0

### Minor Changes

- 288d8a3: Bringing a finished piece into vos has its tools. `vos port inventory <page|project>` reads a HyperFrames composition, a hand-rolled page or a Remotion project's render as a browser renders it (words with their computed faces, sizes and colours, the palette from custom properties, faces matched to the catalog, media with their windows, the scenes a timeline reveals, the CSS no element can say, the words and faces a canvas script paints) into `port/inventory.json`, laying each HyperFrames word out where it settles in its scene, with stills from its render. `vos port scaffold` turns that into a data-first program: every word a bound text element, every colour a data key, the knobs over them, a label and a TODO per scene with each scene's words shown in its window, a painter starter only where needed, the score as a `doc.json` track, and `port/REPORT.md`. `vos build <program.mjs>` turns real functions into `config.json`, refusing a module-scope read, syntax the page cannot run and non-JSON data, with `config.sources.json` mapping each function to its line. `vos compare <program> --against <render>` scores every sampled frame (SSIM) and writes source | vos | difference sheets, exiting 1 when any frame is under the threshold. The bundled skills are 0.13.0, whose `vos-port` procedure uses them.

## 0.53.6

### Patch Changes

- 419bc50: `vos still` checks the frame it wrote: a fully transparent still (every pixel alpha 0, what a custom blend that clears the destination alpha leaves, which most viewers show as black while the live preview draws over its page) and a single flat colour are said as `warn:` lines and in the `--json` done event, and an uncaught exception the page threw is said on a still or a render that otherwise succeeded, not only on a timeout.

  `vos render`, `vos still` and `vos check` given a program's `config.json` read the program document beside it (`doc.json` without `source`), as they do for the directory: a render of `program/config.json` used to leave out the document's sound and layers without a word.

- a31a556: The bundled skills are 0.12.0: `vos-port`'s reference says where a split element's units sit, how a text stroke draws, that `onFrame` wins over a binding, where an element sits (`position`, which `transform` fields are read) and which staggers the dialect runs.
- Updated dependencies [85c4df3]
  - @vosjs/shared@0.6.0
  - @vosjs/studio-core@0.33.2

## 0.53.5

### Patch Changes

- a552219: The bundled skills are 0.10.0: `vos-port` keeps every visible word a bound element (a per-letter knob word is one bound split element), and its reference page carries the knob schema, the binding rules and the raster ceiling.

## 0.53.4

### Patch Changes

- Updated dependencies [df479e8]
- Updated dependencies [0a4f08d]
  - @vosjs/render-core@0.3.9
  - @vosjs/elements@0.9.0
  - @vosjs/core@0.25.3

## 0.53.3

### Patch Changes

- c6623a0: The bundled skills are 0.9.1: `vos-port` says text written in a frame is in that frame and a re-raster keeps a tweened offset (with the versions that brought both), how to set a hosted italic, and carries the reference page regenerated from core 0.25.2.

## 0.53.2

### Patch Changes

- e541410: `vos push --wait` says when the still and preview links it prints belong to a private vos: they answer 404 to a request without a credential, so a bare fetch read as "the still is missing" when it was only fenced. The line names the fix (the key as a bearer, or a signed-in browser).
- Updated dependencies [f4ec253]
- Updated dependencies [e541410]
- Updated dependencies [9614531]
  - @vosjs/render-core@0.3.8
  - @vosjs/core@0.25.2
  - @vosjs/elements@0.8.3
  - @vosjs/shared@0.5.0
  - @vosjs/studio-core@0.33.1

## 0.53.1

### Patch Changes

- 6d34049: The bundled skills are 0.9.0: `vos-port` says where a painter goes between elements and that a still misses text `onFrame` writes, carries the element, context and ease declarations as a reference page, and maps a CSS `cubic-bezier` timing to `css-bezier`.

## 0.53.0

### Minor Changes

- fca054a: A program chooses its cover.

  - studio-core: `ProgramAnchorDoc.still` (output seconds) and `programStillTime(doc)`, which clamps it to the program's output length after any retime and says nothing when none is declared, so a host keeps its default.
  - cli: `vos push config.json --still <seconds>` writes the cover into the program's `doc.json` (minting a minimal program document when there is none), so every later push keeps it; a new vos pushed without one says the platform picks an early frame. A take's cover stays its own `doc.json` `still`, and `--still` on a take push is refused in words. `schema/doc.schema.json` documents the field.

### Patch Changes

- Updated dependencies [fca054a]
  - @vosjs/studio-core@0.33.0
  - @vosjs/render-core@0.3.7

## 0.52.2

### Patch Changes

- 39bb447: Knobs stay honest.

  - `@vosjs/editor`: retyping or recolouring a text element whose `content`, `font.family` or `font.color` is bound to data (`{ $data: key }`) now writes `data[key]` and keeps the binding. It used to write a literal over the binding, so the knob and any later data patch stopped reaching that text. New export `boundDataKey`.
  - `@vosjs/cli`: `vos check` warns about every knob or Look vos.so would drop (past 12 knobs or 8 Looks, or a field over its limit), and `vos push` prints the warnings the platform returns.

- Updated dependencies [39bb447]
  - @vosjs/editor@1.4.0

## 0.52.1

### Patch Changes

- be30d7c: Element colours render as authored. Text, svg and image element textures are now marked sRGB; without it the renderer treated their pixels as linear and encoded them again, so every element colour came out lighter (`#FF4D2E` rendered as `#FF9576`). Programs render darker and more saturated than before, which is the colour their authors wrote. The CLI ships the 0.7.1 skills catalog, with `vos-port`.
- Updated dependencies [be30d7c]
  - @vosjs/elements@0.8.2

## 0.52.0

### Minor Changes

- bd00ca2: Sound rides every push and every program render; finished footage ingests bare.

  - `vos asset push` sends sound and video through the recording door (typed by their bytes, in parts when large, filed with `--folder`), so a score lands in Sound > Uploads.
  - `vos push` of a program (and of a take) uploads the local files its `doc.audio` names; a claimable push sends the composed config and says which local sounds it left out.
  - `vos render` of a program mixes the sound its document adds, inlining files the capture page cannot fetch; `vos check` warns that an `audio` element is not a track.
  - The output's name picks mp4 or webm, and a contradicting `--format` is refused. `vos still` takes `--times` in one browser and writes PNG or JPEG by name. `--set data.<key>=<value>` reaches a program on `render` and `still`.
  - `vos push --wait` stays until the version's still renders; `vos delete <id|url|dir>` takes a vos down; a push without `--folder` says it landed unfiled.
  - studio-core: `FOOTAGE_FRAME_STYLE` and `projectFromArtifact(…, { footage: true })`. `vos ingest` reads a file with no cursor trace as finished footage (no card, no bar, no drawn cursor, its own frame rate); `--as footage|take` says it outright.

### Patch Changes

- Updated dependencies [bd00ca2]
  - @vosjs/studio-core@0.32.0
  - @vosjs/render-core@0.3.6

## 0.51.0

### Minor Changes

- 94db7e0: A push names the coding agent that ran it. With no `VOS_CLIENT` set, the client string a pushed version self-reports is now the host agent read from the environment (the `AI_AGENT` convention first, then Claude Code, Cursor, Codex, Gemini CLI, OpenCode, Copilot, Replit, Augment, Antigravity and Devin's own markers), for example `claude-code vos-cli`, and `vos-cli` only when no agent is found. The string stays display-only; attribution still rests on the credential.

## 0.50.4

### Patch Changes

- a335999: `vos record`'s clock-driven motion yields a tick when a sample cost no clock time, so a take on a runtime whose clock moves only across I/O (a Worker) no longer spins in its scroll.
- Updated dependencies [a335999]
  - @vosjs/render-core@0.3.5

## 0.50.3

### Patch Changes

- d77f269: `vos record` scrolls the container under the cursor inside the page, by the clock, instead of sending wheel events: a take on a fleet's background tab no longer stalls in its scroll, and a slow machine records every frame of the travel.
- Updated dependencies [d77f269]
  - @vosjs/render-core@0.3.4

## 0.50.2

### Patch Changes

- 6d32377: `vos record`'s scroll waits for the screencast's next frame between deltas (capped), not for `requestAnimationFrame`, so a take recorded in a background tab no longer stalls inside its scroll.
- Updated dependencies [6d32377]
  - @vosjs/render-core@0.3.3

## 0.50.1

### Patch Changes

- 8fc1560: `vos record` scrolls by the clock: a scroll step's wheel deltas are paced over the travel with a paint between them, so a fleet or a slow machine records intermediate positions instead of jumps, and the pace report counts the travel as a gesture rather than overhead.
- Updated dependencies [8fc1560]
  - @vosjs/render-core@0.3.2

## 0.50.0

### Minor Changes

- e0e8545: `vos ingest <video> [--cursor <trace>] [--out take]`: a take directory from a recording someone else made. The file becomes `recording.<container>` (stream-copied into a seekable container, or copied as it is), `meta.json` comes from its own dimensions, length and frame rate, and a trace beside it becomes `cursor.json`: a Playwright `trace.zip` (clicks with their points and times, from the page's creation), stamped JSON records, or a CSV of `t,x,y,type`. The fresh plan then zooms on the trace's clicks; without a trace nothing is planned and the done event says so. What a trace cannot give is named, never guessed.

### Patch Changes

- Updated dependencies [e0e8545]
  - @vosjs/studio-core@0.31.0
  - @vosjs/render-core@0.3.1

## 0.49.0

### Minor Changes

- e7e9e24: `vos record --hosted`: the take recorded on vos.so's fleet, for a machine with no browser. The same actions.json goes up, the platform records, plans and lands it as a private vos with its doc.json and its digest, and the take comes home into `--out` with its media through `vos fetch --media`. The script, the viewport, `--header` values and the value of every `{ "env": "NAME" }` a setup step reads travel with the job; a session never does (`--session` and `--storage-state` are refused), a page behind a sign-in fails in words naming the local ladder with exit 4, and a private-network URL is refused before a job exists. The recorder's mechanism itself moved to `@vosjs/render-core/record`; the CLI's `recordTake` wraps it with a take directory and writes the same four files, byte for byte.

### Patch Changes

- Updated dependencies [e7e9e24]
  - @vosjs/render-core@0.3.0

## 0.48.1

### Patch Changes

- d5a26c2: `vos login --handoff <url>`: a signed-in person's "hand it to your agent" line from vos.so carries a setup link, and this exchanges it, once, for a content key named for the machine, with no click from the person. The origin is the link's own, the key goes straight to the credentials file, and a spent, expired or unknown link fails in words with `vos login` as the next step.

## 0.48.0

### Minor Changes

- 28af22e: The machine: `vos setup` readies a computer for the loop in one command (the vos skills into your agent's directories through skills.sh, else the copy this package now ships; a browser found or installed; one idempotent block in `AGENTS.md` or `CLAUDE.md`; then `doctor`), `vos doctor [--url <dev server>]` says in words what is ready (node, browser, ffmpeg, skills per agent, a credential present or absent and never printed, the dev server; exit 3 when no browser), `vos whoami` answers the key's name and the account's handle, never the key, and `vos logout` removes the credentials file. `vos open` now opens the studio at vos.so by default (`VOS_ORIGIN` or `--studio` for a dev server). These four verbs print NDJSON whenever stdout is not a TTY, each `done` event carrying `next_step`.

## 0.47.0

### Minor Changes

- c427963: A click's `ms` is reading time, held from the page's last visual change; the recorder pays the settle itself. It watches the screencast after the press: a change within 400 ms says the page is answering, 250 ms with no new frame says it has settled, no change within 400 ms says the page did not change, and 1.2 s bounds a page that never stops. Before, the hold started at the press, so the same `ms` was read on one run and dead on the next as the settle varied. Measured on one script twice: every hold within 2 ms of its `ms`, the takes differing by the settle alone. A script whose `ms` was sized to cover the settle now holds longer: size `ms` as a reading beat, about 1 s after a page changed and 0.6 s after a control. The pace report counts a click's `ms` as the script's ask.

### Patch Changes

- 5d7f2df: The actions schema says what a click's `ms` is: the read after the page settled, held from its last visual change.
- 82ad707: No planned zoom span runs past the footage: the planner takes the footage's `duration` and clamps every span to it (the cursor track ends at the last event, before the footage does). A take whose last press sat closer to the end than the style's hold planned a span past the end, which `vos push` refused.
- Updated dependencies [82ad707]
  - @vosjs/studio-core@0.30.2

## 0.46.1

### Patch Changes

- c08d761: Two click spans the cluster rule split, less than a lead plus a hold apart, no longer overlap: the earlier span ends where the later one enters, and they chain into a pan. A push of such a take was refused for overlapping spans.
- Updated dependencies [c08d761]
  - @vosjs/studio-core@0.30.1

## 0.46.0

### Minor Changes

- 1892423: The record done event reports `dead`: a still frame under a parked cursor past the beat it takes to read what changed, per step, with how long each hold ran after its page settled. `freezePct` stays as the plain fact of stillness and no longer warns: a page being read is content. The warning is the dead share (over 20 %) or one dead hold over 1.5 s, and the take-ready line names the steps whose `ms` to cut.

## 0.45.2

### Patch Changes

- 8c2cbfe: The zoom planner clusters presses by what one window can hold, not by time alone. A press joins a cluster only while the cluster's targets still share one window at the style's level floor; otherwise it starts a new span and the chain gap pans between them. A cluster's level is capped so the union of its targets stays within the window. Before, a corner press two seconds from a press at the top of the frame became one span aimed at their midpoint, which framed neither. `vos validate` now says split when the presses under a span cannot share a window.
- Updated dependencies [8c2cbfe]
  - @vosjs/studio-core@0.30.0

## 0.45.1

### Patch Changes

- e8198a3: `vos session open` asks the person to QUIT Chrome, not close the window: on a Mac the last window closing leaves Chrome running, and the command waits for the process, so a closed window left it hanging with nothing saved.

## 0.45.0

### Minor Changes

- 2b98671: `vos session open <url> --name <app>` opens a plain Chrome window on a vos-owned profile, waits for the person to sign in and close it, and says what the session holds as counts and dates, never a value. `vos session check <name> [--url]` asks whether it still opens the page, in words. `vos record --session <name>` records on it. The system Chrome with the real keychain is the one binary a session is ever read with, because the bundled Chromium cannot decrypt a profile Chrome wrote. `vos push` refuses a take directory holding a storage-state-shaped JSON.

## 0.44.0

### Minor Changes

- 5e41305: `vos actions script <actions.json>` prints the flow as numbered beats in plain words, with the holds the script asked for, for a person who will record it by hand in their own signed-in browser: the last rung of the session ladder, handed over as the agent's knowledge of the flow rather than an apology. A step's caption leads its beat, a text selector is said as its words, and an id is said as a name.

## 0.43.0

### Minor Changes

- 26de34b: `actions.json` gains `setup`: steps that run before the camera rolls (a sign-in form, a cookie banner, an onboarding tour), as plain actions with no cursor, no frames, no pace and nothing in `meta.steps`; then the recorder opens `url` again and the take begins where the setup left it. A `type` step's text may be `{ "env": "NAME" }`, read at run time and never logged or stored; a literal typed into a password field is refused. A setup selector that never appears fails the take before anything is recorded. `--header name=value` (repeatable) puts a request header on every request the recording browser makes.

## 0.42.0

### Minor Changes

- 2ff0cd5: The recorder looks at what a signed-in take shows. After the page opens and after every step it reads the text visible in the viewport and reports the KIND of sensitive-looking thing it saw and where, never the string: an email address (demo domains excepted), something shaped like an API key or a JWT, a card number that passes the Luhn check, a masked card's tail. They land in `meta.exposures[]`, the `record` and `create` done events, the end of a rehearsal, `vos validate <take>` and the digest's `take.exposures`, as warnings.

  `actions.json` gains `mask: [{ selector, as?: "blur" | "text", text? }]`: hidden before the first frame is captured and kept hidden across navigations and re-renders, so the real value is never in a frame, never in the recording, never pushed. A mask whose selector reached nothing fails `--strict` and a rehearsal. `meta.masks[]` records each mask's hits.

### Patch Changes

- Updated dependencies [2ff0cd5]
  - @vosjs/studio-core@0.29.0

## 0.41.1

### Patch Changes

- 18b2d33: Four fixes from agents recording apps behind a login. `vos <verb> --help` prints that verb's usage lines and exits 0 instead of a one-line usage error. The rehearsal's `Next:` line carries `--storage-state`, `--browser-arg=` and `--allow-wall`, so the command it hands you records what it rehearsed instead of the sign-in page. The wall message says a wall is a session problem and not a script bug, and names every way past it, including a person signing in once with `npx playwright open --channel chrome --save-storage`. `vos help` lists exit 4.

## 0.41.0

### Minor Changes

- b46b867: `vos record`, `vos create` and `--dry-run` check where the first navigation landed before a frame is captured. A take that met a sign-in instead of the page it was asked for (a 401 or 403, an identity provider, a sign-in path, a sign-in form rendered in place) is refused with exit 4 and a sentence naming what was asked and where the recorder landed; a redirect elsewhere with no sign-in in sight is refused under `--strict` and warned about otherwise. The check runs before a re-record clears the old footage, so an expired session never costs the recording it failed to replace. `--allow-wall` records the page anyway, and `meta.wall` plus the digest's `take.wall` then carry the verdict.

### Patch Changes

- Updated dependencies [b46b867]
  - @vosjs/studio-core@0.28.0

## 0.40.0

### Minor Changes

- f53544a: `vos check` catches two programs that used to pass clean and then disappoint at render.

  `repeat: -1` on a tween is now a dialect error. GSAP answers an infinite repeat by giving the timeline its infinity sentinel, so the program's duration reads 10000000000 seconds instead of its real length and anything placed after that tween is unreachable. The compiled timeline already loops on its own, so the infinite repeat was never buying the loop it looked like it was buying. A finite `repeat` is untouched.

  A postprocessing chain that never applies `{ type: 'output' }` is now a warning, and so is one where that pass is not last. The output pass is what applies tone mapping and converts to the renderer's output color space; every pass before it works in linear space on a render target. A chain that simply stops after its last effect hands the screen an image the renderer never got to finish, so the same scene looks different with the chain than without it. The schema cannot see this — `postprocessing` is a list, and every ordering of a list is a valid list. Both composer chains are checked, and the message names which one it means.

- f53544a: A program push lands where `vos.json` says. A directory that tracks a vos now ITERATES it, so the loop the contract describes — fetch, edit, `vos check`, push, pull — finally needs no flags, and `--remix-of` is the one door that makes something separate. Before this, a bare `vos push config.json` read the tracked id as LINEAGE rather than as a target: the second push in a directory created a fresh vos remixed from the first, the third remixed the second, and a shelf filled up with "… remix remix" siblings while the vos anyone was actually editing never changed. `--vos <id>` still names a target outright, for a directory that tracks nothing or tracks something else. Create-only flags (`--title`, `--slug`) against a tracked directory are refused in words naming both doors, rather than being dropped on the floor — the ambiguity is real, and guessing at it is what caused the original defect. The decision is pure and tested (`programPushTarget`).

### Patch Changes

- Updated dependencies [f53544a]
- Updated dependencies [f53544a]
  - @vosjs/core@0.25.0
  - @vosjs/studio-core@0.27.0

## 0.39.0

### Minor Changes

- 9c20818: `vos record --dry-run` rehearses a script before a take is spent on it. A missed selector used to cost a full real-time recording and its encode to discover. A rehearsal runs every step against the real page, in order, because a later selector usually exists only after an earlier click, but captures nothing and writes nothing: the pointer lands instead of travelling, every pause is cut to a beat, and the take directory keeps its footage, its cut and its script exactly as they were. Selector lookups keep their whole timeout, so a miss in the rehearsal is a miss in the take. It prints each step with the rect it resolved, in capture px (the rects a pin or `vos callout --step` reads), and exits 2 on any miss or a first load that never reached networkidle. `--storage-state` and `--browser-arg=` apply to it.

## 0.38.0

### Minor Changes

- 0032bae: `vos callout --body-px <n>` is the body size on the delivered frame. The size used to be multiplied by the footage scale and then floored, so on a rich capture (a 2560-wide take on a padded frame sits near 0.6) both 14 and 21 printed the same 11 / 20 / 15 and the flag read as ignored: the richer the capture, the smaller the note. An explicit size is no longer rescaled; without the flag the grammar's default stands, a note sized to the app as seen. The verb now prints the three sizes it chose and the footage scale it measured, in words and in `--json` as `sizes`, so a floor is visible instead of silent. The usage line says what `--color` paints: the pin's mark and leader, never the kicker, which is `--accent`.
- 0032bae: A brand kit can name the hue its callouts speak in. `vos callout` coloured the kicker and the card from the kit's `accent`, and some brands reserve theirs: a recorder's red marks time and nothing else, so a note kicker in it broke the brand's own rule, twice over when the product's playhead was in the same frame. `BRAND.md` may now carry a `callout` role, which wins over `accent` (`--accent` still wins over both). The composer cannot know what a brand reserves; a role is how the kit says it.
- 0032bae: A flag a verb never read is no longer swallowed. The parsers accept any `--name`, so `vos frames <take> --at 3,5,8` used to write five evenly spread stills and exit 0: the flag is `--times`, and nothing ever looked at `at`. Every verb now records which flags it actually read, and a run that succeeded while ignoring one exits 2 and says so: the command RAN, which flag it ignored, the documented flag it most likely meant, and the flags the verb reads. Reading is recorded rather than declared per verb, so a real flag can never be refused by a list that drifted.
- 0032bae: `vos push <take> --vos <id>` does what it says. A take push read its target from `vos.json` and nowhere else, so `--vos` on a directory without one was ignored and a second vos was created, silently, every time a take was re-recorded from scratch. It now ADOPTS that vos: the head is read, named as the base, and the take becomes the next version. `vos pull` was never the answer for this take, because it writes the hosted doc over the local one. `--vos` that disagrees with `vos.json`, and the flags only a program push reads (`--slug`, `--desc`, `--tags`, `--base`, `--remix-of`), are refused before anything uploads.
- 0032bae: `vos record` and `vos create` take `--browser-arg=<switch>`, repeatable:
  extra Chromium switches for the recording browser. A switch starts with
  `--`, so it is written with `=`, and every one given is kept, in order.

  Some product surfaces cannot be reached from a clean context. A recorder
  page needs a fake capture device to get past a permission prompt, and an
  extension page needs the extension loaded. The switches pass through to
  `chromium.launch` verbatim.

- 0032bae: `vos record` and `vos create` take `--storage-state <file>`: a Playwright
  storage state, so the recorder drives a SIGNED-IN product.

  Recording a demo of anything behind a login needed the sign-in to be part of
  the script, which is impossible when the flow is an emailed code, an SSO hop
  or a passkey. The flag hands the recorder a session that already exists, the
  way a person would arrive at their own app. Export one from a real browser,
  or with `context.storageState({ path })`.

- 0032bae: `vos record` and `vos create` release the screencast frames once the recording is encoded. The JPEGs are the bulk of a take (one hero take was 437 MB of a 452 MB directory) and nothing needs them afterwards: `vos digest` reads frames from them when present and from the video otherwise, which is the path every pulled take already runs on. They are dropped only after the recording exists and has bytes, so a failed encode never costs the only copy of the footage. `--keep-frames` keeps them.

### Patch Changes

- 0032bae: `vos brand` and `vos callout` write a face under the name the hosted catalog carries. A site ships `Inter Variable` or `Lexend Variable`, which is what a page's computed style reports, while the catalog hosts the same family as `Inter` or `Lexend` and a render page registers it under that name. CSS written with the site's name matched nothing and fell back to a system stack, silently on the fleet. The suffix is dropped where the name is written, only when the catalog hosts the base family; a family it does not host is left alone.
- 0032bae: `vos validate` says when a layer outlives the footage. A recording's output runs to the end of its last visual clip, on purpose, so words can play after the footage. The same rule meant a layer left behind by a trim silently lengthened the render, and the clip ended on bare backdrop with a note floating on nothing. The lint caught an out-of-range zoom and had no check for this at all. It is a warning and never a problem, because a problem would refuse every legacy end card; a freeze counts as footage, so an end card over its freeze stays silent.

## 0.37.0

### Minor Changes

- 01d7d75: A take's media is named and declared by its bytes, never by its name

  `vos fetch --media` wrote every recording to `recording.webm`, and `vos push`
  then declared that file `video/webm` whatever it held. A hosted take whose
  footage is mp4 under a `.webm` name (the in-page recorder remuxes to mp4 and
  keeps the name) therefore round-tripped into an asset typed webm holding mp4
  bytes, and every render of the new version died in the video element with a
  format error.

  The bytes now decide, at each place a claim used to be believed:

  - A pull sniffs the container it downloaded and names the file for it
    (`recording.mp4`, `mic.m4a`, `media/<id>.png`), so the take directory never
    holds a file whose extension lies. Files are streamed to a `.part` sibling
    and renamed, so a failed transfer leaves nothing behind.
  - A take directory tolerates any container: `takePaths().recording` resolves
    what is on disk, and render, frames, digest, plan, open and push all read the
    resolved name. `record` still writes WebM.
  - A push declares the type it finds in the bytes and corrects the uploaded
    filename to match, saying so.
  - The local take server serves by signature, so a page can decode a take
    whatever it is called.
  - `vos validate <take>` warns when a take's footage and its name disagree, and
    names the rename that fixes it.

  A name or a Content-Type is only ever the fallback for bytes that say nothing
  (an SVG, a recipe), so a name is corrected only on positive evidence.

## 0.36.0

### Minor Changes

- 0e1aa3d: `vos push` sends a long recording in parts.

  A request body has a ceiling the platform cannot raise from inside a
  handler: the edge refuses anything past it before the request arrives, with
  its own error page rather than a worded refusal. A screen recording of any
  real length clears that ceiling at any watchable bitrate, so pushing a take
  of more than a couple of minutes failed with a bare status and nothing to
  act on.

  A file past 32 MB is now declared, sent as parts, and sealed. The part size
  comes from the platform's reply rather than a constant here, so the split
  can change without a CLI release. Quotas are weighed at the declaring call,
  before a byte moves, so a refusal costs nothing and arrives in words; the
  content-addressed dedupe answers there too, so re-pushing a hosted take
  still sends nothing at all. A part that fails transiently is retried, and
  an upload that cannot finish hands its parts back instead of leaving them
  held.

  Applies to the take's recording and to the other media a document keys
  beside it. Small files still go in one request, unchanged.

## 0.35.0

### Minor Changes

- 9ad8984: Camera styles re-founded on the stage camera at 60 fps. `focus`, `cinema`, `snappy` and `cut` are re-timed in the default's traced curve family with two structural rules: a chain gap never sits below its pump-free floor (`pumpFreeChainGap`; `resolveZoomStyle` raises an override that does), and the lowering fits a ramp longer than its span to the room it has, never below `RAMP_FLOOR` (0.14 s), instead of compressing it into a one-millisecond cut. Levels come down to the reference field (snappy 2.5 → 2.2, focus and cut 2.2 → 2.0), holds gain a beat, and every style's tilt track moves at its own zoom tempo so a lean lands with its zoom. `keynote` and `drift` are retired names: they resolve to `glide` + medium tilt and `cinema` + subtle tilt, `migrateHostedDoc` (docSchemaVersion 5) rewrites a stored document onto the pair, and `vos validate` warns. `none` spells its camera as the default's, never a frozen copy. The planner never dwells on the opening run (the cursor parked before its first move), which had opened six of eight real takes on a corner zoom at the ceiling.

### Patch Changes

- Updated dependencies [9ad8984]
  - @vosjs/studio-core@0.26.0

## 0.34.0

### Minor Changes

- a56a2a5: The recorder's pace is the script's. A pointer gesture (the travel to a target, a drag) is driven by the clock: its position is a function of the elapsed time and it ends when its duration has elapsed, so a page that answers each pointer sample slowly (a slider re-rendering per move) costs samples, never seconds. The pointer travels at a hand's pace (0.7 ms per px, 250 to 800 ms). Typing is paced by the clock at `delayMs`. The fixed sleeps are gone: a selector lookup settles only when it scrolled the page, the press is 80 ms lead and 70 ms hold, and the settle after a click, a type or a scroll is data (`ms` on the step, defaults 150, 150 and 200), the script's own `wait` steps carrying the pauses that mean something. `vos record` ends with a pace line (what the script asked, what the gestures added, what the page cost, the steps that ran slow) and the `--json` done event carries it as `pace`. Measured on the same tweakcn script: 41.2 s before, 26.2 s after, with hovers from 2× to 1.4× of their ask and drags from 4.8× to 1.7×.

## 0.33.0

### Minor Changes

- bca523a: The callout grammar: three shapes a viewer learns once (`note`, `tag`, `code`) composed from the product's register by the distinguishability rules (the card inverts the app's value in the product's hue, keeps the accent for the kicker, sets its title at 1.35× the app's body as seen on screen, lifts on a real shadow and a hairline, rises in and fades out). studio-core exports `calloutClip` and the starters lead with the three shapes in the house register; `pinCandidates` lists the steps an unpinned layer could name.

  `vos callout <take> <note|tag|code> --step <id> …` writes a callout in the grammar from `BRAND.md` beside the take (or `--ground`/`--accent`), with its window from the step's output extent (a beat after the press, cut short by the next scroll or navigation), its type scale from the camera at its start, pinned to the step. `vos validate <take> --picture` renders the footage under every html layer and reports the ΔE between the card's ground and what it covers (under 8 a problem, under 16 a warning); an unpinned html or media layer whose window holds a step with an element gets the pin named in a warning.

### Patch Changes

- Updated dependencies [bca523a]
  - @vosjs/studio-core@0.25.0

## 0.32.0

### Minor Changes

- 1ae7be2: Pinned layers: an overlay clip may name its referent (`pin: { step | press | rect, side?, gap?, mark?, leader?, color? }`) and is placed beside it, following it as the camera moves. The lowering resolves the referent (a recorder step's element rect, the press nearest a source second, or a rect in video fractions) through the frame's camera into the clip's motion track, chooses the side once (the first of right, left, below, above that fits through the layer's life) and clamps the layer inside the frame; the layer keeps its screen size. A `mark` (`ring` or `underline`) is painted on the referent inside the card's zoom transform; a `leader` draws a hairline from the layer's near edge to the referent. `transform.x/y` stay the fallback for a pin that cannot resolve.

  The recorder keeps every hover, click, type and drag step's element rect on `meta.steps[].rect`; an older take resolves a step pin from the presses inside the step's window. `vos validate` refuses a pin that names nothing (an unknown or skipped step, a step that touched nothing, a pin naming two referents, a rect in pixels) and warns when a scroll or navigation inside the layer's window may have moved the referent, or when the frame has no room beside it. The framing warning about a layer sitting over the clicked element now tests the layer's box against the element as the camera shows it, for every layer kind, and names the fix.

### Patch Changes

- Updated dependencies [1ae7be2]
  - @vosjs/studio-core@0.24.0

## 0.31.1

### Patch Changes

- a40481e: Drags are followed. A press that travels before its release (a slider thumb, a scrubber, a thing moved across a canvas; `dragsFromTrack`, ≥ 1.5 % of the frame width over ≥ 0.2 s) plans one follow span at the style's new `dragLevel` (`g{n}`, `focusMode: 'auto'`) from the press to the release, and its press leaves the click clusters. Inside any follow span the lowering bakes a path sample every 0.1 s at the pointer's smoothed position for the whole press (`FollowEvent.path`), and the zoom track pans through them linearly after a glide into the first, so the camera moves with the pointer instead of waiting for it to leave the dead zone; the dead-zone follow resumes from the release. Under the stage camera the path is clamped to the cover band like any focus.
- Updated dependencies [a40481e]
  - @vosjs/studio-core@0.23.0

## 0.31.0

### Minor Changes

- 89eaf07: The stage camera: `frame.camera: 'stage'` makes a take's zoom a camera instead of a magnifier. The card scales and slides so the zoom's focus lands at the frame's centre (blended in over the first 0.3 of level, so level 1 stays the identity), the focus is clamped only so the card still covers the central 80 % of the frame, and past the card's edge the frame shows the ground, radius and shadow. New takes open on it (`BASE_FRAME_STYLE`); a document without the field keeps the clamped magnifier it was cut with, byte-identically. `zoomView`, `zoomViewport`, `focusForViewportCentre`, `cameraModel` and `cameraCentring` are the camera-aware layout helpers; `focusBounds`, `clampFocus`, the digest's `zoomWindow` / `zoomCoversRect` and the CLI's framing lint take the model. The doc schema and `vos validate` know the field.

### Patch Changes

- 2e4acb1: `cursor.style: 'arrow'` draws an OS-style pointer (a black arrow with a white edge, its tip on the recorded point) in place of the white dot, in the card and across a transition's ghost alike; click effects bloom under the tip. New takes open on it (`projectFromArtifact`); `DEFAULT_CURSOR_STYLE` and every stored `'default'` keep the dot. The doc schema's cursor description names the field.
- Updated dependencies [2e4acb1]
- Updated dependencies [6c0d4d7]
- Updated dependencies [89eaf07]
  - @vosjs/studio-core@0.22.0

## 0.30.1

### Patch Changes

- Updated dependencies [5c00f8f]
  - @vosjs/studio-core@0.21.0

## 0.30.0

### Minor Changes

- d339264: HTML layers: two rungs. **Images by URL**: an image the source names on `https://assets.vos.so/` (`<img src>`, `url()`) is fetched by the page and inlined the way faces are, keyed by URL in the same cache, so a design system's hosted icon paints; the lint now names any other host as one that paints blank. **Live layers** (`live: true`): the picture is a function of clip-local time. CSS `@keyframes` inside the layer are scrubbed to `t` (paused, delayed by `-t`), and `{{t}}` / `{{data.<name>}}` placeholders in the markup and CSS fill per frame from the clock and the clip's `data`, so a counter, a progress bar or a typed line come out on the timeline's clock in the preview and in every export chunk alike. One rasterize per frame while on screen, keyed by the moment on a 60 Hz grid, one picture per clip in the cache, the last landed picture drawn while the next composes; in capture the build rides the frame settle so the export is exact. A still layer is byte-identical to before. `vos validate` reads `live` and `data`, warns on an authored `animation-delay` under `live`, on placeholders in a still, and no longer on `animation` under `live`.

### Patch Changes

- Updated dependencies [d339264]
  - @vosjs/studio-core@0.20.0

## 0.29.1

### Patch Changes

- 12ad384: A program directory pushes whole: a fresh `vos push` of a `config.json` with a `doc.json` beside it now carries the program document (it rode the version path only, so the vos it created had no doc), and both push paths store the COMPOSED config, the studio's own save shape, so the fleet renders a layered program's layers in its still and preview instead of the ground alone. A template may be a program document: `--with` a one-layer member on the shelf lays its layer instead of throwing on the segments it never had.
- Updated dependencies [12ad384]
  - @vosjs/studio-core@0.19.1

## 0.29.0

### Minor Changes

- 9ebcc7f: `doc.json` accepts a `kind: 'html'` overlay clip (`html`, `css`, `box`, `bleed`, `fonts`): `vos validate` runs the layer's gate and says in words what would silently not paint, `push` and `pull --media` pass it through untouched (it has no key and is never an upload), and a template's html clips apply with nothing to swap.

### Patch Changes

- Updated dependencies [9ebcc7f]
  - @vosjs/studio-core@0.19.0

## 0.28.1

### Patch Changes

- Updated dependencies [7282032]
  - @vosjs/core@0.24.0
  - @vosjs/studio-core@0.18.1

## 0.28.0

### Minor Changes

- df692d7: Transitions at a boundary. A footage clip's `anim` says how it meets the clip beside it (`exit` at the boundary after it, `enter` at the one before: `slide`, `fade`, `scale` or `none`; a slide names its `side`, a step its `seconds`), and the card's own enter gains `slide`. The lowering turns every boundary that moves into a record in output seconds; the incoming clip plays live while the outgoing card, frozen on its last frame, moves away on a second plane fed by a ghost element (so a cold seek in an export chunk decodes it like any frame, and one recording can be both cards at a page change); the camera rests through the window; one cursor dot crosses in frame space. The recorder marks steps that changed the page's URL, `vos plan` proposes a transition at each (`transitions:` in LAUNCH.md or `--transitions`), and `vos validate` lints the kinds and refuses a transition longer than half the shorter clip.

### Patch Changes

- Updated dependencies [df692d7]
  - @vosjs/studio-core@0.18.0

## 0.27.0

### Minor Changes

- 20e8b1a: Many cards in the schema and the lints: a media overlay's `key` may be `media:<id>` (a document media, with its facts) and `frame` makes it a card (a browser bar, a lean, the layered shadow); `vos validate` names a stranger reference and a foreign card field; a push never treats a media reference as a take file.

### Patch Changes

- Updated dependencies [20e8b1a]
  - @vosjs/studio-core@0.17.0

## 0.26.0

### Minor Changes

- e0e0b2c: `still` in doc.json (the frame that stands for a take, output seconds), `vos plan --still <t>` and LAUNCH.md `still:`, `vos frames --at-still`; the kit's card stills read the same derivation as the shelf's cover; an end card keeps a freeze the take owns at its end.

### Patch Changes

- Updated dependencies [e0e0b2c]
  - @vosjs/studio-core@0.16.0

## 0.25.1

### Patch Changes

- fa700ab: An end card laid on a take of many media freezes the LAST clip on its own media: the trailing freeze a template carries (`applyTemplate`) and the one `vos plan` proposes name the media under the last clip, instead of landing their seconds on the primary's footage.
- Updated dependencies [fa700ab]
  - @vosjs/studio-core@0.15.1

## 0.25.0

### Minor Changes

- 9011941: `media[].frame`: a media's own card (placement and size, the bar, the corner, the shadow, the border, the cover fit and its focus) in the schema, linted to the card-owned fields.

### Patch Changes

- Updated dependencies [9011941]
  - @vosjs/studio-core@0.15.0

## 0.24.0

### Minor Changes

- 07eaaea: Many media in one take: `doc.json` carries `media[]` (the take's other recordings, each the `source` shape with an `id`) and `media` on a segment and on every source-anchored span; the schema and the lints know them (a span is measured against its own media's length, an unknown id is a problem), `vos plan` proposes zoom and speed spans on every media from its own cursor track, and `vos push` and `vos pull --media` carry every media's recording and sidecars through the recording door.

### Patch Changes

- Updated dependencies [07eaaea]
- Updated dependencies [07eaaea]
  - @vosjs/render-core@0.2.5
  - @vosjs/studio-core@0.14.0

## 0.23.0

### Minor Changes

- ed184a1: A template ref resolves on vos.so's official shelf by title as well as by id or slug (`--with "End card"`, `--style "Split cover, landscape"`), and the end card `vos plan` proposes when `LAUNCH.md` leaves `endCard` on or unsaid is the official `End card` template, laid at the end and stamped `from: endcard`; the house clips stand in offline. A template stamped `from: endcard` is the end card: `endCard: none` drops it and a re-plan replaces it.

## 0.22.0

### Minor Changes

- e4328d2: The card is on screen exactly while its clip runs (the footage, freezes included) and is gone after it, like every layer: past the footage the clips play over the ground alone, and the card's `anim.exit` plays over the clip's last seconds and ends gone (a recede steps back first and fades last). An end card is a freeze of the last frame under its words: a legacy `endCard` migrates to one, the house end card writes one (`from: 'endcard'`), a template that ends on a freeze lays it onto the take with its clips, and a loop drops it with them. A freeze takes `from`.

### Patch Changes

- Updated dependencies [e4328d2]
  - @vosjs/studio-core@0.13.0

## 0.21.0

### Minor Changes

- 680fc50: A freeze is a retime primitive beside the speed spans: `doc.freeze` holds source moments frozen for output seconds, anywhere in the footage, placed by the lowering as rated pieces from one seam (`placeFreezes`), drawn by a `freezeLane` on the same row as the speed bands, and read as the rest where the last one begins. A segment's `hold` is the legacy spelling, migrated on read into a freeze at that segment's end (hosted documents step to schema version 4). The CLI's schema and lints take `freeze`, `plan --reuse` re-times freezes like the manual spans, and `plan --style <poster>` carries the trailing freeze.

### Patch Changes

- Updated dependencies [680fc50]
  - @vosjs/studio-core@0.12.0

## 0.20.0

### Minor Changes

- 6c4fb1b: The CLI writes the one animation vocabulary and assembles templates.

  - `vos plan` proposes the card's `anim.enter` (never `frame.entrance`), lays the templates the recipe names at their anchors (`LAUNCH.md` `with: <ref>[@end|@start|@step:<id>|@<seconds>], …`, `--with` repeatable, `endCard: <ref>` at the end; a ref is a doc.json, a take dir or a vos id) with the release's words and the brand's mark patched in by id and every clip stamped `from`, writes the house end card as clips after the footage plus a card exit (`from: 'endcard'`) when `endCard` is on or absent, and gives the captions `anim`. A previous cut carried by `--reuse` is read into the vocabulary first.
  - `vos deliver`'s loop mechanics drop the card's `anim`, every clip a template placed and the captions; the cuts and the stills read the output's end (the clips after the footage included) rather than the footage's.
  - `vos validate` warns on the older spellings (`frame.entrance`, `endCard`, a clip's `enter`/`exit`/`fx`, a prop's `animation`), which are read into `anim` on the way in.

## 0.19.0

### Minor Changes

- 58a9812: One animation vocabulary on every visual primitive, and the output ends at the last clip.

  - `anim` (`enter`, `exit`, `idle`; a kind, or a step with its seconds and, for words, the per-unit grammar) on the card (`frame.anim`), on text, image and video clips, and on props. `frame.entrance`, a clip's `enter`, `exit` and `fx`, and a prop's `animation` are read into it on migration and lower to the same picture; the fields stay accepted as legacy input for one cycle.
  - The output lasts until the last visual clip ends (`docOutputDuration`, the lowering's `duration`); past its footage the card holds its last frame at the pose its `anim.exit` settled into (`recede` keeps it small and dim behind whatever plays after it, `fade` takes it out), and a `hold` stays the freeze primitive. A document that ends on its footage lowers byte-identically. Audio never extends the output.
  - `doc.endCard` migrates on read into clips placed after the footage (stamped `from: 'endcard'`) plus a card `exit` of `recede`, so an end card is nothing but primitives a timeline can show and a person can retype in place. `expandEndCard` survives, deprecated.
  - `from` on overlay, prop and audio clips: the template that placed them, provenance the lowering never reads.
  - `applyTemplate(template, take, { at, words, keys, from, look })`: a template is a plain take document on a shelf, applied at an anchor (`start`, `end`, or an output second) with the release's words and keys patched in by id; `clipsFrom` and `dropTemplate` read and remove what one template placed. `copyLayout` stays, and a layout's frame fields now carry the card's `anim` in place of `entrance`.
  - `docSchemaVersion` 3; `migrateHostedDoc` rewrites a recording document's motion spellings into the vocabulary.
  - The CLI's schema and `vos validate` accept `anim` and `from`, checked per primitive (the card cannot typewrite, a word cannot tilt in, only a prop idles).

### Patch Changes

- Updated dependencies [58a9812]
  - @vosjs/studio-core@0.11.0

## 0.18.0

### Minor Changes

- ea7f169: A poster is a document, and `vos deliver` renders it. A layout is a poster document on a shelf, never a name the document learns: studio-core gains `copyLayout` (and `copyStyle(from, to, { layout: true })`), which carries an exemplar's card placement and presentation (`LAYOUT_FRAME_FIELDS`), its `stage-*` clips by id (a same-id text clip keeps the words this take already has, an image clip keeps its own key or takes one handed in), its rest lean as a whole-take `rest` span where the take has no tilt spans, and its trailing hold; `layoutOf` reports what a document carries, and `docRestTime` is the one convention for THE REST (the trailing hold's start, null with an end card), for every still-taking surface. `vos plan --style <poster>` carries the layout and patches the release's words into the stage clips (LAUNCH.md's headline and kicker roles, BRAND.md's wordmark, or `--headline` and `--kicker`); the brand's mark is fetched into `<take>/brand/` for the layout's `stage-mark` and the end card. The cut's MOTION is the document's too: `vos plan` proposes the card's entrance, the end card, a caption per actions.json step, a music bed and click sounds from LAUNCH.md's roles on a fresh plan (`--motion` re-proposes onto an existing doc.json, replacing only its own ids and fields), so the studio shows exactly what the kit renders and a deleted proposal stays deleted. `vos deliver` composes nothing any more: card-genre destinations render from the poster document of their aspect class (landscape, square, portrait, tile), found beside the take as `poster/<class>/doc.json` (`poster/doc.json` serves every class) or named in LAUNCH.md (`poster: <path>`, `poster-<class>: <path>`; a path to a doc.json, or to a pulled poster take that renders over its own footage), at the document's rest; kit.json records `source: 'poster'`, the class, the file, the vos it tracks, and the shot rect and text boxes read from the document, which `vos validate --picture` checks. A class with no document is the take's own frame, said once. Deliver applies each video destination's mechanics and no taste: the README loop drops the entrance, the end card, the captions and the sound; a channel that autoplays muted drops the bed; the 9:16 cut reframes and follows the camera. Removed: `--poster`, `--shot-time`, `--poster-time` and the bundled template and stage legs from `deliver`, whose `--headline`, `--kicker`, `--music`, `--entrance`, `--end-card`, `--captions` and `--clicks` move to `plan`.

### Patch Changes

- Updated dependencies [ea7f169]
  - @vosjs/studio-core@0.10.0

## 0.17.4

### Patch Changes

- de94195: mediabunny moves from 1.27.3 to 1.55.7 everywhere it is pinned: the capture-video template's importmap, the recording composition's WebCodecs provider, the render harness's mux and the CLI's render and encode pages. Explicit bitrates render as before; a subjective quality (`QUALITY_HIGH` and friends) now means constant quality, which halves a screen recording's file for the same picture.
- Updated dependencies [de94195]
  - @vosjs/core@0.23.5
  - @vosjs/studio-core@0.9.1
  - @vosjs/render-core@0.2.3

## 0.17.3

### Patch Changes

- b858500: `vos render` decodes a take's recording through the WebCodecs sequential provider (frames by PTS, the recording kept as a Blob) instead of an element seek and a settle wait per frame. A 14 s take at 2560×1440 rendered in 9.8 s where it took 59.6 s; the element path could also land footage a frame late in fast motion, which the by-PTS path does not.

## 0.17.2

### Patch Changes

- Updated dependencies [2649873]
  - @vosjs/core@0.23.3
  - @vosjs/studio-core@0.9.0

## 0.17.1

### Patch Changes

- 48b0f03: A tilted card no longer shows the backdrop through its own edge when the camera is zoomed (or the card is bled past the frame, or it recedes under an end card). The card layer's canvas and plane now grow by exactly how far the pose lets the frame see past its edges, derived from the stage geometry at the live aspect from the tilt and card-pose tracks (`cardVisibleExtent`, `cardOverscanFor` in `@vosjs/studio-core`), replacing the fixed 1.25 overscan that applied only to bled insets.
- Updated dependencies [48b0f03]
  - @vosjs/studio-core@0.8.0

## 0.17.0

### Minor Changes

- c2c6b8a: The brand's mark is placed, not only recorded. `vos brand` prefers a bare mark the site names in its design.md over a favicon or app icon (which carry a tile) and records the on-dark twin as `logoOnDarkUrl`; `vos deliver` fetches the mark into the take's `brand/` folder (a site's logo URL rarely carries a CORS header, and a cross-origin image taints the canvas), reads its aspect from the bytes, and composes the site's own lockup: the mark beside the wordmark on the stage cards, alone in a wordless tile's top band, and above the wordmark on the end card (`endCard.mark`); a wide mark, a stylised wordmark asset, stands in for the word. A dark ground takes the on-dark twin or keeps the word alone.

### Patch Changes

- Updated dependencies [c2c6b8a]
  - @vosjs/studio-core@0.7.0

## 0.16.0

### Minor Changes

- c10176b: Stills render supersampled: a destination under 1800 px on its long side renders at two or three times its pixels and downscales once with the browser's high-quality resampler (`stillSupersample`), so a 440 px store tile is sharp instead of one bilinear tap away from a 1920 px recording. The stage's headline is the brand's display face (a serif only when the brand's is one) set at -2% tracking, and its words carry no shadow. The baked poster shot's shadow is two low-alpha layers.

### Patch Changes

- Updated dependencies [c10176b]
  - @vosjs/studio-core@0.6.0

## 0.15.0

### Minor Changes

- 5dc27dc: The split cover renders as a STAGE by default: the take's own card leaning in perspective with its chrome, radius and shadow on the brand's ground, bled off the right and the bottom, beside a serif headline column (the brand's display face when it is a serif, else Fraunces); `--poster split-cover` keeps the program template. Composed cards sharing one frame is a note, not a problem; `vos judge` counts a tie as a half.

## 0.14.0

### Minor Changes

- c6fdb8f: The release kit composes. studio-core: `frame.inset` (per-side card placement as fractions, a negative side bleeds), `frame.shadowContact` and `frame.shadowColor`, a pure `look` module (plate, gradient, dark; `lookFromBrand`, `cardInset`, `applyLook`), `frame.entrance` (tilt-in, pull-out, rise) lowered into the tilt or zoom track's head plus a card-pose track, a segment `hold`, `doc.endCard`, `frame.focusFollow`; the channel specs carry a word policy, a safe rect and a default poster template per destination.

  CLI: `vos deliver` presents cards and cuts in a look read from `BRAND.md` beside the take (or `--look`), picks its still moments from the step timeline and drops blank or duplicate frames with the reason, renders every card destination from a bundled poster template (`split-cover`, `card-on-gradient`) filled with the brand's colours and faces and `LAUNCH.md`'s headline, bakes the shot as an object, and plans each video by kind (entrance, end card, beat captions from `actions.json`, a music bed and click sounds where the channel plays sound, the 9:16 reframe). `vos validate <kit.json> --picture` reads what each asset looks like (blank, duplicate, subject, separation, halfsize, sliced, safe, contrast, firstlast) with a code, a fix hint and a box. `vos judge <kit.json> --against <manifest>` composes pairwise sheets beside a reference set and reports the win rate. `vos brand` writes a `look` role.

### Patch Changes

- Updated dependencies [c6fdb8f]
  - @vosjs/studio-core@0.5.0

## 0.13.1

### Patch Changes

- 598cec7: `vos deliver --composed` parses as a bare flag (it used to demand a value), `vos help` lists `vos actions` and says the recording cap is read live, and the README documents every verb and flag the binary accepts.
- 4dbb8ed: `vos pull <take> --check` reports what changed without writing, and `--since <versionId>` walks the changelog from a base you name, on the take path as the help always said. Every engine verb now tells a take from a program directory by what its `doc.json` carries, so a program directory that holds a program document renders as the composed program (its layers and tween edits ride) instead of dying in the take renderer; a take handed to `still`, `info` or `check` is refused in words that name the take pipeline.
- Updated dependencies [598cec7]
  - @vosjs/core@0.23.2
  - @vosjs/elements@0.8.1
  - @vosjs/timeline@0.4.1
  - @vosjs/tween@0.8.2
  - @vosjs/editor@1.3.1
  - @vosjs/studio-core@0.4.1
  - @vosjs/render-core@0.2.1
  - @vosjs/shared@0.4.1

## 0.13.0

### Minor Changes

- d4b1f0f: `vos record` and `vos create` read the hosted recording cap live from the platform's public `GET /api/limits` before a take (the caller's own plan when a key resolves), so a change on the platform reaches the next take without a release. The built-in 30 minutes is the offline fallback, said in words when it applies; `--max-duration` overrides either.

## 0.12.0

### Minor Changes

- baaa9c8: `vos record` states the hosted recording cap from its own constant (`--max-duration` still overrides it); the plan table it used to read left `@vosjs/shared`. `vos digest` reports `tokensEstimate` (the old `tokensEstimateClaude` name stays in the JSON for one minor).

### Patch Changes

- Updated dependencies [baaa9c8]
- Updated dependencies [baaa9c8]
  - @vosjs/shared@0.4.0
  - @vosjs/studio-core@0.4.0

## 0.11.1

### Patch Changes

- Updated dependencies [7b25557]
- Updated dependencies [7b25557]
  - @vosjs/render-core@0.2.0
  - @vosjs/shared@0.3.0
  - @vosjs/studio-core@0.3.1

## 0.11.0

### Minor Changes

- 007529f: The backdrop a new take opens on is the host's pick, not the document model's. `@vosjs/studio-core` keeps the mechanism only: `withBackdrop(frame, backdrop)` and `backdropMedia(backdrop)` write a loop and its ground onto a frame, `BASE_FRAME_STYLE` is exported as the frame with no backdrop, `DEFAULT_FRAME_STYLE` is that bare frame, and `projectFromArtifact(artifact, url, { frame })` opens a take on whatever frame the host hands it (the browser bar is still derived from the footage). `DEFAULT_BACKDROP`, `BACKDROP_DEFAULT_ON`, `defaultBackdropMedia` and `withDefaultBackdrop` are removed. The stub compositor tests build on `BASE_FRAME_STYLE`.

  `vos record`, `vos create` and `vos plan` open a fresh take on the platform's house backdrop: the first ready loop of `GET /api/backdrops` (the set the studio publishes), with its poster, period and ground. `--background <slug|url|none>` picks another or none; when the set cannot be read the take opens on the bare frame and the command says so. A `--style` or `--reuse` reference's frame still wins.

### Patch Changes

- Updated dependencies [007529f]
  - @vosjs/studio-core@0.3.0

## 0.10.1

### Patch Changes

- Updated dependencies [a3ab9f8]
  - @vosjs/shared@0.2.0
  - @vosjs/studio-core@0.2.1

## 0.10.0

### Minor Changes

- 14799a9: A deleted planner proposal stays deleted. `doc.rejected` records the lane and the source extent of an `auto` zoom, tilt or speed span that was removed (its step anchor along with it), and every re-plan drops a fresh proposal that lands on it: `vos plan`, `plan --reuse` (which re-times the rejections onto the new footage the way it re-times manual spans) and the studio's re-plans through the new `isRejected` / `withoutRejected` / `rejectSpan` helpers. `vos validate` lints the list; `schema/doc.schema.json` documents it.

### Patch Changes

- Updated dependencies [14799a9]
  - @vosjs/studio-core@0.2.0

## 0.9.2

### Patch Changes

- e2f6b24: A type step takes `focus: false`, and a converted `press Enter` uses it, so the keystroke that submits a field no longer clicks it a second time and rings a click effect on empty space beside the text.

## 0.9.1

### Patch Changes

- e9c403c: The library surface exports the take server (`startTakeServer`, `waitForPageDone`, the `TakeServer` type) and `RECORDING_NAME`, so a script that serves a take directory to a render page the way `vos open` does no longer needs the package's internals.

## 0.9.0

### Minor Changes

- 62ac21e: One package, every verb. The take pipeline and the vos.so verbs that shipped as `@vosso/vos-plugin` (record, plan, digest, frames, deliver, brand, validate, actions, open, fetch, push, pull, login, duplicate, folder, asset, recipe) now live inside `@vosjs/cli`: `npm i -D @vosjs/cli` is the whole install, `vos help` lists them under the engine verbs, and the delegate-on-unknown seam, the plugin manifest handshake and the "install the plugin" error path are gone. The three libraries under them publish as `@vosjs/studio-core`, `@vosjs/render-core` and `@vosjs/shared`. `@vosso/vos-plugin` ships once more as a forwarding shim that says so.

## 0.8.5

### Patch Changes

- f17ca0f: `vos still` refuses a `.png`/`.jpg` output name in words: the capture template writes WebP, and a still named `.png` shipped WebP bytes under a lying extension, which stores refuse as a mislabelled image.

## 0.8.4

### Patch Changes

- Updated dependencies [f02a80f]
  - @vosjs/core@0.23.0
  - @vosjs/tween@0.8.1

## 0.8.3

### Patch Changes

- Updated dependencies [d621857]
- Updated dependencies [d621857]
  - @vosjs/core@0.22.0
  - @vosjs/elements@0.8.0
  - @vosjs/tween@0.8.0

## 0.8.2

### Patch Changes

- Updated dependencies [a165ecb]
- Updated dependencies [cf84b4c]
- Updated dependencies [ab92044]
  - @vosjs/core@0.21.0
  - @vosjs/elements@0.7.1

## 0.8.1

### Patch Changes

- 8b601ec: `VosConfigJson` requires `version` again, and authoring gets its own type.

  The canonical shape is the one that gets stored, served and read back later,
  and it always carries a version. Typing the field optional described the
  exception (a config being written and played right now) as though it were the
  rule, and told every TypeScript author the field was theirs to skip.

  - `VosConfigJson.version` and `VosConfig.version` are required.
  - `AuthoredVosConfigJson` is the new authoring shape: the canonical one with
    `version` optional. `compileVosConfig` takes it, because playing a config is
    transient and watched.
  - `migrateConfig` is the bridge, and its overloads say so: an authored config
    in, a canonical one out. Untrusted JSON in returns untrusted JSON with a
    guaranteed `version` and no claim about the rest.
  - `vosConfigJsonSchema` requires `version` again. Every caller already migrates
    before parsing, so the schema describes the canonical shape and
    `migrateConfig` is the single tolerant door.

- Updated dependencies [8b601ec]
  - @vosjs/core@0.20.0

## 0.8.0

### Minor Changes

- 880b4ee: Config version 2 is the floor. The v1 migration is removed.

  The engine was never public at v1: `migrations.ts` arrived in the first public
  commit already reading `CURRENT_CONFIG_VERSION = 2`, so no config outside
  vos.so was ever authored against v1, and the last v1 artifact there has been
  carried forward.

  - `migrateConfig` refuses a v1 config (`No migration from config version 1 to
2.`) instead of migrating it. The migration map is empty but kept: a future
    v2 to v3 registers there and the loop runs it unchanged.
  - `vos check` reports a v1 config as an error, and now warns when a config
    declares no version at all: it plays locally, but a host that stores configs
    refuses it.

### Patch Changes

- Updated dependencies [1d29a86]
- Updated dependencies [880b4ee]
  - @vosjs/core@0.19.0

## 0.7.1

### Patch Changes

- Updated dependencies [26e8d41]
  - @vosjs/core@0.18.0

## 0.7.0

### Minor Changes

- 2543f59: The CLI is now engine-only: `render` / `still` / `info` / `check` / `preview` / `versions`, local and account-free. The platform verbs (`fetch` / `push` / `pull`) moved to the vos plugin (`@vosso/vos-plugin`, npm), next to the service they talk to — installed plugin verbs surface through `vos <verb>` exactly as before via a new delegate-on-unknown seam, appear in `vos help` through the plugin's manifest, and get a version row in `vos versions`. Existing installs keep working: the earlier plugin package names still resolve as fallbacks, and `vos voila <verb>` remains a hidden alias.

## 0.6.4

### Patch Changes

- Updated dependencies [beb07a0]
  - @vosjs/core@0.17.0
  - @vosjs/elements@0.7.0

## 0.6.3

### Patch Changes

- Updated dependencies [0fb1305]
  - @vosjs/core@0.16.0

## 0.6.2

### Patch Changes

- Updated dependencies [77fa2c8]
  - @vosjs/elements@0.6.0
  - @vosjs/core@0.15.0

## 0.6.1

### Patch Changes

- Updated dependencies [f49ab19]
  - @vosjs/elements@0.5.0
  - @vosjs/core@0.14.0

## 0.6.0

### Minor Changes

- c1bddb3: `config.fonts` — webfonts as first-class config. Declare faces as `fonts: [{ family, url, weight?, style? }]` and the compiled template registers them via the FontFace API and AWAITS them (capped 4s, fail-open) before scene setup and element rendering, so canvas text rasterizes with the real face in preview and in every capture path, including per-chunk fresh pages. Headless render environments have near-zero system fonts, so any non-generic family a text element uses should carry a declaration — the new `lintVosFonts` (exported from `@vosjs/core/lint`, wired into `vos check` as the `fonts` source) warns on undeclared families. Schema keeps the block passthrough (nothing stripped); a declaration without a `url` is rejected.

### Patch Changes

- Updated dependencies [c1bddb3]
  - @vosjs/core@0.13.0

## 0.5.2

### Patch Changes

- Updated dependencies [27264cf]
  - @vosjs/elements@0.4.0
  - @vosjs/core@0.12.0

## 0.5.1

### Patch Changes

- Updated dependencies [25d1d7d]
  - @vosjs/core@0.11.0

## 0.5.0

### Minor Changes

- 9c8b074: `vos pull` — the other half of the iteration loop: fetch the attributed, typed changelog of what changed on vos.so since your base (versions with origin/label/note + semantic summaries + the protected human-edited node set), sync `config.json` to the head (previous copy kept as `config.backup.json`), and repoint the tracked base. `vos push` now tracks its base automatically through `meta.json`, accepts `--label` and `--overrides`, distinguishes stale-base from protected-node 409s, and — like `pull` — delegates take directories to the take pipeline.

## 0.4.0

### Minor Changes

- 61a0e2a: Platform verbs: `vos fetch` (pull a program's config + metadata from vos.so, params preserved), `vos check` (local validation: migrate → schema → syntax → compile → determinism/dialect lints), and `vos push` (create a private remix with lineage, or iterate an existing vos with `--vos`, forwarding `--base`/`--note`). Credentials resolve from `VOS_API_KEY` or `~/.config/vos/credentials` and are never printed; `VOS_ORIGIN` overrides the platform origin.

## 0.3.0

### Minor Changes

- 51b6119: The take pipeline's verbs are promoted to the top level: `vos create / record / plan / frames / open / validate` delegate to the separately installed `@vosso/cli` (previously `@vosso/voila-cli`, which remains an install fallback), and `vos render` is now polymorphic — a take directory (recognized by its `doc.json`) renders through the take pipeline, anything else renders as an engine config. `vos voila <verb>` keeps working as a hidden alias and prints a one-line pointer at the new spelling. The `vos orbit` and `vos riff` stubs are removed: both are unknown commands again (3D showcase renders as a plain vos config; the remix contract stays at vos.so/llms-remix.txt).

## 0.2.2

### Patch Changes

- 76d4f17: Remove the `vos orbit` stub: 3D showcase is part of riff (a showcase program is a plain riff program), so the pointer to the working 3D path — drop a GLB at vos.so/riff, or remix a program from the 3D shelf — now lives in the `vos riff` stub. `vos orbit` is an unknown command again.

## 0.2.1

### Patch Changes

- d6c48db: The `vos orbit` stub now points at what actually works: the 3D showcase programs in the vos.so catalog (params + the documented buildProduct() swap point), the HTTP remix contract, and local `vos render`.

## 0.2.0

### Minor Changes

- 32e0732: Reserve the `vos riff` and `vos orbit` product namespaces. Both are honest stubs for now: they print what works today (riff's HTTP remix contract at vos.so/llms-remix.txt, `vos render` for 3D configs) and exit non-zero so scripts and agents never mistake a stub for a successful run.

## 0.1.3

### Patch Changes

- Updated dependencies [b7b0e7d]
  - @vosjs/core@0.10.0

## 0.1.2

### Patch Changes

- Updated dependencies [32a69a9]
  - @vosjs/core@0.9.0

## 0.1.1

### Patch Changes

- Updated dependencies [c6c5075]
  - @vosjs/core@0.8.0
