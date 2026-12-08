---
'@vosjs/studio-core': minor
---

`glide`, the default camera style, moves on a new curve: it sets off sooner, reaches its speed by its sixth frame and lands softly.

Its old curve, `css-bezier(0.36, 0, 0.4, 1)` over 0.6 s, took eleven to fourteen frames to gather speed and reached half the move at a quarter of a second, so a zoom read as starting late. The new one is traced at 60 fps off Screen Studio's current clips, where one response carries every move: from a tenth of the move on, the clock of a critically damped spring (a tenth to half in 0.09 s, a tenth to nine tenths in 0.25 s, then a long settle), with a start softer than that spring's from rest.

- The curve is `css-bezier(0.25, 0, 0.14, 1)` over 0.53 s. Rendered and read back from its frames the way the clips were read, it stays within 1.8 % of the move of their median, takes 0.083 s from a tenth to half and 0.256 s from a tenth to nine tenths, and its fastest frame is its sixth and carries 8.9 % of the move (theirs is the seventh to ninth and carries 8.4 to 8.9 %). Its last hundredth lands a tenth of a second sooner than theirs. It is a cubic and not the timeline's `spring()`, which sets off harder, stops half a percent short and steps onto its target on its last frame.
- One curve on one clock: `rampIn`, `rampOut`, `pan` and `followRecenter` are all 0.53 s (they were 0.6, 0.5, 0.55 and 0.55), and `ease` and `panEase` are the same curve. A zoom in, a zoom out, a pan and a recentre now read as one movement.
- `none` moves as `glide` does, as before. `focus`, `cinema`, `snappy` and `cut` are untouched.
- A lean (the tilt track) and a camera-bubble morph keep the ease they had, now named `SWING_EASE`. `TILT_EASE`, `TILT_PAN_EASE`, `CAM_EASE` and `CAM_PAN_EASE` used to read the default style's curve by reference and are that constant instead. A lean under `glide` still lands with its zoom, so its ramps take the style's 0.53 s.
- `ZOOM_EASE`, `ZOOM_PAN_EASE`, `ZOOM_RAMP_IN`, `ZOOM_RAMP_OUT`, `ZOOM_PAN` and `FOLLOW_RECENTER` read the default style and so carry the new values.

A document that sets its own `zoomParams` or a span's own `ease` keeps what it set. To move as before: `zoomParams: { ease: 'css-bezier(0.36, 0, 0.4, 1)', panEase: 'css-bezier(0.36, 0, 0.4, 1)', rampIn: 0.6, rampOut: 0.5, pan: 0.55, followRecenter: 0.55 }` (a lean's ramps are the style's `tilt`, set the same way).

The camera is faster at its fastest: a move's peak speed rises by about a third, and a pan squeezed into a short cursor trip by more, so a fast pan shows more of each frame's step than it did.

New export: `SWING_EASE`.
