---
'@vosjs/cli': minor
---

Save a take the music studio rendered with `vos music push --take <take id|folder>`: the mix goes with the take's own `view.json` and `take.json`, so the saved version can be drawn part by part and compared with the one before. A take made from other code than `piece.js` is refused before anything is sent. Read the owner's notes on a piece with `vos music notes`, wait for new ones with `--wait`, answer one in words with `vos music note reply`, and mark the notes a version answers with `vos music push --resolves`. `vos music pull --media` now also brings back a take's `view.json` and `take.json`; an earlier CLI refuses to pull the media of a version that holds them.
