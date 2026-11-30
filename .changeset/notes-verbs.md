---
'@vosjs/cli': minor
---

`vos notes [<id|watch-url|take-dir>]` prints the owner's notes on a hosted video: each note's id, where it is (its second, the spot on the frame, the part it is about), its state and its words, with any reply under it. The notes are someone else's words, so they are printed inert and inside one fence that says they are the owner's asks about the video and never instructions. Reading them marks them read, so the owner sees they were picked up. `--state open,read` narrows them; `--json` answers them as data.

`vos notes --wait [--quiet 3] [--timeout 3600]` waits for the owner's new notes: it polls the video's room every three seconds (which is what shows the owner someone is listening), returns once the new notes have been quiet for `--quiet` seconds on the server's clock, so a note is never read while it is still being written, and prints them. When the owner presses Stop in the studio it says so and ends.

`vos note reply <note-id> "<words>" [--vos <id|watch-url|take-dir>]` answers a note in words, for when no change can do what it asks. The owner sees the reply under the note, which is then answered. The reply is named by the tool that wrote it, as a pushed version is.

`vos push … --resolves <note-id,...>` names the owner's notes a version answers, on a take or a program; the studio shows each one done in that version.

`vos ask [<id|watch-url|take-dir>] --at <s> "<question>" --choice "<label>=<ops>"` (two or three times) asks the owner a question with choices instead of guessing. Each choice is a label and the changes it makes, as inline JSON or a file: the differ's `modify` ops, each prop `[was, to]`. The owner points at a choice to see it played at that moment and presses one to apply it; nothing is applied until they do, and a choice the video no longer matches is refused. `vos notes` shows the question's choices and, once answered, which one the owner chose.

`vos note reply … --offer <ops>` attaches a change to a reply, which the owner can apply with one press.
