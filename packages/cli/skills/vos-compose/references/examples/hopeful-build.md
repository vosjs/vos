# Hopeful build (`hopeful-build.js`)

Brief: cinematic piano, strings and light percussion for a non-profit story. Hopeful, emotional, rising. 50 s,
80 to 110 BPM.
Verdict: rated 5 of 5 for "how human does it sound"; in the blind three-way test the human-made track was picked
for the video. In that comparison the listener said: "the ending part of ai-made usually very deliberate, not as
natural as human-made". CC0 sounds only: `grand_pedal`, `strings_ensemble`, `kit_kick`, `kit_tom`, `kit_hat`,
`kit_snare`, `kit_crash`, `riser`; the sub is a sine plus a ladder-filtered triangle.

## The plan

86 BPM, Eb major, 16 bars of 2.791 s and an ending bar from 44.65 s; bars 18 and 19 are silent so `arrange` does
not restart the cue under the ending.

| bars | what plays |
|---|---|
| 1-4 | piano alone: the figure with its hook on top, growing a little (velocity 0.8 to 1, the bus low-pass opening 3 to 6 kHz) |
| 5-8 | the first move: kick, floor tom, hats, sub bass and celli enter. A reversed piano chord swells into bar 5. Bar 8's last beat has no drums and no bass |
| 9-12 | the bass steps out; the drums go on. Violins double the hook legato over the piano |
| 13-16 | the second move: a new kick pattern and a snare on 4 and 12, the bass back, the hook in violins and an octave lower in violas. The loop turns to vi: Ab Bb Cm Cm-Bb. A cymbal crescendo and crash lead in |
| 17 | the band lands on one soft kick and a low Eb; the piano plays the hook's last bar (G5 F5 Eb5) on I and rings out |

- Harmony: IV V I I (Ab | Bb | Eb Eb), chords of 1, 1 and 2 bars, changes on the bar line. Bars 13 to 16 hold back
  the tonic, with the violins suspending Eb5 to D5 over Bb; the first I in four bars arrives in bar 17.
- The piano is a rhythm part: an 8th-note broken chord with soft 16ths on 5 and 11 and accents grouped 3+3+2 on
  16ths 0, 6 and 12. The accents are the hook: C5 Eb5 F5 | F5 Bb5 G5 | G5 F5 Eb5, 5 pitch classes, a falling
  3-2-1 close. Bar 4 answers without accents.
- Groove: a 2-bar kit cell (kick 0 3 8 | 0 3 8 11, floor tom 14 | 10 14, hats on 8ths plus 9); the second move
  changes only the kick and adds the snare, so the parts do not all change together.
- One light swing on every grooving part, piano, bass and drums: `swingBy(0.1, 8)`, about 17 ms.
- A ride on the drums and bass: bars 5 to 8 softer, 9 to 12 a little up, 13 to 16 full, so the second move is the
  biggest.
- Ear candy, each once: the reversed piano chord into 5, one beat with no drums and bass before 9, a cymbal
  crescendo and crash into 13, the landing in 17.

## Rounds

| round | what changed |
|---|---|
| loop | the 4-bar body loop judged as a loop: the bass rhythm too uniform, violins 15 dB under the piano |
| 1 | first full render: 4-bar block range only 3.95 dB, the mids piano-heavy; `arrange` restarted the cue in bar 18 |
| 2 | balance from solo renders: violins +10 dB, violas +5, celli +2, sub +3; every block map padded with silence |
| 3 | one swing on the whole groove; the second move changes kick and snare alone (co-variation from 0.56 to -0.01); the landing on bar 17 |
| 4 | the ride on drums and bass; the bass re-strikes in its second bar |
| 5 | the strings lean into the second move (+1.4 dB) |
| 6 | the violins breathe: a two-beat rest before each restatement of the hook |

Final: 4-bar block range 7.6 dB, bars per chord 1.31, harmonically new bars 0.25, drum energy on the beat 0.46,
kicks that start a bass note 0.21, co-variation 0.08, per-bar conditionals 0. The gate: 0 rows failed. The last
half second decays to -94 dB: nothing is cut.

## Numbers left outside their target, on purpose

- Bars per chord 1.31 (target 1.5): chords of 1, 1 and 2 bars at 86 BPM, where a bar is 2.8 s. The 2-bar I is where
  the hook resolves.
- Energy at 500 Hz to 2 kHz 28.9 % (human 90th percentile 24.5 %): a piano-led cue with the hook at C5 to Bb5.
  Pushing it lower would bury the piano under the sub, against clarity.
- Percussive share 0.087: the brief asks for light percussion.
- Top-line pitch classes 7.0 per 4 bars: the written top line has 5; the reading also hears the pedalled piano.
- Composite slots 9 (target 11): the code hits 12; the quiet ones fall under the reading. More would be busier
  percussion, against "light".

## Doubts, and what was done about each

- An 8th-note piano ostinato for 16 bars can read as a pattern: accents carry the hook, bar 4 breathes, soft 16th
  pickups, a slow velocity drift, the left hand 8 ms late.
- Violins doubling the piano hook could sound like a mock-up: a slow attack under the piano's, repeated notes tied,
  a breath every 4 bars, a 3 kHz dip, violas only in the climax.
- The loudest block does not land on I. Bar 16 moves to V under a suspension so the ending resolves.

## What teaches

- Two moves and a block where the bass steps out between them make a build without adding parts.
- The ending: the band stops and the piano plays the hook's last bar on I. It resolves, and the listener still
  heard the endings of the machine-made pieces in that test as deliberate. A fade of the music still playing is the
  ending most human cinematic tracks use; consider it first.
- Drums at 'c3': the kit hits are written at note `c3`, and a note on an unpitched sample transposes it from C2, so
  the listener heard those drums an octave up and half as long. Write drum cells at `c2` (or with no note) unless
  you want that sound, and say which.
