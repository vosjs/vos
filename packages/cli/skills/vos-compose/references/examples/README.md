# Worked examples

Eighteen finished pieces, each a file that renders as it stands, with the notes its producer kept and the verdict
a blind listener gave it. Read the one nearest your brief before you write, and read one that failed.

The listener heard each piece beside human-made tracks of the same request, with no labels, and answered two
questions: would you use it (1 to 5), and was it made by AI. Later pieces were heard in a three-way test, a
machine-made piece, another machine-made version and a human-made track, with the questions "how human does it
sound" (1 to 5) and "which would you put in the video".

| piece | genre | length | verdict | what to take from it |
|---|---|---|---|---|
| `trailer-hybrid.js` | hybrid trailer | 50 s | human 5 of 5, taken for the human track and picked for the video | a pulse that rests for 8 bars, one big move on an 8-bar seam, a gap before it; the one big-hit ending that passed, because the cue is a reveal |
| `tech-house.js` | minimal tech house | 48 s | human 5 of 5, "almost human until the ending" | a loop round that found the levels, the bass held back so the move lands, one swing for the whole groove; its stacked final hit is the ending to avoid |
| `hopeful-build.js` | cinematic, piano and strings | 50 s | human 5 of 5, the human track picked | two moves with the bass stepping out between them; the piano alone resolving at the end, still heard as deliberate |
| `disco-funk-rich.js` | disco, funk | 48 s | human 5 of 5, "more rich" | a band of sampled players on a vamp, thin bars made by level, a hook kept |
| `disco-funk-flute.js` | disco, funk | 48 s | human 4 of 5 | a palette worth reusing; a sparse funk intro and a one-chord vamp made a thinner band |
| `disco-funk.js` | disco, funk | 48 s | passed, use 5 | a groove of sampled players on a one-chord vamp with turnarounds; a hook the genre wants |
| `hopeful-cinematic.js` | cinematic, piano and strings | 50 s | passed, use 5 | a build planned as a layer map; the tonic saved for the last hit |
| `feelgood-pop.js` | guitar pop | 40 s | passed, use 5 | a riff in every bar because the genre wants one; a bass rewritten off the kick |
| `nu-disco.js` | nu-disco | 50 s | passed, use 5 | a synth lead that passed, because guitars and strings carry the piece |
| `cinematic-piano.js` | cinematic, piano and strings | 50 s | passed, use 5 | one loop whose fourth bar changes every time; strings tied, not re-bowed |
| `downtempo.js` | downtempo electronica | 45 s | passed, use 5 | a broken beat on drum machines under a sampled band |
| `funk-hiphop.js` | boom-bap, funk | 30 s | passed, use 5 | a 2-bar loop, a horn hook with a changed ending, gated acoustic drums |
| `neo-soul.js` | neo-soul | 48 s | marked AI, use 5 | a chord a bar on a two-chord vamp: true to the genre and still flagged |
| `ambient-electronica.js` | minimal ambient electronica | 45 s | marked AI, use 4 | weak contrast and drums that sit on the beat |
| `synth-funk-hook.js` | synth-funk | 37 s | human 4 of 5 | designed synth patches; a hook the listener liked |
| `synth-funk-overfilled.js` | synth-funk | 37 s | human 2 of 5 | the same piece rewritten to match a set of numbers: the hook removed, the groove over-filled |
| `chillwave-one-cell.js` | chillwave | 45 s | human 3 of 5 | every part on one rhythm cell: "it is the rhythm that makes it sound AI" |
| `chillwave-recomposed.js` | chillwave | 45 s | human 4 of 5 | the same sounds re-composed loop first, the parts leaving each other's slots |

`index.json` holds the same list for tools: the file, its notes, how many seconds to render, and whether it plays
credited sounds.

## Drums and endings

Two things to read in every example before you borrow from it.

**Drums at.** A note on an unpitched sample transposes it from C2. A drum cell written at `c3` (a `line()` cell
always writes a note) plays an octave higher and half as long; a cell at `c2`, or an `s()` pattern with no note,
plays the recorded hit. The listener heard each piece as written, so the code is kept as it was heard.

**Endings.** In the three-way tests the listener named the ending as the giveaway twice: "the ending part of
ai-made usually very deliberate, not as natural as human-made"; "I almost think C is human made until I hear the
ending part". Most of these pieces end on a designed hit, because the briefs and the method of the time asked for
one. Most human tracks fade with the music still playing, resolve softly or end on a phrase. Copy the craft of an
example, and choose its ending again (`../engine-controls.md`, "Endings").

| piece | drums at | ending |
|---|---|---|
| `trailer-hybrid.js` | `c2` | impact, taiko, timpani and a short tutti, then the ring (the cue is a reveal) |
| `tech-house.js` | `c3` | a final hit with a sub drop and a dub echo: the deliberate ending the listener caught |
| `hopeful-build.js` | `c3` | the band stops; the piano plays the hook's last bar on I and rings |
| `disco-funk-rich.js` | recorded (no note) | a hit on Gm9 that rings |
| `disco-funk-flute.js` | recorded (no note) | a hit held half a second, then out |
| `disco-funk.js` | recorded (no note) | a hit on beat 1, then out |
| `hopeful-cinematic.js` | `c3` | a hit on the held-back tonic that rings |
| `feelgood-pop.js` | `c3` | a hit on A that rings |
| `nu-disco.js` | recorded (no note) | a button that rings |
| `cinematic-piano.js` | recorded (no note) | a hit on F that rings |
| `downtempo.js` | recorded (no note) | a button chord that rings |
| `funk-hiphop.js` | recorded (no note) | the band stops on beat 4, then a button that rings |
| `neo-soul.js` | `c3` | a hit on Abmaj9, the keys ring |
| `ambient-electronica.js` | `c3` | a hit on the loop's first chord |
| `synth-funk-hook.js` | recorded (no note) | a button that rings |
| `synth-funk-overfilled.js` | recorded (no note) | a hit, then a stop with no ring |
| `chillwave-one-cell.js` | recorded (no note) | a button that rings |
| `chillwave-recomposed.js` | recorded (no note) | the loop stops on a downbeat hit |

## Which examples need a credit

Four examples play sounds under a Creative Commons Attribution licence. They render, but they cannot be part of a
CC0 release, and `--set cc0` stops at them and names the sound.

| piece | credited sound | what a CC0 piece uses in its place |
|---|---|---|
| `feelgood-pop.js` | `salamander` (the piano in the lift) | `grand` or `grand_pedal` |
| `neo-soul.js` | `rhodes` | `felt_piano`, `vibraphone`, or a designed electric piano (see `../patches.md`) |
| `downtempo.js` | `rhodes` | the same |
| `funk-hiphop.js` | `rhodes` | the same |

The other fourteen play CC0 sounds and synthesis alone.

## How to read an example

1. Read the header comment: tempo, key, bars, the form with bar numbers.
2. Find the helpers (`cell`, `hits`, `ARR`, `lane`): the loop-first examples write each part as one short loop and
   place whole loops with `arrange()` or a per-bar mask. Nothing inside a part asks which bar it is.
3. Read the buses at the bottom: one `mix()` per group, and `master()`.
4. Read the notes: the plan in bars, what each round changed and why, which numbers were left outside their target
   and why, and what the producer doubted. The doubts are the honest part: nobody listened before the blind test.

Do not copy an example's notes, riff or chord loop into a new piece. Copy how it is built.
