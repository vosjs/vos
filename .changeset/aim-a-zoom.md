---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
---

`vos zoom` aims a zoom at something that was recorded, and says where it will land.

A zoom's `cx`/`cy` are fractions of the video, the video sits inside the frame's padding, and the camera holds the padding line, so a centre worked out by hand against a rendered frame lands a few hundredths off. The verb does the arithmetic the render does:

- **What**: `--step <id>` (the element that step acted on), `--on <step>` (another step's element), `--press <seconds>` (the element pressed then) or `--rect x,y,w,h` (fractions of the video; `--px` for the recording's own pixels).
- **When**: `--span <id>` re-aims a span and keeps its time, `--step` re-aims the span over that step or adds one around it with the camera style's lead and hold, `--in`/`--out` add one. A new span that would overlap another is refused by name.
- **How much**: the level is fitted so the target fills the camera style's share of the frame inside the style's own range; `--fill` or `--level` says otherwise. A fitted level comes down until the whole target is in the frame.
- **Where**: `--screen x,y` places the target's centre at a point of the frame (stage camera).

The done line and `--json` carry the level, the centre written, the centre the render will use once the camera's limits are applied, and the box the target fills on screen as fractions of the frame, with a note when the target cannot reach the middle at that level or part of it falls outside. `--dry-run` writes nothing. A joined take names a step with its input (`m1:ready`).

studio-core exports `aimZoom(rect, layout, camera, options)`, the fit and the landing in one pure function, beside `zoomWindow` and `zoomCoversRect`.

The document schema and the README now say which numbers are fractions of the video (a zoom's `cx`/`cy`, a pin's `rect`) and which are fractions of the frame (a layer's `transform.x/y`, a zoom's `screen`).
