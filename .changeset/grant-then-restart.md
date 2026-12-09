---
'@vosjs/cli': patch
---

The Screen Recording lines say that the grant applies when the app next starts.

macOS records the grant against the app the CLI runs from and applies it when that app next starts, so switching it on under a running terminal, editor or agent host changes nothing until that app is quit and opened again. `vos doctor`'s desktop line, the refusal `vos record --app` and `vos look --app` print, and the README now say so, and that an agent running inside that app ends with it.
