---
'@vosjs/cli': minor
---

`vos guide film` and `vos guide compose` print the steps for the two things an agent makes besides a recording: a film written as a program (settled from the repo, checked by frame, rendered on the machine, pushed only when asked) and a track composed as code (the sound files, the brief, the render and its check, and the person listening, since the agent cannot hear). Both open with the same contract as `vos guide` and tell the person the plan before the first command. Exported as `filmGuide()` and `composeGuide()`.
