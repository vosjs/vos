# Disco-funk with a flute hook (`disco-funk-flute.js`)

Brief: a 48 s disco-funk groove for a fashion reel. Groovy, classy, fun. 110 to 122 BPM.
Verdict: rated 4 of 5 for "how human does it sound". The listener heard it beside another machine-made version
(`disco-funk-rich.js`, rated 5) and a human-made track: "both are good. B is more rich." It fell short on a
thinner band: a sparse funk intro and a one-chord vamp. CC0 sounds only.

## The plan

115 BPM, G dorian, 23 bars of 2.087 s. A funk-kit intro, the bass held back, the disco lift as the big move.

| bars | what plays |
|---|---|
| 1-2 | drums alone: a played funk kit, lighter (a 2-bar kick cell, snare on 2 and 4 with ghosts that move, one constant hat bar) |
| 3-4 | a muted guitar chop (an octave D on the "and" of 1 and 3) with dead-string scratches |
| 5-12 | move 1: the bass enters after a 2-note pickup (a held G1 with an octave answer, a walk-up every 4th bar); a percussive organ riff in 2-bar units, answering itself; a dark string-machine Gm9 bed; a tom fill in bar 12 |
| 13-16 | move 2, the disco lift: crash, four on the floor, open hats on the off-beat 8ths, clap and tambourine on the backbeat; a syncopated 2-bar bass riff between the kicks; a guitar comp on the "and"s in two takes; the bed opens; the flute hook, a 2-bar phrase played twice, the second hanging on the 9th with a delay throw |
| 17-20 | the event: C9 Gm9 C9 D7#9 (IV i IV V); the bass slides up into it; the hook rests; a snare build at the end of 20 |
| 21-22 | the vamp again; the hook's last statement lands on G; the band pushes on the "and" of 4 |
| 23 | the hit on beat 1, held about half a second, then out |

- Ear candy, each once: a tom fill and crash into 13, a bass slide and delay throw into 17, a snare build into 21,
  the push and hit at 23. No reversed cymbal, no riser.
- Palette worth reusing, all CC0: `kit_kick`, `kit_snare`, `kit_hat`, `kit_ohat` with a `vosclean` kick under them,
  `realclaps`, `tambourine`; `bass_finger` with a sine sub; `guitar_jazz`, `guitar_mute`, `guitar_chuck`;
  `organ_perc`; `flute_stac` for short notes and `flute_nv` for held ones; a designed string-machine pad (a pulse
  with width modulation and a quiet saw an octave up, through the OTA filter and the Juno chorus II, the filter
  opening inside each held chord).
- Drums written as `s()` strings with no note: they play at their recorded pitch.
- One swing on every part, `swingBy(0.06, 8)`, about 8 ms. Snare 5 ms late, clap 9 ms late, bass 4 ms late, flute
  4 ms early. The drummer's level per section 0.8, 0.84, 1.0.
- Loop first: `LOOPTEST = 1` plays the move-2 texture four times.

## Rounds

| round | what changed |
|---|---|
| 1 | first write; the flute, 15 dB too loud in the loop solos, fixed before |
| 2 | the hook as one 2-bar phrase played twice, silent in the event; the keys answer themselves instead of toggling every bar; drums 2.5 dB under the band |
| 3 | the drummer lighter in the intro and move 1; an FM clav replaced by a percussive drawbar organ; a dark bed under move 1; bass mids cut |
| 4 | bass and sub up; flute, comp and bed down 1.5 to 2 dB; hats, open hats and tambourine up |
| 5 | a bass pickup into its entrance; the band's push into the hit |
| 6 | clarity: the snare's box cut at 420 Hz, the organ high-passed, the bed's low mids down (200 to 500 Hz share 19.1 to 16.5 %) |

Final: bars per chord 2.09, 4-bar block range 5.1 dB, composite slots 11, drum energy on the beat 0.62, lead bar
coverage 0.35, per-bar conditionals 0. The gate: 0 rows failed.

## Numbers left outside their target, on purpose

- Drum energy on the beat 0.62 (target 0.5): the four-on-the-floor lift at bar 13 is the big move and the disco
  in the piece.
- Off-16th share of the music 0.30: the comp sits on the "and"s. More chops would over-fill the groove.
- Part bar equal to its previous bar 0.15 (target 0.3): 2-bar call and answer cells in bass, organ and comp.

## Doubts, and what was done about each

- A concert flute could sound classical over funk: tongued staccato samples for short notes, a hair ahead, under
  the drums, resting in the event and in half the bars. The fallback is a single-note guitar line with hammer-ons.
- The organ is a static sample with no rotary: short stabs only, in move 1 only.
- A synth bed in an organic genre: it never leads, it moves inside every chord, and it sits under the comp.

## What teaches

- The sparse funk opening (drums, then a one-pitch chop, the bass held back for 8 s) and a one-chord vamp made a
  thinner band than the piece rated 5 beside it. In a 48 s cue heard from 0 s, a long thin start costs.
- It ends on a held hit. Choose the ending on purpose: most human tracks fade or end on a phrase.
