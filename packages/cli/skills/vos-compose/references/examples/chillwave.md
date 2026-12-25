# Chillwave, twice (`chillwave-one-cell.js`, `chillwave-recomposed.js`)

Brief: a chillwave / dream-pop instrumental for a sunset lifestyle reel. 45 s. CC0 sounds and synthesis only.

Two pieces for one brief. The second kept the sounds, re-composed the notes loop first, and was heard as more
human.

| version | how it was made | verdict |
|---|---|---|
| `chillwave-one-cell.js` | through-written: intro, A, B, A', a final chord. A pad, a chorused guitar arpeggio in 8ths, a square bass, a synth lead in 2-bar phrases, a glockenspiel doubling | marked AI-made, use 4 of 5; human 3 of 5 after its synths were redesigned. "It is the rhythm that makes the music sound AI" |
| `chillwave-recomposed.js` | the same sounds; the notes re-composed as one 4-bar loop with parts that leave each other's slots, drums held back, one dropout | human 4 of 5: "improved a lot" |

## The plan of the second piece

| | the plan | why |
|---|---|---|
| harmonic rhythm | a bass root every bar in a 4-bar loop; a pad that changes every 2 bars and holds over two bass notes | two colours, a bed rather than a progression |
| riff | guitar, 3 pitch classes held over every chord, 16th syncopation, a hammer-on and a pull-off | a rhythm part, not a tune |
| bass | a root pulse on 7 slots with two octave pops; on the kick at slot 0 alone | the bass leaves the kick its slots |
| drums | a 2-bar loop, straight, the kick off the beat, snare pickups every second bar | one cell for the kit, other cells for the other parts |
| lead | one high ping and one 4-note sigh per loop | the lead rests most bars |
| form | thin for 4 bars; drums at bar 5 (the first big move); the bass pulse out for 2 bars at 13 while held roots swell in; full again; the stop | whole parts enter and leave at seams |

Every part is a `line()` loop of 4 bars, gated by one per-bar lane. There are no per-bar conditionals.
Ear candy, each once: the riff's filter opening, a snare pickup, a delay throw on the lead's last note, the hard
stop. No crash, no reversed cymbal, no riser.

## Rounds

The loop alone, played four times, measured in range before any arrangement existed: 15 composite slots, drum
energy on the beat 0.45, co-variation 0.06. Then:

- The cue: 0.35 of bars harmonically new. Replacing two silent bars with a move (the bass pulse stops, held roots
  swell in) brought it to 0.24.
- Several rounds on harmonic rhythm. The same durations measured anywhere from 1.0 to 2.0 bars per chord as the
  voicings changed: the chord measures depend on voicing as much as on rhythm.
- A two-chord version read as 0 chord changes, below the human range: too static. A third chord colour fixed it.

## Doubts stated at delivery

- Bars per chord 1.38, under the target of 1.5.
- Co-variation 0.54, out of range, read as a measuring artifact: nothing in the code varies rhythmically.
- The guitar riff repeats unchanged for 17 bars.
- The hard stop in the middle of the loop was new and had not been heard.

## What teaches

- Read the drum and bass lanes of the two files side by side. In the earlier one every part sits on the same rhythm cell.
  In the later one the parts leave each other's slots free. That is the difference the listener named.
- Write the loop, measure the loop, then arrange it.
- A dropout is better as a move (one part out, another swelling in) than as silence.
- The pad of both pieces (a saw with a sub on one side, a pulse with slow width modulation on the other) is not a
  recommended bed: it sat in pieces marked AI-made. See `../patches.md`.
- The piece still did not pass, and ends on a stop where most human tracks fade or ring out.
