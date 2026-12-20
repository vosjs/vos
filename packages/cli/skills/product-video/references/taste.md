# Taste — the product-video quality bar

Before recording, identify the choice and the response that proves it worked.
Judge the pictures and watch the hand at delivery size and speed.

## The quality loop (run it, don't skip it)

1. `vos record --actions actions.json --out take --strict --json` —
   exit 2 means the flow is broken; fix selectors, never ship around a skip.
2. `vos validate take` — doc lints must pass (warnings are judgment calls).
3. `vos frames take --at-zooms --times 0,25%,50%,75%,100%` — look at every
   still against the rubric below. The zoom apexes are where quality lives;
   judge those hardest.
4. Iterate doc.json → spot-check with `vos render take x.webm --range a..b --draft`
   (seconds, not a full re-render) → re-frame the changed region.
5. Watch the full render at 1× muted, then with sound. Include at least one
   unzoomed reach, repeated choices, each drag and the last release when
   present. Verify the final with `frames --at-zooms` and record any exceptions.

## Story shape

1. **One idea per clip.** A take demonstrates one flow or one feature —
   navigation to it is overhead, not story. Open as close to the money shot
   as possible; a cold viewer should see the point inside 3 seconds.
2. **≤ 30s for marketing clips**; 8–15s is the sweet spot for a page hero.
   Launch videos may run longer but every scene must still earn its seconds.
3. **End settled.** Close on a resolved state (result visible, motion parked),
   never mid-action — the loop point should read as intentional.
   A **how-to** (one flow to one result, for a docs page or a changelog)
   keeps all three and adds its own: one door, one caption per step in
   the product's words for the control, the result as the cold open and
   the last frame, a recap card, measured times only (`how-to.md`).

## Flow authoring (actions.json)

4. **Route the cursor away from hover-traps.** Nav links that live next to
   hover-triggered menus (mega-panels, frosted backdrop-blur scrims) will
   open them as the cursor passes — the rest of the take then plays behind a
   blur. Unless the menu IS the subject, path the cursor below the nav
   (`move` to page content first), or target an equivalent link outside the
   nav.
5. **Separate looking, moving and showing the result.** Give the viewer
   a chance to see a new choice group before the pointer announces a winner.
   Click a known control directly. Hover for a tooltip, preview or intentional
   inspection. Avoid a repeated hover then click on every control. Set camera
   intent with a beat's `zoom` or a manual frame. Route a `move` to reveal
   controls or avoid a menu. Leave out decorative loops, random waits and
   forced overshoots. Let UI feedback determine the hold. If the second
   choice is familiar, it can be decisive. Let the final result breathe.
6. **Real interactions only.** Click things that respond, type real strings
   (no "asdf"), scroll to content — the witnessed-capture claim dies the
   moment footage looks staged.

## Follow the whole gesture

- Name the actual button or link by selector for a normal click. Give the
  recorder room to aim and slow down. Reserve coordinates for places where
  the exact point matters, such as canvas work. Keep a drag attached to
  the grip. Never manufacture a final pause with repeated hovers.
- Show a new choice group long enough to recognize the options before the
  first selection. Let a familiar comparison follow once the previous
  result reads. The recorder can vary the reach with the direction of
  travel and recent choices. Keep its natural pickup and finish. Check
  changing targets, curved routes past menus and repeated button groups
  in a real-time rehearsal. Explicit waits should serve the viewer.
  Compare the instant the pointer enters a target with the press,
  release and first visible response. If a skin
  or menu skips its transition, repeat the capture in isolation before
  adding a wait. Keep the new take's timing protection when copying a look.

- Play a normal-speed `vos render` excerpt around the most important action
  and a repetition. Look for an approach you can follow, a tip that meets
  the control at contact and an unobstructed response. Confirm the chosen
  item really changed. An apex still cannot show an early ring or a hesitation.
- Keep the motion that exposes a control. On a drag, preserve pickup, continuous
  contact with the handle, release and feedback. Keep the camera calm while
  aiming. Speed up empty waits first. If a repeated operation cannot fit,
  omit a complete repetition or allow more time. Preserve live sound sync.
- Inspect `vos validate <take> --json` notes after speed edits. Motion notes
  invite review, especially repeated hesitation and very short approaches.
  Check actual opacity and framing in the render. Let visible UI feedback
  carry the action when a ring competes with it. For recordings that support
  `cursor.contact` keep it enabled on new takes. A tight menu turn can keep
  raw movement using `cursor.precision` with `[{ "in": 4.1, "out": 4.6 }]`
  in source seconds, adding `media` for another source. Confirm support in
  the installed schema first. Leave older cuts unchanged unless asked.
- When the real interaction failed or crossed an unintended hover state,
  make a fresh take if authorized. Never draw a successful press over a miss.

## Zoom & camera

7. **Levels 1.4–2.8 read well**; above 3× is for genuine detail (a number, a
   toggle), and must be brief. Below 1.3× reads as drift, not intent.
8. **Follow one subject.** Hold scale through linked actions. Pan only when
   the cause and its result cannot share a frame. Let the pointer lead.
   Pull back when the viewer needs a new map. Try `--zooms per-beat` for
   unrelated auto zooms. Inspect each landing and each gap in motion.
9. **Focus on the subject, not the cursor resting spot.** `cx/cy` are
   normalized [0..1] fractions of the video; check the apex still shows the
   thing the beat is about, with breathing room (the subject inside the
   middle ~60% of the crop). `vos zoom take --step <id>` aims a span at a
   step's element and says where it lands, which beats nudging a centre
   against stills. When the subject is NOT the control the step presses
   (the video a Play button starts, the chart a filter redraws, the
   preview a field fills in), say so in the script: `"frame": "<selector>"`
   on that step (`@vosjs/cli` 0.114 and later). The recorder measures the
   subject once the step has settled, and the planned zoom holds the whole
   of it, without following the cursor down to the button. A subject that
   already fills the frame gets no zoom, which is the right answer.
10. **Camera style is a sentence, not a spice rack.** Default `glide` for
    marketing calm; `snappy` only for dense click-through demos; never mix
    intents within one short clip. A new take is planned with motion blur
    on (`motionBlur`, a shutter in seconds): it is what lets a fast move
    read as smooth, and a frame where nothing moves is untouched. Leave it.
    Remove the field only when a person asks for sharp frames through a
    move, and never tune its number.

## Frame & destination

11. **Footage honesty.** Never export above the recording's capture width —
    `validate` warns; fix the viewport at record time instead of upscaling.
12. **Background is ambience, not a subject, and it is chosen.** A new
    take opens on the first backdrop of vos.so's library, whatever the
    product looks like (`record` and `plan` name it and its tone in their
    last lines, `vos info take` on its second). Look at the first still and
    ask whether the window stands off its ground. It should differ from the
    window in front of it: a light interface on a `dark` or `mid` ground, a
    dark one on a `light` or `mid` ground. Dark on dark and white on white
    both lose the card's edge, and are a rejection. When the person names
    a tone, the tone is theirs: inside it, take the ground whose colour
    stands furthest from the window's, and say what it cost the edge.
    - **See the choices** (0.115 and later): `vos backdrops` lists every
      design under its collection with its colours and their tones;
      `vos backdrops --tone light --sheet bg.png` tiles the posters of the
      ones a filter leaves, to LOOK at. A design's colours are one
      animation in other palettes: choose the design by its shapes, then
      a colour in the product's own hue family or a quiet neutral, never
      a second strong hue beside its accent.
    - **Try before keeping**: `vos frames take --frame <t> --background
      <slug>` draws the take on it and leaves doc.json alone. Read a still
      at rest, where the ground shows (a zoom apex may show none of it).
    - **Keep it**: `vos backdrops <slug> --apply take` writes the loop and
      its ground into doc.json and changes nothing else. (`vos plan take
      --background <slug>` writes it too, but it is a plan: it proposes
      the automatic zooms again.) On an earlier CLI, copy the row from
      `GET https://vos.so/api/backdrops` into `frame.backgroundMedia`
      (`key` = `urls["1080p"]`, `duration`) and `frame.background`
      (`ground`).
    - **It lasts as long as the plan does.** `vos record --reuse` and a
      plain `vos plan` keep it; a record without `--reuse` and `vos plan
      --fresh` open on the first backdrop again, so pass `--background
      <slug>` to those, or apply it again. Known before the first record?
      `vos record … --background <slug>` opens the take on it.
    - A brand's own loop or picture is a file in the take or a URL in
      `frame.backgroundMedia.key`; `--background none` removes the loop and
      the frame keeps its own colour.

    Whatever it is, the loop sits _behind_ the work and never competes with
    it: prefer a calm one, and set `dim` (≈0.2–0.4) whenever the card
    carries dense UI or the take runs long enough to loop visibly. A
    high-contrast or fast background behind a text-heavy screen is a
    rejection. Say in the hand-off which backdrop the video is on and why.
13. **Tilt is punctuation, not texture.** `doc.tilt` spans lean the card for
    a beat and return to rest — at most one pose change per ~5s, in the
    ±5..18° band, paired with the zoom moments (same `in`/`out` chains the
    two camera moves; `tiltStyle` does this for you). Lean TOWARD the focus
    (right-side focus = negative `ry`). Never oscillate — a wobbling card is
    a rejection — and never leave the card leaning across a whole take: a
    permanent lean reads as a rendering bug, not a style. Spans are the only
    way to pose the card (there is no static tilt), so rest is always flat
    and every lean has to earn its moment.

## Smoothness — the north star

A product video's baseline quality is SMOOTHNESS: the frame should always be
alive, and nothing should change all-at-once unless it's a deliberate cut.
The two enemies, both measurable:

14. **Dead time.** A still frame is not the defect: a page the viewer is
    reading is content, and a workspace tour is mostly still. What is dead
    is a still frame under a PARKED cursor past the beat it takes to read
    what changed: about 1 s after a page changed, 0.6 s after a control
    did. The record done event reports it per step as `dead` (`ms`, `pct`,
    `steps[]` with how long each hold ran after its page settled and how
    much of that was past the beat; `freezePct` stays as the plain fact of
    stillness, `@vosjs/cli` 0.46 and later). Budget: **≤20% dead**, no
    single dead hold >1.5s. The fix is the step's `ms`: a hold is what it
    takes to read what changed, so cut the named steps to their beat. Then,
    where a flow allows it, keep something alive in frame (a playing
    preview, a live canvas, a scroll), and hover things that respond with
    motion. Never choose a flow to make a stillness number smaller.
15. **Full-frame bangs.** Instant UI re-layouts (filter clicks, page
    navigations) read as jump cuts — violent when zoomed. Budget: **≤1 bang
    per ~5s**, and let them happen WIDE (place zoom spans so the camera has
    released before a click that re-layouts; zoom into the RESULT, not the
    trigger). Census: `ffmpeg -vf "select='gt(scene,0.12)'"` on the final
    render — each detection should be a transition you _chose_. Prefer
    `vos check-video <file>`: it also counts a hard cut between two light,
    sparse pictures (thin lines on white cutting to an empty canvas),
    which an average-difference threshold misses.

## Judge each still set against

- **Blur check** — nothing unintentionally blurred (hover scrims, mid-seek
  frames). If a still looks soft, find out why before shipping.
- **Chrome check** — browser bar style matches the destination (mac for
  marketing, minimal/none inside app-like framings); no double chrome.
- **Cursor check** — the dot rests on or beside the subject at every apex,
  never floating in dead space; click effects land under it.
- **Text legibility** — body text in the footage readable at the render size;
  if not, the zoom level or viewport was wrong.
- **Cover and opening** — inspect the chosen poster and first movie frame
  separately. Can the viewer recognize the same promise in both?
- **Motion** — watch the delivered file at 1× muted at its placement width.
  At the fastest handoff, use `vos frames take --times <comma-separated-seconds>`
  for samples before departure, during travel, on press and release and
  after the visible change. Check the cursor tip against the real control,
  distinguish the app's response delay from pointer error and confirm
  that the result survives long enough to read. Check shortcuts for false
  typing zooms. Preserve a real reading hold.
- **Exit** — play a loop three times. Look for pointer resets, a camera jump,
  black frames or a flash of unrelated art. For a longer film with sound,
  check the first audible action, an event near the end and the tail.
  Report what you viewed, any manual repairs and any playback you could
  not verify.
