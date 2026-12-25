# Tech house (`tech-house.js`)

Brief: minimal tech house for a product UI demo. Sleek, hypnotic, confident. 48 s.
Verdict: rated 5 of 5 for "how human does it sound": "I almost think C is human made until I hear the ending
part." The human-made track was picked for the video. CC0: the `vosclean` and `vos909` kits and synthesis.

## The plan

124 BPM, Bb minor, 23 bars of 1.935 s and a final hit on bar 24.

| bars | what plays |
|---|---|
| 1-4 | the riff with its ghost notes, the pad, a quiet sub, a rim on 2 (and 4) |
| 5-8 | kick, galloping swung 16th hats and the clap arrive; the bass stays sub alone; bar 8 a clap fill and the kick out on beat 4 |
| 9-16 | the move: the whole bass arrives, the hats switch to off-beat open hats, the riff thins to its accents, the pad's filter closes and opens across the 8 bars |
| 17-22 | galloping hats back over the off-beats, the pad open, a low tom joins |
| 23 | hats and tom out for a bar; soft snare ghosts end each 4 bars from 12 |
| 24 | the final hit: kick, a sub drop, the pad, the riff's last note in a long dub echo |

- Harmony: chords of 2 + 4 + 2 bars, Bbm | Ab | Ebm, the pad holding each chord across its bars, rootless and wide
  (19 to 20 semitones) over the bass's roots. The riff never changes pitch set (Bb Db F Ab); the chords move under
  it.
- Two rhythmic ideas: the riff (a 2-bar cell with accents off the kick and ghosts on one home note) and the bass
  (rolling swung 16ths around the kick). The hats and the pad support them.
- One swing for the whole groove, `swingBy(0.22, 8)`, about 27 ms on the odd 16ths, on every part but the kick.
  Swing first, shift after.
- Patches: the three-layer kick and silent sidechain key, the sine sub plus ladder saw, the jpsaw pad through the
  OTA filter with the Juno chorus, the ladder riff with a Haas copy (`../patches.md` 3.1 to 3.4).
- Ear candy, each once: the clap fill and kick gap (8), a beat-repeat stutter of the riff (end of 16), the sub
  drop (24), the riff's echo (24).
- `MODE` switches between the cue and the loop of bars 9 to 16 played for levelling.

## Rounds

| round | what changed and why |
|---|---|
| loop | solo renders showed the clap 22 dB under the kick, the hats 33 dB under, the mid bass 15 dB under the sub, the riff 13 under. Rebalanced (clap +9, hats +8, mid bass +8, riff +5 dB), hats panned left and right, a Haas copy on the riff, the pad kept through the move, longer bass and riff notes, gentler ducking |
| 1 | the intro bass sat at the move's level, so bar 9 was not a move: 4-bar block range 2.6 dB |
| 2 | the bass held back: the sub 10 dB down in 1 to 8, the whole bass at 9. Block range 6.5 dB |
| 3 | the pad's filter closes at 9 and opens across the move; the stutter moved onto the swung 16th. `arrange` looped and restarted the intro under the final hit: every part now ends in silence (the `cue()` helper) |
| 4 | the pad holds each chord across its bars instead of re-striking every bar; soft swung snare ghosts end each 4-bar phrase; pad -1.5 dB and riff +1 dB for clarity |

Final: bars per chord 1.85, chroma correlation 8 bars back 0.98, 4-bar block range 7.1 dB, composite slots 12,
kicks that start a bass note 0.09, co-variation 0.19, per-bar conditionals 0. Clarity: 200 to 500 Hz share 9.2 %,
drum crest 16.2 dB, 4 to 16 kHz floor -61.7 dB.

## Numbers left outside their target, on purpose

- The gate's valley row (-17.4 against -17.15): a pad 1.5 dB louder passed it, but then sat as loud as the riff. A
  pad as loud as the drums "takes too much space": clarity won, the row failed.
- Drum energy on the beat 0.71 (target 0.5): a 4/4 kick genre with the clap on 2.
- Bass-band swing 24 dB: the ducked sub pumping against the kick is the tech house sound.

## The ending: what not to copy

The 46 s before the ending were taken for human-made; the ending gave it away. It stacks three designed devices on
one final hit: a sub drop, a dub echo of the riff and the kick. Human tracks of the kind fade with the groove still
playing, or end on a phrase. Copy the loop, the levels, the held-back bass and the swing; replace the ending with a
fade on the master over the last 2 to 4 bars (`../engine-controls.md`, "Endings").

## Doubts, and what was done about each

- Heavy swing on the riff could feel loose: one swing on every part but the kick, so no two parts flam.
- Did the move land? Round 1 said no (2.6 dB). Holding the bass back fixed it (7.1 dB).
- Did the stutter hit a note? A solo render showed it slicing 27 ms early; moved onto the swung position.
- The pad is on throughout. It moves (filter lanes, held chords, ducked). The first alternative to try is the pad
  out in bars 9 to 16.
- Drums at 'c3': the kit hits are written at note `c3`, and a note on an unpitched sample transposes it from C2, so
  the listener heard those drums an octave up and half as long. Write drum cells at `c2` unless you want that sound.
