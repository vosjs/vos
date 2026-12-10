---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
---

A caption the CLI lands is always on screen long enough to be read, by one rule.

The reading time of words on screen is now a studio-core export (`readingSeconds`, `textReadingSeconds`, `wordCount`): about three words a second after 0.6 s to find them, and never under 2 s. `vos plan --motion`, `vos plan --captions` and `vos join --captions` land captions by it, where they read 17 characters a second with a 1.2 s floor and a 3 s ceiling before, so a caption they wrote could be up for less time than its words take.

A caption with too little room after its step (the next caption follows close, or its clip ends) used to be cut short without a word, or dropped under 1.2 s. It now begins earlier, by exactly what it lacks, and is named in the done line with the lead and the fix; a step caption keeps its anchor, the lead being a negative `anchor.offset`. One that cannot be read even so is dropped and named with the time it needs and the time it has. A long caption stays past 3 s when its words need it.

`vos validate` warns of a `preset: "caption"` layer on screen for less than its words take. The plan's JSON gains `captions.led` and `motion.led` beside `held`.
