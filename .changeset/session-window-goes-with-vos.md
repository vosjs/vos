---
'@vosjs/cli': patch
---

`vos session open` closes its Chrome window when vos itself is stopped while the window is open: Ctrl-C, a closed terminal, or a harness ending the command. Before, that Chrome ran on, on the session's own profile, and on a Mac the system could hand it the links you open from other apps, each in a new window there instead of a tab in your own Chrome.
