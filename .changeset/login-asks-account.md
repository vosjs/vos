---
'@vosjs/cli': minor
---

`vos login` tells the approval page which account the terminal means: `--account <handle>`, else `VOS_ACCOUNT`, else the account the current directory's `vos.json` remembers (when it was pushed to or fetched from the same origin). The page selects that account when the person may work as it, and says the terminal asked for it; the person still chooses and approves. Without one, the page selects the person.

`vos login --no-browser` run with no terminal (as an agent runs it) no longer ends with a usage error saying the flag was ignored, after a sign-in that worked.
