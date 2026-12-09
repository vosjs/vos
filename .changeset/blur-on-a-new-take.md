---
'@vosjs/studio-core': minor
'@vosjs/cli': patch
---

A new take opens with motion blur on. The ingest writes `motionBlur` at the shutter a host's switch writes (`NEW_TAKE_MOTION_BLUR`, 1/60 s), so a take's zooms, pans and follows are smeared along their path from its first render, and a frame where nothing moves is the same picture, pixel for pixel.

- **A stored take does not change.** Absent is still no blur: a take planned before this stores no shutter and renders as it was cut.
- **Off is the field removed,** by the studio's switch or by hand in `doc.json`.
- **A series keeps its look.** `vos plan --style` and `--reuse` copy the reference's `motionBlur`, and remove it where the reference has none, as before.
- **A finished film** (`vos ingest` of a render, a file joined by its path) stores none: it has no card, and the blur is the card's.
