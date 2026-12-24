---
'@vosjs/core': patch
---

A single-frame capture can hand back the canvas's pixels exactly: `generateRenderTemplate(code, { mode: 'capture-thumbnail', capture: { …, thumbnailFormat: 'png' } })` encodes the frame as PNG. Without the option nothing changes: the frame is the WebP it always was.
