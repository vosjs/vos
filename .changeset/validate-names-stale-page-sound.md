---
'@vosjs/cli': minor
'@vosjs/render-core': minor
---

`vos validate` names a page's sound that an edit to the cut left behind. An audio clip is placed in output seconds, and a page's sound is placed when the take is planned, at the output time its footage moment has then. A speed span, a trim or a moved segment made afterwards moves that moment and leaves the clip where it was: the sound lands early or late, and until now nothing said so (after one rate change a clip sat 3.5 s late and was recomputed by hand). `vos validate <take>` now warns for each such clip, with where it starts, where the cut now plays the moment it was heard, and how far apart in which direction, and points at `vos plan <take>`, which places a page's sound again and keeps every clip a person added. A clip whose moment the cut no longer holds is named too. A clip that was never placed (left out, or deleted) is not: that is a choice.

`@vosjs/render-core/record` exports `stalePageSound(doc, media)`, the read behind it, judged by the same placement `withPageSound` runs.
