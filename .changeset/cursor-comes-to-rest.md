---
'@vosjs/studio-core': patch
---

The drawn cursor comes to rest where the pointer did. The smoothed path trails its samples, and it used to stop at the last one, so a take that ended on a hover (or went on with only typing or scrolling) left the cursor short of its target for the rest of the take, by tens of pixels, more under a zoom. The path now runs on until it is within half a pixel of the last sample, for at most 0.8 s, which is under the idle fade's hold. A take's lowered cursor data gains those few points and nothing else moves.
