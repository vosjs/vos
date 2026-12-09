---
'@vosjs/studio-core': minor
'@vosjs/cli': patch
---

The drawn pointer moves on the camera's constant, is drawn between its samples, and opens larger on a new take.

- **The response.** The smoothing pass is two poles in series, a critically damped response, in place of one. At the default number (0.15) it is the constant the camera's default style arrives on (13 a second), so the pointer and the picture under it come to rest together. It eases out of a rest as it eases into one, where one pole left at its fastest.
- **Centred on the real move.** The pass reads the recorded track ahead by its own delay (0.14 s at the default), so a move is drawn centred on the real one instead of trailing it, a steady travel is drawn where the pointer is, and the tip is on a press when the press lands. The pull onto a press holds both poles, so the pointer leaves a press from rest; and the hold ends when the pointer leaves the press, so a dragged knob keeps its pointer.
- **Every stored number keeps its meaning.** `cursor.smoothing` is unchanged in range and default: higher follows more closely, 1 is the recorded track. `smoothingLead(factor)`, `CURSOR_OMEGA` and `CURSOR_SMOOTHING` are exported.
- **The idle fade wakes with the drawn path.** A pointer that rested and then moves is back as the drawn path sets off, which is now before the recorded one. `cursorIdleFade` takes the `lead`.
- **Between its samples.** The card's program and a layer card's draw the pointer on the line between the two baked samples a frame falls between, where they drew the one before: at an output rate above the baked 60 a second, and in a speed span, it no longer steps.
- **A click's ring grows with the pointer.** The ripple and the glow scale with `cursor.size` (their designed size is at 24, where nothing changes).
- **A new take opens at 42** (`NEW_TAKE_CURSOR_SIZE`): the arrow stands 4% of the frame's height at rest, where it stood 2.3%. A take that stores its size keeps it.

A stored take keeps the path it was baked with until it is saved again. The schema's description of `cursor` says what the two numbers mean.
