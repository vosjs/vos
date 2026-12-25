---
'@vosjs/cli': patch
---

`vos guide film` and `vos guide compose` have the agent say what `vos setup` wrote and that `npx vos setup --remove` undoes it, in a message once setup has run and again at the end. Step 1 no longer asks for the plan in a message of its own before setup: unattended agents wrote that announcement where the person may not see it, whatever the wording.
