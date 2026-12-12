---
'@vosjs/cli': patch
---

Three faults the first film composed to a brief showed, in `vos music make` and `vos score`.

- **`vos music make` no longer fits the tempo to a payoff at the very end of the film.** With no payoff named or marked, a film's payoff is its last cut, which on a take that ends on a cut is its last frames: the brief put the piece's biggest entry there, where nobody hears it. A payoff the film works out for itself is now used only when 4 s of film follow it; otherwise the brief says it was left out (`film.payoffLate` in `brief.json`), fits the tempo to the cuts alone, and asks for `--at`. A payoff named with `--at` is kept wherever it is.
- **When no tempo in the range puts the payoff on a bar line, the brief names the nearest ones outside it that would** (`nearby` in `brief.json`): `115.45 bpm would make it the downbeat of bar 9`. Before, it said only that none did, and a range two beats a minute wider would have had one.
- **`vos score` holds a made piece to the payoff its brief was written to.** A payoff named to `vos music make` had to be named again to `vos score`; without `--at` it read the film's own payoff, and told a piece written to 16.63 s that its payoff came twelve seconds early. It now reads the brief's while the film is the length the brief was written for, and `--at` still overrides.
