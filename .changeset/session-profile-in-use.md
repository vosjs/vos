---
'@vosjs/cli': patch
---

A session another browser has open is refused in words. `vos session open` keeps a Chrome on the session's profile while the person signs in, and one browser at a time can hold a profile, so a `session check`, a `session exec`, a take or a look run meanwhile ended in Chrome's own line about a "ProcessSingleton". Every opener now asks first who holds the profile and says it: the window of `vos session open` is still open (close it, or press Enter in its terminal), or another vos command is reading the session (wait for it). A second `vos session open` on an open session is refused the same way, where it used to read the second Chrome's instant exit as a window the person closed. The command exits 2 and opens nothing. A lock left by a Chrome that was killed, or one whose PID now belongs to another program, is not taken for a holder.
