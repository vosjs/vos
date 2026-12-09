---
'@vosjs/cli': patch
---

`vos join --keep-edits` says which inputs were edited since the last join.

`--keep-edits` keeps the film's cut of every kept input, so a zoom re-aimed or a trim made in an input take after the join is not in the film, and the join said nothing about it. `join.json` now also holds a fingerprint of each take's document, a field at a time, and the done line names every kept input whose document changed, with the fields that did (`NOT TAKEN: intro (primary) changed since the last join (its segments, zoom)`; `--json`: `keptEdits.notTaken`), and says the two ways on: make the edit in the film's `doc.json`, or `--force`. A film joined before the fingerprint was kept is read by when each input's `doc.json` was written.
