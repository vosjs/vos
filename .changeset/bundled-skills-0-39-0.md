---
'@vosjs/cli': patch
---

The bundled skills are the 0.39.0 catalog: `vos-cut` gains a Sound rule (`vos info` names every sound; a clip an agent adds states its `kind`; music under a voice is one clip with `duck: true`, never the music cut in two with a piece lowered by hand; what to tell the person when a take's mic is not measured yet); `vos-score` writes `kind: "music"` on the track it places and ducks it under a narration instead of baking a dip into the file; `product-video` says the bed ducks under a voice by itself and that a narration is a clip that says `kind: "voice"`.
