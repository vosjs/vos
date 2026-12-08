---
'@vosjs/cli': patch
'@vosjs/render-core': patch
---

`vos join` carries the sound every take's page played, not only the first take's. A later input's `source: "page"` clips were left behind with the sound someone had added to it, and their files were never copied, so a film of several takes went silent after its first scene. The sound a page played is part of what its footage is: each clip now lands where its footage plays in the film, named for its media (`m1-page-1-1`), keyed to its file copied under that media's directory, at the level it was given in the input; a page clip the input had removed stays removed, and `--mute <take>` leaves a take's page sound out. The sound ADDED to a later input (a score, a voice-over) still stays behind, and the note says "added".

`withPageSound` (`@vosjs/render-core/record`) places what EVERY media's page played, each over its own footage, so `vos plan` on a joined take places those clips again instead of deleting them. No page's sound plays on into another take's scene: a clip that would outlast its take's footage is cut where the next recording starts, with a short fade (`holdPageSoundToItsFootage`; a take of one recording is never touched, and the film's last take rings on as before). New exports: `pageSoundClips`, `pageSoundMedia`, `holdPageSoundToItsFootage`, `isUncarriedPageSound`.

`vos join --keep-edits` knows whose sound a page clip is: it follows its take's footage when the cut is reordered (the first take's too), goes with a removed input, and is placed again from the new recording when a take is re-recorded. A film joined before this gains the missing sound on its next `--keep-edits` join, placed through its cut as edited; until then a plan places nothing for it, never another take's file of the same name.

Also fixed on the way: `vos join --keep-edits` over a film with no zoom span at all dropped the document's `zoom` list and failed validation, and a join that failed validation under `--json` exited 1 without saying why.
