# Hybrid trailer (`trailer-hybrid.js`)

Brief: a hybrid cinematic trailer cue (pulses, strings, big drums) for a product reveal. Epic, tense, powerful.
50 s, 90 to 130 BPM.
Verdict: rated 5 of 5 for "how human does it sound", taken for the human-made track and picked over it for the
video in a blind three-way test: "I think c is human made". CC0 sounds only: `taiko_ens`, `kit_snare`, 909 hats,
`click`, `strings_ensemble`, `gm_french_horn`, `piano`, `impact`, `braam`, `riser`, `kit_crash`, `timpani`; the
pulse and the sub are designed patches.

## The plan

115.2 BPM, F minor, 24 bars of 2.083 s: 2 + 4 + 8 + 8 + 2 bars, so the big move falls on an 8-bar seam at 58 % of
the cue. A trailer that is loudest early has nowhere to go.

| bars | what plays |
|---|---|
| 1-2 | the pulse alone (a gallop: an 8th and two 16ths on F, F2 on the 8ths, F3 on the 16ths), its filter opening from 320 to 900 Hz, over a low F and C string drone |
| 3-6 | drums in: a dotted big taiko on 16ths 0 3 6 (the 4th bar adds 8), 16th click ticks, soft 909 hats, the sub pedal; the piano pings the hook's first two notes |
| 7-14 | ticks and pulse out; the whole piano hook over upper strings planing over the F pedal; a sub drop on 7; medium taiko 16ths creep in from 11; the strings' bus filter and the big taiko grow across the 8 bars |
| 14 | beats 3 and 4: a gap (the drum bus cut like an editor's hard cut) and the strings' own reverse swell into 15 |
| 15-22 | the big move: braam and crash; the sub and the pulse leave the pedal for the roots; taiko 16ths in the gaps of the big drums, rims, a snare on beat 4 with a drag; horns in thirds; violins an octave up from 19 |
| 22 | beats 3 and 4: no bass, a taiko fill, a riser landing on 23 |
| 23-24 | the hit: an impact, the big taiko, timpani and a short tutti F minor on a long release; bar 24 is the ring alone |

- Harmony: one 8-bar loop, two bars a chord, every change half a bar early: Fm | Eb | Db | C (i bVII bVI V). Over
  the F pedal in 7 to 14, on its roots in 15 to 22.
- Hook: the piano's 2-bar cell "C C X", the top C held over all four chords (5th, 6th, maj7, root), X following the
  chord (Ab Bb Ab G). The horns double X in long notes in the big move.
- Ear candy, each once: the sub drop (7), the gap and reverse swell (14 into 15), braam and crash (15), riser and
  taiko fill (22 into 23), the hit (23).
- The ending is a designed hit because the cue is a reveal. Most human cinematic tracks fade; this is the one
  big-hit ending that passed, and it passed because the cue called for it.

## Loop first

The 8-bar full section was written first and rendered twice in a row. Solo levels of the loop set the first
balance: the pulse +9 dB (it sat 17 dB under the big taiko), upper strings +3, horns -2, sub +2, violins added an
octave up. The loop measured 16 composite slots, drum bars equal 4 bars back 0.91, chroma correlation 8 bars back
0.96, 5.3 top-line pitch classes per 4 bars.

## Rounds

Nine rounds. What each changed:

- 1 to 2: the cue was 4.6 dB from end to end. Groove sections down (big taiko -4 dB, sub pedal -8 dB, pulse -4.5 dB
  in 1 to 6 and +6 in 15 to 22): the 4-bar block range rose to 9.4 dB.
- 2 to 3: bars 7 to 14 were 8 flat bars. The strings' bus low-pass now opens across them and the big taiko grows;
  the violins moved from 15 to 19, a lift halfway through the climax; hats darker and quieter.
- 3 to 4: the hit's chord was held 2 bars, a held chord rather than a ring: now short with a long release, bar 24
  the tail. Medium taikos creep in from 11 so the last 4 bars before the move build.
- 4 to 5: the piano's quiet ping in 3 to 6 foreshadows the hook, which then arrives at 7 by gaining its third note.
  The piano 6 ms ahead of the band; the low strings leave with the bass for the run-up to the hit.
- 5 to 6: strings and horns ducked harder from the big drums so the taikos punch through.
- 6 to 8: the taiko rims sat 25 dB under the big taiko: raised 7 dB.
- 8 to 9: the gap before 15 measured only 28 dB under the music because the taikos' ring filled it. The drum bus is
  now cut for those two beats and the reverse swell raised 10 dB.

Final numbers: bars per chord 1.71, chord changes per 8 bars 4.3, 4-bar block level range 8.8 dB, composite slots
16, drum energy on the beat 0.30, co-variation -0.17, lead bar coverage 0.36, toggles per part 2.0, per-bar
conditionals 0. The gate: 0 rows failed.

## Numbers left outside their target, on purpose

- Harmonically new bars 0.43 and chroma correlation 8 bars back 0.65 (targets 0.25 and 0.75): the intro is an
  open F and C fifth, the middle moves its chords over the pedal, the climax moves them onto the roots. A third in
  the drone would give the harmony away early; the open fifth stayed.
- Bass syncopation 1.24 (range 0.73 to 1.12): the gallop's low notes are read as bass. It is the riff.
- Kicks that start a bass note 0.05: the sub is struck under the downbeat taiko once a bar, by design.
- Drum bars equal 4 bars back 0.25 (target 0.4): the 4th-bar answers and the section changes.

## Doubts, and what was done about each

- The strings are one sustained ensemble sample. Short strings stretched from sustains are a known fake tell, so
  the strings play long notes alone; every short repeated figure is the pulse, the piano or the drums.
- The pulse is a synth, and synth-led pieces were flagged before. It is a designed patch (`../patches.md` 3.6) and
  it rests for 8 of 24 bars, so it reads as an arranged layer.
- i bVII bVI V is a familiar epic progression. The piano's top C held over all four chords gives it an identity,
  and the half-bar-early clock moves it off the bar lines.
- The taikos are composite concert drums. Drums at 'c2': they play at their recorded pitch.
- The 6 ms early piano and 12 ms late horns are guesses at an ensemble feel.
