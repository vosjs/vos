# Hopeful cinematic (`hopeful-cinematic.js`)

Brief: a hopeful cinematic build for a non-profit story. Piano, strings, light percussion. 50 s.
Verdict: passed as human-made, use 5 of 5. CC0 sounds only.

## The plan

102 BPM, D major, 20 bars and a last hit on bar 21. One build with one big move:

| bars | what plays |
|---|---|
| 1-4 | piano alone, growing: velocity 0.6 to 1, the piano low-pass opening |
| 5-8 | mid strings come in under the piano |
| 9-16 | the big move: light percussion, bass and low strings enter together |
| 17-20 | the lift: violins take a tune in octaves, a soft taiko joins (the brief says rising) |
| 21 | one hit on the tonic, ringing to the end |

- Harmony: a 4-bar loop, a chord for 8 beats, then 4, then 4, every change pushed a beat early. Here IV, vi, V in
  D major. The tonic is not played until the last hit, so IV to I resolves the whole build.
- Piano: a 2-bar figure, bar A busy and bar B sparse, three chord tones under one repeated top note that belongs
  to all three chords. The left hand is 10 ms late.
- Percussion: a 2-bar loop. A sine kick, a rim, hat ticks.
- Ear candy, each once: the intro crescendo, a timpani roll into bar 9, a reversed cymbal into bar 17, the low boom
  under the last hit.

## Numbers left outside their target, on purpose

- Bars per chord 1.24 (target 1.5 or more). Holding chords longer would turn the push into a pad.
- Percussive share and bass swing are low. The brief asks for light percussion. The drums were raised twice and
  then left.
- A pumping dip of about 3 dB comes from slow string swells, not a compressor.
- Composite slots 9.

## Doubts stated at delivery

- The repeated top note makes the opening chord a major 7th: an ear may hear the start as ambiguous.
- The lift is the most written moment. Violins in octaves over a taiko can read as a trailer cliché.
- The intro is quiet.

## What teaches

- A build is a layer map: when each layer enters, in bars, planned before any code.
- One common tone on top of every chord makes three chords sound like one gesture.
- The sound design was taken from `cinematic-piano.js`, which had already passed. Reuse a palette that passed.
- The hit on the held-back tonic worked here. In a later comparison the listener called designed endings "very
  deliberate": a soft resolution on the tonic that rings, or a fade, is the safer close.
