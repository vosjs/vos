# Downtempo (`downtempo.js`)

Brief: downtempo electronica for a product walkthrough. 45 s, D dorian, 92 BPM.
Verdict: passed as human-made, use 5 of 5.
Sounds: CC0 except `rhodes`, which needs a credit. For a CC0 release use `felt_piano`, `vibraphone` or a designed
electric piano.
Method: through-written in sections, before the loop-first method.

## What is in it

- Form: a 2-bar intro (electric piano, a guitar motif, kick, bass, 8th hats), A for 8 bars (snare in; a pad from
  bar 5; a rim from bar 7), B for 2 bars (kick out, a minor iv and a bVII, the motif answered higher), A' for
  4 bars (pad out, a vibraphone doubling the motif's goal notes, one guitar peak), one final chord.
- Drums: a broken beat on the clean machine kit with a 909 snare, an 808 clap and a ride.
- Bass: `bass_finger` with a sine under it.
- Keys: `rhodes` with `grand_pedal` under it on one bus.
- Guitar: `guitar_jazz` with `guitar_hammer` and `guitar_mute` articulations on the motif.
- A reversed cymbal into one section change.
- Buses: drums, bass, pad, keys, guitar, vibraphone and effects, and a silent bus that keys the sidechain.

## What teaches

- Machine drums passed when the instruments over them are sampled players.
- The motif is a figure of thirds on guitar, restated with changed endings and answered higher once. The step
  and leap check flags it. It was kept: the thirds are the hook.
- The silent sidechain key: a muted kick pattern on its own bus keeps the pump steady through bars where the
  audible kick drops out. Find `orbit(9)` in the file.
