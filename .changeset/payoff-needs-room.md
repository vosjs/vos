---
'@vosjs/cli': patch
---

`vos music make` no longer fits the tempo to a payoff at the very end of the film. With no payoff named or marked, a film's payoff is its last cut, which on a take that ends on a cut is its last frames: the brief put the piece's biggest entry there, where nobody hears it. A payoff the film works out for itself is now used only when 4 s of film follow it; otherwise the brief says it was left out (`film.payoffLate` in `brief.json`), fits the tempo to the cuts alone, and asks for `--at`. A payoff named with `--at` is kept wherever it is.
