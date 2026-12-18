---
'@vosjs/cli': patch
---

Refuse a sound clip in `doc.json` that does not state the length of its file (`duration`), or whose `out` runs past it. `vos check` now lints a program directory's document as `vos push` does.
