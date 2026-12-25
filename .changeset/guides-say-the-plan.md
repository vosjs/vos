---
'@vosjs/cli': patch
---

`vos guide film` and `vos guide compose` open step 1 by having the agent say its plan in a message of its own before `vos setup` writes anything. A first unattended run read the plan paragraph, ran `vos setup --plan` and `vos setup`, and told the person nothing until setup was done.
