---
'@vosjs/studio-core': minor
'@vosjs/cli': minor
---

Music ducks under a take's own voice in every player and export. `duck` under the recording's mic was derived by a host that had decoded the recording and handed to its player at run time, so a saved video carried no curve: a watch page, an embed and a render played the music at its full level under the voice.

- **A take keeps where its voice speaks**: `source.meta.speech`, SOURCE-second stretches `[from, to)` on a 50 ms grid, measured once from the voice's decoded file (`computeMicRms`, then the new `speechSpans`) by a host that has the audio. It is a fact of the file, like the cursor's samples: replace the voice's file and it is dropped and measured again.
- **The lowering writes the curve from it** (`micDuckCurve`, over the new `speechDuckCurve`), into the studio entry's `duckEnv`, joined at the lower value to the curve a voice clip asks for. It follows the cut: the speech is walked through the segments and their speed, a piece of another media is not the voice's footage, and a voice turned all the way down (`micGain: 0`) lowers nothing. A document that keeps no speech, or in which nothing ducks, lowers byte for byte as before.
- **The curve holds its level between changes.** It was thinned to the points where the level moved, and a reader that joins points with straight lines slid toward the next duck across the whole silence before it, and back across the sentence after. A held level now ends with a point of its own, in `duckCurve` too.
- **`vos info <take>`** says whether a ducking clip goes under the take's own voice everywhere (`ducks.speech`, the stretches the document keeps) or under its mic in the studio only, because nothing has measured it yet. `vos validate` says a `source.meta.speech` the lowering cannot read.

The feature table gains `duck-under-kept-speech` (since 0.62.0). `@vosjs/studio-core` exports `speechSpans`, `speechDuckCurve`, `micDuckCurve`, `SPEECH_RATE` and the `SpeechSpan` type.
