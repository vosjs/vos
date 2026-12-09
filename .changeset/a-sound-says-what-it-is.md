---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
---

A sound clip can say what it is. A document's sound was named by where it sat on the timeline: music was the clip that started at the top and covered the video, and anything else counted as an effect, so music that was trimmed, started late or was cut in two to sit lower under a voice stopped being music.

- **`audio[].kind`** states it: `music` (a track under the video), `effect` (a short sound at a moment) or `voice` (a voice-over, narration). It is a name and changes nothing about how the clip plays. `vos score` writes `kind: "music"`, and so does `musicBedClip`.
- **A clip that says nothing is read from what the document holds about it**, first match: a `source: "page"` clip is the recording's own sound, a hosted library track is music, a built-in effect is an effect, the `score` clip is music, a file that starts at the top and loops or covers the video is music, and any other file is unnamed. A stored document needs no change.
- **`vos info <take>`** prints each sound clip's kind (`music`, `effect`, `voice`, `page` or `unnamed`), in the text and in `--json`.
- **`vos validate`** refuses a kind that is not one of the three.
- **`vos music pick`** believes a stated kind when it decides whether a voice plays: a track or an effect of your own no longer counts as a voice, and a clip that says `voice` always does.

`@vosjs/studio-core` exports `soundKind`, `AUDIO_KINDS`, `SCORE_CLIP_ID`, `isLibraryMusicKey`, `isBuiltInEffectKey` and the `AudioKind` and `SoundKind` types.
