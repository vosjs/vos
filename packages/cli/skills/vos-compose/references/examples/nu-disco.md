# Nu-disco (`nu-disco.js`)

Brief: nu-disco / disco house for a fashion brand launch. Groovy, glamorous, feel-good. 50 s, 112 to 122 BPM.
Verdict: passed as human-made, use 5 of 5. CC0 sounds and synthesis only.
Method: through-written with sections (intro, A, B, A', button), before the loop-first method. It has per-bar
logic that a new piece should not copy. Read it for its sounds, its groove and its mix.

## What is in it

- Harmony: a ii, V, I, vi loop of 9th chords voiced by `lead()` (pad: 4 voices, rootless; guitar: 3 voices). About
  half of the changes are pushed an 8th or a 16th early. Approach chords a half step above lead into two changes.
- Drums: the 909 kit. Kick straight on four. Two clap layers, one 4 ms early and one 5 ms late, plus a quiet
  snare. Closed 16ths on a 3 to 4 level accent map with alternating pan; open hats on the off-beats, choked by the
  closed hats with `cut`. A conga on shuffle positions. Swing on hats, guitar, conga and bass ghosts; kick and
  clap straight.
- Bass: a filtered saw with a sine sub, disco octaves, ghosts darker through `veltone`, pushes tied over the bar
  line, a sidechain dip of about 4.5 dB.
- Guitar: `guitar_jazz` as a 16th scratch, `guitar_chuck` dead strokes between, strum direction alternating, two
  takes panned apart, the second 11 ms late and 5 cents off.
- Pad: two unequal saws (-3 and +8 cents, one quieter, different drift rates) with chorus and a slow filter LFO.
- Strings: `strings_ensemble` holding the top two pad voices from the B section on.
- Lead: saw, pulse and an octave triangle, mono with a 35 ms glide, late vibrato, delay throws on phrase-final
  notes alone.

## Rounds

| round | measured | change |
|---|---|---|
| 1 | mids mono (0.93); bass 72 % of the low band; an 8 dB pump on the music | guitar doubled as two takes; pad wider and +7.5 dB; strings +6 dB; bass -3 dB; pad duck 0.36 to 0.12; guitar duck removed |
| 2 | too gappy between hits; the top band mono | pad and sub up; hats alternate pan; lead made mono legato; a presence peak on the guitar |
| 2b | reverb returns 37 dB under the onsets, drier than clear pieces | sends raised until the returns sat about 26 dB under |
| 3 | an equal detuned pair on the pad | the pair made unequal; lead +2 dB so the hook sits in front of the scratch guitar |

## Doubts stated at delivery

- The lead is a synth, and synth hooks had been heard as "video game" before.
- Whether an archtop reads as a bright disco guitar.
- The A-section drums repeat for 7 bars between fills. That was deliberate.

## What teaches

- A synth lead passed here because sampled guitars and strings carry the piece and the lead is one voice among
  them.
- Guitars and strings are about 20 dB quieter than keys at equal gain. Solo each sound and level it before mixing.
- Too dry is a failure as well as too wet: returns far under the onsets read as dead.
