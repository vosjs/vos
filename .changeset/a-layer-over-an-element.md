---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
---

A pinned layer can sit over its referent: `"pin": { "step": "plan", "side": "over" }`.

A pin placed a layer beside the thing it names, a gap off one side, at a fixed screen size. A layer that belongs ON an element (a label over a placeholder, a tint on a control, a badge on a tile) had no way to stay there once the camera moved.

- **`side: "over"`** puts the layer's centre on the referent's and multiplies the layer's scale by how much the camera magnifies the referent, so it stays over that element through a zoom, a pan and a dragged referent. It is not held inside the frame's margin: it leaves the frame when the element does. Size the layer against the frame at rest, with no zoom.
- It is sampled 120 times a second through the layer's life (a layer beside its referent keeps 30): on a fast ramp a straight line between two samples a thirtieth of a second apart leaves the camera's path by several pixels, which shows a sliver of what the layer stands on. A hold still collapses to two keyframes.
- `auto` never chooses it. `gap` and `leader` are not read with it and `vos validate` says so; a `mark` still draws round the referent. `vos callout --side over` is refused: a callout sits beside its subject.
- **It is not a way to hide anything.** The layer is drawn at play time over the footage, so the recording still holds what is under it. To keep something out of a video, record it with a `mask`.

A document that carries `side: "over"` needs this studio-core to lower: an earlier one does not know the side.
