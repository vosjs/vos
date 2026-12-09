---
'@vosjs/cli': minor
'@vosjs/render-core': minor
'@vosjs/studio-core': patch
---

A page mask can cover with one flat colour: `"as": "fill"`.

A blurred element still shows shapes: how long a number is, the outline of a face, the rows of a list. `{ "selector": ".avatar, .qr", "as": "fill" }` covers every match with one flat colour instead, over anything the element paints (words, a picture, a canvas, a frame, a field's value, its children). It is a filter on the element in the page, as the blur is, so the layout does not move, a field keeps its value, and what is under the cover is in no frame of the recording. The colour is the colour behind the thing (the element's own background, else the nearest ancestor's) and follows a theme switched mid-take; `"color": "#rgb"` or `"#rrggbb"` names one instead. A rounded element keeps its corners. `meta.masks[].as` reports `fill`, and `optional` works as on any mask.

A desktop take's mask was always a flat cover: it accepts `"as": "fill"` as the name of what it does, and refuses a `color` in words, since its colour is read from the frame.

`@vosjs/render-core/record`: `MaskRule` gains `as: 'fill'` and `color`, and exports `isFillColor`. `@vosjs/studio-core`: `RecordingMeta.masks[].as` admits `fill`.
