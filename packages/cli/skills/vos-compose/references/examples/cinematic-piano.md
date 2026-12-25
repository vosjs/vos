# Cinematic piano and strings (`cinematic-piano.js`)

Brief: an emotional piano and strings build for a brand story. Hopeful, swelling. 50 s, 70 to 95 BPM.
Verdict: passed as human-made, use 5 of 5. CC0 sounds only.
Method: through-written in sections, before the loop-first method.

## What is in it

- Form: A piano alone, celli from bar 3. A' strings enter, ending on a minor iv, a breath. B the motif sequenced
  up, a pulse and drums building. C the theme in violin octaves, full. One final hit.
- Harmony: one loop of three chords over a bass that walks down by step. The fourth bar changes every time the
  loop comes round: IV, then minor iv, then a suspended V resolving, then bVI to bVII into the hit.
- Melody: stepwise, entering off beat 1, phrase ends on long notes, one climax at the end.
- Piano: `grand_pedal`, the left hand 12 ms late and strummed.
- Strings: `strings_ensemble` tuned 6 cents flat of the piano. A voice that keeps its note across a chord change
  is tied, not played again.
- Percussion: a taiko ensemble, a heartbeat kick (a tuned sine and a soft knock), hat ticks, a half-time snare
  in C, timpani rolls into the section changes, a reversed crash.
- Space: a short hall, pre-delay 22 to 30 ms, the return high-passed at 300 to 350 Hz. A cut near 380 Hz on the
  piano bus and near 330 Hz on the strings bus.

## Rounds

| round | change | result |
|---|---|---|
| 1 | the draft: B climbed through new chords, a horn doubled the theme | every bar new; 2 gate rows failed |
| 2 | B reuses the loop; a new B melody; kick, ticks, snare, sub; less reverb | 0 failed |
| 4 | strings tied per voice | the per-bar swell that read as pumping went away |
| 6 | horn doubling removed (it masked the melody's register); a breath before B | final |
| 7 | violins +3 dB in C | a gate row failed, so it was reverted |

## Numbers left outside their target, on purpose

- Percussive share, onset rate and valley depth are low: it is a sustained piece. More drums would make it a
  trailer cue.
- The 4 to 16 kHz floor and the drum crest miss the clarity targets. The floor is the sustained piano and strings
  themselves, not noise. The hall was kept short and filtered rather than removed: dry orchestral strings sound
  like samples.

## What teaches

- Repetition was the fix. The draft's B section was all new chords, and the gate read every bar as new.
- Tie held string voices. Re-bowing every bar makes a swell on each bar that reads as pumping.
- A change that broke a check was reverted in the same round.
