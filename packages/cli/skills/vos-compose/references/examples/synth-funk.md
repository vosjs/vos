# Synth-funk, twice (`synth-funk-hook.js`, `synth-funk-overfilled.js`)

Brief: synth-funk / electro-funk for a playful app promo. 37 s. CC0 sounds and synthesis only.

Two pieces for one brief. The second was meant to improve the first and made it worse. Read both.

| version | how it was made | verdict |
|---|---|---|
| `synth-funk-hook.js` | through-written: intro, A, A' with a lead hook, a 2-bar lift, A'' with the hook doubled, a final chord. Synths redesigned as patches | first heard with plain oscillators: marked AI-made, use 4. With the designed patches: human 4 of 5, "rhythm is better, not perfect but I would use" |
| `synth-funk-overfilled.js` | the same patches, every note rewritten to match a set of numbers: a thin intro, the bass held back, two big moves, one chord held throughout, no lead | human 2 of 5: "chaotic, messy, not a smooth music". Of the earlier one, heard beside it: "good for this kind of funk" |

## The patches (same notes, drums and samples; the synths alone changed)

The plain version used one filtered oscillator per part. The redesign, which the listener picked:

- Bass: a saw plus a square 9 cents up, the square kept above 200 Hz so the low end does not beat, through a
  ladder filter, with a sine sub.
- Stabs: a saw on the left and a pulse 7 cents up on the right, through a 12 dB state-variable filter with some
  resonance and a little drive, a fast filter envelope.
- Lead: two saws 6 cents apart, the second quieter, with slow pitch drift, a ladder filter with an envelope,
  delayed vibrato, short scoops into notes.

Running the same code on the improved engine without redesigning the patches changed nothing the listener could
hear. The patch design was worth one point. See `../patches.md`.

## What the rewrite did

The rewrite aimed at a set of numbers measured on human funk tracks: a thin intro, the bass held back, two big
moves, one chord held for most of the piece, a level range near 10 dB, no lead. To get there it wrote:

- 2 bars of drums alone, then a guitar chop on the last 16th of every beat
- a held-root bass with a pickup, then a syncopated bass riff
- stab shapes as call and response
- one swing amount on every part
- no lead

Its numbers were good: 0 per-bar conditionals, toggles per part 0.9, level range 8.0 dB, composite slots 13, kicks
with a bass note 0.20, and one gate row failing against six in its first round.

The listener heard chaos. The causes, read afterwards:

1. **The hook was removed.** The listener had liked it. Funk wants a hook; a target that says "no lead" does not
   remove that.
2. **The groove was over-filled.** A chop on every fourth 16th, call-and-response stabs and a syncopated bass
   riff at once: three busy rhythmic ideas on synths, and no part resting.
3. **Swing went on every part**, kick and snare included.
4. **The piece was already in range** on loop, rhythm and contrast before the rewrite. There was no measured gap
   to close.

## What teaches

- Do not rewrite what works. If a piece is in range on a measure, leave that measure alone.
- Matching numbers is not the goal. The numbers were better and the piece was worse.
- Keep a hook where the genre wants one.
- One or two rhythmic ideas carry a piece. Read the kit and bass lanes of the two files side by side: the earlier one leaves
  holes.
