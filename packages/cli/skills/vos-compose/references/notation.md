# The notation

A piece is a JavaScript file. It sets a tempo, defines helpers, and states parts. The notation is the Tidal-style
pattern language: short strings that describe one bar, and methods that shape them.

Learn the notation from this page, from `engine-controls.md`, from the worked examples, and from the engine's own
source and tests under `packages/music/src/pattern/`. Do not read the source code of other pattern-music projects
to learn it: several are under copyleft licences, and this engine is written without reading them. Their
public documentation is fine.

Every statement on this page was run on this engine.

## The shape of a piece

```js
setcpm(96 / 4)                                   // tempo: 96 BPM. One cycle is one 4/4 bar

// part: drums
$: s("bd ~ ~ bd, ~ sd, hh*8").bank("RolandTR909").gain(0.9)
// part: bass
$: note("c2 ~ c2 g1").s("bass_finger").clip(0.9)

_$: note("c4 e4 g4").s("grand")                  // muted: `_$:` keeps a part in the file and silent
```

- `setcpm(bpm / 4)` once, at the top. Without it the tempo is 120 BPM.
- A part is a statement that starts with `$:`. All parts play together. A statement with any other label is not a
  part and is silently ignored.
- A comment `// part: <name>` above a part names it for the note checks.
- A part with `note` and no `s` plays a triangle wave.

## Strings: double quotes are music, single quotes are text

A double-quoted string, and a backtick string with no `${}`, is parsed as mini-notation and becomes a pattern.
A single-quoted string stays a plain string. This decides which quote to use:

| where | quote | why |
|---|---|---|
| the argument of `s`, `note`, `n`, `chord`, a control, `.mask(...)`, `.struct(...)` | double | it is a pattern |
| chord symbols and notes handed to `lead()` and `line()` | single | these functions read text. With double quotes `lead()` throws and `line()` plays nothing useful |
| an option value such as `range: 'f3:d5'` or `scale: 'C:minor'` in an options object | single | |
| a string you build in a helper and pass on later | single | pass it to `note()` yourself when it is finished |

```js
setcpm(100 / 4)
const V = lead('Dm9 G13 Cmaj9 A7b9', { voices: 4, rootless: true })   // text in, a list of voicings out
$: note('<' + V.join(' ') + '>').s("grand").clip(0.95)                // built as text, played as a pattern
$: line([[1, 0, 6, 'd2', 0.9], [1, 14, 2, 'g1', 0.7], [2, 0, 8, 'g1']], { bars: 2 }).s("bass_finger")
```

## Mini-notation

One string is one cycle (one bar), divided equally among its steps.

| write | means |
|---|---|
| `"a b c"` | three equal steps |
| `"~"` or `"-"` | a rest |
| `"[a b]"` | a step subdivided |
| `"a*4"` | repeated 4 times inside its step |
| `"a/2"` | slowed: it takes two cycles |
| `"<a b c>"` | one per cycle, in turn |
| `"a@3 b"` | weights: a takes three quarters |
| `"a _ b _"` | `_` holds the step before it |
| `"a!2 b"` | a step repeated as two steps |
| `"a?"` | played at random, half the time |
| `"a, b"` | layered: both at once |
| `"[c3,e3,g3]"` | a chord |
| `"bd(3,8)"`, `"bd(3,8,2)"` | 3 hits spread over 8 steps, optionally rotated |
| `"{a b c}%4"` | steps taken four to the bar from a list of another length |
| `"a b . c c c"` | `.` separates groups of equal length |
| `"0 .. 3"` | a run of numbers |
| `"kit_snare:2"` | the third variation of a sound |

Notes are names with an octave (`c3`, `eb3`, `f#3`) or MIDI numbers (`60`). Scale degrees:

```js
setcpm(110 / 4)
$: n("0 2 4 <6 7>").scale("C:minor").s("vibraphone")
$: note("<[c3,eb3,g3,bb3] [ab2,c3,eb3,g3]>").s("felt_piano")
```

## Sounds

`s("name")` names a sound: a sampled instrument, a synth wave, or a drum lane with `.bank("...")`. The names, their
licences and how to play each are in `sounds.md`. A name the engine does not know is silent. The render reports it
as missing and fails.

A drum-machine bank that is misspelt is not an error: it plays the clean kit. Check the spelling: `RolandTR909`,
`RolandTR808`, `LinnDrum`, `vosclean`.

## Chords and voice leading

`chord("...").voicing()` exists, and it silently drops chord symbols it does not know (`maj9` is one). It also
does not lead voices. Use the engine's own helper instead: `.lead()` on a chord pattern, or `lead()` as a function
when you need the voicings as text.

```js
setcpm(92 / 4)
$: chord("<Fmaj9 Em7 Am9 D9>").lead({ voices: 4, range: 'f3:d5', rootless: true }).s("felt_piano").strum(0.012)
$: note("<f1 e1 a1 d1>").s("bass_finger")
```

Options and chord spellings are in `engine-controls.md`.

## Shaping a part

Every control takes a number, a pattern, or a signal.

```js
setcpm(118 / 4)
$: note("c2 ~ [~ c2] g1").s("sawtooth")
  .lpf(900).lpq(3).lpenv(2.5).lpdecay(0.18)        // filter and its envelope
  .attack(0.005).decay(0.2).sustain(0.4).release(0.1)
  .velocity("1 0.6 0.8 0.7")                       // accents
  .gain(0.8).pan(0.5).orbit(2)                     // level, place, bus
$: s("hh*8").bank("RolandTR909").gain(0.5).pan(sine.range(0.35, 0.65).slow(4))
```

Signals: `sine`, `saw`, `tri`, `square`, `rand`, `perlin`, each from 0 to 1. Shape one with `.range(lo, hi)`,
`.slow(n)`, `.fast(n)`. A signal used as a control is read once per note. To make it move while a note sounds, add
`.cont()` (see `engine-controls.md`).

## Time

```js
setcpm(96 / 4)
const ms = (x) => x * 96 / 240000                  // milliseconds to cycles at 96 BPM
$: s("bd ~ ~ bd ~ ~ bd ~").bank("RolandTR808").late(ms(15))
$: s("~ sd").bank("RolandTR808").late(ms(15 + 12))                  // the snare 12 ms behind the kick
$: s("hh*16").bank("RolandTR808").swingBy(0.08, 8).late(ms(15 - 4)) // swung, then 4 ms ahead
```

- `.early(x)` and `.late(x)` shift by cycles. Write milliseconds through a helper as above.
- `.swingBy(a, n)` cuts the bar into `n` slices and delays the second half of each slice by `a` times the half.
  `swingBy(0.08, 8)` delays every off-16th by 8 % of a 16th.
- `.slow(2)`, `.fast(2)`, `.ply(2)`, `.rev()`, `.off(1/8, x => ...)`, `.every(4, x => ...)`, `.lastOf(4, x => ...)`,
  `.struct("x ~ x x")`, `.mask("<0 1 1 1>")`.

## Form

```js
setcpm(120 / 4)
const kick = s("bd*4").bank("RolandTR909")
const hats = s("~ hh ~ hh").bank("RolandTR909").gain(0.6)
const bass = note("c2 ~ c2 [~ g1]").s("bass_finger")
$: arrange([2, hats], [6, stack(kick, hats)])      // 2 bars of hats, then 6 with the kick
$: bass.mask("<0 0 1 1 1 1 1 1>")                  // one character per bar: 1 plays, 0 rests
```

- `arrange([bars, pattern], ...)` plays each pattern for that many bars, then comes round again.
- `.mask("<...>")` with one entry per bar switches a whole part on and off.
- `stack(a, b)` layers patterns. `silence` or `"~"` is an empty section.
- To stop a piece from looping inside its render, make the arrangement longer than the render: end with a
  silent section, or give every mask one more `0`.

`line()` writes a part as events, which is the clearest way to write a loop with ties, pushes and velocities:

```js
setcpm(100 / 4)
// [bar from 1, 16th step from 0, length in 16ths, notes, velocity]
const riff = line([[1, 0, 3, 'e4', 0.9], [1, 3, 3, 'e4', 0.6], [1, 6, 4, 'g4', 0.8], [2, 2, 2, 'e4', 0.7], [2, 14, 4, 'd4', 0.9]], { bars: 2 })
$: riff.s("guitar_jazz").clip(0.9)
```

An event may cross a bar line. The last event above starts on step 14 of bar 2 and rings into the next loop.

## Traps

Each of these broke a real piece.

1. **`.gain()` sets, it does not multiply.** A later `.gain()` replaces an earlier one. `.velocity()` behaves the
   same. Give each layer its final gain once, and write accents as `velocity` in the pattern.
2. **Inside `arrange()` each section counts its own bars from 0.** A list such as `"<c d e f>"` in a section that
   starts at bar 9 plays its first entry at bar 9, not its ninth. When the whole arrangement comes round again, the
   section carries on from where it stopped. Put a list inside the section whose bars it covers.
3. **Nothing may start before 0 s.** An event shifted earlier than the start is dropped. A part played "ahead"
   with `.early()` loses its first downbeat. The fix used in the worked examples: every part sits a base amount
   late (15 ms), and a part that leads sits less late.
4. **Swing first, shift after.** `.swingBy(...)` then `.early(...)` is right. `.early(...)` then `.swingBy(...)`
   swings the wrong notes. The same holds for `.late` and for a shifted part inside a `stack` that is swung
   afterwards.
5. **Random choices are shared.** Two parts with `.degradeBy(0.5)` drop the same steps, and `rand` gives two parts
   the same numbers. Do not build a groove on it: write rhythms out.
6. **`.add(12)` does not transpose notes.** Write `.add(note(12))`.
7. **Only `$:` is a part.** `kick: s("bd*4")` evaluates and plays nothing.
8. **A double-quoted string inside a helper is a pattern**, not text: string methods on it fail. Use single
   quotes in helpers.
9. **`voicing()` drops chords it does not know**, silently. Use `.lead()`.
10. **A misspelt bank plays the clean kit**, silently.
11. **Fixed-pitch one-shots play out of key.** Tune them with `note` or `speed`, or leave them out.
12. **A sound's name is not proof of the instrument.** Render a new sound alone at two pitches and read its level
    before relying on it.
13. **The render does not fade the end.** End the music inside the length: a fade on the master fader, a phrase
    that resolves and rings out, or (only when the cue calls for it) one hit. See `engine-controls.md`, "Endings".
14. **A note on an unpitched sample transposes it from C2.** Drum hits, impacts and other one-shots play at their
    recorded pitch with no note or with note `c2`; every semitone above or below retunes and re-speeds them.
    `line()` always writes a note, so a drum cell written at `'c3'` plays an octave higher and half as long:
    measured on this engine, the 909 kick rings 207 ms with its body near 100 Hz with no note or at `c2`, and
    103 ms near 180 Hz at `c3`. Write drum and one-shot cells at `'c2'`. Several worked examples wrote
    `'c3'` and were heard that way (their notes say which). Borrowing drum code, decide on purpose and say which in
    the notes. A sine kick body (`s("sine").note("bb1")`) is pitched and is not affected.
15. **`arrange()` loops after its last section.** End every part in silence (`[8, silence]`), or the first section
    restarts under the ending.

## Checking what a piece does without rendering

The engine evaluates a piece into events. Use it to check chords, pushes and timing before a render.

```js fragment
// packages/music: run with tsx
import { readFileSync } from 'node:fs'
import { evaluate } from './src/pattern/index.ts'
const piece = evaluate(readFileSync('/abs/piece.js', 'utf8'))
for (const e of piece.events(8)) console.log(e.t.toFixed(3), e.dur.toFixed(3), JSON.stringify(e.value))
```

Each event has its onset `t` and length `dur` in seconds and the controls it carries.
