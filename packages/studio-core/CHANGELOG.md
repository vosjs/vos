# @vosjs/studio-core

## 0.64.0

### Minor Changes

- af79cdb: Time pointer approaches using the target size, protect contacts and drag paths on new takes, and flag repeated delays or rushed approaches during validation. Preserve selected source ranges with cursor.precision. Existing cuts keep their original contact behavior.

  Ease into verified button and link targets and check the hit again before pressing. Keep explicit coordinates, precision controls and drag endpoints exact.

  Vary button approaches with recent travel, nearby controls and new choices. Each participant keeps a separate, short history of successful actions.

  On new recordings, cursor.preserveTiming uses local smoothing between protected contacts to retain changes of speed. Existing cuts keep their previous response.

## 0.63.1

### Patch Changes

- e859d9e: Keep the camera steady during scripted keyboard shortcuts at a parked pointer and recognize short labels typed into a real field.

## 0.63.0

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

## 0.62.0

### Minor Changes

- 7476f04: Music ducks under a take's own voice in every player and export. `duck` under the recording's mic was derived by a host that had decoded the recording and handed to its player at run time, so a saved video carried no curve: a watch page, an embed and a render played the music at its full level under the voice.

  - **A take keeps where its voice speaks**: `source.meta.speech`, SOURCE-second stretches `[from, to)` on a 50 ms grid, measured once from the voice's decoded file (`computeMicRms`, then the new `speechSpans`) by a host that has the audio. It is a fact of the file, like the cursor's samples: replace the voice's file and it is dropped and measured again.
  - **The lowering writes the curve from it** (`micDuckCurve`, over the new `speechDuckCurve`), into the studio entry's `duckEnv`, joined at the lower value to the curve a voice clip asks for. It follows the cut: the speech is walked through the segments and their speed, a piece of another media is not the voice's footage, and a voice turned all the way down (`micGain: 0`) lowers nothing. A document that keeps no speech, or in which nothing ducks, lowers byte for byte as before.
  - **The curve holds its level between changes.** It was thinned to the points where the level moved, and a reader that joins points with straight lines slid toward the next duck across the whole silence before it, and back across the sentence after. A held level now ends with a point of its own, in `duckCurve` too.
  - **`vos info <take>`** says whether a ducking clip goes under the take's own voice everywhere (`ducks.speech`, the stretches the document keeps) or under its mic in the studio only, because nothing has measured it yet. `vos validate` says a `source.meta.speech` the lowering cannot read.

  The feature table gains `duck-under-kept-speech` (since 0.62.0). `@vosjs/studio-core` exports `speechSpans`, `speechDuckCurve`, `micDuckCurve`, `SPEECH_RATE` and the `SpeechSpan` type.

## 0.61.0

### Minor Changes

- 53a980a: Music ducks under a voice that is a clip. `duck` followed the recording's mic alone, and only where a host had decoded the recording, so music under a voice-over file or under a voice the recorded page played could not be lowered by the document: the way to do it was to cut the music in two and lower one piece by hand.

  - **`duck: true` lowers a clip while a voice clip plays**: a clip whose `kind` is `voice`, or a `source: "page"` clip that states no kind. The clip is at a quarter of its level under the voice, down over the 0.2 s before the voice starts and back over the 0.5 s after it ends. Voices less than 0.7 s apart keep it down between them, a voice at gain 0 lowers nothing, and a clip that is itself a voice never ducks.
  - **The lowering writes the curve**, as the studio entry's `duckEnv`, from the document alone. Every player and every export that reads the entry lowers the music with no host in between: a render, a watch page and an embed alike. A document with no voice clip, or with nothing that ducks, lowers byte for byte as before.
  - **A host that derives the mic's curve joins the two** with `mergeDuckCurves`, the lower value at every moment, so music under a voice clip while the mic also speaks is ducked once.
  - **`vos score` and the launch plan turn `duck` on** when the take has a mic, a voice clip or page sound, where they read the mic alone.
  - **`vos info <take>`** says what each ducking clip goes under (`ducks: { clips, mic }` in `--json`), or that the video has no voice for it to go under.
  - **A re-plan keeps what a page clip was said to be.** Placing a page's sound again replaced the clip and dropped a `kind` written on it; the kind is now carried to the clip placed for the same stretch of the same file.

  The feature table gains `duck-under-voice-clip` (since 0.61.0), so a tool that hands a document to an older renderer says the music would play at its full level there. `@vosjs/studio-core` exports `voiceDuckCurve`, `voiceStretches`, `mergeDuckCurves`, `isVoiceSound`, `hasVoice` and the `VoiceStretch` type.

## 0.60.0

### Minor Changes

- f6b480a: A sound clip can say what it is. A document's sound was named by where it sat on the timeline: music was the clip that started at the top and covered the video, and anything else counted as an effect, so music that was trimmed, started late or was cut in two to sit lower under a voice stopped being music.

  - **`audio[].kind`** states it: `music` (a track under the video), `effect` (a short sound at a moment) or `voice` (a voice-over, narration). It is a name and changes nothing about how the clip plays. `vos score` writes `kind: "music"`, and so does `musicBedClip`.
  - **A clip that says nothing is read from what the document holds about it**, first match: a `source: "page"` clip is the recording's own sound, a hosted library track is music, a built-in effect is an effect, the `score` clip is music, a file that starts at the top and loops or covers the video is music, and any other file is unnamed. A stored document needs no change.
  - **`vos info <take>`** prints each sound clip's kind (`music`, `effect`, `voice`, `page` or `unnamed`), in the text and in `--json`.
  - **`vos validate`** refuses a kind that is not one of the three.
  - **`vos music pick`** believes a stated kind when it decides whether a voice plays: a track or an effect of your own no longer counts as a voice, and a clip that says `voice` always does.

  `@vosjs/studio-core` exports `soundKind`, `AUDIO_KINDS`, `SCORE_CLIP_ID`, `isLibraryMusicKey`, `isBuiltInEffectKey` and the `AudioKind` and `SoundKind` types.

## 0.59.0

### Minor Changes

- e7022ee: The browser bar's address follows the page. A take that went from one address to another used to show the first one for its whole length; now the pill names the page the footage is at, moment by moment.

  - **The recorder keeps where the page was.** `source.meta.pages` holds every address the page reached and the second it got there: the origin and path, never a query or a hash, so a change of either is no new page. A route change inside one document counts; an iframe's does not.
  - **The bar reads it.** While `frame.browserBar.url` is still the address the take opened with, the pill follows the page. It is anchored to the footage, so a cut or a speed change moves it with the picture. It holds for the take's own card, for each joined media, and for a layer that shows a recording in a card.
  - **`frame.browserBar.host`** names another host in place of the recorded one and keeps the path following, for a take of a local or staging app shown at the product's address: `--set frame.browserBar.host=app.acme.com` reads `app.acme.com/settings`, then `app.acme.com/settings/billing`. It stands in for the app's own origin only, so a page on another site keeps its name.
  - **A typed address still wins.** A `url` that is anything but the seed is what the pill says for the whole take, as before, and `showUrl: false` draws none. `vos validate` says when a `host` sits beside a typed `url`, where it does nothing.
  - A take recorded before this is read from its steps, each of which says where the page stood when it ended, so its bar turns at the end of the step that navigated.

  `@vosjs/studio-core` exports `barPages`, `pageVisits`, `barHost` and the `PageVisit` type; `pageDisplayUrl` takes an optional host.

## 0.58.0

### Minor Changes

- 08dc817: A new take opens with motion blur on. The ingest writes `motionBlur` at the shutter a host's switch writes (`NEW_TAKE_MOTION_BLUR`, 1/60 s), so a take's zooms, pans and follows are smeared along their path from its first render, and a frame where nothing moves is the same picture, pixel for pixel.

  - **A stored take does not change.** Absent is still no blur: a take planned before this stores no shutter and renders as it was cut.
  - **Off is the field removed,** by the studio's switch or by hand in `doc.json`.
  - **A series keeps its look.** `vos plan --style` and `--reuse` copy the reference's `motionBlur`, and remove it where the reference has none, as before.
  - **A finished film** (`vos ingest` of a render, a file joined by its path) stores none: it has no card, and the blur is the card's.

## 0.57.0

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

## 0.56.0

### Minor Changes

- 8e4732b: A zoom shows no more of the ground than the frame's padding, a new take opens with more room round its card, and a shadow can be thrown to a side.

  - **The padding line.** Under the stage camera a zoom aimed near an edge of the recording used to pull the ground in, up to a tenth of the frame on each side whatever the take's padding was. The focus is now held so that no side shows more ground than the frame's padding there (and never more than that tenth; none where the card bleeds), so the target stands off-centre instead and the frame under zoom never shows a wider margin than it does at rest. The rule is one function, `restGround(layout)`, read by `focusBounds`: the lowering, a followed drag, the digest's framing and a host's aiming all take it. `CardLayout` carries the padding it was fitted inside (`pad`); a layout built without one falls back to the card's own margins. A span placed on screen (`zoom[].screen`) is still the author's composition and is not held to the line, and the magnifier (`frame.camera` absent) is unchanged.
  - **A new take opens with 90 px of padding** (`NEW_TAKE_PADDING`), where it opened with 48: the card stands at 83% of the frame's height. A take that stores its padding keeps it.
  - **`frame.shadowSide`** (-1 to 1, absent = straight down): the share of each shadow layer's drop that is also thrown sideways, to the right when positive. At 1 the shadow falls at 45 degrees. It is the frame's light, so it is frame-wide: a media's own card does not carry it, and a layer's card is thrown the same way as the take's. A floating take's windows cast with it too. `vos validate` checks the range and the schema describes it.

  A stored take keeps the zoom track it was lowered with until it is saved again.

## 0.55.1

### Patch Changes

- 7f6f168: A page mask can cover with one flat colour: `"as": "fill"`.

  A blurred element still shows shapes: how long a number is, the outline of a face, the rows of a list. `{ "selector": ".avatar, .qr", "as": "fill" }` covers every match with one flat colour instead, over anything the element paints (words, a picture, a canvas, a frame, a field's value, its children). It is a filter on the element in the page, as the blur is, so the layout does not move, a field keeps its value, and what is under the cover is in no frame of the recording. The colour is the colour behind the thing (the element's own background, else the nearest ancestor's) and follows a theme switched mid-take; `"color": "#rgb"` or `"#rrggbb"` names one instead. A rounded element keeps its corners. `meta.masks[].as` reports `fill`, and `optional` works as on any mask.

  A desktop take's mask was always a flat cover: it accepts `"as": "fill"` as the name of what it does, and refuses a `color` in words, since its colour is read from the frame.

  `@vosjs/render-core/record`: `MaskRule` gains `as: 'fill'` and `color`, and exports `isFillColor`. `@vosjs/studio-core`: `RecordingMeta.masks[].as` admits `fill`.

## 0.55.0

### Minor Changes

- 226004a: The drawn pointer moves on the camera's constant, is drawn between its samples, and opens larger on a new take.

  - **The response.** The smoothing pass is two poles in series, a critically damped response, in place of one. At the default number (0.15) it is the constant the camera's default style arrives on (13 a second), so the pointer and the picture under it come to rest together. It eases out of a rest as it eases into one, where one pole left at its fastest.
  - **Centred on the real move.** The pass reads the recorded track ahead by its own delay (0.14 s at the default), so a move is drawn centred on the real one instead of trailing it, a steady travel is drawn where the pointer is, and the tip is on a press when the press lands. The pull onto a press holds both poles, so the pointer leaves a press from rest; and the hold ends when the pointer leaves the press, so a dragged knob keeps its pointer.
  - **Every stored number keeps its meaning.** `cursor.smoothing` is unchanged in range and default: higher follows more closely, 1 is the recorded track. `smoothingLead(factor)`, `CURSOR_OMEGA` and `CURSOR_SMOOTHING` are exported.
  - **The idle fade wakes with the drawn path.** A pointer that rested and then moves is back as the drawn path sets off, which is now before the recorded one. `cursorIdleFade` takes the `lead`.
  - **Between its samples.** The card's program and a layer card's draw the pointer on the line between the two baked samples a frame falls between, where they drew the one before: at an output rate above the baked 60 a second, and in a speed span, it no longer steps.
  - **A click's ring grows with the pointer.** The ripple and the glow scale with `cursor.size` (their designed size is at 24, where nothing changes).
  - **A new take opens at 42** (`NEW_TAKE_CURSOR_SIZE`): the arrow stands 4% of the frame's height at rest, where it stood 2.3%. A take that stores its size keeps it.

  A stored take keeps the path it was baked with until it is saved again. The schema's description of `cursor` says what the two numbers mean.

## 0.54.0

### Minor Changes

- c5929b9: Motion blur on a take. `doc.motionBlur` is a shutter in seconds (`MOTION_BLUR_SHUTTER`, 1/60 s, is the one a host's switch writes; absent or 0 is none, and the frame program caps it at `MOTION_BLUR_MAX_SHUTTER`, 1/24 s). While the camera moves across the shutter (a zoom's ramp, a pan, a follow) the card is painted once and resampled along the camera's path, and the cursor is smeared along its own while it travels; a frame where neither moves makes the same draw calls and the same pixels as before. The lowering puts the shutter in `data.motionBlur` only when the document asks for one, so every stored document lowers byte for byte as it did, and switching it is a live data change. A floating take is smeared through its matte and a cover fit cuts the smeared cursor to the card. Tilt, the card's pose, a cover fit's follow and layers on the overlay plane are not smeared. A host that cannot afford the smear while it plays merges `motionBlurAtRest` into the data, and the blur is then a paused frame's alone. `motionBlur` is a style field (`pickStyle`, `copyStyle`, `vos plan --style`), the CLI's schema and `vos validate` know it, and `motionBlurShutter(doc)` reads the shutter a document asks for.

## 0.53.0

### Minor Changes

- d667ce1: `glide`, the default camera style, moves on a new curve: it sets off sooner, reaches its speed by its sixth frame and lands softly.

  Its old curve, `css-bezier(0.36, 0, 0.4, 1)` over 0.6 s, took eleven to fourteen frames to gather speed and reached half the move at a quarter of a second, so a zoom read as starting late. The new one is traced at 60 fps off Screen Studio's current clips, where one response carries every move: from a tenth of the move on, the clock of a critically damped spring (a tenth to half in 0.09 s, a tenth to nine tenths in 0.25 s, then a long settle), with a start softer than that spring's from rest.

  - The curve is `css-bezier(0.25, 0, 0.14, 1)` over 0.53 s. Rendered and read back from its frames the way the clips were read, it stays within 1.8 % of the move of their median, takes 0.083 s from a tenth to half and 0.256 s from a tenth to nine tenths, and its fastest frame is its sixth and carries 8.9 % of the move (theirs is the seventh to ninth and carries 8.4 to 8.9 %). Its last hundredth lands a tenth of a second sooner than theirs. It is a cubic and not the timeline's `spring()`, which sets off harder, stops half a percent short and steps onto its target on its last frame.
  - One curve on one clock: `rampIn`, `rampOut`, `pan` and `followRecenter` are all 0.53 s (they were 0.6, 0.5, 0.55 and 0.55), and `ease` and `panEase` are the same curve. A zoom in, a zoom out, a pan and a recentre now read as one movement.
  - `none` moves as `glide` does, as before. `focus`, `cinema`, `snappy` and `cut` are untouched.
  - A lean (the tilt track) and a camera-bubble morph keep the ease they had, now named `SWING_EASE`. `TILT_EASE`, `TILT_PAN_EASE`, `CAM_EASE` and `CAM_PAN_EASE` used to read the default style's curve by reference and are that constant instead. A lean under `glide` still lands with its zoom, so its ramps take the style's 0.53 s.
  - `ZOOM_EASE`, `ZOOM_PAN_EASE`, `ZOOM_RAMP_IN`, `ZOOM_RAMP_OUT`, `ZOOM_PAN` and `FOLLOW_RECENTER` read the default style and so carry the new values.

  A document that sets its own `zoomParams` or a span's own `ease` keeps what it set. To move as before: `zoomParams: { ease: 'css-bezier(0.36, 0, 0.4, 1)', panEase: 'css-bezier(0.36, 0, 0.4, 1)', rampIn: 0.6, rampOut: 0.5, pan: 0.55, followRecenter: 0.55 }` (a lean's ramps are the style's `tilt`, set the same way).

  The camera is faster at its fastest: a move's peak speed rises by about a third, and a pan squeezed into a short cursor trip by more, so a fast pan shows more of each frame's step than it did.

  New export: `SWING_EASE`.

## 0.52.0

### Minor Changes

- 43038a9: The camera follows the cursor, where it used to leave first.

  A pan between two zoom spans was timed from the spans alone: it left when the first span ended, up to the style's chain gap before the next press, so the frame slid to an empty part of the page and the cursor walked in afterwards. The lowering now reads the cursor's trip to each span off the raw track (`cursorTrip`: when it set off from where it last pressed, by the run of travel around its fastest step, so a creep or a tremor before the travel is not the start) and the pan waits for it.

  - A pan leaves `panWait` after the cursor sets off and has landed by the press it is travelling to. A trip too short for the pan squeezes it, down to `panSqueeze` of its length and never under the ramp floor; only a trip shorter than that starts the pan before the cursor, by the shortfall. Both are new numbers on a camera style (`ZoomStyleParams`), set per style.
  - A span with no press (a hover) is followed to where the cursor came to rest: its pan may land later than half the span when the cursor set off late.
  - A lean's swing between two tilt spans takes the same bound, so it still lands with its zoom.
  - A recentre inside a span waits as a pan does and has landed by the next press when it can. It fires only when the pointer as it stands asks for it on an axis the camera can answer on: a pointer resting against a page edge, which the camera cannot centre on, no longer starts a recentre for where it is about to go, or recentres the other axis when it moves a little along the edge.
  - A followed drag trails the pointer by `FOLLOW_PATH_LAG` (the drawn cursor is the smoothed one, which trails the track) and runs on that long past the release, to come to rest where the pointer did.

  A take with no cursor track, a first span, and a ramp in from rest keep the timing they had. `connectedWindow` without `left` is the window it always was.

  New exports: `cursorTrip`, `cursorSpot`, `TRIP_REST_MIN`, `FOLLOW_PATH_LAG`, and the types `CursorTrip` and `LoweredTiltSpan`.

## 0.51.2

### Patch Changes

- 80f783f: A mask for something that may not appear is marked `"optional": true`, and a list selector with replacement words is no longer blurred. A mask whose selector reached nothing fails `--strict`, which is right for what is always on the page and wrong for a toast or a banner that a given take may never raise: a rehearsal cuts the pauses, and the take failed for a thing that was never there to hide. An optional mask hides its element the moment it shows, does not fail `--strict` or a rehearsal when it never showed, and is still named in the take's last lines and by `vos validate`, as information; `meta.masks[]` carries `optional`. The refusal for a plain mask now names the flag.

  Fixed beside it: the blur's style rule was the mask's selector with the mark appended, so a list (`.account, .owner` with `as: "text"`) blurred every element of all but its last branch, the replacement words included. The rule is keyed on the mark alone. The real value was hidden either way.

## 0.51.1

### Patch Changes

- ed49b1c: The drawn cursor comes to rest where the pointer did. The smoothed path trails its samples, and it used to stop at the last one, so a take that ended on a hover (or went on with only typing or scrolling) left the cursor short of its target for the rest of the take, by tens of pixels, more under a zoom. The path now runs on until it is within half a pixel of the last sample, for at most 0.8 s, which is under the idle fade's hold. A take's lowered cursor data gains those few points and nothing else moves.

## 0.51.0

### Minor Changes

- 1edba1c: A stage's windows can float: nothing behind them but the backdrop.

  `vos record --app <A> --app <B> --float` records a stage with nothing painted where it holds nothing. A video file carries no transparency, so the take's file holds the picture with a matte in a strip under it, and `meta.matte` says where the matte stands (`FootageMatte`). The card draws such a take through its matte: there is no card behind the windows and no edge to clip them to, each window keeps its own shape, and the frame's shadow is cast by the windows themselves. The picture rides the crop every draw of footage already takes, so nothing that draws the file shows the strip; where the picture cannot be drawn through its matte (no WebGL2) it is drawn as it is, on black. `--float` is not given with `--desk`, works with a script, and needs `@vosjs/driver` 0.6.0, said when the installed helper is older.

  A kept menu bar (`--desk menubar`) no longer shows the mark the system adds while a screen is recorded, where the helper can find it.

### Patch Changes

- 1edba1c: A stage is scripted.

  An `actions.json` is a stage's when it names `apps` where one app's names `app`. A step says which app it acts on with its own `app`; one that says none stays with the app of the step before it, and the first with the first app named. The app is brought forward when its step runs. A desktop drag may end at an element (`to`), and on a stage that element may be in another app: the thing is carried from one window into the other. A mask and a `setup` or `teardown` step say their app the same way. `viewport` and `--play` are refused on a stage, in words.

  `vos record --actions <a stage's script>` records it like any scripted desktop take: setup off camera, masks, steps into `meta.steps`, teardown, `--strict`. `vos look --app <A> --app <B>` takes one picture of the stage and lists each app's controls. It needs `@vosjs/driver` 0.6.0, and says so when the installed helper is older.

  The stage's camera shows a small window whole: when the least of the stage a beat may show would hold nearly all of a window, the beat frames the whole window instead of cutting a sliver off it.

## 0.50.0

### Minor Changes

- fc2b786: A stage: several apps in one take.

  `vos record --app <name> --app <name>` records one display with only the named apps' windows in its pixels, each where it is and in its real order. No other app, no wallpaper, no Dock and no menu bar is recorded, and a named window that something else covers on screen is recorded whole. `--stage` with one `--app` (or a `--pid`) is that app's every window; `--desk menubar,dock,wallpaper` keeps a part of the desk. There is no flag that records the screen as it is. A stage is performed: `--actions`, `--play` and a mask are refused with it. It needs `@vosjs/driver` 0.5.0 or later, and says so when the installed helper is older.

  studio-core reads the take: `captureSurface: 'desktop'` keeps its cursor as an `'app'` take does and draws no bar, and `meta.apps`, `meta.desk` and `meta.windows` (where the stage's windows were, front to back, every time that changed) are part of `RecordingMeta`.

  With `meta.windows` the zoom planner knows that a press belongs to a window. A stage is cut into visits, each visit is planned as a take of that window alone would be and mapped back onto the stage, a beat's view stays inside its window and never shows less of the stage than a reader needs, and the camera rests on the window between beats (spans `w0`, `w1`, …). Presses in two windows are never one beat. A window being moved is not chased, a press in an app's alert or tip belongs to that app's window, and a press on the ground between windows is planned against the stage. A take with no `meta.windows` plans as before.

## 0.49.8

### Patch Changes

- 2584bba: A media whose file cannot be read never borrows another clip's picture. A take's lowered setup used to warn and leave that media without an element, and the frame code then drew the PRIMARY footage through the media's whole stretch, driven by the media's own times, zooms, captions and click marks: a film that looked edited wrong, with no word that a file was missing.

  The media's own card now stands in, empty, with one line on it ("This clip's footage did not load"), the way an editor shows offline media. It is a still the compositor draws like any shot, sized as the footage was recorded, so the crop, the zooms, the card and the film's timing are unchanged and the gap is plain to see, live and in a render. No pointer and no click marks are drawn over it.

  The reason is kept for a host at `window.__vos__.mediaErrors[id]` (the media's id, the error in words), beside `htmlErrors`, and is cleared on the next load once the file reads. A take whose media all load is drawn exactly as before.

## 0.49.7

### Patch Changes

- 80650f7: A lowered take draws its footage through the player's follower when the player can supply the picture (`media.draw`), and tells it what it needs to: that the card draws through it, whether the media carries sound, whether the document has a fast piece, and what piece comes next on the same media. In a player with a decoder switched on, a take's fast pieces are then drawn from the decoder, on the clock, with cuts between them landing on their first frame. In every other player nothing changes: the element is drawn as before, and the program's own copy of the rule is untouched.

## 0.49.6

### Patch Changes

- b3b1b7e: A take's sound clips (music, effects) play at the player's speed, tape-style, as a speed span's footage does. They are Web Audio sources scheduled on the audio clock, and were scheduled as if the output clock always ran one second a second: at speed 2 every clip was 80ms off within a tenth of a second and was killed and started again four times a second, at the original pitch.

  A clip is now scheduled once: its source plays at the speed (`window.__vos__.transport.speed`), and when it starts and where its fades and its duck land are the output times divided by it. A change of speed is one reschedule from where the playhead is. At speed 1, and in a player that publishes no speed, every call is the one it was. The export's mix is untouched: it never ran this.

## 0.49.5

### Patch Changes

- 4e8ee6a: A take's footage, its backdrop loop and its video layers are kept on the clock by the player document's follower (`window.__vos__.media`, `@vosjs/core`) when the document has one. Each keeps the rule it had as its own copy, which plays the take right in a player with none (an older CLI, a standalone page) and never changes after a save.

  What a take gains from the follower:

  - **The player's speed.** At speed 2 inside a 3.2× piece the footage ran at 3.2× under a clock running 6.4 and was stepped again and again; it now runs at 6.4× and is not stepped.
  - **The backdrop and video layers get the footage's rule.** They had a fixed 0.3 s allowance whatever a seek cost on that element.
  - **A fix to the rule reaches the take without a re-save.**

  A layer that shows the take's own footage shares one element with the card: the card leads and the layer stands back. A backdrop whose length is not known yet is left to play, and a layer past its own end is held paused, as before. The paused frame, which an export steps to, is unchanged.

## 0.49.4

### Patch Changes

- 42b1b76: A take's footage follows the clock while it plays without asking for a seek faster than a seek can land. The element is stepped only when it has drifted further than a step is worth: one seek in flight (only a cut re-aims it), a leash measured in output time for a sped-up piece and never under what a seek costs on that element, a step aimed where the playhead will be when it lands, and a landing checked once. A fast speed span no longer freezes the picture in Chromium, where every frame used to restart the seek before it; footage with a sound track no longer seeks on every other frame at 4×; and in Safari footage with sound settles at 1× where it never did. The paused step and every export are unchanged.

## 0.49.3

### Patch Changes

- 65c9c7c: What a second film across three apps found, on the release.

  - `vos digest` looks inside a long wait. An idle of 45 s or more carries `glance` moments: the seconds where the picture changed while nothing was pressed (strongest first, kept apart), then an even pace through what is left, each with a frame. An 18 minute task used to digest to one idle moment and no picture.
  - `vos validate`: a typed field is read where its caret was, from the take's own `key` events. A terminal is pressed at its middle and typed into at its top, and typing inside a play's step is not a `type` step; both were told their zoom points beside what was clicked, and a caption anywhere over a terminal was told it sits on it.
  - `vos validate` and `vos join` warn when a film's inputs were recorded under two appearances (`meta.appearance`, which `@vosjs/driver` 0.4.1 writes).
  - A `wait` or an `expect` may carry `"zoom": false`: the wait is watched whole, and the planner proposes nothing over it, as over a play's stretch. `"zoom": true` on one is still refused.
  - `vos plan --motion --kicker "…"`: a film with no brand and no release takes the kicker as the line under its end card's title. It used to be laid nowhere.
  - The CLI bundles skills 0.32.1.

## 0.49.2

### Patch Changes

- b0e31b2: A desktop take played by a program, and what a film across several apps found.

  - `vos record --app <name> --play play.mjs`: the window is recorded while your module drives it, for what answers back and a list of steps cannot play (a game, a chart that moves, a drag that depends on where something landed). The module's default export is `async (play, { window })`; `play` has `click`, `type`, `press`, `move`, `find`, `gone`, `sleep`, `now` and `send`. `click` and `type` keep a script's rules: an element is waited for, a disabled control is not pressed, nothing is typed where keys are commands, and whatever the program throws ends the take with the step it was in. `play.step(id, fn, marks)` names a stretch as a step of the take, so captions, pins and the plan hold on to it. An optional `take` export is a desktop script's head (`app`, `viewport`, `mask`, `setup`, `teardown`). `@vosjs/render-core/record` exports `desktopPlay` for a host of its own.
  - A stretch marked as play (`zoom: false` on a play's step) is watched whole: the planner proposes nothing over it, and no zoom from either side reaches into it. A pointer that is steering is not pointing.
  - A step's `payoff` mark is kept on the recorded step, so the film's payoff is found whether or not the script travelled with the take (a joined film's first input, a play).
  - `vos validate`: a rejection of a later input's proposal is measured against that input's length. It was held to the first input's, so a proposal late in a longer take could not be rejected and every re-plan proposed it again.
  - `vos validate`: a zoom over a press that focused a field to type into it is held to the typed line, from the field's left edge to the press, not to the whole field. An address bar and a terminal are as wide as their windows, and a zoom that framed the words was told it points beside them.
  - Step captions (`vos plan --captions`, `vos join --captions`) sit at the top for an input whose lower third is where it was pressed or typed into (a chat's composer), one answer per input, and the plan says so.
  - A wait on a desktop take (`expect`, a play's `find` and `gone`) looks again when the window's tree cannot be read for a moment, up to its own deadline, so a long wait is not ended by a window that moved or was covered.

## 0.49.1

### Patch Changes

- 177b08a: A desktop script: selectors refused when it is read, masks, and its own setup and teardown. A joined take's digest covers every input. A step can say it is the film's payoff.

  - A selector that is not one in the desktop dialect is refused by `vos validate`, `vos look --app` and `vos record --app` before a step runs. A take presses the real app, and `popup[name^='Folder']` used to stop one at the step that named it, after the steps before it had run.
  - `mask` in a desktop script covers what each selector names before a frame is encoded (the helper's work, `@vosjs/driver` 0.4.0). A driver that cannot cover a mask is refused before anything is recorded.
  - `setup` and `teardown` in a desktop script run the page's verbs through a driver session that is not the take, so a rehearsal's leftovers are the script's to undo. `teardown` runs after a take that stopped early and after a look's walk.
  - `vos digest` on a joined take digests each input after the first beside it (`digest/m1/digest.json`, its own sheet and crops), with source times in that input's footage and output times in the film's. It used to list the first input's moments alone.
  - `"payoff": true` on a step says it is the film's payoff, where `vos music pick` and `vos score` land the swell. Without it the rule is unchanged (the last step marked `zoom: true`), and an end card's clips are no longer taken for the payoff when nothing is marked.
  - `vos plan` on a joined take keeps the manual spans of its other inputs. A refresh rebuilt the first input's lists and dropped every span that was another media's, the manual ones with them, then proposed over the hole: a cut of the second input did not survive `vos plan --motion`.
  - `vos look --actions --until <id>` asks for `--confirm` only for the guarded steps the walk runs. A guarded step after `<id>` is not pressed, and it used to refuse the walk; a desktop script's refusal no longer names `--dry-run`, which it has not got.
  - `vos look --app` past its 150 controls keeps what can be pressed or typed into before static text, in the window's order. An open document's lines used to fill the listing and cut off the panel beside it.

## 0.49.0

### Minor Changes

- c19228f: `vos record --app <name>` records a desktop app's window on macOS while you, or your agent's computer use, work the app: the window alone, with no system pointer in its pixels, and the pointer's path, presses and typing activity beside it, planned like a page take. `--window <id>` names one window, `--windows` lists what can be recorded, `--seconds` gives a length, and `vos doctor` says whether Screen Recording and Accessibility are granted.

  A take can say how round its footage's own corners are (`meta.cornerRadius`), and the card is then at least as round, so a recorded window's corners do not show as black notches.

## 0.48.0

### Minor Changes

- 65a6695: A take can be one application's window. `captureSurface: 'app'` says the frame is the window and the cursor is already in the window's own points, so the take keeps its cursor, plans its zooms and opens with no browser bar, since the footage shows the window's own title bar. `meta.app` names the application where a page take names its URL, `producer` gains `'desktop'`, and the digest reports the surface and the app's name.

## 0.47.0

### Minor Changes

- 11edb27: Music picked for the film, not for a word. `@vosjs/shared/music` ranks a hosted music library (the facts `GET /api/music` carries at manifest version 2: the beat grid with its confidence, the intro, the seam, the ending, the sections, the busyness, and a person's vocals, tags, sentence and loops) against a FILM SUMMARY: hard rules first (the track covers the film or loops, its placement does not start inside a quiet intro, no sung lead under a voice), then a swell landing on the payoff, cuts on the beat (never scored on an uncertain beat), the asked mood or words, a calm bed under a voice, an ending that meets the film's; every track comes back scored with the placement it implies and reasons in words, the refused with their reason, ties falling to the film's seed. `@vosjs/studio-core` builds that summary from a document (`filmSummaryOf`: the output length, the cuts from layers, joins, page changes and zoom marks, the payoff, the voice; a program's scene labels). The CLI reads both: `vos music ls` lists the library one line per track, `vos music pick <take|config.json>` names the beds that fit with the `vos score` line that places each, `vos score --track best` places the first pick on the film's payoff, and `LAUNCH.md`'s `music: <mood or words>` goes through the ranking in `vos plan` (a slug stays that track), the report naming the pick and the runner-up.

### Patch Changes

- Updated dependencies [11edb27]
  - @vosjs/shared@0.8.0

## 0.46.0

### Minor Changes

- e6564af: `cursor.off: [{ in, out? }]` hides the drawn cursor over ranges of output seconds (an absent `out` runs to the end of the film), with a short fade at each edge; `vos plan` hides it under the end card, and `vos validate` checks the ranges.

## 0.45.2

### Patch Changes

- 140c4c2: An HTML layer that moves (it has `motion` poses, or a pin) glides instead of stepping: it is drawn from one raster of each picture, made at twice the largest size its track reaches and capped at 4096 x 4096 pixels of area, and moved by resampling that raster. Drawn directly, the browser re-rasterized the picture at every pose and placed its text on whole device pixels, so text under a slow move or scale held still and then jumped a pixel while the shapes beside it glided. A layer that does not move is drawn exactly as before.

## 0.45.1

### Patch Changes

- 3857bfa: A text layer's box arrives with its words: under a per-unit entrance (`unit: 'word'`, `'line'` or `'char'`) the box follows the earliest unit's delay, seconds and ease instead of standing empty at full strength until the first word shows. A typewriter's box is still there from its first frame, and a block entrance fades the box with the block as before.
- 3857bfa: Across a `slide` transition the cursor dot rides the card that holds more of the frame, moved with it, instead of travelling the straight line between the two cards' points, which crossed the bare ground between them. Fade and scale transitions keep the single dot that eases from the outgoing card's point to the incoming's.

## 0.45.0

### Minor Changes

- 4d4c17b: An overlay with an `anchor` needs no `start`: the anchor places it, and `start`, when given, stays the fallback. `OverlayClip.start` is optional in the type. A layer whose anchor resolves nowhere and that has no start is left out of the lowering (never placed at 0), and `vos validate` refuses it, naming the step; the lanes, the still, the output length, pins, `vos join`, `vos plan --reuse` and the ground check read where the step plays. `layerStart` answers a layer's start as the document stands, and `bakeDocFeatures` writes the resolved start for a renderer that predates the field.
- 1cbfe14: `expect` and `await` check what an app keeps in script rather than in the DOM. `{ "do": "expect", "js": "window.app.count() === 14" }` holds when the expression, evaluated in the page (a promise is awaited), is truthy; with `equals` (`"js": "window.app.count()", "equals": 14`) it holds when the value equals that one, compared as JSON, and a miss says what the app had: ``js `window.app.count()` was 15, not 14, for 5 s``. An expression that throws is read again until the timeout and a miss says what it threw. `await` takes the same in `until`. The value the expression last answered is kept on the step as `meta.steps[].value` (`StepSpan.value`, its JSON at most 2 KB) and printed beside the step in a rehearsal. Timeouts, skips and `--strict` are an `expect`'s and an `await`'s; the CLI refuses an expression that does not parse before a browser opens (`vos validate actions.json` too), and `hostedRefusals` refuses a `js` check, since a hosted browser runs no code a submitted script hands it. `vos actions script` says a `js` check as the console expression to run.
- 1cbfe14: A pasted file travels with its take. `vos push` sends every file the take's `actions.json` pastes and lists them on the document as `source.scriptFiles` (the name the script pastes it by → where its bytes are): a picture through the same upload door as every other file the document names, a text file inside the document as a `data:` address (at most 256 kB). `vos fetch --media` and `vos pull --media` write each one back beside `actions.json` under that name, never over a file already there, and record a hosted one in `vos.json` like the footage, so a fetched take records again from anywhere. Only a name the document's own script pastes is written, and only from the platform's file door or the document itself. A paste file the take does not hold is said and left out; one that resolves outside the take directory is refused before anything is sent (exit 2). A claimable push carries a pasted text file and a pasted picture the take fetched unchanged, and says what it leaves out. A drag's `path` file needed nothing: the take's script already carries its points inline. The recorder's message for a missing paste file says the fetch now brings it.
- e15e211: `actions.json` takes `peers`: other people on the page, off camera. Each peer is a browser context of its own (signed in from its own `storageState`, or signed out) on the take's `url` or its own, driven by its own steps: `wait`, `move`, `hover`, `click`, `type`, `press`, `scroll`, `drag` (an inline `path`) and `expect`, in the take's own step shapes. A peer step starts `with` a take step (as it starts) or `after` one (as it ends), named by id, else right after the peer's previous step. Only the take's page is filmed and only its own steps make the cursor track; what a peer does reaches the footage through the app's own sync. A peer's pointer and typing are paced on the take's clock, every peer step is bounded, and a miss is a skip listed with the take's (`peer` set), which `--strict` fails on. A peer that lands on a sign-in, or a storage state that is not there, refuses the take before anything is captured; a step still waiting when the take's steps end never runs and is said. `meta.peers[]` (`PeerTrack` in studio-core) places each peer step in the take's footage seconds, the done event carries `peers`, a rehearsal lists them, `vos actions script` says them as a second person's beats, a pushed script names a peer's storage state by its file name only, and `hostedRefusals` refuses peers. `RecordOpts.peerStorageState` resolves a peer's sign-in; `SkippedStep.peer` marks a peer's miss.
- 4d4c17b: A segment may keep the camera at rest through its pass: `segments[].camera: 'rest'`. There no zoom, tilt, cam move or follow recenter applies, even over seconds another pass zooms on, so a cold open shows the settled whole while the main play zooms; the cursor, the click effects, the speed spans and the freezes still play. A span running into or out of the clip ramps at its edge, and no connected move pans across it. `cameraSpanExtents` and `cameraRestWindows` say where the camera plays and rests; the lanes and `vos frames --at-zooms` read the camera's passes, and `vos validate` warns of a camera span that plays only in resting clips. A step anchor now resolves to the pass where its step plays the LONGEST (the first on a tie), not the first: a caption about a step lands in the main play rather than a short cold open, and so do the still, digest steps and moments, callout windows and a step's settled frame (`stepMomentToOutput`, `longestOutputExtent`). A cut with no resting clip, and one that plays each media's seconds in order, lowers byte for byte as before.
- 4d4c17b: A segment may play seconds of its media an earlier segment already played (a cold open of the final state, then the recording from its start, from one file). Every source-anchored span over replayed seconds plays in each occurrence: the zoom, tilt and cam tracks, click effects, freezes and speed spans, with a follow zoom recentering within its own pass. `spanOutputExtents` and `momentOutputs` return every occurrence and `spanOutputExtent` the first, which the lanes draw and anchors, digests and callouts read; `replayFlags` says which pieces replay. `vos validate` accepts overlapping segments (still within their footage) and notes each replay; `vos frames --at-zooms` stills every occurrence. A cut that plays each media's seconds in order lowers byte for byte as before.

### Patch Changes

- 4d4c17b: A follow zoom (`focusMode: "auto"`) on another media follows that media's own pointer. The follow read the primary recording's cursor for every span, and placed a recenter through the first piece of ANY media holding that second, so on a joined take a follow zoom on a later media either never recentered or, on a cut that replays the primary (a cold open), recentered toward where the primary's pointer had been, framing the wrong part of the screen. A recenter is now a moment of the span's own media, mapped through that media's pieces; a cut of the primary alone lowers as before.
- 3465137: A zoom on any media but the primary renders under the take's camera. The camera is a frame-wide field, but the render read it from the media's own card, which carries only card fields, so under the stage camera every other media was drawn by the magnifier: the zoomed footage landed up to a few hundred pixels from where pinned layers, the framing lint and the caption-over-the-click check placed it. A span on another media is also clamped against that media's own card, and a follow span on it follows that media's cursor, with its recenters timed on that media.
- e15e211: A peer's `expect` keeps what its check last answered on its step (`meta.peers[].steps[].value`), as the take's own steps do: when the check reads the app's state, the value says what the peer saw at that moment, which no frame of the take can, since the peer's page is never filmed. JSON, at most 2 KB, else that JSON cut short as a string.
- 8602e80: `actions.json` steps take a `zoom` mark. On a gesture (click, drag, type, paste, press, hover), `"zoom": true` marks the step as its beat's payoff, the step `vos plan --zooms per-beat` keeps its zoom on, and `"zoom": false` means never zoom here. `validateActions` checks it, the recorder keeps it on `meta.steps[].zoom`, the pushed script carries it and `vos fetch` writes it back, and `vos actions script` says where the cut zooms in. A plain `vos plan` rejects the planner's proposal on a `false` step for good, and names a `true` step it proposed nothing for: a mark never invents a zoom. A mark is read from actions.json first, so one added after recording takes effect on the next plan without recording again.

## 0.44.0

### Minor Changes

- 96fab94: The recorder's scan notes, as information and never as a strict failure, where the signed-in account's own name shows in the frame (never printing the name, not even inside a selector) and any list of the account's recent items with the mask that hides it: `meta.notices[]`, the done events, the rehearsal and `vos validate`.
- cd42672: An audio clip can carry a loudness target: `normalize` (integrated LUFS, -30..-6) beside its file's measured `loudness` (`{ lufs, peakDb, at, src }`). The lowering plays the clip at `10^((normalize - lufs) / 20) × gain`, which may exceed 1, capped so the sample peak stays under -1 dBFS and never lifted more than +24 dB, in the preview scheduler and the export mix alike (`clipGain`). The target applies only while `loudness.src` is the clip's key; a clip without one lowers byte for byte as before.

  `vos audio measure <take>` writes every clip's `loudness` (BS.1770 integrated, K-weighted and gated, over the whole file, and the sample peak, by the meter `vos check-video` uses). `vos score` measures its track and sets `normalize: -16` with `--gain` as a trim on it (`--normalize <lufs|off>`); `vos join` measures the sound it adds. `vos validate` refuses a target out of range or a malformed measurement, and warns, with the verb to run, when a target is unmeasured, measured for another key, or held under its target by a cap. `vos push` and `vos pull --media` move `loudness.src` with the key.

- 96fab94: Sound a page plays during a take is kept: every video or audio element heard (in the page or a same-origin frame) lands in `meta.media[]` with the footage stretches it was heard, its file is fetched with the page's cookies into the take's `page-sound/`, and the plan places one audio clip per stretch at its output time with `source: "page"`, which a re-plan replaces.
- cd42672: `DOC_FEATURES` in `@vosjs/studio-core` lists the document fields a host's lowering must understand, each with the release that first renders it (`docFeatures`, `featuresNewerThan`, `compareVersions`), and `bakeDocFeatures(doc, version)` returns a copy with the newer ones said in what that release reads (an anchored caption at the start it plays at, its `{elapsed}` filled; a loudness target as its gain).

  `vos push <take>` reads which studio-core the platform renders with (`GET <origin>/api/engine`) before anything uploads, and refuses (exit 2) a take that uses a newer field, which the platform's studio would draw wrong when it opens the take, and every version saved there would keep: `this take uses caption anchors (studio-core 0.43.0); vos.so renders with 0.42.4, …`. `--bake` sends a copy with every such field the take uses baked, whatever the platform answered (behind, current, or nothing), and leaves `doc.json` alone. A platform that cannot say (no such endpoint, a refusal, no answer within 2 s) is warned of and pushed to.

  `vos join` no longer leaves a file handle open on a clip it copies without remuxing.

### Patch Changes

- 753af27: `actions.json` speaks canvas. `press` takes `keys`: a chord (`"Shift+D"`, `"Mod+Z"`, with `Mod` Meta on macOS and Control elsewhere), a plain key (`"r"`) or a sequence (`["v", "Escape"]`), each a typing ping that never carries the key. `drag` takes `modifiers` held for the whole drag, and `path`: viewport points inline or in a file beside the actions file, replayed point by point by their own times or evenly over `ms`, drawn with a pen when the points carry pressure. `click` takes `count: 2 | 3`, `button: "right" | "middle"` and `modifiers`, and `click` and `hover` take a viewport point (`x`, `y`) instead of a selector. A new `paste` step pastes words through the browser's clipboard with a trusted chord, and an image file as its own bytes in a paste dispatched in the page (the clipboard re-encodes a picture and drops its density); a hosted take refuses it. A gesture may `settle` (per step, or for the whole script): it waits until the page has made no DOM change and painted no new frame for 300 ms since its last change, and goes on at once on a page already still. A paced gesture that ran more than a fifth past its script is reported as `meta.steps[].overrunMs`, `overruns` in the done event and one line. `vos actions script` says the new steps in words. The recorder's driver contract gains `mouse.down`/`up` options, `keyboard.down`/`up` and an optional `grantPermissions`; `RecordOpts.files` reads the files a script names. `StepSpan` gains `overrunMs` and `settleMs`. The script a take keeps is self-contained: a path a file held is written inline in the take's `actions.json` (what a push embeds, a fetch writes back and a hosted take runs), `--hosted` sends it inline, and a pasted file is kept beside the script as `paste-<name>`.
- 81f0fbd: The zoom planner never overlaps a drag's span with a click or typing span (they cede the drag its window, as a typing span cedes a click on another field), so `vos validate` accepts every fresh plan.

## 0.43.0

### Minor Changes

- 175fcd7: A text overlay can carry `anchor: { step, media?, at?, offset? }` to start where a recorder step plays in the cut, through trims, speed spans and media order, with `start` as the fallback and `{elapsed}` filled from the step's off-camera wait.

### Patch Changes

- 934e890: `RecordingMeta` carries `skips` and `outputs`, and a step span its `guard`, `confirmed`, `offCameraMs`, `timedOut` and `reason`.

## 0.42.5

### Patch Changes

- 0ae41c0: A take that names one file as two media (the same shot as a teaser and in full), or as a media and the footage, now plays it smoothly. SETUP's by-src element cache handed both names ONE `<video>`, and ON_FRAME's concat rule (pause every media not under the playhead) paused the playing clip every frame under its other name: play/pause churn, the element falling behind the clock, and a drift-guard seek about three times a second that read as a picture holding and then jumping. Every claim on the same bytes now gets its own element, kept in the cache under its own slot so a warm LOAD still reuses it, and the loop never pauses the element under the playhead.

## 0.42.4

### Patch Changes

- d076888: Zoom, tilt and cam spans in a take of several media now play in output order: a span on a later media no longer clamps away the primary's spans that play before it, and a connected pan never carries the camera through a transition window.

## 0.42.3

### Patch Changes

- ed34744: The composition's WebCodecs frame provider imports mediabunny from where the page says (`window.__vos__.modules.mediabunny`), falling back to esm.sh at the engine's pinned version; the `@vosjs/core` peer range admits 0.31.
- Updated dependencies [ed34744]
  - @vosjs/elements@0.12.1

## 0.42.2

### Patch Changes

- 5e53e20: Bridge protocol 11, so a host can frame the player on another origin: `LOAD` carries the manifest the host resolved (`assets`, handed to the program as `deps.assets`, kept across warm loads) and Blobs for the `blob:` keys its data names (`blobs`, re-minted as the document's own object URLs on `LOAD` and `SET_DATA`); `CAPTURE_FRAME` answers `FRAME` with the drawn canvas as a Blob; the bridge takes commands from the framing window (or its own scripts) and from no other. studio-core's peer range admits core 0.30.

## 0.42.1

### Patch Changes

- 5305641: Rename the in-page globals and log prefixes a lowered take uses: `__vosWc`, `__vosWant`, `__vosAutoMuted`, `__vosFontSet`, `ns.studioDecode` (was `voilaDecode`), the `studio.card` frame-prep hook, the `__STUDIO_DEBUG__` / `__studioDebug` verification hook, and the `[studio]` console prefix. Programs lowered before this release keep the old names in their stored code.

## 0.42.0

### Minor Changes

- 3d476ab: The digest sees consequences. After every click and typing run, `vos digest` samples the frame at the step's end and a few beats after it and names the region of the page that answered as a `changed` moment: its `rect` is the changed region, its `focus` the centre, `seed` the click or typing moment it answers, `at` the sample that changed most, and `activity` the fraction of the frame that moved. A dialog opening, a 200 landing, a panel re-laying out and a card going dark become moments a cut can hold on and a zoom can frame; a change under 2% of the frame is no moment, and what moves on its own (an animated background) is discounted: a sample a beat before the press gives each cell its own drift, and only what moved past it counts. The pure half (`changedRegion`, `pickChange`) is exported from `@vosjs/studio-core`.
- 5676482: The planners read the flow's own structure. On a scripted take, a `wait` step between the first and the last doing step, or a hover's dwell, in which the digest's activity measured nothing moving is proposed as a speed span at 2× (`speedParams.stillRate`; only with the activity witness, so a page loading behind a wait is never compressed, and never the opening or closing wait, the clip's establishing and resting beats), the presses inside one step (a click and the dialog it opened, a drag's presses) join one zoom while their targets share a window, and a park before the first step is never a dwell. `vos plan` and `vos digest` hand the planners `meta.steps`.
- 391cd2d: The take carries its payload. Every recorded step keeps the page it left (`meta.steps[].url`, origin and path, never a query or a hash), and a step with `read: "<selector>"` in `actions.json` keeps that element's words once the step has settled (`meta.steps[].text`, trimmed, at most 2 KB; on a click, what the click opened), so a layer quotes the take instead of a second run of the flow. `vos digest` lists the script's steps (`steps`: each with its source and output windows through the cut, the page it left and the words it kept), and `vos validate actions.json` holds `read` to a selector.

## 0.41.2

### Patch Changes

- 2c0c34d: The re-record loop keeps the cut where the page moved. `vos plan --reuse` re-times a manual span against the step it was made on (the gesture whose window held it, or the one just before it), keeping its offset exactly, and only a span between steps goes through the interpolated map; a span whose step is missing or skipped in the new recording is dropped and named with what it framed, never re-timed to a place with nothing under it. A layer pinned to a step or a press follows that step's new output time, so a callout about a press plays when the press plays; an unpinned layer that sat over a step which moved is named with the step's new time, with the pin to write. Rejected proposals are never trimmed against each other. The take's `actions.json` rides the document (`source.script`): `vos push` embeds it and `vos fetch --media` and `vos pull --media` write it back beside the recording, so a take fetched from vos.so can be recorded again.

## 0.41.1

### Patch Changes

- add6e66: A document with sound no longer holds its first frame until every clip has downloaded and decoded. The studio entry's setup starts the decodes and returns; a clip that lands after playback has begun is scheduled on the next playing frame at the right offset. Exports are unaffected: they mix offline.

## 0.41.0

### Minor Changes

- 0dbbced: `DESTINATIONS` holds the four video destinations only (a YouTube demo, an X feed cut, a 9:16 cut for Shorts and LinkedIn, a GitHub README loop). The `Destination` type loses `kind`, `count`, `genre`, `fit`, `safe` and `template`, and `format` is `'mp4'`.

## 0.40.3

### Patch Changes

- 56b1ff3: A take with a webcam plays again. The card painter's two helpers, the rounded rect and the cursor, were declared inside the per-pass loop, and the cam bubble and the boundary cursor call them after it. A compiled program is a module, so strict, and a function declared in a block does not exist outside it: every frame of a take with a visible webcam (or a cursor across a transition) threw `rr is not defined` and nothing rendered. Both now stand before the loop, and every test that evaluates a generated painter runs it strict, as the browser does.

## 0.40.2

### Patch Changes

- f0d2fb3: The `dom-target` dialect rule fires only on a TWEEN with a selector target: a string first argument followed by a vars object (`tl.to('.box', { x: 1 })`). It no longer fails ordinary JavaScript such as `map.set('key', 1)`, `Array.from('abc')` or `registry.set('name', fn)`, which `vos check` and the validate dry run used to refuse as errors.

  `@vosjs/studio-core` exports `isLoweredRecording(config)`: whether a config is a recording's lowered program (its four functions are studio-core's own), so a host that lints an author's code can leave the generated code to the tests where it lives. `vos check` does: a recording's composed config no longer prints the engine's own timers and fetches as the author's, and a finding in another stack entry names its entry.

## 0.40.1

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
  - @vosjs/editor@1.6.0

## 0.40.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [04840e0]
  - @vosjs/elements@0.11.0
  - @vosjs/editor@1.5.0

## 0.39.0

### Minor Changes

- 3f4c6f3: Every text layer is laid out by one module. A plain layer (one style throughout) now takes the same layout and painter a styled one does, so the wrap, the per-unit entrance, the pill and the picking box all read one function, and the second wrap and measure code is gone.

  - A text layer is measured once, when its words, font or width change. A plain layer that moves, or reveals word by word, no longer measures its lines and units on every frame.
  - An entrance's units are cut from the laid-out lines on the page. The baked entrance no longer carries the words a second time (`units` and `n` are gone from `BakedOverlayFx`), which shrinks what a keystroke sends for a layer with a per-character entrance.
  - `textRunsOf(clip)` is what the layout takes for any text layer; `overlayRect` reads it.
  - Spaces at the start of a line are kept where the line wraps and under a per-word entrance. Both used to drop them, so such a line sat a few pixels to the left of where it sits without a wrap or an entrance.

## 0.38.0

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

## 0.37.0

### Minor Changes

- 4415d33: Text layers are laid out by one module and a held layer costs nothing.

  - `layoutText` (fragments, the word wrap, per-unit entrance units,
    decoration rectangles) and the caret helpers (`caretStops`, `caretAt`,
    `offsetAtX`, `rangeRects`) are one pure, measurement-injected module. The
    studio entry carries a generated copy of it, so the page that paints a
    text layer and the host that picks it run the same code.
  - A text layer with emphasis is painted from that layout, kept per clip:
    a frame that only moves, fades or reveals the layer measures nothing.
    Its pixels are unchanged.
  - The overlay layer repaints when what it shows changed, while something on
    it animates, once after an animation ends, and once when a font face
    lands. It used to repaint and upload its texture on every frame any
    overlay was visible.
  - `measureEmphasized` is removed (the layout module replaces it), and a
    lowered emphasis clip carries `rt` (its runs) where it carried `em`.
    `styledTextOf` is the styled payload of a clip.

## 0.36.0

### Minor Changes

- d5f0a8b: A video backdrop decodes through the WebCodecs provider on capture pages.

  Under `videoDecodeMode: 'webcodecs'` the background loop (`frame.backgroundMedia`, kind `video`) now gets its own sequential provider, the way the footage does. Before, the loop was stepped by an `HTMLVideoElement` seek on every captured frame, and each seek decoded from the previous keyframe while the capture waited: a take with an animated backdrop exported at about 14 fps where the same take on a gradient exported at 240. With the provider the same take exports at about 280 fps, and the frames match the element path (RMS under 1 on 8-bit RGB).

  Fail-open at every step: no `VideoDecoder`, an undecodable track or a dimension mismatch keeps the element seek. Playback and scrubbing are unchanged.

  Setup also writes `window.__vos__.voilaDecode` (`{ recording, backdrop }`, each `provider`, `element` or `none`), so a host can report which path decoded a capture.

## 0.35.4

### Patch Changes

- 30631d9: A connected transition now runs at its full length however short the gap between its two spans. The tilt swing, the zoom pan and the cam morph between connected spans used to be confined to the gap, so two leans 0.1 s apart swung the card 37° in 0.14 s (8° in one frame) whatever their transition speed said. The transition now borrows the time from the outgoing hold (`connectedWindow`), never leaving before the outgoing state has landed and spilling at most halfway into the next span. Spans whose gap already held the transition lower exactly as before, and `instant` cam moves stay a jump cut.

  A span already under way when the card's entrance ends now ramps in from that moment at its full ramp (`TrackOptions.notBefore`), instead of losing its ramp to the entrance and creeping in a straight line to the span's end.

## 0.35.3

### Patch Changes

- Updated dependencies [a8b4300]
  - @vosjs/shared@0.7.0

## 0.35.2

### Patch Changes

- 1a22a57: The slow push through a held zoom (`zoomParams.holdDrift`) eases in and out (`sine.inOut`) instead of moving at a constant rate, so it starts and ends still and meets the zoom's arrival and its exit without the small jolt a constant rate made at both joints. The amount, the cap and the rule that a follow span never pushes are unchanged; a document without a push lowers byte-identically.

## 0.35.1

### Patch Changes

- 3000d61: Admits `@vosjs/core` 0.27 as a peer. Nothing studio-core consumes changed in that release.

## 0.35.0

### Minor Changes

- f2a2230: A text layer can mix weights. Emphasis is OPT-IN per clip: with `emphasis` set (`{}` is enough), `*words between asterisks*` are set in the emphasis weight (the family's bold step, or `emphasis.weight`) and colour (`emphasis.color`), so a light line can carry bold words, the two-weight caption, and a word-by-word or char-by-char reveal keeps every word in its own weight; `\*` is a literal asterisk there. Without `emphasis`, asterisks are text as typed, so no existing caption changes. The markers become two control characters around every emphasized word at lowering (`parseEmphasis`, `overlayDisplayText`, `stripEmphasis`); ON_FRAME measures and draws run by run, switching fonts at them, and the host's picking rect and wrap measure through `measureEmphasized`, its mirror. The emphasis face loads with the rest, so the first frame has it. `vos validate` checks `emphasis` and says so when a clip has marked words but emphasis is off; the doc schema documents both.
- 53057e5: A zoom can hold its target to one side: `zoom[].screen` (`{ x, y }`, fractions of the frame) is where the target lands at the apex under the stage camera, instead of the centre, so a deep zoom can keep its subject at the left third with the ground open beside it for a caption. A placed span is the author's composition, so the stage camera's cover band does not clamp it; a span that follows the cursor ignores it, and the magnifier has no use for it. ON_FRAME, `zoomView`, `zoomViewport` and its inverse `focusForViewportCentre`, `focusBounds`/`clampFocus`, the pin projection and the framing lint (`zoomWindow`/`zoomCoversRect`) all take the point; the track carries it as two more components only when some span is placed, so every other document lowers its four-component track byte-identically. `vos validate` and the doc schema take `screen`, refuse pixels in words, and warn when it cannot act.

## 0.34.0

### Minor Changes

- 4feac4f: The card can wait before it enters: `frame.anim.enter.at` (OUTPUT seconds, 0..30). The ground plays alone until then, so a film can open on its title over the ground, and the card arrives from nothing rather than from its softened first pose. Every head of the entrance (the tilt-in pose, the pull-out level, the camera's rest, the card-pose track and a slide's start in the transitions table) holds until `at` and moves over the step's seconds after it; the exit never begins before the card has arrived, and the cover moves past the arrival. Absent, every track lowers byte-identically. `vos validate` and the doc schema take `at` on the card's enter only and say why anywhere else.
- 1579f50: A held zoom can keep moving: the camera style gains `holdDrift` (a fraction of the level per second of hold, set per document through `zoomParams`). Through a span's hold the level pushes in linearly from the landing to the span's end, capped at `HOLD_DRIFT_MAX` (15%) of the landed level, so a long beat under a caption reads as a camera still travelling rather than a still; the exit, a pan or the zoom-out, leaves from where the drift arrived. A span that follows the cursor never drifts, whether or not its pointer baked a recenter. No style carries a drift, so every existing track is byte-identical.

### Patch Changes

- 081ac42: The take's `frame.background` reads every CSS gradient stop. A stop with a position (`#2b6f64 40%`) was handed to canvas whole, which throws, so a background like `radial-gradient(ellipse at 88% 4%, #2b6f64 0%, #060808 80%)` took the whole frame down. Stops now keep their positions (unplaced ones spread evenly, the way CSS places them), every stop is kept rather than only the first and last, an `rgba()` stop is no longer split at its own commas, `linear-gradient(to right, …)` reads its direction, and a stop canvas still cannot parse falls back to the known ground instead of throwing.

## 0.33.3

### Patch Changes

- Updated dependencies [bf37561]
  - @vosjs/timeline@0.5.0

## 0.33.2

### Patch Changes

- Updated dependencies [85c4df3]
  - @vosjs/shared@0.6.0

## 0.33.1

### Patch Changes

- Updated dependencies [9614531]
  - @vosjs/shared@0.5.0

## 0.33.0

### Minor Changes

- fca054a: A program chooses its cover.

  - studio-core: `ProgramAnchorDoc.still` (output seconds) and `programStillTime(doc)`, which clamps it to the program's output length after any retime and says nothing when none is declared, so a host keeps its default.
  - cli: `vos push config.json --still <seconds>` writes the cover into the program's `doc.json` (minting a minimal program document when there is none), so every later push keeps it; a new vos pushed without one says the platform picks an early frame. A take's cover stays its own `doc.json` `still`, and `--still` on a take push is refused in words. `schema/doc.schema.json` documents the field.

## 0.32.0

### Minor Changes

- bd00ca2: Sound rides every push and every program render; finished footage ingests bare.

  - `vos asset push` sends sound and video through the recording door (typed by their bytes, in parts when large, filed with `--folder`), so a score lands in Sound > Uploads.
  - `vos push` of a program (and of a take) uploads the local files its `doc.audio` names; a claimable push sends the composed config and says which local sounds it left out.
  - `vos render` of a program mixes the sound its document adds, inlining files the capture page cannot fetch; `vos check` warns that an `audio` element is not a track.
  - The output's name picks mp4 or webm, and a contradicting `--format` is refused. `vos still` takes `--times` in one browser and writes PNG or JPEG by name. `--set data.<key>=<value>` reaches a program on `render` and `still`.
  - `vos push --wait` stays until the version's still renders; `vos delete <id|url|dir>` takes a vos down; a push without `--folder` says it landed unfiled.
  - studio-core: `FOOTAGE_FRAME_STYLE` and `projectFromArtifact(…, { footage: true })`. `vos ingest` reads a file with no cursor trace as finished footage (no card, no bar, no drawn cursor, its own frame rate); `--as footage|take` says it outright.

## 0.31.1

### Patch Changes

- 8b6ad71: The card's pose is a pure function of time again: every frame writes its scale, offset, opacity and visibility, in or out of a transition window. A fade moves opacity alone, and the pose was restored only when scale, offset or visibility looked off-rest, so a scrub (or any cold seek on one engine, like a set of stills) that jumped out of a fade mid-window left the footage card translucent until something else moved it.

## 0.31.0

### Minor Changes

- e0e8545: Cursor tracks from the traces other tools leave beside a recording, pure: `cursorFromPlaywrightTrace` (version 8 traces: `before`/`after`/`input` events, the page's creation as time zero, the context's viewport and wall clock), `cursorFromCsv` (`t,x,y,type`), `cursorFromRecords` (JSON records with a time and a point; agent-browser's own log has neither, so those are named), `cursorFromTrace` (by name and text), and a zip table-of-contents reader (`zipEntries`, `zipEntryBytes`, `playwrightTraceEntry`) so a host inflates a `trace.zip` its own way. `RecordingMeta.producer` gains `ingest`.

## 0.30.3

### Patch Changes

- d94861e: `RecordingMeta` states what a take's clock is: `t0` is the instant the recorder's `start()` was called (where the file's first frame sits), never its `start` event, which Chrome fires from the muxer's first write and which trailed the call by two seconds on a loaded tab; `durationMs` is active ms, the file's timeline, which a pause does not advance; the sidecar skews are `start()`-call skews. Two optional diagnostics join it: `pausedMs` (time removed from the file) and `startEventDelayMs` (how late the start event fired).

## 0.30.2

### Patch Changes

- 82ad707: No planned zoom span runs past the footage: the planner takes the footage's `duration` and clamps every span to it (the cursor track ends at the last event, before the footage does). A take whose last press sat closer to the end than the style's hold planned a span past the end, which `vos push` refused.

## 0.30.1

### Patch Changes

- c08d761: Two click spans the cluster rule split, less than a lead plus a hold apart, no longer overlap: the earlier span ends where the later one enters, and they chain into a pan. A push of such a take was refused for overlapping spans.

## 0.30.0

### Minor Changes

- 8c2cbfe: The zoom planner clusters presses by what one window can hold, not by time alone. A press joins a cluster only while the cluster's targets still share one window at the style's level floor; otherwise it starts a new span and the chain gap pans between them. A cluster's level is capped so the union of its targets stays within the window. Before, a corner press two seconds from a press at the top of the frame became one span aimed at their midpoint, which framed neither. `vos validate` now says split when the presses under a span cannot share a window.

## 0.29.0

### Minor Changes

- 2ff0cd5: The recorder looks at what a signed-in take shows. After the page opens and after every step it reads the text visible in the viewport and reports the KIND of sensitive-looking thing it saw and where, never the string: an email address (demo domains excepted), something shaped like an API key or a JWT, a card number that passes the Luhn check, a masked card's tail. They land in `meta.exposures[]`, the `record` and `create` done events, the end of a rehearsal, `vos validate <take>` and the digest's `take.exposures`, as warnings.

  `actions.json` gains `mask: [{ selector, as?: "blur" | "text", text? }]`: hidden before the first frame is captured and kept hidden across navigations and re-renders, so the real value is never in a frame, never in the recording, never pushed. A mask whose selector reached nothing fails `--strict` and a rehearsal. `meta.masks[]` records each mask's hits.

## 0.28.0

### Minor Changes

- b46b867: `vos record`, `vos create` and `--dry-run` check where the first navigation landed before a frame is captured. A take that met a sign-in instead of the page it was asked for (a 401 or 403, an identity provider, a sign-in path, a sign-in form rendered in place) is refused with exit 4 and a sentence naming what was asked and where the recorder landed; a redirect elsewhere with no sign-in in sight is refused under `--strict` and warned about otherwise. The check runs before a re-record clears the old footage, so an expired session never costs the recording it failed to replace. `--allow-wall` records the page anyway, and `meta.wall` plus the digest's `take.wall` then carry the verdict.

## 0.27.0

### Minor Changes

- f53544a: A copied style no longer carries the seed's export RESOLUTION. `export` is the one style field that is part taste and part fact, so it merges per key instead of replacing whole: the seed's frame rate and format land, and the target keeps the resolution its own footage earned. Copying it entire meant a 1280x720 seed stamped 720p onto a 2560x1440 take, so a series looked consistent by throwing away half of every later take's pixels — and nothing said so, because the doc was perfectly valid at the smaller size. A seed carrying no export block now leaves the target's alone rather than deleting a field the doc needs to render.

## 0.26.0

### Minor Changes

- 9ad8984: Camera styles re-founded on the stage camera at 60 fps. `focus`, `cinema`, `snappy` and `cut` are re-timed in the default's traced curve family with two structural rules: a chain gap never sits below its pump-free floor (`pumpFreeChainGap`; `resolveZoomStyle` raises an override that does), and the lowering fits a ramp longer than its span to the room it has, never below `RAMP_FLOOR` (0.14 s), instead of compressing it into a one-millisecond cut. Levels come down to the reference field (snappy 2.5 → 2.2, focus and cut 2.2 → 2.0), holds gain a beat, and every style's tilt track moves at its own zoom tempo so a lean lands with its zoom. `keynote` and `drift` are retired names: they resolve to `glide` + medium tilt and `cinema` + subtle tilt, `migrateHostedDoc` (docSchemaVersion 5) rewrites a stored document onto the pair, and `vos validate` warns. `none` spells its camera as the default's, never a frozen copy. The planner never dwells on the opening run (the cursor parked before its first move), which had opened six of eight real takes on a corner zoom at the ceiling.

## 0.25.0

### Minor Changes

- bca523a: The callout grammar: three shapes a viewer learns once (`note`, `tag`, `code`) composed from the product's register by the distinguishability rules (the card inverts the app's value in the product's hue, keeps the accent for the kicker, sets its title at 1.35× the app's body as seen on screen, lifts on a real shadow and a hairline, rises in and fades out). studio-core exports `calloutClip` and the starters lead with the three shapes in the house register; `pinCandidates` lists the steps an unpinned layer could name.

  `vos callout <take> <note|tag|code> --step <id> …` writes a callout in the grammar from `BRAND.md` beside the take (or `--ground`/`--accent`), with its window from the step's output extent (a beat after the press, cut short by the next scroll or navigation), its type scale from the camera at its start, pinned to the step. `vos validate <take> --picture` renders the footage under every html layer and reports the ΔE between the card's ground and what it covers (under 8 a problem, under 16 a warning); an unpinned html or media layer whose window holds a step with an element gets the pin named in a warning.

## 0.24.1

### Patch Changes

- 6be1c4f: A pinned layer's referent moves with the pointer when the press began a drag: a slider thumb, a scrubber or a dragged card is placed where the pointer has taken it through the drag and held at the release, so the layer, its mark and its leader stay on the thing rather than on the spot it was pressed. A press held still keeps a still referent.

## 0.24.0

### Minor Changes

- 1ae7be2: Pinned layers: an overlay clip may name its referent (`pin: { step | press | rect, side?, gap?, mark?, leader?, color? }`) and is placed beside it, following it as the camera moves. The lowering resolves the referent (a recorder step's element rect, the press nearest a source second, or a rect in video fractions) through the frame's camera into the clip's motion track, chooses the side once (the first of right, left, below, above that fits through the layer's life) and clamps the layer inside the frame; the layer keeps its screen size. A `mark` (`ring` or `underline`) is painted on the referent inside the card's zoom transform; a `leader` draws a hairline from the layer's near edge to the referent. `transform.x/y` stay the fallback for a pin that cannot resolve.

  The recorder keeps every hover, click, type and drag step's element rect on `meta.steps[].rect`; an older take resolves a step pin from the presses inside the step's window. `vos validate` refuses a pin that names nothing (an unknown or skipped step, a step that touched nothing, a pin naming two referents, a rect in pixels) and warns when a scroll or navigation inside the layer's window may have moved the referent, or when the frame has no room beside it. The framing warning about a layer sitting over the clicked element now tests the layer's box against the element as the camera shows it, for every layer kind, and names the fix.

## 0.23.1

### Patch Changes

- 5090a63: The default camera's arrival is fitted to the reference: `css-bezier(0.36, 0, 0.4, 1)` over 0.6 s (a gentle start, half the move at about 245 ms, 90 % at about 425 ms, a long settle), matching a 60 fps corner trace of a Cursorful zoom-in at its three measured points; CSS `ease` over 0.55 s reached the midpoint 70 ms earlier and read a touch fast. The pan between chained spans takes the same curve.

## 0.23.0

### Minor Changes

- a40481e: Drags are followed. A press that travels before its release (a slider thumb, a scrubber, a thing moved across a canvas; `dragsFromTrack`, ≥ 1.5 % of the frame width over ≥ 0.2 s) plans one follow span at the style's new `dragLevel` (`g{n}`, `focusMode: 'auto'`) from the press to the release, and its press leaves the click clusters. Inside any follow span the lowering bakes a path sample every 0.1 s at the pointer's smoothed position for the whole press (`FollowEvent.path`), and the zoom track pans through them linearly after a glide into the first, so the camera moves with the pointer instead of waiting for it to leave the dead zone; the dead-zone follow resumes from the release. Under the stage camera the path is clamped to the cover band like any focus.

## 0.22.1

### Patch Changes

- 10b7580: The stage camera's slide and scale are one motion. The centring (how far the focus is pulled to the frame's centre) now rides the zoom track as a fourth component, 0 at rest and 1 at an apex, interpolated by the same ease as the level; keyed to the level over a fixed band it landed in the first frames of any ease and the card's corner then drifted back out as the scale caught up, a visible twitch. The default camera's arrival ease is `css-bezier(0.25, 0.1, 0.25, 1)` (CSS `ease`, which the measured reference follows) instead of the front-loaded `(0.16, 1, 0.3, 1)`. `zoomView`, `zoomViewport` and `focusForViewportCentre` take an explicit `centring`; a three-component track lowered before the component existed falls back to the level band.

## 0.22.0

### Minor Changes

- 2e4acb1: `cursor.style: 'arrow'` draws an OS-style pointer (a black arrow with a white edge, its tip on the recorded point) in place of the white dot, in the card and across a transition's ghost alike; click effects bloom under the tip. New takes open on it (`projectFromArtifact`); `DEFAULT_CURSOR_STYLE` and every stored `'default'` keep the dot. The doc schema's cursor description names the field.
- 6c0d4d7: The default camera (`glide`) is re-timed against a measured reference: a zoom-in of 0.55 s on a heavy ease-out that starts 0.35 s before the click and lands 0.2 s after it (it started 0.75 s before and took 1.1 s), a zoom-out of 0.5 s, a pan of 0.55 s, a 1.2 s hold after a beat's last click and a 3 s chain gap. A cursor-follow span now enters at the span's own focus (the clicked element's rect) instead of the cursor's position before the click, so a click zoom lands on its target and the follow steers from there. New takes export at 60 fps. Existing documents keep their spans and focus; their camera moves take the new timing when they are next lowered.
- 89eaf07: The stage camera: `frame.camera: 'stage'` makes a take's zoom a camera instead of a magnifier. The card scales and slides so the zoom's focus lands at the frame's centre (blended in over the first 0.3 of level, so level 1 stays the identity), the focus is clamped only so the card still covers the central 80 % of the frame, and past the card's edge the frame shows the ground, radius and shadow. New takes open on it (`BASE_FRAME_STYLE`); a document without the field keeps the clamped magnifier it was cut with, byte-identically. `zoomView`, `zoomViewport`, `focusForViewportCentre`, `cameraModel` and `cameraCentring` are the camera-aware layout helpers; `focusBounds`, `clampFocus`, the digest's `zoomWindow` / `zoomCoversRect` and the CLI's framing lint take the model. The doc schema and `vos validate` know the field.

## 0.21.0

### Minor Changes

- 5c00f8f: The auto-zoom planner tests a press against the frame ONE PRESS AT A TIME. A click on a frame-sized element (a canvas, a panel, a modal clicked to focus or dismiss it) is set aside before clustering and only reserves its window against dwells; the button presses around it keep their zoom. The cluster-wide test read the chain's largest element, so one press on a panel inside a chain of clicks threw every zoom in the chain away. A `down` echoing the previous one within 4 ms and 2 px is one press (a recorder listening to pointer and mouse events records each click twice), so the digest's click counts are honest and a lone click is never a pair. The glide and keynote styles zoom a lone click (`minClusterClicks: 1`); the two-click rule they carried was never in effect on a recorded take. Digest click moments on a surface carry `surface: true`.

## 0.20.0

### Minor Changes

- d339264: HTML layers: two rungs. **Images by URL**: an image the source names on `https://assets.vos.so/` (`<img src>`, `url()`) is fetched by the page and inlined the way faces are, keyed by URL in the same cache, so a design system's hosted icon paints; the lint now names any other host as one that paints blank. **Live layers** (`live: true`): the picture is a function of clip-local time. CSS `@keyframes` inside the layer are scrubbed to `t` (paused, delayed by `-t`), and `{{t}}` / `{{data.<name>}}` placeholders in the markup and CSS fill per frame from the clock and the clip's `data`, so a counter, a progress bar or a typed line come out on the timeline's clock in the preview and in every export chunk alike. One rasterize per frame while on screen, keyed by the moment on a 60 Hz grid, one picture per clip in the cache, the last landed picture drawn while the next composes; in capture the build rides the frame settle so the export is exact. A still layer is byte-identical to before. `vos validate` reads `live` and `data`, warns on an authored `animation-delay` under `live`, on placeholders in a still, and no longer on `animation` under `live`.

## 0.19.1

### Patch Changes

- 12ad384: A program directory pushes whole: a fresh `vos push` of a `config.json` with a `doc.json` beside it now carries the program document (it rode the version path only, so the vos it created had no doc), and both push paths store the COMPOSED config, the studio's own save shape, so the fleet renders a layered program's layers in its still and preview instead of the ground alone. A template may be a program document: `--with` a one-layer member on the shelf lays its layer instead of throwing on the segments it never had.

## 0.19.0

### Minor Changes

- 9ebcc7f: A `kind: 'html'` overlay clip: a UI component authored as markup and CSS, laid out and painted by the browser in the page and composited over the footage, sharp at any export size. The document keeps the source; the lowering hands the page a content-addressed key and the faces the CSS names, resolved against the catalog; the page inlines the faces, builds a `data:` foreignObject SVG, keeps the previous picture while an edit rasterizes, drops stale builds, and fails closed per layer on a browser that taints. `htmlLayerProblems` is the pure gate (the XML rules, the wall-clock warning, the unhosted family, the media fields a layer refuses), `htmlStarters` the five house starters, and `isKeyedOverlay` the predicate every "this layer has a key" site must use instead of `kind !== 'text'`.

## 0.18.1

### Patch Changes

- 7282032: Default the tween backend to `'vos'`

  `generateRenderTemplate` and `compileVosConfig` now default `tweenEngine` to
  `'vos'`, and `tweenBundleCode` defaults to `tweenRuntimeCode` from
  `@vosjs/tween` (already a dependency of `@vosjs/core`), so the deterministic
  recorder and sampler need nothing passed. A default render page no longer
  imports GSAP, no longer preloads it, and fetches nothing for it.

  Every renderer in this repo already passed `'vos'` explicitly; this makes the
  default match what they ship, and what the determinism guarantee assumes.

  Compatibility: the `gsap` import-map entry is still emitted, so a program
  compiled before this change keeps resolving its own `import gsap from 'gsap'`.
  Hosts that drive playback with real GSAP can opt back in with
  `tweenEngine: 'gsap'` on both calls. Passing an empty `tweenBundleCode` with
  the vos backend still throws.

  `@vosjs/studio-core` only widens its `@vosjs/core` peer range to admit the
  minor; it does not use this API.

## 0.18.0

### Minor Changes

- df692d7: Transitions at a boundary. A footage clip's `anim` says how it meets the clip beside it (`exit` at the boundary after it, `enter` at the one before: `slide`, `fade`, `scale` or `none`; a slide names its `side`, a step its `seconds`), and the card's own enter gains `slide`. The lowering turns every boundary that moves into a record in output seconds; the incoming clip plays live while the outgoing card, frozen on its last frame, moves away on a second plane fed by a ghost element (so a cold seek in an export chunk decodes it like any frame, and one recording can be both cards at a page change); the camera rests through the window; one cursor dot crosses in frame space. The recorder marks steps that changed the page's URL, `vos plan` proposes a transition at each (`transitions:` in LAUNCH.md or `--transitions`), and `vos validate` lints the kinds and refuses a transition longer than half the shorter clip.

## 0.17.0

### Minor Changes

- 20e8b1a: Many cards: a media overlay may show a document media by reference (`media:<id>`, its facts with it) and wear a card (`frame`: a browser bar, a lean, the layered shadow), drawn by the card painter on its own plane above the primary card with the media's cursor and clicks inside it. A layer without a frame stays the flat picture, byte-identically.

## 0.16.0

### Minor Changes

- e0e0b2c: The frame that stands for a document is one derivation, `docStillTime`: the author's own `still` (output seconds) wins, else the last freeze the document owns (a template's freezes, stamped `from`, never count), else the hero moment after the card and the opening clips have entered, else the old 0.5 s. An own freeze at the end of a take survives an end card laid on it.

## 0.15.1

### Patch Changes

- fa700ab: An end card laid on a take of many media freezes the LAST clip on its own media: the trailing freeze a template carries (`applyTemplate`) and the one `vos plan` proposes name the media under the last clip, instead of landing their seconds on the primary's footage.

## 0.15.0

### Minor Changes

- 9011941: A media wears its own card. `media[].frame` carries the card-owned fields (placement and size as `inset`, the browser bar, the corner, the shadow, the border, the cover fit and its focus) over the take's frame while that media plays; the bar names the media's recorded page, and an upload with no page wears none. `mediaFrame` resolves it, `docCardLayout` takes the media to lay out, the lowering hands the resolved card to ON_FRAME.

## 0.14.0

### Minor Changes

- 07eaaea: Many media in one take (concat): `doc.media` holds a take's other media (the `source` shape with an `id`), a segment and every source-anchored span (zoom, tilt, speed, freeze, cam move, a rejected proposal) name their media by that id, and an absent `media` is the primary, `doc.source`. The rated list keeps each piece's media (a segment is rated by its own media's speed spans, a freeze lands on the media it names), the span-to-track mappers and the lanes map a span through its media's pieces only, the lanes stamp a new span with the media under the playhead, the lowering hands every media to setup (one element each, decoded like the primary) with its own cursor, space and clicks, and ON_FRAME drives the element under the playhead and rests the others. A document with one media lowers byte-identically.

## 0.13.1

### Patch Changes

- a460b63: The card's layered shadow gains a wide, faint ambient bloom (120 design px of blur, dropped well below the card) beside a lighter hairline and two grounding layers, so a large card on a light ground reads as lifted rather than outlined. `frame.shadow` stays the one strength the layers share.

## 0.13.0

### Minor Changes

- e4328d2: The card is on screen exactly while its clip runs (the footage, freezes included) and is gone after it, like every layer: past the footage the clips play over the ground alone, and the card's `anim.exit` plays over the clip's last seconds and ends gone (a recede steps back first and fades last). An end card is a freeze of the last frame under its words: a legacy `endCard` migrates to one, the house end card writes one (`from: 'endcard'`), a template that ends on a freeze lays it onto the take with its clips, and a loop drops it with them. A freeze takes `from`.

## 0.12.0

### Minor Changes

- 680fc50: A freeze is a retime primitive beside the speed spans: `doc.freeze` holds source moments frozen for output seconds, anywhere in the footage, placed by the lowering as rated pieces from one seam (`placeFreezes`), drawn by a `freezeLane` on the same row as the speed bands, and read as the rest where the last one begins. A segment's `hold` is the legacy spelling, migrated on read into a freeze at that segment's end (hosted documents step to schema version 4). The CLI's schema and lints take `freeze`, `plan --reuse` re-times freezes like the manual spans, and `plan --style <poster>` carries the trailing freeze.

## 0.11.1

### Patch Changes

- a247147: The footage element stays paused on its last frame past the footage's end and inside a hold's freeze piece while the composition plays. An ended element's `play()` rewinds it to zero and the drift guard then seeks it back, which read as frames jumping back and forth under an end card; a hold crawling at the clamped 1/16 speed toward that same end was the same bug in slow motion.

## 0.11.0

### Minor Changes

- 58a9812: One animation vocabulary on every visual primitive, and the output ends at the last clip.

  - `anim` (`enter`, `exit`, `idle`; a kind, or a step with its seconds and, for words, the per-unit grammar) on the card (`frame.anim`), on text, image and video clips, and on props. `frame.entrance`, a clip's `enter`, `exit` and `fx`, and a prop's `animation` are read into it on migration and lower to the same picture; the fields stay accepted as legacy input for one cycle.
  - The output lasts until the last visual clip ends (`docOutputDuration`, the lowering's `duration`); past its footage the card holds its last frame at the pose its `anim.exit` settled into (`recede` keeps it small and dim behind whatever plays after it, `fade` takes it out), and a `hold` stays the freeze primitive. A document that ends on its footage lowers byte-identically. Audio never extends the output.
  - `doc.endCard` migrates on read into clips placed after the footage (stamped `from: 'endcard'`) plus a card `exit` of `recede`, so an end card is nothing but primitives a timeline can show and a person can retype in place. `expandEndCard` survives, deprecated.
  - `from` on overlay, prop and audio clips: the template that placed them, provenance the lowering never reads.
  - `applyTemplate(template, take, { at, words, keys, from, look })`: a template is a plain take document on a shelf, applied at an anchor (`start`, `end`, or an output second) with the release's words and keys patched in by id; `clipsFrom` and `dropTemplate` read and remove what one template placed. `copyLayout` stays, and a layout's frame fields now carry the card's `anim` in place of `entrance`.
  - `docSchemaVersion` 3; `migrateHostedDoc` rewrites a recording document's motion spellings into the vocabulary.
  - The CLI's schema and `vos validate` accept `anim` and `from`, checked per primitive (the card cannot typewrite, a word cannot tilt in, only a prop idles).

## 0.10.0

### Minor Changes

- ea7f169: A poster is a document, and `vos deliver` renders it. A layout is a poster document on a shelf, never a name the document learns: studio-core gains `copyLayout` (and `copyStyle(from, to, { layout: true })`), which carries an exemplar's card placement and presentation (`LAYOUT_FRAME_FIELDS`), its `stage-*` clips by id (a same-id text clip keeps the words this take already has, an image clip keeps its own key or takes one handed in), its rest lean as a whole-take `rest` span where the take has no tilt spans, and its trailing hold; `layoutOf` reports what a document carries, and `docRestTime` is the one convention for THE REST (the trailing hold's start, null with an end card), for every still-taking surface. `vos plan --style <poster>` carries the layout and patches the release's words into the stage clips (LAUNCH.md's headline and kicker roles, BRAND.md's wordmark, or `--headline` and `--kicker`); the brand's mark is fetched into `<take>/brand/` for the layout's `stage-mark` and the end card. The cut's MOTION is the document's too: `vos plan` proposes the card's entrance, the end card, a caption per actions.json step, a music bed and click sounds from LAUNCH.md's roles on a fresh plan (`--motion` re-proposes onto an existing doc.json, replacing only its own ids and fields), so the studio shows exactly what the kit renders and a deleted proposal stays deleted. `vos deliver` composes nothing any more: card-genre destinations render from the poster document of their aspect class (landscape, square, portrait, tile), found beside the take as `poster/<class>/doc.json` (`poster/doc.json` serves every class) or named in LAUNCH.md (`poster: <path>`, `poster-<class>: <path>`; a path to a doc.json, or to a pulled poster take that renders over its own footage), at the document's rest; kit.json records `source: 'poster'`, the class, the file, the vos it tracks, and the shot rect and text boxes read from the document, which `vos validate --picture` checks. A class with no document is the take's own frame, said once. Deliver applies each video destination's mechanics and no taste: the README loop drops the entrance, the end card, the captions and the sound; a channel that autoplays muted drops the bed; the 9:16 cut reframes and follows the camera. Removed: `--poster`, `--shot-time`, `--poster-time` and the bundled template and stage legs from `deliver`, whose `--headline`, `--kicker`, `--music`, `--entrance`, `--end-card`, `--captions` and `--clicks` move to `plan`.

## 0.9.1

### Patch Changes

- de94195: mediabunny moves from 1.27.3 to 1.55.7 everywhere it is pinned: the capture-video template's importmap, the recording composition's WebCodecs provider, the render harness's mux and the CLI's render and encode pages. Explicit bitrates render as before; a subjective quality (`QUALITY_HIGH` and friends) now means constant quality, which halves a screen recording's file for the same picture.

## 0.9.0

### Minor Changes

- 2649873: Capture harnesses paint each frame once. A program can register frame-prep hooks (`window.__vos__.framePrep`, a Map by id) that a capture loop runs right after seeking the timeline and before the paint, so the decodes a frame needs are requested up front and awaited with `waitForVideosReady`; the capture-video template runs them by default (`capture.prepareFrame: false` keeps the two-phase settle for A/B measurement). studio-core's recording composition registers one: it asks the WebCodecs provider (or seeks the element, the webcam and the background loop) for the frame's source moment before ON_FRAME runs, and the paused step it uses is the same source ON_FRAME's `syncVid` runs, so the paint finds its target met and registers nothing. Every take frame used to paint twice, once with the previous footage and again after the decode, on every harness.

## 0.8.0

### Minor Changes

- 48b0f03: A tilted card no longer shows the backdrop through its own edge when the camera is zoomed (or the card is bled past the frame, or it recedes under an end card). The card layer's canvas and plane now grow by exactly how far the pose lets the frame see past its edges, derived from the stage geometry at the live aspect from the tilt and card-pose tracks (`cardVisibleExtent`, `cardOverscanFor` in `@vosjs/studio-core`), replacing the fixed 1.25 overscan that applied only to bled insets.

## 0.7.1

### Patch Changes

- b5cbe55: The studio entry registers the house text faces the first time a text overlay paints, not only in SETUP. A title added to a fresh session used to paint in the stack's system fallback until the next cold load, because a live data update never re-runs SETUP. SETUP now marks the faces it loads, so the live path never registers one twice.

## 0.7.0

### Minor Changes

- c2c6b8a: The brand's mark is placed, not only recorded. `vos brand` prefers a bare mark the site names in its design.md over a favicon or app icon (which carry a tile) and records the on-dark twin as `logoOnDarkUrl`; `vos deliver` fetches the mark into the take's `brand/` folder (a site's logo URL rarely carries a CORS header, and a cross-origin image taints the canvas), reads its aspect from the bytes, and composes the site's own lockup: the mark beside the wordmark on the stage cards, alone in a wordless tile's top band, and above the wordmark on the end card (`endCard.mark`); a wide mark, a stylised wordmark asset, stands in for the word. A dark ground takes the on-dark twin or keeps the word alone.

## 0.6.0

### Minor Changes

- c10176b: The card shadow is layered: three shadows whose blur and offset grow while each stays at a low alpha share `frame.shadow`, so the card reads as lifted a little off the ground instead of sitting in a dark pool (the house looks are retuned for it and carry no contact layer). A frame that bleeds the card past an edge (a negative `frame.inset` side) overscans the card layer's canvas and plane (`CARD_OVERSCAN`), so a tilt that turns the bled edge back toward the viewer shows card there, not the texture's edge. Footage draws with the high-quality resampler, so a large downscale no longer aliases. A text clip takes `shadow` as a strength (0 = none); the end card's words carry none.

## 0.5.1

### Patch Changes

- 1c9dec2: The card's straight edges no longer show a thin dark seam at fractional sizes and while zoomed. The card's shadow is cast from a body drawn off-canvas instead of an opaque fill under the footage, and the footage and browser bar overdraw the rounded clip by one device pixel so the clip is the only edge.

## 0.5.0

### Minor Changes

- c6fdb8f: The release kit composes. studio-core: `frame.inset` (per-side card placement as fractions, a negative side bleeds), `frame.shadowContact` and `frame.shadowColor`, a pure `look` module (plate, gradient, dark; `lookFromBrand`, `cardInset`, `applyLook`), `frame.entrance` (tilt-in, pull-out, rise) lowered into the tilt or zoom track's head plus a card-pose track, a segment `hold`, `doc.endCard`, `frame.focusFollow`; the channel specs carry a word policy, a safe rect and a default poster template per destination.

  CLI: `vos deliver` presents cards and cuts in a look read from `BRAND.md` beside the take (or `--look`), picks its still moments from the step timeline and drops blank or duplicate frames with the reason, renders every card destination from a bundled poster template (`split-cover`, `card-on-gradient`) filled with the brand's colours and faces and `LAUNCH.md`'s headline, bakes the shot as an object, and plans each video by kind (entrance, end card, beat captions from `actions.json`, a music bed and click sounds where the channel plays sound, the 9:16 reframe). `vos validate <kit.json> --picture` reads what each asset looks like (blank, duplicate, subject, separation, halfsize, sliced, safe, contrast, firstlast) with a code, a fix hint and a box. `vos judge <kit.json> --against <manifest>` composes pairwise sheets beside a reference set and reports the win rate. `vos brand` writes a `look` role.

## 0.4.1

### Patch Changes

- 598cec7: READMEs rewritten against the current API: every example compiles against the exported signatures, each package lists its real exports, and stale package names and moved modules are gone.
- Updated dependencies [598cec7]
  - @vosjs/timeline@0.4.1
  - @vosjs/editor@1.3.1
  - @vosjs/shared@0.4.1

## 0.4.0

### Minor Changes

- baaa9c8: The overlay preset faces resolve through the hosted font catalog instead of three literal URLs, so the package carries no URL of its own (same bytes, same faces). The digest's `images.tokensEstimateClaude` is `images.tokensEstimate`; the old key is emitted beside it for one minor.

### Patch Changes

- Updated dependencies [baaa9c8]
  - @vosjs/shared@0.4.0

## 0.3.1

### Patch Changes

- Updated dependencies [7b25557]
  - @vosjs/shared@0.3.0

## 0.3.0

### Minor Changes

- 007529f: The backdrop a new take opens on is the host's pick, not the document model's. `@vosjs/studio-core` keeps the mechanism only: `withBackdrop(frame, backdrop)` and `backdropMedia(backdrop)` write a loop and its ground onto a frame, `BASE_FRAME_STYLE` is exported as the frame with no backdrop, `DEFAULT_FRAME_STYLE` is that bare frame, and `projectFromArtifact(artifact, url, { frame })` opens a take on whatever frame the host hands it (the browser bar is still derived from the footage). `DEFAULT_BACKDROP`, `BACKDROP_DEFAULT_ON`, `defaultBackdropMedia` and `withDefaultBackdrop` are removed. The stub compositor tests build on `BASE_FRAME_STYLE`.

  `vos record`, `vos create` and `vos plan` open a fresh take on the platform's house backdrop: the first ready loop of `GET /api/backdrops` (the set the studio publishes), with its poster, period and ground. `--background <slug|url|none>` picks another or none; when the set cannot be read the take opens on the bare frame and the command says so. A `--style` or `--reuse` reference's frame still wins.

## 0.2.1

### Patch Changes

- Updated dependencies [a3ab9f8]
  - @vosjs/shared@0.2.0

## 0.2.0

### Minor Changes

- 14799a9: A deleted planner proposal stays deleted. `doc.rejected` records the lane and the source extent of an `auto` zoom, tilt or speed span that was removed (its step anchor along with it), and every re-plan drops a fresh proposal that lands on it: `vos plan`, `plan --reuse` (which re-times the rejections onto the new footage the way it re-times manual spans) and the studio's re-plans through the new `isRejected` / `withoutRejected` / `rejectSpan` helpers. `vos validate` lints the list; `schema/doc.schema.json` documents it.
