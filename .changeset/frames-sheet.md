---
'@vosjs/cli': minor
---

`vos frames <take> --sheet`: the cut at a glance, in one labelled picture. The stills of a run are tiled into `stills/sheet.png`, each with its output time written under it, under one line naming the take, the cut's length and the clock. Alone, `--sheet` picks twelve frames evenly from the cut's first to its last (`--sheet=24` for more, 2 to 60); with `--times`, `--frame`, `--at-zooms` or `--at-moments` a bare `--sheet` tiles those, a zoom's tile carries its id and its media, and one that did not render says `NOT RENDERED`. `--json` answers `sheet: { file, tiles, cols, rows, width, height }`. The labels are drawn by the browser that made the stills, so a sheet no longer needs an ffmpeg built with `drawtext`. A wide frame runs four across (six for a long sheet) at 320 px on its long side, a tall one six or eight.
