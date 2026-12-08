---
'@vosjs/cli': minor
---

`vos login` outlives the command that started it, and says how long its code lasts. A coding agent's shell stops a command that blocks for long, so the login died with the only copy of its poll secret while the person was still reading the code; run again it made a new code, and the approval of the first was lost. The pending sign-in is now kept beside the credentials (the same directory and permissions, removed when the sign-in ends, never printed), so a `vos login` that was stopped goes on with the same code when run again, asks the platform for no new one, and lands at once when the person approved while nothing was waiting. A kept sign-in that ran out, was denied, or was for another account gives way to a new code.

It prints `The code lasts 15 minutes. If this command stops before you approve, run vos login again: it goes on with the same code.`, and the `login_await` event says `resumed`. The code's end is read against the platform's clock, so a machine whose clock is fast no longer gives up early. A platform that answers 5xx mid-wait is asked again instead of ending the login. When two `vos login` commands wait on one code, the one that did not get the key says who is signed in instead of failing. `vos logout` forgets a pending sign-in. `vos guide` tells an agent to run a stopped login again.
