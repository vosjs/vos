---
'@vosjs/studio-core': minor
---

The camera follows the cursor, where it used to leave first.

A pan between two zoom spans was timed from the spans alone: it left when the first span ended, up to the style's chain gap before the next press, so the frame slid to an empty part of the page and the cursor walked in afterwards. The lowering now reads the cursor's trip to each span off the raw track (`cursorTrip`: when it set off from where it last pressed, by the run of travel around its fastest step, so a creep or a tremor before the travel is not the start) and the pan waits for it.

- A pan leaves `panWait` after the cursor sets off and has landed by the press it is travelling to. A trip too short for the pan squeezes it, down to `panSqueeze` of its length and never under the ramp floor; only a trip shorter than that starts the pan before the cursor, by the shortfall. Both are new numbers on a camera style (`ZoomStyleParams`), set per style.
- A span with no press (a hover) is followed to where the cursor came to rest: its pan may land later than half the span when the cursor set off late.
- A lean's swing between two tilt spans takes the same bound, so it still lands with its zoom.
- A recentre inside a span waits as a pan does and has landed by the next press when it can. It fires only when the pointer as it stands asks for it on an axis the camera can answer on: a pointer resting against a page edge, which the camera cannot centre on, no longer starts a recentre for where it is about to go, or recentres the other axis when it moves a little along the edge.
- A followed drag trails the pointer by `FOLLOW_PATH_LAG` (the drawn cursor is the smoothed one, which trails the track) and runs on that long past the release, to come to rest where the pointer did.

A take with no cursor track, a first span, and a ramp in from rest keep the timing they had. `connectedWindow` without `left` is the window it always was.

New exports: `cursorTrip`, `cursorSpot`, `TRIP_REST_MIN`, `FOLLOW_PATH_LAG`, and the types `CursorTrip` and `LoweredTiltSpan`.
