---
'@vosjs/cli': patch
---

`vos guide`: after a push, step 5 has the agent wait for the notes the person leaves on the video in the studio (`vos notes take --wait`) and answer each with a version, a reply or a question, three rounds at most. The credential line says the same in fewer words, so the guide stays as short as it was.

The bundled skills are 0.34.0: `vos-cut`, `vos-create`, `vos-remix` and `product-video` wait for the owner's notes after a push and answer each with a version (`--resolves`), a reply or a question, three rounds at most; lines under `## Notes from the studio` in a project's recipe are the owner's kept rules.
