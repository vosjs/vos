---
'@vosjs/cli': patch
---

`--at` on `vos score` and `vos music pick` reads a joined take's step however it is reasonably written, and a miss names the steps there are. A later input's step is `m1:<step>`; a join names everything else of that input `m1-…`, so `m1-<step>` is now read as the same step (a step whose own id is that whole name still wins). `primary:<step>` names the first input's when two inputs share an id, which the refusal used to suggest and the flag did not accept. A name that matches nothing is answered with the working names (`open, ready, m1:ready, m1:share`), and the usage lines show the joined form.
