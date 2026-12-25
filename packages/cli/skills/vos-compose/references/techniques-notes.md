# Writing the notes: harmony, voicing, bass, riffs, hooks, interlock

## How to use this page

1. Write the plan in your notes before you open this page (`method.md`): the form in bars with the layers that
   enter and leave, the harmony clock (how long each chord holds), each lane's 16th grid and feel, the ending.
2. Use this page for two jobs: writing each part well inside that structure, and fixing one measured gap ("the top
   voice of the chords jumps", "the lead plays in 63 % of bars", "the bass starts a note on 80 % of kicks").
3. The notes checker (`notes-check`) is advice. Pieces whose notes were rewritten until every row said PASS were the
   least human in the blind test. The last section says which rows to act on.
4. Never apply a technique in every bar. Each technique below comes with a limit: how often human library tracks do
   it. Too much variation is its own tell.

What was measured, our flagged pieces against human library tracks. The right column is the default.

| what | our flagged pieces | human library tracks |
|---|---|---|
| bars per chord | 1.0 (a new chord every bar) | about 1.7; often a 1 or 2 chord vamp |
| chord changes per 8 bars | 7.5 | about 4 |
| distinct chord roots in a cue | 6 | 2 to 4 |
| does the bar 8 bars later sound like this one (chroma correlation) | 0.31 | 0.85 |
| lead present in | 63 % of bars | 28 % of bars |
| pitches a lead uses | 9.5 | about 4 |
| repeated notes in the lead | 4 % | 26 % |
| pad voicing span | 10 semitones | about 22 |
| bass range | 17 semitones | about 6 |
| share of kicks that start a bass note | 0.34 (two pieces 0.74 and 0.84) | 0.19 |
| per-bar conditionals in the piece's code | 27 to 83 | none |

Human library music holds its harmony, commits to a loop and repeats it almost exactly for 8 to 16 bars, uses few
pitches in a riff, lets the lead rest, spreads the pad wide over a simple low bass, and changes by whole parts
entering and leaving. A hook, where the genre wants one, repeats exactly and changes its ending at a seam.

Two traps of the notation that every section depends on:

- In a piece, a double-quoted string is mini-notation. The arguments of `line()` and of the plain function `lead()`
  are plain data: write them in single quotes (`'a1'`, `['Am9', 'Fmaj9']`, `'notes'`). In double quotes `line()` plays
  events with no pitch and reports nothing.
- `+` and `/` are operators in mini-notation: `chord("<C/E>")` and `chord("<C+>")` stop with an error. Write
  `chord("<Caug>")`, and give a slash chord to the plain function: `lead(['C/E'])`.

## Harmony

Fix the harmonic rhythm before you choose a single chord. Defaults:

| decision | default | limit |
|---|---|---|
| how long a chord holds | 2 bars | never 1 bar per chord for a whole cue; 4 or 8 bars on one chord is normal in funk, garage and house |
| chords in the loop | 2 (a vamp), or one 4-bar progression | the loop repeats unchanged for 8 to 16 bars |
| roots in the whole cue | 2 to 4 | a 5th root needs a reason you can name |
| changes per 8 bars | about 4 | more than 5 reads as a harmony exercise |
| where a change falls | on a bar line | a change in mid-bar is an event, at most once per 8 bars |

Then choose qualities: colour on a root that is already placed, never an extra change.
- Minor vamps: m7, m9 or m11 on both chords. Bright cues: add9, maj7, maj9, 6/9. Funk: 9 and 13 on one root, 7sus4
  as the second chord. Cinematic: triads and open fifths low, one added 9th or 6th on top.
- A one-chord vamp is a complete harmony, but it will not carry a cue by itself: it needs a strong riff and a real
  build from whole parts. Two chords that share two or three notes make a vamp that sounds held.

```js
setcpm(104 / 4)
// two chords, two bars each: 4 changes per 8 bars, 2 roots
$: chord("<Am9 Fmaj9>").slow(2).lead({ rootless: true, range: "g3:d5" }).s("felt_piano").velocity(0.6)
$: note("<a1 f1>").slow(2).struct("x ~ ~ x ~ ~ ~ ~ x ~ ~ ~ ~ ~ ~ ~").s("bass_finger").clip(0.8)
```

### A borrowed chord or a late lift is one event

A chord from outside the key (the minor iv in a major key, a flat VI or flat VII, a dominant of the next chord) or a
move to new roots is heard as a moment because the vamp held before it. Limit: one such event in a 30 to 60 s cue,
placed at a seam after at least 8 bars of the loop, and often together with a part entering. A borrowed chord inside
every pass of the loop is the "colourful chord every bar" tell.

Voice-lead each section before `arrange()`, as below, so that a section that returns is voiced exactly as it was.
One `.lead()` placed after `arrange()` brings the vamp back in a different inversion, led from the lift's last chord.

```js
setcpm(104 / 4)
const o = { rootless: true, range: "g3:d5" }
const vamp = chord("<Am9 Fmaj9>").slow(2).lead(o)
const lift = chord("<Dm9 E7sus4>").slow(2).lead({ ...o, start: ['c4', 'e4', 'g4', 'a4'] })
// 12 bars of the vamp, 4 bars on two new roots, then the vamp exactly as it was
$: arrange([12, vamp], [4, lift], [8, vamp]).s("felt_piano")
```

### Pushed changes

A pushed change arrives an 8th or a 16th before the bar line and is tied over it. Limits: push 1 of the 2 changes in a
two-chord loop, or 1 to 2 of 4; in ambient and cinematic cues push none or one. Push the same changes on every pass:
which ones are pushed is part of the loop. The bass and every held part move with the push; the drums do not. If every
change is pushed, the push becomes the grid.

`.approach()` with the kind `"push"` does it. Put the bass and the chords in one `stack` so they move together. The
kind pattern is read at each change: `"<~ ~ push ~>"` leaves the change at bar 1 alone and pushes the one at bar 3.
Never push the note that starts the piece (it moves to before time 0 and is not played). For a push written by hand,
with its own length and velocity, use `line()` (see Comping and riffs).

```js
setcpm(104 / 4)
const bass = note("<a1!2 f1!2>").s("bass_finger")
const keys = chord("<Am9!2 Fmaj9!2>").lead({ rootless: true, range: "g3:d5" }).s("felt_piano")
// the move to F arrives an 8th early in bass and keys together; the return to A stays on the bar line
$: stack(bass, keys).approach("<~ ~ push ~>")
```

### The `voicing()` trap

`chord("...").voicing()` reads a fixed table and plays nothing, with no error, for a symbol it does not hold. Checked
on this engine:

| plays nothing with `voicing()` | write instead for `voicing()` |
|---|---|
| `"Cmaj7"`, `"Cmaj9"` | `"C^7"`, `"C^9"` |
| `"Csus4"`, `"Csus2"`, `"C7sus4"` | `"Csus"`, `"C2"`, `"C7sus"` |
| `"Cdim"`, `"Cdim7"` | `"Co"`, `"Co7"` |
| `"CmM7"` | `"Cm^7"` |
| `"Cm13"` | no spelling: use `.lead()` |

`voicing()` also does not lead voices: for C, G, Am, F it gives 5, 4, 5 and 5 notes, every voice jumps, and the top
sits on B4 or C5 each time. Use it for a sketch; for a chord part that is heard use `.lead()`, which reads both columns.

## Voicing and voice leading

Defaults for a chord part when a bass plays:

| rule | value |
|---|---|
| register floor | no 2nds or 3rds between voices below F3; 9ths, 11ths and 13ths at F3 or above |
| spacing | wide at the bottom, close at the top; no gap over an octave except above the lowest note |
| the root | low, once (A2 or below the chord), or left to the bass; not doubled in every octave |
| pad span | about two octaves from its lowest note to its top note; ours were 10 semitones |
| voices | a fixed count; common tones stay; the others move 1 or 2 semitones; only the lowest may leap |
| top voice | holds or steps; it is the line the ear follows |
| lead voice | the top voice 3 to 6 dB above the others: `velocity` 0.8 against 0.5 is about 4 dB |
| motion | one inner voice may move while the chord holds; the rest stay |

### `lead()`: voice-led chords

`lead()` holds common tones, moves every other voice to the nearest chord tone and keeps the voice count. When there
are more chord tones than voices it keeps the 3rd (or sus tone), then the 7th or 6th, then extensions, then the root,
then the 5th. Two forms:

- `chord("<Am9 Fmaj9>").lead({ ... })`: a method on a chord pattern. Notes come out as names. With `n` in front
  (`n("3").chord(...).lead(...)`) it gives one voice as a MIDI number: 0 is the lowest, 3 the top of four.
- `lead(['Am9', 'Fmaj9'], { ... })`: a plain function that returns one voicing per chord, for tables and for `line()`.

| option | default | what it does |
|---|---|---|
| `{ voices: 4 }` | 4 | number of upper voices, constant |
| `{ range: "f3:d5" }` | f3 to d5 | lowest and highest note of the upper voices |
| `{ rootless: true }` | false | leaves the root to the bass where enough other tones remain (a triad keeps its root) |
| `{ top: "<b4 a4>" }` | none | a target top line: a note, a list (plain function), or a pattern read at each chord (method) |
| `{ bass: "f2:e3" }` | none | adds one low voice in that range: the root, or the bass of a slash chord |
| `{ start: ['c4', 'e4', 'g4', 'a4'] }` | none | the voicing before the first chord, to continue from another section |
| `{ format: 'notes' }` | `'stack'` | plain function: `'stack'` for mini-notation, `'notes'` for `line()`, `'midi'` for numbers |

| call | voicings, as evaluated on this engine |
|---|---|
| `lead(['Dm9', 'G13', 'Cmaj9'], { rootless: true, range: 'f3:c5' })` | `[C4,E4,F4,A4]` `[B3,E4,F4,A4]` `[B3,D4,E4,G4]` |
| `lead(['Am9', 'Fmaj9'], { rootless: true, range: 'g3:d5', format: 'notes' })` | C4 E4 G4 B4, then C4 E4 G4 A4 (one voice moves) |
| the same with `{ bass: 'f2:e3' }` | A2 C4 E4 G4 B4, then F2 C4 E4 G4 A4 (26 and 28 semitones wide) |
| the same with `{ top: ['b4', 'c5'] }` | C4 E4 G4 B4, then A3 E4 G4 C5 |
| `lead(['C', 'G', 'Am', 'F'], { voices: 3, range: 'g3:e5', format: 'notes' })` | E4 G4 C5, D4 G4 B4, E4 A4 C5, F4 A4 C5 |
| `lead(['Am9', 'Fmaj9'], { range: 'g3:d5', format: 'notes' })` without rootless | G4 A4 B4 C5, then E4 F4 G4 A4: clusters of 2nds |

Read the last row as a warning: a 9th chord has five tones, and in four voices with its root kept `lead()` packs
them into seconds at the top of the range. With a bass present, pass `{ rootless: true }` for 9th, 11th and 13th
chords, and print what `lead()` returns before you trust it. `lead()` writes close voicings and never spreads a chord
over two octaves by itself: width comes from a low root and fifth under the led voices, by hand or with `{ bass }`.

```js
setcpm(96 / 4)
const v = (idx) => n(idx).chord("<Am9 Fmaj9>").slow(2).lead({ rootless: true, range: "g3:d5" })
const pad = (p) => p.s("sawtooth").lpf(1400).attack(0.3).release(0.8)
$: pad(note("<[a2,e3] [f2,c3]>").slow(2)).velocity(0.5)   // root and 5th low: wide at the bottom
$: pad(v("[0,1,2]")).velocity(0.5)                         // inner voices
$: pad(v("3")).velocity(0.8)                               // the top voice, about 4 dB above the others
```

### Inside a held chord: one moving voice, a blend of families

A chord that holds for two bars or more may carry one moving voice: a suspension that resolves (4 to 3, 2 to 3), or a
line through the 7th and the 6th (G4, F#4, G4 inside A minor, written as a second part over the held chord). Limit:
one voice, one move per chord, the same on every pass. If two voices move it is a new chord and counts as a change.

One sound holding every note of every chord is an organ. Split the chord: a soft bed holds it, a struck sound marks
the changes, a third family swells on the top voice. Each layer takes the same led voicing through `n`, as in the
block above: `n("[0,2,3]")` on `felt_piano` strikes each change, and `n("3")` with `.add(note(12))` on
`strings_ensemble` with a slow `attack` swells an octave above the top voice. Keep the bed 2 to 3 dB under the drums.
Never use `gm_pad_warm`, `gm_choir_aahs` or `gm_synth_choir` as the bed: the blind test heard them as fake. A Rhodes
(`rhodes`) needs a credit; `felt_piano` and `vibraphone` are CC0 stand-ins.

## Bass

Write the bass after the drums, with the kick's 16th steps written down in front of you. A bass that starts a note on
every kick makes the low end hit twice on one grid: past the downbeat, the bass leaves the kick's step or holds
through it.

| decision | default | limit |
|---|---|---|
| pitches | the root; the 5th or the octave as a second pitch | range about 6 semitones, an octave with an octave pop; ours were 17 |
| strong beats (1 and 3) | a chord tone, the root on the bar a chord arrives | 90 % or more; this is a wrong-note check |
| which kicks it shares | the downbeat, and at most one more | on the events, at most half the kicks start a bass note; human tracks about 1 in 5 |
| the other onsets | between kicks, on off-beat 16ths, or tied over a kick | several 16th positions across the loop, the same in every pass |
| note lengths | two lengths, long and short, placed by hand | the pattern of lengths is the groove; do not give every note one `clip` |
| rests | a bass that stops for part of the loop is a hook | the stop sits at the same place in every pass |

```js
setcpm(104 / 4)
// kick on 16th steps 0, 6, 10. The bass starts with one kick (step 0) and answers on 3, 8 and 14.
$: s("bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR808")
// [bar, step, length, note, velocity]: long, short, long, short is the groove
$: line([[1, 0, 3, 'a1'], [1, 3, 1, 'a1', 0.7], [1, 8, 5, 'a1'], [1, 14, 1, 'e2', 0.7]]).s("bass_finger")
```

### Approach notes

An approach note is the last note before a change, a step from the new root. Limit: into about half the changes of the
loop, which in a two-chord vamp is one; the same one, of the same kind, on every pass. A walk-up into a seam is a
single event of the cue. Approach notes into every bar, a different kind each time, gave our basses their 17 semitones.

`.approach(kinds, { len: 1 / 8, grid: 1, scale: "A:minor", velocity: 0.8, same: false })` adds them. A change is a
note that starts on the grid (bar lines by default) with a different pitch from the note before. The note before is
shortened; the approach fills the last `{ len }` of a bar at 0.8 of the target's velocity. For T the target and P the
note before it, checked on this engine:

| kind | notes added | into F2 from A1 |
|---|---|---|
| `"below"`, `"above"` | a half step under T, a half step over T | E2, F#2 |
| `"chromatic"` | a half step from P's side | E2 |
| `"diatonic"` (also `"step"`) | the scale step from P's side; a whole step without `{ scale }` | E2 in A minor |
| `"dominant"` (also `"fifth"`) | the 5th above T in the octave nearest P; if that is P, a half step from P's side | C2 |
| `"enclosure"` | the scale step above T, then a half step below (two notes in the window) | G2, E2 |
| `"run"` | two chromatic steps from P's side | Eb2, E2 |
| `"push"` (and `"~"`) | no added note: T itself starts early and is held (`"~"` leaves the change alone) | F2 an 8th early |

- A change that already has a note inside the approach window is left alone. If the bass rhythm plays the last 8th of
  the bar, `.approach()` adds nothing and says nothing: free that step, or shorten `{ len }`.
- A repeated pitch is not a change unless you pass `{ same: true }`. A change in mid-bar needs `{ grid: 1 / 2 }`.
- `approachNotes('f2', 'enclosure', { from: 'a1', scale: 'A:minor' })` returns the notes as MIDI numbers (43, 40).
- Checked: `note("<a1!2 f1!2>").approach("<~ ~ chromatic ~>")` adds one F#1 in the last 8th of bar 2 and nothing
  before the return to A: one approach in a two-chord loop.

### Octaves and slides

An octave pop is the root an octave up on an off-beat, short. A slide joins two notes that touch. Limit: one pop or
one slide per 2 bars, at the same step every pass. `mono` makes notes that touch or overlap continue one voice with no
new attack, and `glide` is the seconds the pitch takes to arrive; make the notes touch with `clip(1)`. Checked:
`note("a1@6 a2@2 ~@8").s("sawtooth").mono(1).glide(0.06).clip(1)` slides up the octave on step 6.

Genre defaults:

| genre | bass default |
|---|---|
| house, disco house | Notes between the kicks: the off-beat 8ths or a syncopated 16th figure, roots with an octave. Short notes; the kick owns the beat. |
| funk, synth-funk | A 16th figure on one root with the octave and one ghosted note, resting for part of the bar. It shares the downbeat with the kick and little else. |
| hip-hop, R&B, trap | Long low notes that do start with the main kicks: here the lock is the style. Slides over an octave or a 5th, one per 2 bars. |
| UK garage | A low, repetitive line of two or three pitches over 2 or 4 bars, with gaps. The same stop in every pass. |
| lo-fi, neo-soul | Roots on 1 and 3, low and soft, longer than the kick. One chromatic approach per loop. |
| drum and bass | A sustained sub of few notes, one of them tied over a bar line. Movement belongs to the drums. |
| pop, feel-good | Root 8ths, or a root on each change. One pickup into the loop's return. |
| cinematic, ambient | Long roots, or a pedal held under changing chords for 4 to 8 bars. No approach notes. |

## Comping and riffs

A riff is a rhythm part that happens to have pitches. Write its rhythm against the bass and the kick before you choose
its notes.

| decision | default | limit |
|---|---|---|
| pitch classes | 2 to 4 | a riff with 6 or more is a melody; see Hooks and leads |
| repeated notes | about a quarter of its moves stay on the same pitch | ours had 4 % |
| length of the figure | 1 or 2 bars | it repeats unchanged for 8 to 16 bars |
| onsets | on steps the bass leaves free | under half of its onsets land with a bass onset |
| stabs | short (a 16th or an 8th), in the gaps, two or three per bar | not on beat 1 of every bar; not on every off-beat |
| register | an octave or more away from any part with a similar rhythm | two parts within an octave sharing 70 % of onsets is a clash |

The groove comes from a few parts that each play a simple figure on different steps. Do not fill the bar by making one
part busy: call and response stabs in every bar with chops on every off-beat was heard as chaotic. The riff in the
block under How parts interlock has 2 pitch classes and repeated notes, on steps 2, 4, 7, 10 and 12 while the bass
plays 0, 3, 8 and 14.

### `line()`: ties, pushes and a velocity per note

`line(events, { bars, grid })` takes events `[bar, step, length, notes, velocity]`. The bar counts from 1, the step
from 0; step and length are in 16ths unless `{ grid }` says otherwise. Notes are one name, several names in one string
(a chord) or a MIDI number. An event may run past the bar line (a tie) or start before it (a push). The loop is
`{ bars }` long, or runs to the end of the last event. Every event carries `velocity` (1 when left out). Checked:
`line([[1, 0, 8, 'c3 e3', 0.8], [1, 14, 18, 'd3']])` plays C3 and E3 for half a bar at 0.8, then D3 from the last 8th
of bar 1 to the end of bar 2, and loops every 2 bars.

```js
setcpm(120 / 4)
const V = lead(['Am9', 'Fmaj9'], { rootless: true, range: 'g3:d5', format: 'notes' })
// short stabs on off-beat 16ths; the F chord arrives at step 14 of bar 2 (an 8th early) and is tied over
$: line([[1, 3, 1, V[0], 0.8], [1, 10, 2, V[0], 0.6], [2, 3, 1, V[0], 0.8], [2, 14, 4, V[1], 0.7],
  [3, 10, 2, V[1], 0.6], [4, 3, 1, V[1], 0.8], [4, 10, 2, V[1], 0.6]], { bars: 4 }).s("felt_piano")
```

### `arp` over chord symbols

`.arp("0 2 1 3")` plays the notes of each chord by index, lowest first; the index pattern is the rhythm and the order,
and an index past the top wraps. Over `.lead()` the figure keeps its shape and one note moves at each change: below,
bars 1 and 2 play C4 G4 E4 B4 G4 E4 B4 G4 and bars 3 and 4 the same with A4 for B4. Limit: an arpeggio is a bed. It
keeps one index pattern for the whole section and does not answer the lead.

```js
setcpm(100 / 4)
// the index pattern is the rhythm and the order; one note moves at the change, the shape stays
$: chord("<Am9!2 Fmaj9!2>").lead({ rootless: true, range: "g3:d5" }).arp("0 2 1 3 2 1 3 2").s("modal:marimba").hardness(0.3)
```

## Hooks and leads

Decide from the genre and the use whether the cue has a hook. Funk, pop, house and garage want one: a
synth-funk piece fell from 4/5 to 2/5 when its hook was dropped. An underscore or an ambient bed may have none.

| decision | default | limit |
|---|---|---|
| notes and pitches | 3 to 6 notes on about 4 pitches; 2 or 3 pitches are enough | ours used 9.5 pitches |
| moves | repeated notes and leaps as well as steps | a line that is all steps and never repeats a note is the textbook tell |
| range | within an octave | a riff does not need the 12 to 19 semitones of a sung line |
| repetition | exact, every statement | the ending changes once, in the last statement before a seam |
| where it starts | after beat 1, or on a pickup into the bar | not the same on-beat cell of quarter notes in every bar |
| rests | at least as much silence as sound inside the figure | a rest of a beat or more every 2 bars |
| bars it plays in | the bars your plan gives it; about a quarter to a third of the cue | over 40 % of bars is too much |
| top note | if one note is the highest, it comes late and once | do not plan a climax into every 8 bars |
| against the comp | under a third of its onsets land with a chord onset | place chord hits in the hook's rests |

A hook that restarts every bar with new pitches each time is a melody that never settles; one that repeats exactly and
rests lets the listener learn it. `pick` chooses a variant per bar by index without a conditional in the part, and
`mask` gives the hook its bars:

```js
setcpm(104 / 4)
const hook = "~ a4 ~ a4 c5 ~ a4 ~ ~ ~ ~ ~ ~ ~ ~ ~"   // 4 notes, 2 pitches, starts after beat 1
const turn = "~ a4 ~ a4 c5 ~ e5 ~ ~ ~ ~ ~ ~ ~ ~ ~"   // the same start, the last note changed
// silent for 8 bars, then every second bar; exact three times, the ending changed before the seam
$: note("<0!14 1 0>".pick([hook, turn])).mask("<0!8 1 0 1 0 1 0 1 0>").s("square").lpf(2500).clip(0.6)
```

This hook plays in 4 of 16 bars (25 %) and its top note, E5, is heard once. A sustained lead, where the genre has
one, keeps the same limits with longer notes: phrases of 2 to 4 bars, a rest of a beat or more between them, chord
tones on beats 1 and 3, `mono` with `glide` where two notes touch. A counter-line is a single event of the cue: it
enters in the last section, an octave from the lead, with at least half of its onsets where the lead holds or rests.

## How parts interlock

- **About five things at once, at most.** Drums count as one. Add weight by doubling a part, not with a sixth line.
- **One register per job.** Bass E1 to C3. Chord voices E3 to D5, the pad's root under them. A lead above the chords,
  or below them with the comp moved up. Sparkle (a bell, a high arpeggio) above C6.
- **When one moves, the other holds.** Riff in the bass's gaps, chord hits in the hook's rests, long pad notes under
  short riff notes. Between them the parts of a human loop touch 11 to 15 of the bar's 16 steps and each part touches
  few; ours touched 8 to 10 because every part restated the beat.
- **Put the motion in one place.** One part is syncopated (a 16th bass, or the snare, or the riff); the others play
  plain figures. When every part varies in the same bar and resets in the next, the loop sounds like one programmed
  block. Parts may have different lengths (drums 1 bar, bass 2, riff 2, hook 4).
- **One swing for all parts, or none.** A swung hat over a straight bass lands 15 to 20 ms apart and sounds loose:
  give the same `swingBy` to every part that plays off-beat 16ths.
- **Parts in blocks of 8 bars.** A part enters at a seam and stays, or leaves at a seam and stays out. Human parts
  switch about 1.6 times in a cue; ours 4.2 times, with a different set of parts almost every bar. Let several parts
  enter in one bar. Build the cue from literal copies of the loop with `arrange` and `mask`, with no per-bar
  conditional inside a part.
- **Hold something back for the last section.** One whole part (the pad, the hook's octave, a counter-line), entered
  once. Not the same doubling at the end of every piece.

```js
setcpm(104 / 4)
const drums = s("bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR808")
const bass = line([[1, 0, 3, 'a1'], [1, 3, 1, 'a1', 0.7], [1, 8, 5, 'a1'], [1, 14, 1, 'e2', 0.7]]).s("bass_finger")
const riff = note("~ ~ e4 ~ e4 ~ ~ e4 ~ ~ g4 ~ e4 ~ ~ ~").s("guitar_mute").clip(0.5)
const pad = note("[a2,e3,c4,g4,b4]").s("sawtooth").lpf(1200).attack(0.3).velocity(0.4)
// whole parts enter at 8-bar seams and then stay; the pad is held back for the last block
$: arrange([8, stack(drums, riff)], [8, stack(drums, riff, bass)], [8, stack(drums, riff, bass, pad)])
```

## Reading the notes checker

```bash
npx vos-music notes-check /abs/piece.js 55 --parts lead=hook,ignore=riser --chords "Am Am F F"
```

It lists the parts with the role it gave each (drums, bass, chords, lead, counter, arp), then one row per check. Label
a part with a comment `// part: hook` above its `$:` line; correct a wrong role with `--parts`; if no part plays
chords, give them with `--chords`, one bar each. The targets come from lists of what good writing contains, so a loop
written the way human library tracks are written fails several rows by design. Fix: a real fault. Judge: read the
number and act if it is gross. Leave: a FAIL here is normal for a committed loop.

| row | what it measures | target | act on a FAIL |
|---|---|---|---|
| hook variation | phrases that share their first 3 notes, and how many change their ending | 1 in 2 varied | leave: a hook repeats exactly, changed once at a seam |
| phrase starts | phrases that start off beat 1 | 25 % or more | fix: every phrase on beat 1 is the square tell |
| breaths | longest stretch of lead with no 1-beat rest | 4 bars or less | fix: the lead must rest |
| climax placement | the top note once per 8 bars, at 55 to 80 %, on beat 1 or 3 | as stated | leave: a 4-pitch riff repeats its top note |
| step/leap balance | share of moves that are steps; also prints repeated notes | 60 to 80 % steps | leave: riffs leap and repeat; read the repeated-note number instead |
| leaps and gap-fill | leaps of a 5th or more followed by a step back; largest move | all filled, none over 12 | judge: fix a move over an octave, ignore the rest for a riff |
| lead range | span of the lead | 12 to 19 semitones | leave: a riff spans less |
| duration variety | distinct note lengths per 4 bars | 3 or more | leave: a riff has one or two |
| phrase ends long | phrases that end on one of their 2 longest notes | 75 % or more | judge: matters for a sustained lead |
| lead bars repeated | lead bars identical to the bar before | 0 | leave: exact repeats are the method |
| chord tones on beats 1 and 3 (lead) | lead notes on strong beats that are chord tones; others must resolve by step | 75 % or more | fix: wrong notes |
| voice leading: (part) | upper-voice motion, largest leap, top voice step or hold, common tones held | avg 2 st or less, max 9, 75 %, 75 % | fix with `.lead()`; leave for parallel stabs moved as one shape on purpose |
| parallel 5ths/8ves bass-lead | bass and lead moving in parallel 5ths or octaves on strong beats | 0 | judge: fix in strings and piano writing |
| contrary/oblique motion bass-lead | moves where bass and lead do not go the same way | 33 % or more | leave: do not move the bass to earn it |
| pushed changes | chord changes that arrive an 8th or 16th early | 25 to 60 % (0 to 20 % ambient) | judge: one push in a two-chord loop is enough; never push more to pass |
| bass approach/anticipation | changes the bass approaches or anticipates; kinds in a row; off-beat bass onsets | 30 %, 2 in a row at most, 25 % off-beat | judge: fix a low off-beat share; do not add approach notes to pass |
| bass chord tones on beats 1 and 3 | bass notes on strong beats that fit the chord | 90 % or more | fix |
| counter-line complementarity: (part) | counter-line onsets while the lead holds or rests | 50 % or more | fix |
| register + rhythm overlap | two pitched parts within an octave sharing 70 % of onsets | none | fix: move one an octave or change its rhythm |
| simultaneous elements | parts sounding per bar, drums as one | 5 or fewer | fix |
| parts in blocks | every 16 bars, some part rests for 2 bars or more | every window | judge: hold a part back for 8 bars; never toggle parts to pass |
| unchanged repeats | parts that repeat unchanged for more than 8 bars | none | leave: human tracks fail this by design |
| 4 bars repeated in all parts | 4 bars identical to the 4 before, in every part | 0 | leave: that is a loop |
| something held back for the end | a part that enters in the second half, or a higher lead ceiling late | present | fix: enter one whole part late |
| ending / button | a downbeat hit in the last bar, written 1 to 4 s long, nothing pitched after | as stated | judge: a hard stop is a valid ending; the render adds no fade, so the piece must end itself |
| chord symbols voicing() dropped | symbols `voicing()` played nothing for | none | fix: always; those bars are silent |

This checker does not print the numbers in the table at the top of this page. Count them from the code: bars per
chord and roots from the chord pattern, the lead's bars from its `mask`, the bass range from its lowest and highest
note, the kicks that start a bass note from the two patterns written one above the other.
