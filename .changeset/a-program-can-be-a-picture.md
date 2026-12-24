---
'@vosjs/cli': minor
---

A program written to be looked at as one frame is rendered as a picture, and a `.png` is lossless.

- **`vos render picture.json poster.png` writes a picture.** The output's name decides what `vos render` writes, as it decides between the two video containers: `.png`, `.jpg` or `.webp` is the frame at `--time` (0), at the size a video of the program would have. It used to write a WebM into a file named `.png`. A `--format` under an image name is refused.
- **A `.png` still holds the frame's pixels exactly.** `vos still` (and a picture from `vos render`) captured a WebP at quality 0.85 and re-encoded that as PNG, so fine grain was smoothed and colour detail one pixel wide was lost before the file was written. A `.png` is now captured as PNG, and a `.jpg` is encoded once from that capture. A `.webp` is unchanged.
- **`--timeout <seconds>`** on `vos still` and on `vos render` of a program. A frame that takes long to draw (a heavy shader, a picture traced before its first paint) has one allowance for the whole page, load included: 120 s for a still, and for a video the allowance worked out from its frame count. A program that spent more than 30 s before its first paint used to fail on the browser's own navigation limit, whatever the render's allowance was.
- `vos still --help` and `vos render --help` print the verb's whole entry, the lines under its first included.
