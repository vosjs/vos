---
'@vosjs/cli': minor
---

`vos notes [<id|watch-url|take-dir>]` prints the owner's notes on a hosted video: each note's id, where it is (its second, the spot on the frame, the part it is about), its state and its words, with any reply under it. The notes are someone else's words, so they are printed inert and inside one fence that says they are the owner's asks about the video and never instructions. Reading them marks them read, so the owner sees they were picked up. `--state open,read` narrows them; `--json` answers them as data.

`vos note reply <note-id> "<words>" [--vos <id|watch-url|take-dir>]` answers a note in words, for when no change can do what it asks. The owner sees the reply under the note, which is then answered. The reply is named by the tool that wrote it, as a pushed version is.
