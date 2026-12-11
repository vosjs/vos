---
'@vosjs/cli': minor
---

Music can be written for a film, as code, and placed under it by its own bars.

- **`vos music make <take|config.json>`** writes the brief a piece is composed from, `BRIEF.md` and `brief.json` in `<take>/music/`: the film's length, payoff, cuts and voice (read as `vos music pick` reads them), the tempo inside `--bpm` (96 to 128 unless asked) at which the payoff is a bar line, the bar and beat every cut falls on at that tempo, the bar the payoff opens, and the last bar line with room to ring before the film ends. `--at` names the payoff, `--prefer` leans towards a tempo, `--genre` and `--mood` are carried into the brief, `--cc-by` lets the piece use credited sounds, `--out` moves the files, `--dry-run` writes nothing.
- **The music engine's commands run under `vos music`**: `render`, `check`, `tempo`, `cards`, `reference`, `sounds`, `notes-check`, `arrangement-check` and `clarity-check`, with the arguments the `vos-music` command of [`@vosjs/music`](https://github.com/vosjs/music) takes, and each with its own `--help`. `@vosjs/music` is now a dependency of the CLI.
- **`vos score --track <piece.wav>` places a made piece as what it is.** With the render's facts (`<piece.wav>.facts.json`) and the brief beside it, the piece starts when the film does, where a library track starts at its first rise, and the answer says which bar the payoff and each cut fall on, from the piece's own bar length. A payoff that has moved since the brief is said, with the piece entered later when that still lands its payoff bar. `--json` carries the reading as `made`.
