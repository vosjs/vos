# Production techniques

A lookup of production devices with notation checked on this engine. Open it when a measured gap or a genre page
sends you here. Times are in seconds unless a line says cycles (one cycle is one bar); `.early()` and `.late()` take cycles.

## How to use this page

- Reach for a device when a measurement or the genre calls for it: "the seam at bar 9 is unmarked", "the hats are
  machine-gunned", "the pad pumps to silence". Never add one because it is listed here.
- One device per seam. A cue wants 2 to 4 marked moments, a different device at each, each used once.
- Most bars repeat exactly. A loop heard unchanged reads as intended; one edited every bar reads as assembled.
- Adding all of these to one piece made pieces worse in blind tests. Four pieces rebuilt with every device were
  heard as more human but "not clear, like recorded in a live house or in a room"; with a composition checklist on
  top they were heard as the least human of all. Structure and repetition carry the piece; these are punctuation.
- Change one thing, render, measure, and keep the change if the gap closed.

## Seams and transitions

Human library tracks change at 8-bar seams, mostly by whole parts entering or leaving: about 1 to 1.6 on/off
switches per part over a cue, 3 to 4 sections a minute. Flagged pieces changed something every few bars (about 7
sections a minute) with the same crash plus reverse cymbal at every seam. Let the entering or leaving part make the
seam; add one device where it still reads as unmarked. `arrange` places a device once and loops after its last section.

### A fill sized to the boundary

When: the last beat before a new section; a whole bar before the biggest change; nothing at 4-bar points. How
often: at 8-bar seams. A fill that returns is the same fill each time, so it is part of the loop.

```js
setcpm(120 / 4)
const K = "RolandTR909"
const beat = s("bd*4, ~ sd ~ sd, hh*8").bank(K)
// bars 1 to 7 repeat exactly; bar 8 gives up its last beat to four snare hits that get louder
$: beat.lastOf(8, (p) => stack(p.mask("1 1 1 0"), s("~ ~ ~ sd*4").bank(K).velocity("0 0 0 [0.4 0.55 0.7 0.9]")))
```

### A crash or an impact on the downbeat

When: the downbeat where the biggest section starts. How often: once or twice in a cue, never on every section.
Measured lengths: a machine `s("cr")` rings 1.7 to 2.4 s, `kit_crash` up to 5 s, `impact` 5 to 6 s (`n` 0 boom,
1 metal, 2 trailer hit, 3 sub drop). A sample plays to its own end unless the part sets `clip` or `release`.

```js
setcpm(120 / 4)
$: s("bd*4, ~ cp ~ cp").bank("RolandTR909").mask("<0!8 1!8>")
// one crash in 16 bars, on the downbeat of bar 9 where the drums enter
$: arrange([8, silence], [1, s("cr").bank("RolandTR909").hpf(300).gain(0.5)], [7, silence])
```

### The gap before the biggest move, and cutting a tail

When: the beat (or half bar) before the one move the cue is built around. Every part stops and the downbeat lands
harder. How often: once. `mask` stops new notes; reverb and delay tails keep sounding. To empty the gap fully, step
`wet` (the level of a bus's reverb and delay returns) to 0. A tail still ringing comes back when `wet` returns to 1,
so use it with short reverbs. For returns that clear on every hit, see `duckmode("wet")` under ducking.

```js
setcpm(120 / 4)
const gap = (p) => p.mask("<1!7 [1 1 1 0]>")          // the last beat of bar 8 is empty
$: gap(s("bd*4, ~ cp ~ cp, hh*8").bank("RolandTR909"))
$: gap(note("<a1!4 f1!4>").struct("x ~ ~ x ~ x ~ ~").s("sawtooth").lpf(600).clip(0.6))
$: gap(note("<[a3,c4,e4]!4 [f3,a3,c4]!4>").struct("x ~ x ~ ~ x ~ x").s("felt_piano").room(0.5).roomsize(1.2).orbit(3))
mix(3, { wet: "<1!7 [1 1 1 0]>" })                     // the piano's reverb is muted for that beat too
```

### A reverse swell of the piece's own material

`swell` takes a length in seconds. The first that many seconds of the note, rendered alone with its sends, are
reversed and placed so that they end on the note's own onset. The forward note is not played, so the real chord
stays a separate part. What rises in a swell is the note dying away, played backwards: write a note that is over
well inside the swell's length (a piano chord, or a synth stab of `.clip(0.1)`) under a long reverb. A held note,
or a sample that comes up slowly such as a string section, is still at full level at the end of those seconds, so
its swell starts loud and falls into the downbeat. A render measures every swell and says when one does not rise:
`advice: swell into 11.21 s: falls 12.1 dB`.
`swellat` (cycles) moves the target; notes with the same target swell as one group. When: into a chord or hit the
piece already has, in genres where a noise riser is wrong. How often: once.

```js
setcpm(96 / 4)
const chord = note("[d3,a3,f4]").s("felt_piano")
$: arrange([4, silence], [4, chord.room(0.2).roomsize(1)])
// the same chord through a long reverb, reversed: 2 s of swell that ends on the downbeat of bar 5
$: arrange([4, silence], [1, chord.room(1).roomsize(3).dry(0).swell(2).gain(0.6)], [3, silence])
```

### Riser sounds

Five CC0 sounds are made for seams. They are recordings of fixed length: nothing fits them to the tempo.

| sound | what it is (measured) | where to start it |
| --- | --- | --- |
| `riser` | `n` 0 to 2 cymbal swells (3.8, 7.2, 3.4 s), 3 and 4 noise risers (4.0, 8.0 s), 5 both (3.8 s); loudest at the end | its length before the downbeat |
| `reverse_cymbal` | `n` 0 to 3: 4, 4, 3 and 5 s; loudest at the end | its length before the downbeat |
| `whoosh` | `n` 0 to 4: 0.6 to 1.6 s; loudest in the middle, at 0.14, 0.36, 0.54, 0.73, 0.96 s | that far before the moment |
| `impact` | a low hit with a 5 to 6 s tail; loudest at its onset | on the downbeat |
| `braam` | a low brass stack, root C2, 5.7 s; swells for 1.2 s, then decays | on the downbeat, `note` in the key |

When: cinematic, trailer and big dance drops; lo-fi, chill and corporate beds want a quiet seam or none. How often:
one riser into one hit in a cue. Ask before adding it whether a part entering already marks the seam.

```js
const BPM = 120
setcpm(BPM / 4)
// plays p one time, starting lead seconds before the cycle. A bar is 240 / BPM seconds, so the lead is turned
// into bars with the piece's own tempo: copy the helper with its BPM line, never with a number in its place
const once = (p, cycle, lead = 0) => p.slow(64).late(cycle - lead * BPM / 240)
$: s("bd*4, ~ cp ~ cp").bank("RolandTR909").mask("<0!8 1!56>")
$: once(s("riser:3"), 8, 4).gain(0.45)                 // the 4 s noise riser ends on the downbeat of bar 9
$: once(s("impact:0"), 8).gain(0.5)                    // the boom it leads to
```

### A bus filter move

A `mix` parameter can be a number, a mini-notation string (one step per bar) or a signal; strings and signals are
read every 5 ms along the timeline, so the filter moves held notes and tails too. When: house and techno, over the
last one or two bars before a section. How often: once or twice.

```js
setcpm(124 / 4)
$: s("bd*4, ~ cp ~ cp, [~ hh]*4").bank("RolandTR909").orbit(1)
$: note("<[a2,e3,c4] [f2,c3,a3]>/2").struct("x*8").s("sawtooth").lpf(2500).clip(0.5).gain(0.3).orbit(3)
// bars 15 and 16: the chord bus closes in two steps, then opens on the downbeat of bar 17
mix(3, { lpf: "<20000!14 1500 500 20000!16>", lpslope: 24 })
```

### A send throw

The delay send opens for one note, here the last note of a 4-bar phrase, with space after it. Everywhere else the
lead stays dry. `delaylp` makes each repeat darker. How often: a few phrase ends in a cue, not every phrase.

```js
setcpm(110 / 4)
$: note("<[e5 d5 c5 a4] [c5 d5 e5 ~] [g5 e5 d5 c5] [d5 ~ ~ ~]>").s("triangle").decay(0.3).sustain(0.2)
  .delay("<0 0 0 [0.6 0 0 0]>").delaytime(60 / 110 * 0.75).delayfeedback(0.45).delaylp(2500).orbit(4)
```

### Tape stop and stutter

Both are bus or master edits, timed in cycles. `tapestop: [start, length]` slows the bus to a stop over that length;
after it the bus plays on at normal speed, on the grid. `stutter: [start, length, repeats]` plays the slice of that
length that many times in a row; three more numbers set gate, pitch drop and level per repeat. When: a tape stop
at the end of a bar in lo-fi and hip-hop; a stutter in glitchy electronic genres. How often: once in a cue.

```js
setcpm(88 / 4)
$: s("bd ~ ~ bd ~ ~ bd ~, ~ sd ~ sd, hh*8").bank("RolandTR808").orbit(1)
mix(1, { tapestop: [7.75, 0.25] })                     // the last beat of bar 8 winds down, bar 9 starts on time
master({ stutter: [15.5, 1 / 16, 4] })                 // bar 16, beat 3: one 16th played four times
```

## Groove and performance

What the measurements of human library tracks say, before any device:

- They are quantised: timing spread about 3 to 4 ms. Micro-timing was not the gap. A small fixed offset on one
  instrument is fine; it is not what makes a piece read as human, and random jitter is not needed.
- Hats hold one pattern: a hat bar is nearly the same as the bar 4 bars earlier. Do not re-program hats per section.
- The bass starts a note on about 0.1 to 0.35 of the kicks (disco octaves and similar idioms excepted). Write the
  bass after the kick, into the kick's gaps.
- A snare wants some off-beat hits or ghosts, 0.1 to 0.25 of its hits, and not the backbeat alone.

### Accent map and velocity to tone

Three or four levels by position, held for the whole section, written in `velocity` with `gain` left as the fader.
On the drum machines and the `kit_*` sounds `velocity` also picks one of four recorded layers (under 0.25, 0.5,
0.75, and above), so a soft hit is a different, darker hit. `veltone` (0 to 1) does that for any other sound: at 1,
a note at velocity 0 is low-passed near 440 Hz and its decay is 60 % shorter. 0.4 to 0.6 is enough.

```js
setcpm(110 / 4)
const K = "RolandTR909"
$: s("hh*16").bank(K).velocity("[0.95 0.3 0.6 0.3]*4").gain(0.4)   // beat, off 8th, the 16ths between: three layers
$: s("bd ~ ~ ~ ~ ~ bd ~ bd ~ ~ ~ ~ ~ ~ ~, ~ sd ~ sd").bank(K)
$: note("<[d4 ~ f4 a4] [g4 ~ e4 ~]>").s("felt_piano").velocity("0.9 0.5 0.7 0.55").veltone(0.5)
```

### Ghost notes

Quiet snare hits between the backbeats: velocity under 0.25 (the softest layer, more than 10 dB under the main
hits). Aim for 0.1 to 0.25 of the snare's hits, on 16ths the hats leave free, never three in a row.

```js
setcpm(92 / 4)
$: s("bd ~ ~ ~ ~ ~ ~ bd ~ ~ bd ~ ~ ~ ~ ~, hh*8, ~ sd ~ sd").bank("RolandTR808")
// one ghost every second bar: 1 snare hit in 5
$: s("<[~ ~ ~ ~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~ ~] ~>").bank("RolandTR808").velocity(0.2)
```

### Velocity layers and round robin

Every lane of the drum machines has 4 layers of 4 takes; `kit_kick`, `kit_snare`, `kit_rim`, `kit_hat`, `kit_ohat`,
`kit_pedal`, `kit_crash`, `ride`, `ride_bell` and the brush sounds 4 layers of 3; `kit_tom` 2 of 2. Takes rotate
inside the layer unasked; an explicit `n` on a `kit_*` sound plays that file and stops the rotation. On any other
sample `rr(1)` steps through its takes, `rr(2)` picks at random; with one take, each hit varies by 8 cents and 0.8 dB.

```js
setcpm(96 / 4)
$: s("kit_hat*8").velocity("0.8 0.4 0.6 0.4").gain(0.5)      // layer from velocity, take by rotation
$: s("kit_kick ~ ~ kit_kick ~ ~ kit_kick ~, ~ kit_snare ~ kit_snare")
$: s("~ realclaps ~ realclaps").rr(1).gain(0.4)              // the recorded claps, in turn
```

### Swing: the whole kit or nothing

`swingBy(x, n)` delays the second half of every 1/n of a bar by x/(2n) bars (times 240000/BPM for milliseconds):
`n` 8 swings the off 16ths, `n` 4 the off 8ths. Swung human tracks swing hats, snare and kick together (medians 33,
38 and 23 ms on their off 16ths) and often the bass and the comp; straight ones stay under 10 ms. Swinging the hats
alone was a tell: two parts on one off 16th land 15 to 20 ms apart. Give every part the same amount, or none.

Swing first, shift after. `swingBy` reads where a note stands when it is called: `.early(0.01)` before it drops
every on-beat note and plays every off-beat note twice (measured), and a larger `.early()` swings the on-beat notes
in place of the off-beat ones. A small `.late()` before it comes out right. `.early()` after it is correct, but a note
moved before time 0 is dropped, so to put one part ahead, delay the others.

```js
setcpm(92 / 4)
const K = "RolandTR808"
const sw = (p) => p.swingBy(0.16, 8)                   // off 16ths 26 ms late at 92 BPM, on every part
$: sw(s("bd ~ ~ bd ~ ~ ~ ~ bd ~ ~ ~ ~ ~ ~ bd").bank(K))
$: sw(s("~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~ sd ~ ~ sd").bank(K)).late(0.004)   // then 10 ms laid back, after the swing
$: sw(s("hh*16").bank(K).velocity("[0.9 0.3 0.6 0.3]*4").gain(0.4))
$: sw(note("a1 ~ ~ ~ ~ ~ a1 ~ ~ ~ c2 ~ ~ a1 ~ ~").s("sawtooth").lpf(500).clip(0.8))
```

### Note length and strum

`clip` (also written `legato`) multiplies each note's length: long on the beat and short off it makes the same
notes move, and one length for every note sounds sequenced. `strum` is the time between chord tones that start
together on one sound and bus; each later tone is shortened so the chord still ends together. `strumdir("up")`
plays low to high, `strumdir("down")` high to low. 0.008 to 0.02 suits keys and guitar comping; pads need none.

```js
setcpm(112 / 4)
// eight 8ths: the on-beat ones full, the off-beat ones under half
$: note("a1 a1 a2 a1 g1 a1 c2 a1").s("sawtooth").lpf(700).clip("[1 0.4]*4").release(0.03)
$: note("<[c3,e3,g3,c4] [a2,e3,a3,c4]>").struct("x ~ ~ x ~ ~ x ~").s("felt_piano").strum(0.018).strumdir("<up down>")
```

### Glide and bend

`glide` is a slide time; the pitch covers about 95 % of the interval in it. Setting it makes the part mono: notes
that touch (`legato(1)` or more) do not retrigger, and a note after a gap does (below: a short last note, so each
bar retriggers). `mono` alone gives the legato with no slide. `bend` is a pitch offset in semitones, usually a
`ramp` from 1 or 2 semitones under the note over about 0.1 s (below: on notes that start in a bar's opening quarter).
When: a synth bass or lead in a genre that slides; a scoop on a phrase's opening note, never on every note.

```js
setcpm(124 / 4)
$: note("c2 c2 eb2 g1").s("sawtooth").lpf(900).legato("1 1 1 0.5").glide(0.06)
$: note("<[eb5 ~ g5 bb5] [g5 eb5 ~ ~]>").s("triangle").bend(seq(ramp(-2, 0, 'exp', 0.12), 0, 0, 0))
  .vib(5.5).vibmod(0.2).vibdelay(0.25).gain(0.4)
```

## Movement

One filter, send or level that moves across a section is enough. A signal written plainly, as in
`lpf(sine.range(400, 2000))`, is read once at each note's start: fine for short notes, no movement in a held one.

### Inside a note and across a section

`ramp` takes a start value, an end value, a shape ('lin', 'exp' slow then fast, 'log', 's') and an optional time in
seconds; with no time it spans the note. `.cont()` on a signal reads it every 5 ms while the note sounds. Both work
on `gain`, `lpf`, `hpf`, `pan`, `room`, `delay`, `bend`, `vib` and the EQ controls; any other control takes the value
at the note's start. `.slow()` stretches a signal to a section's length, and `rangex` sweeps a frequency evenly by ear.

```js
setcpm(90 / 4)
// one chord held for four bars: the filter opens, the pan drifts, the level swells in over 2 s
$: note("<[d3,a3,f4]>/4").s("sawtooth")
  .lpf(ramp(300, 2400, 'exp')).pan(sine.range(0.35, 0.65).slow(8).cont()).gain(ramp(0, 0.3, 's', 2))
// short notes: a plain signal is enough; the arp opens over 16 bars
$: note("d3 a3 d4 f4 a4 f4 d4 a3").s("triangle").lpf(saw.rangex(500, 4000).slow(16)).clip(0.5).gain(0.3)
```

### Automating a bus and the master

Every `mix` and `master` parameter takes a string or a signal, for a move that belongs to a whole group.

```js
setcpm(120 / 4)
$: s("bd*4, ~ cp ~ cp, hh*8").bank("RolandTR909").orbit(1)
$: note("<[a2,e3,c4] [f2,c3,a3]>/2").struct("x*8").s("sawtooth").lpf(3000).clip(0.5).gain(0.3).orbit(3)
mix(3, { lpf: arrange([8, saw.rangex(600, 8000).slow(8)], [24, 20000]) })   // the chords open over the intro
mix(1, { gain: "<0.8!8 1!24>" })                                             // drums 2 dB down for the intro
master({ width: "<1!16 1.2!16>" })                                           // the second half a little wider
```

## Layering a hit

Layer when one source cannot do the job: a kick with no weight in the key, a snare with no body, a bass that
vanishes on a phone. Each layer gets its own band. Two or three layers; more is mud.

### Kick (top, body, sub), snare and clap

`penv(9)` with `pdecay(0.05)` starts the sine 9 semitones high and drops it to the note in 50 ms: the punch. Tune
the note to the root or fifth of the key; no `pan` on low layers. On a snare, offsets of 0 to 10 ms make the layers
stages of one hit. Bring the clap in for the full sections alone: a whole layer entering is a seam move.

```js
setcpm(122 / 4)
const hit = "x*4"
$: stack(
  s("bd").struct(hit).bank("RolandTR909").hpf(250).gain(0.5),                          // top: the knock, lows removed
  note("a1").struct(hit).s("sine").penv(9).pdecay(0.05).decay(0.3).sustain(0).gain(1), // body and sub, in the key
  s("white").struct(hit).hpf(3500).decay(0.012).sustain(0).gain(0.2)                   // click: 12 ms of noise
).orbit(1)
```

```js
setcpm(122 / 4)
const K = "RolandTR909"
$: s("~ sd ~ sd").bank(K).gain(0.8)
$: s("~ cp ~ cp").bank(K).hpf(700).gain(0.45).late(0.0025)                       // the clap 5 ms behind: front, then tail
$: note("d3").struct("~ x ~ x").s("triangle").decay(0.07).sustain(0).gain(0.3)   // a tuned body near 147 Hz
```

### Bass: sub and mid

The sub stays clean and in the middle; any drive goes on the mid layer alone, which is what small speakers play.

```js
setcpm(100 / 4)
const bl = note("<a1 a1 f1 g1>").struct("x ~ ~ x ~ x ~ ~")
$: bl.s("sine").attack(0.004).release(0.05).gain(0.8).orbit(2)                  // sub
$: bl.add(note(12)).s("sawtooth").hpf(180).lpf(1400).gain(0.22).orbit(2)        // mid, an octave up
mix(2, { monobass: 140 })
```

### A chord layer is a blend of families

One source holding every chord note was heard as cheap, at its worst "like church organ". Blend families that do
different jobs: a dark sustained bed, a struck source that says where the chord starts, a quiet high layer for air,
over about two octaves. `gm_pad_warm`, `gm_choir_aahs` and `gm_synth_choir` are not a bed: they were heard as fake.

```js
setcpm(96 / 4)
const ch = "<[d3,a3,f4] [bb2,f3,d4]>/2"
$: note(ch).s("sawtooth").lpf(1100).attack(0.4).release(0.8).gain(0.18).pan(0.4)     // bed: dark and slow
$: note(ch).s("felt_piano").strum(0.02).gain(0.5)                                    // attack: a struck source
$: note(ch).add(note(12)).s("triangle").attack(0.2).gain(0.06).pan(0.62)             // air: quiet, an octave up
```

## Buses and the master

A part goes to a bus with `.orbit(n)`; `mix(n, {...})` sets the bus and `master({...})` the sum. A bus processes
its dry signal plus its reverb and delay returns, in this order: EQ, filters, saturation, compressor, modulation,
width and `monobass`, tape stop and stutter, `gain`. A `duck` acts after the bus.

| bus | holds | default treatment |
| --- | --- | --- |
| 1 | drums | light glue, 2 to 3 dB; little or no reverb |
| 2 | bass | `monobass`; no reverb; a dip under the kick in dance genres |
| 3 | chords, pads | the shared short reverb; high-pass at 150 to 250 Hz; ducked in dance genres |
| 4 | lead, hook | dry and forward; delay throws |
| 9 | a copy of the kick, bus `gain` 0 | silent; it keys the ducks |

Heard as murk, so leave out: halls, plates and rooms on everything; tape saturation and glue on every bus; noise
beds (`vinyl_crackle`, `tape_hiss`, `room_tone`). Use `sat` on one bus when one part needs it.

### Drum glue

`comp` is the threshold in dB and switches the compressor on. Defaults: `ratio` 2, `compattack` 0.01,
`comprelease` 0.15, `knee` 6, `makeup` 0, `compmix` 1. On a machine kit with the kick near full gain,
`comp: -10, ratio: 2` took about 2 dB off the drum bus and `comp: -12, ratio: 2.5` about 3 dB (measured). To check
yours, render the drums with and without the line and read the loudness the render prints as "before master"
each time.

For harder drums, `drumbus` does the drive, the punch and the damping in one place: start at `drumbus: 0.2,
drumpunch: 4, drumdamp: 12000` and match the level with `gain` before judging it. The settings are in
engine-controls.md, section 12.

### Ducking, two ways

- `duck` on a trigger part: `duck(n)` names the bus, `duckdepth` the dip, `duckattack` the recovery time. The dip
  does not depend on levels. Always set `duckdepth`: unset it is 1, a cut to near silence (about 30 dB measured).
  Depth to dip: 0.04 is 2 dB, 0.14 is 4 dB, 0.25 is 6 dB, 0.47 is 10 dB. `duckmode("wet")` dips the returns alone.
- `sidechain` on a bus compressor: the dip follows the level of another bus, so it recovers as slowly as the kick's
  body decays. Keyed by a machine kick at default gain, `comp: -12, ratio: 4, comprelease: 0.08` dipped a held note
  7 dB, back within 1 dB after 200 ms (measured). `schpf` 2000 on the key left under 1 dB of dip.

A dip is not a cut. Dance genres: 4 to 10 dB, recovered within 100 to 150 ms. Elsewhere 1 to 3 dB on the bass, or
none. Never to silence, and not on hats or the lead.

### Reverb as a shared return, and the master

One or two short reverbs for the whole piece: `roomsize` 0.6 to 1.2 (close to the decay in seconds; the default is
2, so always set it), `roompre` 0.01 to 0.03 so attacks stay clean, `roomhp` 300 to 500 and `roomlp` 6000 to 8000 so
the return sits behind the dry sound. Parts on one bus with the same settings share one reverb; parts on different
buses share one through `send` (engine-controls.md, Shared returns). More send on pads,
little on drums, none on bass, leads dry.

Leave the master near its defaults: no loudness target (`lufs` unset keeps the piece's level), `ceiling` -1 dBTP,
`maxgr` 3 dB (the limiter never takes more; a hotter piece is turned down as a whole). Set `lufs` when the brief
names a target, and `monobass` 120 to keep the low end in the middle.

### A complete small mix

Measured on this block: the chords dip 5 dB under each kick, back within 1 dB after 120 ms; the bass dips 6 dB.

```js
setcpm(118 / 4)
const K = "RolandTR909"
$: s("bd*4").bank(K).gain(0.9).orbit(1)
$: s("~ cp ~ cp, [~ hh]*4").bank(K).gain(0.4).orbit(1)
$: note("<a1 a1 f1 g1>").struct("x ~ ~ x ~ x [~ x] x").s("sawtooth").lpf(500).clip(0.7).gain(0.7).orbit(2)
$: note("<[a3,e4,g4,c5]!2 [f3,c4,e4,a4] [g3,d4,f4,b4]>").s("sawtooth").lpf(1600).attack(0.03).release(0.3).gain(0.25)
  .room(0.35).roomsize(1).roompre(0.02).roomhp(400).roomlp(7000).orbit(3)
$: note("<[~ e5 ~ g5] ~ [~ e5 d5 c5] ~>").s("triangle").gain(0.35)
  .delay("<0 0 [0 0 0 0.5] 0>").delaytime(60 / 118 * 0.75).delayfeedback(0.4).orbit(4)
$: s("bd*4").bank(K).duck(3).duckdepth(0.25).duckattack(0.12).orbit(9)          // the silent key ducks the chords
mix(9, { gain: 0 })
mix(1, { comp: -10, ratio: 2, compattack: 0.012, comprelease: 0.12 })           // glue
mix(2, { comp: -12, ratio: 4, sidechain: 9, compattack: 0.003, comprelease: 0.08, monobass: 140 })
mix(3, { hpf: 180 })
master({ monobass: 120 })
```

## Endings

End the way human library tracks end: a fade of the music that keeps playing, a soft resolution, or a phrase that
rings out. A big designed final hit only when the cue calls for one (a trailer, a reveal on the payoff). Designed
endings were the tell a listener named twice: "the ending part of ai-made usually very deliberate, not as natural as
human-made"; and of a piece taken for human-made for 46 s, "until I hear the ending part" (its last hit had a sub
drop and a dub echo). Code for each ending: `engine-controls.md` section 3, "Endings".

The render does not fade for you and it cuts at the length you ask for, so the music must end inside it. A sample
plays to its own end unless the part sets `clip` or `release`: below, the piano chord was still at -32 dB when a 36 s
render cut it; with `clip(1)` and `release(1.2)` it is silent about 3.2 s after the last chord (measured). `arrange`
loops, so its sections must cover the render length: end the form in silence. A soft resolution: the band thins over
the last bar and the keys land on the tonic and ring.

```js
setcpm(120 / 4)
const K = "RolandTR909"
const body = stack(s("bd*4, ~ cp ~ cp, [~ hh]*4").bank(K), note("<a1 a1 f1 g1>").struct("x ~ ~ x ~ x ~ ~").s("sawtooth").lpf(500))
const thin = stack(s("bd ~ ~ ~, [~ hh]*2").bank(K).gain(0.6), note("a1 ~ ~ ~").s("sawtooth").lpf(400))
const home = note("[a3,c4,e4,a4]").s("felt_piano").velocity(0.6).room(0.3).roomsize(1)
// 15 bars of the groove, a thinner bar, the tonic on the keys alone, two bars for it to ring: render 36 s
$: arrange([15, body], [1, thin], [1, home.clip(1).release(1.2)], [1, silence])
```
