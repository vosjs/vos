---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
'@vosjs/render-core': patch
---

Music ducks under a voice that is a clip. `duck` followed the recording's mic alone, and only where a host had decoded the recording, so music under a voice-over file or under a voice the recorded page played could not be lowered by the document: the way to do it was to cut the music in two and lower one piece by hand.

- **`duck: true` lowers a clip while a voice clip plays**: a clip whose `kind` is `voice`, or a `source: "page"` clip that states no kind. The clip is at a quarter of its level under the voice, down over the 0.2 s before the voice starts and back over the 0.5 s after it ends. Voices less than 0.7 s apart keep it down between them, a voice at gain 0 lowers nothing, and a clip that is itself a voice never ducks.
- **The lowering writes the curve**, as the studio entry's `duckEnv`, from the document alone. Every player and every export that reads the entry lowers the music with no host in between: a render, a watch page and an embed alike. A document with no voice clip, or with nothing that ducks, lowers byte for byte as before.
- **A host that derives the mic's curve joins the two** with `mergeDuckCurves`, the lower value at every moment, so music under a voice clip while the mic also speaks is ducked once.
- **`vos score` and the launch plan turn `duck` on** when the take has a mic, a voice clip or page sound, where they read the mic alone.
- **`vos info <take>`** says what each ducking clip goes under (`ducks: { clips, mic }` in `--json`), or that the video has no voice for it to go under.
- **A re-plan keeps what a page clip was said to be.** Placing a page's sound again replaced the clip and dropped a `kind` written on it; the kind is now carried to the clip placed for the same stretch of the same file.

The feature table gains `duck-under-voice-clip` (since 0.61.0), so a tool that hands a document to an older renderer says the music would play at its full level there. `@vosjs/studio-core` exports `voiceDuckCurve`, `voiceStretches`, `mergeDuckCurves`, `isVoiceSound`, `hasVoice` and the `VoiceStretch` type.
