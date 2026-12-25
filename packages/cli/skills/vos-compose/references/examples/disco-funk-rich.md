# Disco-funk, rich (`disco-funk-rich.js`)

Brief: a 48 s disco-funk groove for a fashion reel. Groovy, classy, fun. 116 to 128 BPM.
Verdict: rated 5 of 5 for "how human does it sound", above another machine-made version heard beside it
(`disco-funk-flute.js`, rated 4): "both are good. B is more rich." The human-made track was picked for the video.
It was written with this skill. CC0 sounds only; the provenance lists CC0 1.0 alone.

## The brief, in means

- **groovy**: a played kit on a straight grid, disco octave bass, a 16th guitar comp with up-strokes and muted
  chucks, every part a few ms off the grid in its own direction.
- **classy**: restraint. Few parts, one vamp chord for most of the piece, no pad, no lead line, sampled players
  alone, one short plate and one short hall, a Dorian colour.
- **fun**: a brass hook on beats 3 and 4, a bass that walks alone through a drum stop, a 2 + 2-bar move with the
  snare on every beat.

## The plan

122 BPM, G minor with a Dorian colour, 23 bars of 1.967 s and a final hit on bar 24 at 45.25 s, ringing to 48 s.

| bars | what plays |
|---|---|
| 1-4 | kit (closed 8th hats), octave bass on Gm, one guitar stab a bar on slots 6 and 7; bar 4 a pickup into the comp |
| 5-12 | + the 16th guitar comp with chucks, the brass hook on beats 3 and 4; the second guitar take from bar 9; bar 12 a snare run, the bass climbing, Cm pushed a 16th |
| 13-14 | the move: Cm9, snare on every beat, open hats on the off-beats, strings enter, the comp at its busiest, a crash on 13 |
| 15-16 | D7#9 pushed an 8th: the comp thins to one stab a bar, strings soft, hook out; bar 16 the drums stop on beat 4, the bass walks down alone, a reversed crash swells into 17 |
| 17-22 | home, strings held under the groove; the hook's new ending (its one high F5) and a delay throw in bar 20 |
| 23 | Ebmaj9: comp down to one stab, hook out, strings soft, three toms |
| 24 | the hit: kick, snare, crash, bass, guitar and strings on Gm9, brass, then its ring |

- Chords, durations first: a Gm vamp for 12 bars (bVII to V7 on beat 4 of every second bar, a Dorian IV on beat 4
  of every fourth), then Cm9 for 2 bars, D7#9 for 2, Gm for 6, Ebmaj9 for 1, Gm9 on the hit. The strings hold D5 on
  top through every chord.
- Parts: `kit_kick` over a `vosclean` kick, `kit_snare` with `realclaps`, `kit_hat` and `kit_ohat` choked;
  `bass_finger` with a sine under it, ducked a little by the kick; `guitar_jazz` in two takes panned apart, 11 ms
  and 5 cents apart, strummed opposite ways, and `guitar_chuck`; `brass_stab` with a short plate;
  `strings_ensemble` with a short hall. The kit is straight, no swing.
- Timing after a 15 ms base: hats -3, kick 0, bass +2, clap +4, snare +7, guitar +5 (second take +16), brass -3,
  strings +10 ms.
- Ear candy, each once: the bass alone in the gap of bar 16, the reversed crash into 17, the hook's high F with a
  delay throw in bar 20, the toms in 23.
- `LOOP` plays the 4-bar loop of bars 5 to 8 for 16 bars: the loop round.

## Rounds

- Loop round: the music sat 9 dB hot against the drums and the bass 4 dB hot, with a 4 to 11 kHz band that made it
  harsh. Guitar about -3 dB, chucks -2, brass -2 with its low-pass from 9 to 6.5 kHz, bass -1.5, one bass ghost
  out.
- Round 1: bars 15, 16 and 23 did not thin; six pitched layers at once in the return. The flute that doubled the
  hook was taken out; kick, snare and hat accent maps; the bass leaves beat 2 to the kick; the moves pushed ahead
  of the bar line; the second guitar take moved to bar 9.
- Round 2: the strings left and came back twice, 1.7 toggles per 8 bars. Now they stay from bar 13 and the thin
  bars are made by level (a soft D7, a soft Eb). No drum-bus compressor. Low-passes on every music bus.
- Rounds 3 to 6: kick layers shorter and down 1 dB, strings opened to 150 Hz, master to -17 LUFS so the limiter
  works 2.4 dB, a touch more plate and hall (the return had read as dead).

Final: -17.3 LUFS, limiter 2.4 dB, bars per chord 2.2, composite slots 14, 200 to 500 Hz share 13.8 %, snare ghost
share 0.19, reverb return 29 dB under the onsets.

## Numbers left outside their target, on purpose

| measure | value | target | why it stayed |
|---|---|---|---|
| drum crest | 13.1 dB | 15 | up 1.3 dB from removing the bus compressor; the rest is the sampled kit |
| kick level SD | 1.35 dB | 2.5 | a disco kick on every beat is played even |
| kicks that start a bass note | 0.76 | 0.10 to 0.35 | disco octaves put the low note on the beat; down from 1.0 by leaving beat 2 to the kick |
| drum energy on the beat | 0.71 | 0.5 | four on the floor |

## What the producer was least sure about

1. The brass hook: one stab sample per note, a 3-note figure played 11 times. It may read as sampled.
2. The comp's density: 8 strokes a bar plus 2 chucks, two takes, 11 strokes at its busiest. Near the over-filled
   line; on recorded players it passed.
3. The thin places are soft strings, not silence. Fewer toggles were chosen over deeper contrast.
4. The drum stop with the bass alone in bar 16 is a strong gesture, used once.
5. The ending: a final Gm9 that rings 2.75 s. For a reel cut short, the last seam is bar 23.

## What teaches

- Three figures on recorded players (comp, bass, brass) with a vamp held for 12 bars passed: a band can carry
  more than synths can.
- Make the thin bars by level when toggling a part in and out would add re-entries.
- The richer band beat the sparser one in the same blind test.
