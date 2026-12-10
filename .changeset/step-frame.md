---
'@vosjs/studio-core': minor
'@vosjs/render-core': minor
'@vosjs/cli': minor
---

A step says what the camera frames. A gesture step in `actions.json` (`click`, `drag`, `type`, `paste`, `press`, `hover`) takes `frame: "<selector>"` for the step whose subject is not the control it presses: `{ "do": "click", "selector": "#play", "frame": "#video" }` zooms on the video the button starts, where the planner used to zoom on the button and follow the cursor.

- **Recording**: the subject is measured once the step has settled, so one the press brings up is found (`meta.steps[].frame`, in the recording's px; the part on screen, never scrolled to). A desktop take measures it through the same selector dialect its steps use, and a selector that is not one in that dialect is refused before anything is recorded. A selector nothing on screen matches is reported (`NOT FRAMED: #3 play #video`, `unframed` on the `--json` done event; on a desktop take, in the step's own log line) and the zoom keeps to what was pressed. `frame` is refused on a step with no zoom to aim (`wait`, `scroll`, `expect`), beside `"zoom": false`, and on a peer.
- **Planning**: `planAutoZoom` aims the zoom over such a step at the subject: its centre, as close as keeps the whole of it in the frame, up to the camera style's ceiling and as far back as 1.1× (`FRAME_MIN_LEVEL`), held and not following the cursor. A subject that already fills the frame gets no zoom at all, and no dwell is proposed in its place. Presses of one framed step are one beat; typing and a drag inside a framed step hold the subject too. On a stage the subject is read in its window. It aims a zoom and never invents one.
- **`PlanOptions.view`** (`planView(doc)`): the frame the take plays in. With it a named subject is aimed through the functions the lowering renders with, so a camera that zooms about its focus comes down until the whole subject is in the frame. `vos plan`, `vos record`'s first plan, the digest's proposals and the hosted recorder's plan pass it.
- **The hosted recorder's first plan** now hands the planner the step timeline and a stage's windows, as the CLI's own plan does: presses in one step are one beat there too.
- **`vos validate`** holds a zoom over such a step to the subject (`points beside what its step frames`), not to the pressed control, and **`vos zoom --step <id>`** and `--on <id>` frame it (`what step play frames`).
