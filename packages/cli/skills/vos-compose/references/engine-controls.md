# Engine controls: buses, automation, sends, performance, voice, filters, helpers, dubstep tools, funk tools

Look a name up here for its meaning, unit, range and default. Every name was read in the engine's code.
Each section ends with a piece that evaluates by itself. Units unless a row says otherwise: s, Hz, dB, 0 to 1.
A cycle is one 4/4 bar. A range with the word try is a working start; any other range is what the code accepts.

Rules that hold for the whole page:

- A control is per note and is written on a part: `.lpf(800)`. A bus or master parameter is a key of `mix()` or
  `master()`. The sends (`room`, `delay`, `duck`) are per note, never bus keys.
- A key `mix()` or `master()` does not have changes nothing. The render lists it under "settings with no effect" and
  exits with an error, as it does for a slope that is not 12 or 24.
- A double-quoted string in a piece is mini-notation. Value words work in double quotes: `.roomtype("plate")`.
  Arguments of the plain functions `lead()` and `line()` take single quotes: `line()` stops on a double-quoted note.
- Parts are `$:` statements. `_$:` mutes one.

## 1. Values that move while a note sounds

Without these, a control holds one value for the whole note, read at the note's start.

| name | what it does | arguments |
|---|---|---|
| `ramp(from, to, shape, seconds)` | a ramp tied to the note: from at its start, to at its end, then held | shape: lin (default), exp (slow then fast), log (fast then slow), s (ease in and out), or a number for the curvature (exp is 4, log is -4). With seconds it reaches to after that time and holds |
| `.cont()` | on a signal or pattern: the value is read every 5 ms while the note sounds, at the note's place on the timeline | none. Write it last: `sine.range(300, 3000).slow(8).cont()` |
| `.rangex(min, max)` | maps 0..1 onto min..max along an exponential curve, so a frequency sweep sounds even | both above 0 |

Controls that can move inside a note: `gain`, `postgain`, `lpf`, `hpf`, `bpf`, `lpq`, `hpq`, `bpq`, `pan`, `room`,
`delay`, `dry`, `vib`, `vibmod`, `bend`, `speed`, `tremolo`, `phaser`, `phaserdepth`, `chorus`, `chorusrate`,
`autopan`, `autopandepth`, the EQ controls (`lshelf`, `peak`, `notch` and their partners), and the dubstep tools
`fmi`, `fmfb`, `formant`, `formantmix`, `ott`, `clipdb` (section 11), `detuneamt` (section 6), and `comb`, `combfb`, `combdetune`,
`combdamp`, `flanger`, `flangerrate`, `flangerdepth`, `flangerdelay`, `flangerfb`, `phaserfb`, `tattack`, `tsustain`,
`wsdrive`, `wsmix`, `voq`, `vtilt`, `vbreath`, `wtpos` (section 12). For a repeating wobble inside a note use the
per-note LFO of section 11 instead of a lane.

- Any other control given a ramp or `.cont()` is read once, at the note's start. That includes `velocity`, `sync`,
  `res`, `drive`, `pw` and `fmorph`: change those per note with a pattern.
- Through the release the value holds where the note ended. A very long note is read in coarser steps.
- Without `.cont()`, `lpf(sine.range(200, 2000))` is one value per note.

```js
setcpm(96 / 4)
$: note("c2").slow(4).s("sawtooth").lpf(ramp(200, 3000, 'exp')).gain(0.5)
$: note("<[c3,e3,g3]>").s("supersaw").pan(sine.cont()).lpf(saw.rangex(300, 4000).slow(8).cont()).gain(0.3)
$: note("a4 ~ e4 ~").s("sine").gain(ramp(0, 0.5, 's')).bend(ramp(-2, 0, 'exp', 0.15))
```

## 2. Buses

`.orbit(n)` sends a part to bus n (default 1). `mix(orbit, {...})` sets that bus; `bus` is the same function.
Repeated calls for one bus merge. A bus processes the sum of its parts plus their reverb and delay returns.

Chain order: vocoder, EQ (low shelf, peak, peak 2, high shelf, notch), high-pass, low-pass, band-pass, wah,
saturation, waveshaper, OTT, transient shaper, drum bus, compressor, tremolo, auto-pan, phaser, comb, flanger, chorus, width and
mono bass, monobelow / widthabove, rotary speaker, tape stop and stutter, clipper, `gain`.
`wet` and `dry` scale the two paths before the chain. Ducking acts on the bus output, after `gain`.

### Compressor

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `comp` | threshold. Setting it switches the compressor on | dBFS, try -30 to -10 | off |
| `ratio` | 4 means 4:1 | 1 and up | 2 |
| `compattack` | attack. `attack` is accepted for it | s, try 0.003 to 0.03 | 0.01 |
| `comprelease` | release. `release` is accepted for it | s, try 0.1 to 0.3 | 0.15 |
| `knee` | soft knee width, 0 is a hard knee | dB | 6 |
| `makeup` | gain after compression | dB | 0 |
| `compmix` | parallel compression: 0 dry, 1 fully compressed | 0 to 1 | 1 |
| `sidechain` | the orbit whose sum drives the detector (pumping from a kick) | an orbit number | none |
| `schpf` | high-pass on the detector, so bass does not drive it | Hz | none |

The detector is peak sensing and stereo linked. The keying orbit plays normally. To key from a part that should
not be heard, put it on its own orbit k and set `mix(k, { gain: 0 })`: the key is taken before that gain.

### Saturation

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `sat` | drive into a clipper, level compensated so quiet material keeps its level | 0 to 1 (0 to 24 dB of drive) | off |
| `sattype` | tape: symmetric, odd harmonics. tube: asymmetric, adds even harmonics. hard: hard clip | a word | tape |
| `satmix` | dry to wet | 0 to 1 | 1 |
| `satsub` | below this the signal stays clean (24 dB per octave crossover). 0 saturates everything | Hz | 100 |

### EQ and filters

| name | what it does | unit | default |
|---|---|---|---|
| `lshelf`, `lshelfdb` | low shelf corner and gain | Hz, dB | off, 0 |
| `hshelf`, `hshelfdb` | high shelf corner and gain | Hz, dB | off, 0 |
| `peak`, `peakdb`, `peakq` | peaking band: centre, gain, Q | Hz, dB, Q | off, 0, 1 |
| `peak2`, `peak2db`, `peak2q` | a second peaking band | Hz, dB, Q | off, 0, 1 |
| `notch`, `notchq` | notch | Hz, Q | off, 2 |
| `hpf`, `hpq`, `hpslope` | high-pass, corner peak, slope | Hz, dB, 12 or 24 dB per octave | off, flat, 12 |
| `lpf`, `lpq`, `lpslope` | low-pass (the group filter for a build), corner peak, slope | Hz, dB, 12 or 24 | off, flat, 12 |
| `bpf`, `bpq` | band-pass, always one 12 dB stage | Hz, Q | off, 1 |

The shelf, peak and notch names are also per note controls: `.peak(3000).peakdb(-4)`. In a voice they sit after
the filters. The slopes are bus keys only.

### Level, stereo, modulation, edits

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `gain` | bus fader. Automate it for fades and mutes | linear | 1 |
| `wet` | level of the reverb and delay returns on this bus | linear | 1 |
| `dry` | level of the dry signal on this bus | linear | 1 |
| `send` | feeds what leaves this bus to other buses too, with how much: `send: { 9: 0.3 }`. See Shared returns below | 0 to 1 a bus | none |
| `room`, `delay` and their partners | on a bus that others send to: its one reverb and its one echo. See Shared returns below | 0 to 1 | off |
| `width` | mid/side width: 0 mono, 2 doubles the side | 0 to 2 | 1 |
| `monobass` | below this the side signal is removed (24 dB per octave) | Hz, try 100 to 150 | off |
| `tremolo`, `phaser`, `chorus`, `autopan` and their partners | the modulation effects of section 8, with the same names, on the whole bus | see section 8 | off |
| `tapestop` | a tape stop: one edit or a list | see below | none |
| `stutter` | a beat repeat: one edit or a list | see below | none |
| `ott` and its partners | OTT-style 3-band upward and downward compression on the bus (section 11) | 0 to 1, try 0.2 to 0.5 | off |
| `clipper`, `clipdb`, `clipceil`, `clipknee` | a 4x oversampled soft or hard clipper, the last stage before `gain` (section 11) | soft or hard; dB | off |
| `monobelow`, `widthabove` (+ `width`) | phase-matched mid/side: mono below a frequency, width only above one (section 12) | Hz | off |
| `tattack`, `tsustain` | transient shaper, after OTT, before the compressor (section 12) | dB | 0 |
| `drumbus` and its partners | drum bus: drive, crunch, damping, punch, body and boom for a group of drums, after the transient shaper, before the compressor (section 12) | see section 12 | off |
| `wshape` and its partners | waveshaper menu (fold, diode, asym, ...), after `sat` (section 12) | see section 12 | off |
| `comb`, `flanger`, `phaserstages`, `phaserfb` and partners | comb filter, flanger, multi-stage phaser, after the phaser stage (section 12) | see section 12 | off |
| `autowah`, `wah`, `rotary`, `rotaryspeed`, `vocoder` and their partners | envelope filter / wah pedal, rotary speaker, vocoder (another bus the modulator) on the whole bus (section 14) | see section 14 | off |

Edit lists are written in cycles: `mix(n, { tapestop: [at, len, curve] })` and
`mix(n, { stutter: [at, len, count, gate, pitch, decay] })`. Each may also be an object with those keys, or a
list of several edits.

| field | meaning | default |
|---|---|---|
| at | start, in cycles from the start of the piece | required |
| len | tape stop: how long the stop takes. Stutter: the slice length. In cycles | required |
| curve | tape stop: 1 slows evenly, above 1 holds speed longer and then brakes. Playback resumes after len | 1 |
| count | stutter: how many times the slice plays, the original included. It covers count times len cycles | 4 |
| gate | stutter: the part of each repeat that sounds (0.5 is choppy) | 1 |
| pitch | stutter: each repeat drops this many semitones | 0 |
| decay | stutter: level multiplier per repeat | 1 |

### Shared returns

One reverb and one echo for many parts, as a desk has. A bus that is sent to is a return: give it `room` for a
reverb, `delay` for an echo, or both side by side, with the partners a note has (section 4: `roomsize`, `roomtype`,
`roompre`, `roomhp`, `delaysync`, `delayfeedback`, `pingpong` and the rest). Then each part's bus says how much it sends.

```js
setcpm(120 / 4)
$: s("~ cp ~ cp").bank("RolandTR909").orbit(1)
$: note("<[c3,g3,e4] [a2,e3,c4]>").s("supersaw").lpf(1800).gain(0.4).orbit(2)
$: note("~ e5 ~ g5").s("triangle").gain(0.4).orbit(3)
mix(1, { send: { 9: 0.15, 8: "<0 0 0 0.5>" } })   // the claps of bar 4 are thrown into the echo
mix(2, { send: { 9: 0.4 } })
mix(3, { send: { 9: 0.25, 8: 0.3 } })
mix(8, { delay: 1, delaysync: "3/16", delayfeedback: 0.45, delaylp: 3000, pingpong: 1, send: { 9: 0.3 } })
mix(9, { room: 1, roomsize: 2.5, roomtype: "hall", roompre: 0.02, roomhp: 250, comp: -30, ratio: 3, sidechain: 1 })
```

- A send is taken last: after the bus's effects, its `gain` and its duck. So a part that ducks sends less while it
  is down, and the tail it already sent rings on, where a note's own `room` ducks with its bus.
- The return is a bus like any other: `hpf`, `comp`, `gain` and the rest shape the tail alone, `duck(9)` on a kick
  pumps it, and it may send on (the echo above goes into the reverb).
- `room: 1` with a send of 0.3 is as loud as `.room(0.3)` on the notes. A return passes no dry signal.
- `room`, `delay`, the sends, `delaytime`, `delayfeedback`, `delaylp` and `delayhp` can be automated. The rest shape the reverb or the echo
  once, for the whole piece.
- A send to a bus with neither `room` nor `delay` plays there as it is, which makes a parallel chain:
  `mix(1, { send: { 7: 0.4 } })` and `mix(7, { comp: -35, ratio: 8 })` under dry drums. A `clipper`, `wshape` or
  `drumbus` on that bus comes out about 4 ms late against the dry signal; use `compmix`, `satmix` or `drummix` on the part's own bus there.
- A loop of sends is refused as the piece is read, and a return that nothing feeds is named by the render.
- Notes can play on a return's bus too. They pass it dry, with their own `room` and `delay`.

### Automating a bus or the master

A parameter can be a number, a mini-notation string or a pattern such as `saw.range(0.5, 1).slow(16)`. It is
read every 5 ms along the piece's timeline, starting at cycle 0. No `.cont()` is needed here.

- These follow the automation: `gain`, `wet`, `dry`, `width`, `monobass`, every EQ and filter frequency, gain and
  Q, `sat`, `satmix`, `comp`, `ratio`, `compattack`, `comprelease`, `knee`, `makeup`, `compmix`, `schpf`, the rates
  `tremolo`, `phaser`, `autopan`, and `phaserdepth`, `autopandepth`, `chorus`, `chorusrate`.
- Everything else is read once at the start: slopes, `satsub`, the word values, the other modulation settings,
  `sidechain`, and the master's tape and loudness keys.

Starting values that worked:

| job | setting |
|---|---|
| pad pumping from the kick on orbit 1 | `mix(2, { comp: -30, ratio: 6, sidechain: 1, compattack: 0.003, comprelease: 0.18 })` |
| parallel glue on the drum bus | `mix(1, { comp: -12, ratio: 3, compattack: 0.02, makeup: 2, compmix: 0.6 })` |
| warm bass bus, sub untouched | `mix(3, { sat: 0.5, sattype: "tube", satsub: 120 })` |
| clean up and air on a chord bus | `mix(2, { hpf: 150, hpslope: 24, peak: 400, peakdb: -3, peakq: 1.5, hshelf: 9000, hshelfdb: 2 })` |
| filter a bus down into a drop | `mix(4, { lpf: "<20000 20000 20000 [2000 400]>", lpslope: 24 })` |
| cut the reverb tail on bar 4 | `mix(3, { wet: "<1 1 1 0>" })` |

```js
setcpm(122 / 4)
$: s("bd*4").bank("RolandTR909").orbit(1)
$: note("<[c3,g3,e4] [a2,e3,c4]>").s("supersaw").lpf(1800).gain(0.4).room(0.3).orbit(2)
$: note("c2 ~ c2 [~ eb2]").s("sawtooth").lpf(500).orbit(3)
mix(1, { comp: -12, ratio: 3, compattack: 0.02, makeup: 2, compmix: 0.6 })
mix(2, { comp: -30, ratio: 6, sidechain: 1, compattack: 0.003, comprelease: 0.18, hpf: 150, hpslope: 24 })
mix(2, { lpf: "<8000 8000 2000 400>", gain: saw.range(0.5, 1).slow(16), wet: "<1 1 1 0>" })
mix(3, { sat: 0.5, sattype: "tube", satsub: 120, stutter: [[3.5, 0.125, 4, 0.5, 12]], tapestop: [7, 1, 2] })
```

On individual voices, `.hpf(130).hpslope(24).lpf(3200).lpslope(12)` sets independent biquad slopes in dB/octave. Omitted slopes follow `ftype`. Band-pass and registered filter models retain their own topology.

## 3. Master

`master({...})` runs the same chain, with the same keys, on the sum of all buses. Repeated calls merge. It adds:

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `wow`, `wowrate` | tape wow: slow pitch wander (a sine plus a smooth random part), depth and rate. Wow and flutter sit after width, before the tape edits | cents, Hz | off, 0.5 |
| `flutter`, `flutterrate` | tape flutter: fast pitch wobble, depth and rate | cents, Hz | off, 6 |
| `loudness` | the integrated loudness of the finished file, met after the limiter to within 0.05 LU. One number, and `lufs` is not read beside it | LUFS, for example -14 | none |
| `lufs` | integrated loudness target met before the limiter: a file whose peaks are limited lands under it | LUFS, for example -14 | none: the piece keeps its level |
| `ceiling` | true-peak ceiling of the limiter | dBTP | -1 |
| `maxgr` | the most the limiter may take off. A hotter piece is turned down as a whole instead | dB | 3, with `loudness` 12 |
| `limitrelease` | limiter release | s | 0.15 |
| `clipper`, `clipdb` | a clipper as the last in-graph stage, so the master runs clip, then the limiter. Leave `lufs` unset for a clip-first master (section 11) | soft or hard; dB, try 2 to 6 | off |
| `monobass` | as on a bus: keeps the low end in the middle of the whole mix | Hz, try 100 to 150 | off |

- After the master chain the render applies the loudness target, then the trim that `maxgr` asks for, then the
  true-peak limiter. `maxgr` wins over `lufs`: a piece with tall peaks lands under its target.
- With `loudness` the render finds the gain into the limiter that lands the file on the number. `maxgr` still wins,
  and past some gain a limiter only squashes: a level out of reach is printed as "loudness -9 not reached", with
  where the file is. Then lower the tallest peaks, or let a clipper take them (measured on a drum and bass drop:
  the limiter alone stopped 0.7 LU short of -10.8; `clipper: "soft", clipdb: 4` on the master reached it with
  no limiting at all).
- The render prints the loudness, the true peak, the trim and the gain reduction. Read them after every render.
- Starting values that worked for glue:
  `master({ comp: -14, ratio: 1.5, knee: 8, comprelease: 0.3, monobass: 120, lufs: -14 })`.

```js
setcpm(90 / 4)
$: s("bd ~ sd ~").bank("RolandTR808")
$: note("<[d3,f3,a3,c4] [g2,b2,d3,f3]>").s("felt_piano").room(0.3)
master({ comp: -14, ratio: 1.5, knee: 8, comprelease: 0.3, monobass: 120, lufs: -14, ceiling: -1 })
master({ wow: 6, wowrate: 0.5, flutter: 2, flutterrate: 6, width: "<1 1 1 1.4>" })
```

### Endings

The render never fades: the piece has to end itself. A listener heard designed endings as the tell ("the ending
part of ai-made usually very deliberate, not as natural as human-made"). Of 60 human library tracks measured, 29
fade, 15 ring out and 16 end hard. Three endings, in that order of use:

- **A fade of the music that keeps playing**, on the master fader. The parts play their loops on through the last
  2 to 4 bars while the level falls: no final hit, no stop. `saw.range(1, 0).slow(2)` over 2 bars is linear in
  level: about 1 dB down after the first bar, 5 dB at three quarters, 11 to 17 dB in the last half bar, then
  silence, the shape of a fade drawn in a DAW. `saw.rangex(1, 0.003).slow(2)` falls evenly in dB instead. `lufs`
  is measured on the whole file, so a fade costs no loudness. End the form in silence after the fade.
- **A soft resolution or a phrase end**: the last phrase lands on the tonic (or a plagal or suspended close),
  layers thin over the last bar or two, and the last notes ring out inside the length. Give the last notes `clip`
  and `release` so they are silent before the render ends.
- **A hit or a stop**: one hit and its ring, or a hard cut on a downbeat. Only when the cue calls for it: a trailer
  or a product reveal that lands on the payoff. One hit, plain: a sub drop, a dub echo and a riff echo stacked on
  the last hit were heard as the deliberate ending of an otherwise human-sounding piece.

```js
setcpm(120 / 4)
const groove = stack(s("bd*4, ~ cp ~ cp, [~ hh]*4").bank("RolandTR909"),
  note("<a1 a1 f1 g1>").struct("x ~ ~ x ~ x ~ ~").s("sawtooth").lpf(500).gain(0.5))
// 22 bars of music, the last 2 fading on the master; the form after that is silence
$: arrange([22, groove], [8, silence])
master({ monobass: 120, lufs: -14, gain: arrange([20, "1"], [2, saw.range(1, 0).slow(2)], [8, "0"]) })
```

## 4. Sends and space (per note)

To put several buses in one reverb or echo, see Shared returns in section 2. What follows is set per note.

Each orbit has its own reverbs and delay lines. Notes on one orbit with different room settings get separate
reverbs, so a part can have a short room while another on the same bus has a hall.

### Reverb

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `room` | send level into the reverb | 0 to 1 | 0 |
| `roomsize` (`size`, `sz`) | tail length: the tail is 60 dB down after about this long | s, try 0.5 to 6 | 2 |
| `roompre` | pre-delay before the reverb starts | s, try 0.01 to 0.05 | 0 |
| `roomhp` | high-pass on the return (24 dB per octave), for a clean low end | Hz, try 200 to 400 | off |
| `roomlp` | low-pass on the tail at its start | Hz | 20000, or the type's |
| `roomdim` | the low-pass the tail closes down to as it decays | Hz | 2000, or the type's |
| `roomfade` | fade-in of the tail | s | 0.1, or the type's |
| `roomtype` | the kind of space, see the next table | a word | none: a plain smooth tail |
| `roomir` | with `roomtype("ir")`: which recorded room. `karlskirche`, `notredame` or `standrews` (the sounds `ir_karlskirche`, `ir_notredame`, `ir_standrews`) | a name | notredame |
| `roomgate` | gated reverb: the tail is cut after this long, with a 10 ms close | s, try 0.15 to 0.4 | off |

| room type | early reflections | tail |
|---|---|---|
| room | 10, from 2 to 24 ms | quick onset (4 ms), 12 kHz closing to 3 kHz |
| plate | none | fastest onset (1.5 ms) and brightest, 16 kHz closing to 6 kHz |
| hall | 12, from 9 to 75 ms | slow build (35 ms), dark, 9 kHz closing to 1.5 kHz |
| chamber | 8, from 5 to 40 ms | between room and hall (12 ms), 11 kHz closing to 2.5 kHz |
| ir | the recording's own | a real room recorded: the impulse response `roomir` names, its own length and colour |

Every type has the energy of the plain reverb of the same `roomsize`, so swapping types keeps the level.

**Recorded rooms.** `roomtype("ir")` puts a recorded impulse response in the reverb instead of the made one. The
three are churches: `karlskirche` rings longest (about 6 s), `notredame` is a stereo recording (about 3.5 s) and
`standrews` is the shortest (about 1.5 s). A mono recording is made stereo the same way every render (two chains
of allpasses, one per side). The file is a sound like any other: it is fetched, listed among the files a render
played, and held to the sound set.

- The level matches the made reverb of the same length, so `room` means what it does with the other types.
- `roomsize` set with `roomtype("ir")` cuts the recording to that many seconds (faded over its last third). Unset,
  the whole recording plays.
- `roompre` and `roomhp` work on it as on the other types; `roomlp`, `roomdim`, `roomfade` and `roomgate` do not
  (the recording has its own colour and decay).
- Orchestral parts on one bus in one hall read as one orchestra: give every part the same `roomir`, and set the
  depth with `room` (more for horns and the back of the stage, less for the strings' attack).

### Delay

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `delay` | send level into the delay | 0 to 1 | 0 |
| `delaytime` (`dt`) | delay time. At 120 BPM a dotted 8th is 0.375 and a 16th is 0.125 | s | 0.25 |
| `delaysync` | delay time as a note value at the tempo; wins over `delaytime`. `"1/4"` a beat, `"3/16"` or `"8d"` a dotted 8th, `"8t"` a triplet 8th, 16 a 16th. A fraction is read whole only as the whole argument: inside a pattern write `"<8d 8t 16>"` | note value | off |
| `delayfeedback` (`dfb`) | how much of each repeat feeds the next | 0 to 0.995 | 0.5 |
| `dline` | delay line number. Each line on an orbit keeps its own time and feedback | any id | 0 |
| `delaylp` | low-pass inside the loop: each repeat is darker | Hz, try 2000 to 4000 | off |
| `delayhp` | high-pass inside the loop: each repeat is thinner | Hz, try 200 to 500 | off |
| `delaysat` | saturation inside the loop | 0 to 1 | off |
| `pingpong` | 1: the repeats start on the left, then alternate sides | 0 or 1 | off |

### Ducking by orbit

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `duck` (`duckorbit`) | each note of this part pulls the named orbit down | an orbit number, or several as `"2:3"` | none |
| `duckdepth` | how far: the gain falls to 1 minus the square root of the depth | 0 to 1, or one per orbit as `"0.25:0.08"` | 1 |
| `duckonset` | fall time, at least 6 ms; one per target as `"0.006:0.01"` | s | 0.003 |
| `duckattack` | recovery time back to full level, linear in dB; one per target as `"0.1:0.12"` | s, try 0.1 to 0.3 (kick 0.08 to 0.15, snare 0.05 to 0.1) | 0.1 |
| `duckmode` | all: the whole orbit. wet: its reverb and delay returns. dry: its dry signal. low: only the band below `duckfreq` | a word | all |
| `duckdb` | depth as dB of reduction instead of `duckdepth`, one per target: `"30:3"` | dB, sub 20 to 40, mid bass 2 to 4 | none |
| `duckfreq` | crossover for `duckmode("low")` (24 dB per octave), fixed per target bus by the first note that ducks it | Hz | 150 |
| `duckhold` | how long the gain stays at the bottom before it comes back, one per target. A number is a share of a beat: 0.25 holds a 16th. `"30ms"` is milliseconds | beats, try 0.15 to 0.3; or `"Nms"` | 0 |
| `duckcurve` | the curve the gain comes back along over `duckattack`, one per target. exp: straight in dB (the law without this control). lin: straight in gain, most of the way back early. log: stays low, then snaps back at the end | exp, lin, log | exp |

- Several sources work together: a kick part and a snare part may both duck the same buses. Lists (`"2:3"`) give
  every target its own depth and release (before 2026-12-12 only the first item of a list arrived).
- A kick that clears another part's tail on every hit, the dry signal staying put:
  `.duck(3).duckmode("wet").duckdepth(0.8).duckattack(0.25)` on the kick part.
- The house pump: every part but the drums on one bus, ducked about 10 dB by the kick, held for about a quarter beat
  and back by mid-beat: `.duck(3).duckdb(10).duckonset(0.006).duckhold(0.2).duckattack(0.12).duckcurve("log")` on
  the kick part. With `duckhold(0)` and `duckcurve("exp")` a piece renders exactly as it did without them.
- `dry` per note scales that note's dry signal: `.dry(0)` leaves the sends alone.
- To fade one note's send, ramp it: `.room(ramp(0.6, 0))`. To cut a whole return at a bar, automate the bus `wet`.

```js
setcpm(120 / 4)
$: s("bd*4").bank("RolandTR909").orbit(1).duck(3).duckmode("wet").duckdepth(0.8).duckattack(0.25)
$: s("~ cp").bank("RolandTR909").orbit(2).room(0.25).roomsize(0.6).roomtype("room").roompre(0.01).roomhp(300)
$: s("~ ~ ~ sd").bank("LinnDrum").orbit(2).room(0.8).roomtype("plate").roomgate(0.25).delay(0.3).delaytime(0.125).dline(1)
$: note("~ c5 ~ e5").s("triangle").orbit(3).delay(0.4).delaytime(0.375).delayfeedback(0.55).delaylp(2500).pingpong(1)
  .room(0.5).roomsize(3).roomtype("hall").roompre(0.03).roomhp(250)
$: note("<[d3,f3,a3] [c3,e3,g3]>").s("horn_stac").orbit(4).room(0.4).roomtype("ir").roomir("karlskirche").roompre(0.02).roomhp(180)
```

## 5. Performance controls (per note)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `velocity` | scales the level. On layered sounds it also picks the recorded layer (soft hits are darker) | 0 to 1 | 1 |
| `veltone` | velocity to tone on any source: softer notes are darker and up to 60 % shorter | 0 to 1 | 0 |
| `velgate` | depth of velocity shortening for the hold and decay. Use `.veltone(0.4).velgate(0)` for darker soft notes that keep their written duration. | 0 to 1 | follows `veltone` |
| `lpvel` (`velcutoff`) | synth voices (not samples, noise or the models; the same for the next two rows): velocity to cutoff, in octaves down at velocity 0 | octaves | 0.5 |
| `lpenvvel` | synth voices: velocity to filter envelope depth. At 1 a note at velocity 0 gets no envelope | 0 to 1 | 0.5 |
| `attvel` | synth voices: velocity to attack time. At 1 a note at velocity 0 has 3 times the attack | 0 to 1 | 0 |
| `rr` | round robin for samples. 1: hits step through the takes. 2: random takes, never the same twice in a row. A sound with one take gets a small variation per hit (8 cents, 0.8 dB) | 0, 1, 2 | 0. Layered sounds: 1 |
| `strum` | time between chord tones that start together, in pitch order. Later tones are shortened to end together | s, try 0.01 to 0.03 | 0 |
| `strumdir` | up: low to high. down (or a negative number): high to low | a word | up |
| `glide` | portamento between touching notes: about 95 % of the interval is covered in this time. It also makes the part mono | s, try 0.04 to 0.12 | 0 |
| `mono` | mono group id. Notes of the group that touch or overlap play legato: no retrigger, the pitch moves | any id | none |
| `slur` | sampled mono lines only. Crossfade touching notes into each new recording with its own velocity, tone and automation. Set on the entire part with `.mono(1).slur(0.03)`. Leave gaps for tongued attacks and use `begin` on connected notes to bypass recorded transients. Use sustained samples with enough tail. | seconds, capped at 0.12 and half the shorter adjacent interval | 0 |
| `bend` | pitch offset. Usually a ramp: `.bend(ramp(-2, 0, 'exp', 0.15))` scoops up into the note | semitones | 0 |
| `vib`, `vibmod` | vibrato rate and depth | Hz, semitones | off, 0.5 |
| `vibdelay` | the vibrato starts this long into the note | s | 0 |
| `vibrise` | the vibrato fades in over this long | s | 0 |
| `drift` | slow random pitch wander of the note | cents, try 2 to 6 | 0 |
| `driftrate` | how fast the wander moves | Hz | 0.3 |
| `swell` | reverse swell: the first `swell` seconds of the note, rendered alone with its sends, are reversed and placed so they end on the target with a 50 ms fade-in. The forward note is not played. It rises only where the note dies away inside those seconds: a short note with a tail, not a held one (a render says when a swell does not rise) | length in s | off |
| `swellat` | target of the swell. Notes with one target render together and end together | cycles | the note's own start |
| `cut` | choke group: a new note in the group stops the ones sounding, with a 4 ms fade | any id | none |
| `section` | one note played by this many players: copies a little apart in pitch, time and place, each at 1 over the square root of the count, so the part gets wider and not louder | 1 to 16 | 1 |
| `secspread` | how far the copies are apart in pitch, either side of the note (centred, so the section stays in tune) | cents, try 4 to 12 | 8 |
| `sectime` | how late the copies come after the first, which is on time | ms, try 8 to 30 | 15 |
| `secpan` | how much of the stereo field the copies spread over, around the note's own pan | 0 to 1 | 0.5 |
| `vlayers` | 1: velocity picks the recorded layer of `grand`, `grand_pedal`, `guitar_clean`, `bass_finger` and `bass_upright` (3 layers each; guitar and basses also rotate 2 takes), and `sax_alto` plays its whole recording (every semitone, piano and forte x 2 takes). 2: `bass_finger` plays its whole recording (4 layers x 4 takes); other sounds play as at 1. Each layer is levelled to a reference layer, so the layer changes the tone and `gain` x `velocity` still sets the level. Without it these sounds play one layer at every velocity, as before | 0, 1 or 2 | 0 |

- Mono groups are per orbit and sound. For legato the notes must touch: use `.legato(1)` or a little more.
  A mono note that does not touch the one before takes over its voice with a 6 ms crossfade.
- Layered sounds: every drum machine bank, the kit sounds such as `kit_snare`, and layered instruments such as
  `marimba` and `flute_stac`. The layers split the velocity range evenly. `gain` never picks a layer.
- With `vlayers(1)` the racks split at their own points: the grand at 0.33 and 0.67, `guitar_clean` at 0.63 and
  0.97, `bass_finger` at 0.71 and 0.97, `bass_upright` at 0.5 and 0.88, `sax_alto` at 0.5. With `vlayers(2)`
  `bass_finger` splits at 0.47, 0.75 and 0.95. A pumped piano stab reads as played when
  the accents reach the top layer: `.velocity("0.95 0.55 0.75 0.5").vlayers(1)`.
- On layered sounds the takes rotate unless the note sets `.rr(0)`, or a kit sound sets `n` (then `n` is the file).
- `section` on a sampled sound with takes gives each copy the next take, so `horn_stac` with `.section(2)` plays
  both recordings of the note; a sound with one take plays it pitched and timed apart. On a synth each copy is a
  voice of its own. `section(1)` is the note itself, and the offsets come from the note and the render's seed,
  so a section renders the same every time.
- A section suits parts a section plays: unison horns, trombones, a doubled line. Chords stay clean with 2 to 4
  copies; a fast line wants a small `sectime` (8 to 12) so it stays on the beat.

```js
setcpm(92 / 4)
$: note("<[c3,e3,g3,c4] [a2,e3,a3,c4]>").struct("x ~ x x").s("piano").strum(0.018).strumdir("<up down>")
  .veltone(0.6).velocity("0.9 0.55 0.75 0.5")
$: note("c2 c2 eb2 g1").s("sawtooth").lpf(600).legato(1.02).mono(1).glide(0.06)
$: note("e5 ~ g5 ~").s("triangle").vib(5.5).vibmod(0.3).vibdelay(0.25).vibrise(0.3).drift(4).bend(ramp(-2, 0, 'exp', 0.15))
$: s("hh*8").bank("RolandTR909").velocity("[0.9 0.35 0.6 0.4]*2").rr(2)
$: s("<cr ~ ~ ~>").bank("RolandTR909").swell(1.5).room(0.8)
$: note("<d4 f4 e4 c4>").s("gm_french_horn").section(4).secspread(9).sectime(18).secpan(0.6).release(0.5).gain(0.8)
```

## 6. Voice core and oscillators

The synth sources are `sine`, `sawtooth`, `square`, `triangle`, `pulse`, `supersaw`, `jpsaw` and `user`. In a
render they behave like an analog polysynth voice by default: free-running phase, small tolerances and drift,
curved envelopes, a key-tracked filter and velocity-sensitive brightness. Each part has 8 voices in rotation.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `analog` | amount of analog behaviour. At 1: pitch offset about 1.5 cents per oscillator, about 1 cent of slow drift, cutoff 4 %, envelope times 5 %, level 0.3 dB, pulse width 0.015. 0 gives an exactly repeating voice | 0 to 1, more is allowed | 1 |
| `oscphase` | pins the oscillator start phase, so every note starts at the same point of its wave (basses, plucks). The other tolerances of `analog` still vary each note: a hit that must be the same every time wants `analog(0)` (below) | 0 to 1 | free-running |
| `envcurve` | rc: the attack takes `attack`, decay and release are exponential, and the release reaches -60 dB at 2.3 times `release`. linear: straight segments | a word | rc |
| `acurve` | attack curvature. Above 0: slow start, then a bloom (4 is exponential). Below 0: fast then slow | number | 0 |
| `dcurve` | decay curvature. Above 0: falls fast, then slowly | number | 0 |
| `rcurve` | release curvature, same sense as `dcurve` | number | 0 |
| `envkey` (`dkt`) | higher notes get shorter envelopes: at 1, half the time two octaves above C4 | 0 to 1 | 0 |
| `vcasat` | soft saturation after the gain stage: louder notes are slightly thicker | 0 to 1 | 0.15 times `analog` |
| `drive` | drive before the filter, level compensated: thicker, not clipped. See section 7 for filter models | 0 to 1, more is allowed | 0 |
| `pw` | pulse width of `pulse` (a `square` is always 0.5) | 0.1 to 0.9 | 0.5 |
| `pwm` | on `pulse`: pulse-width modulation depth. 0.3 swings a width of 0.5 between 0.2 and 0.8 | width units | off |
| `pwmrate` | rate of the PWM triangle, with a random start phase per note | Hz | 0.5 |
| `sync` | hard sync: the oscillator runs at this multiple of the note and restarts every cycle of the note. The heard pitch stays the note; higher values are brighter and more nasal | 1 to 64, try 1.5 to 6 | off |
| `subosc` | level of a square one octave below, mixed in | 0 to 2, try 0.5 to 1 | off |
| `suboct` | 2: the sub plays two octaves down | 1 or 2 | 1 |
| `vcodrift` | random pitch wander inside the waveform | rms cents, try 1 to 3 | 0 |
| `vcodriftrate` | speed of that wander: 0.5 is a slow wobble, 5 a nervous shimmer | Hz | 0.5 |
| `vco` | 1: use the modelled oscillator with none of `sync`, `subosc` or `vcodrift` | 0 or 1 | 0 |

Hit-to-hit level of a synthesized drum, measured on a sine body at G1 played sixteen times: its peak differs by
about 1 dB from hit to hit at `analog` 1, with or without `oscphase(0)`, and by 0.05 dB at `analog(0)`. Layered
under a drum sample the difference is 1.6 to 2.7 dB at `analog` 1 and 0.04 to 0.25 dB at `analog(0)`. That
variation is the voicing working as meant on a lead or a pad. On a kick body or any layer whose peak feeds a
clipper or the limiter, write `.analog(0)`.

- Any non-zero `acurve`, `dcurve` or `rcurve` replaces the rc envelope with a straight one bent by those curves.
- `sync`, `subosc`, `suboct`, `vcodrift` and `vco` work on `sawtooth`, `square`, `pulse` and `triangle`.
- `supersaw`: `unison` voices (default 5), `detune` in semitones across the stack (0.18), `spread` in stereo (0.6).
- `jpsaw` is a JP-8000 style supersaw: 7 saws, a high-pass that follows the note, voices alternating left and
  right. Its `detune` is the 0 to 1 knob (0.5 puts the outer saws about 18 cents out, 0.75 about 45, 1 about
  200). `ssmix` is the side-saw mix, 0 to 1 (default 0.5). `spread` defaults to 0.6.
- `sawpan("even")` balances either stack left to right. Without it a `jpsaw` at `spread(1)` is about 2.5 dB louder on
  the right and a `supersaw` of 5 or 7 voices about 1.5 dB. Use it on every new wide stack; leave it off only to
  keep an older piece as it was.
- `detuneamt` scales the detune of either stack and can move inside a note: `.detune(0.4).detuneamt(ramp(0.1, 1, 'exp'))`
  opens a held chord from narrow to wide. 1 is the written `detune`.

```js
setcpm(100 / 4)
$: note("<[c3,e3,g3,b3]>").s("pulse").pwm(0.3).pwmrate(0.4).lpf(1800).attack(0.3).release(1).gain(0.4)
$: note("c2 ~ c2 eb2").s("sawtooth").oscphase(0).lpf(400).lpenv(3).decay(0.25).sustain(0.2).mono(1).drive(0.3)
$: note("<[a4,c5,e5]>").s("jpsaw").detune(0.6).ssmix(0.6).attack(0.05).release(0.6).gain(0.3)
$: note("<c3 ab2 f2 g2>").s("square").subosc(0.7).lpf(900).lpenv(2).release(0.2)
$: note("c2*8").s("sawtooth").sync("<1.5 2 3 4.5>").lpf(3000).gain(0.3)
$: note("c5 eb5 g5 bb5").s("triangle").vcodrift(2).analog(0.5).envcurve("linear").acurve(4).attack(0.1)
```

## 7. Filters

`ftype` picks the model of a voice's `lpf` and `hpf`. The band-pass (`bpf`) is always a plain 12 dB stage.

| filter model | what it is | character | use for |
|---|---|---|---|
| 12db | one plain stage, 12 dB per octave | clean | the default |
| 24db | two plain stages in series | clean, steeper | tighter low-pass without colour |
| ladder | transistor ladder (Minimoog style), 24 dB | dark knee, bass thins as resonance rises, warm saturation | basses, leads, warm pads |
| ota (also juno) | Juno-60 style cascade, 24 dB | clean, round resonance that stays tame on loud notes | polysynth pads, strings, chords |
| diode (also 303) | TB-303 diode ladder | soft slope, squelchy resonance that folds as the level rises | acid lines |
| svf (also sem) | state-variable, 12 dB | smooth, keeps its bass, can morph to notch and high-pass | pads, brass, sweeps |
| skf (also ms20) | Sallen-Key, 12 dB | resonance clipped inside the loop: screams when pushed | aggressive leads, resonant sweeps |

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `lpf` (`cutoff`), `hpf`, `bpf` | cutoff. On a model it is the resonant peak | Hz | off |
| `lpq`, `hpq`, `bpq` | resonance as a peak height. A model maps it to the same peak | dB for low-pass and high-pass, Q for band-pass | 1 |
| `res` | models, low-pass: resonance. 1 is where self-oscillation starts; above 1 the filter sings a sine at the cutoff | 0 to 1.5 | from `lpq` |
| `rescomp` | ladder, ota and diode: how much of the bass lost to resonance is made up. 0 is the vintage loss | 0 to 1 | 0.5 |
| `drive` | on a model: level into the filter's own loop. 0.3 to 0.5 is warm and thick, 1 is fuzz | 0 to 1 (up to 2) | 0 |
| `fmorph` | svf: 0 low-pass, 0.5 notch, 1 high-pass | 0 to 1 | 0 |
| `lpkey` (`lpkt`, `keytrack`) | synth voices: key tracking around C4. At 1 the cutoff follows the pitch | 0 to 1 | 0.3 |
| `hpkey` (`hpkt`) | the same for `hpf` | 0 to 1 | 0 |
| `lpenv` (`lpe`) | filter envelope depth. Above 0 the envelope opens the cutoff upward by this much; below 0 the cutoff rests that much higher and the envelope pulls it down | octaves, try 1 to 4 | 0 |
| `lpattack` (`lpa`), `lpdecay` (`lpd`), `lpsustain` (`lps`), `lprelease` (`lpr`) | the filter envelope's own ADSR | s, s, 0 to 1, s | with `lpenv` alone: 0.005, 0.14, 0, 0.1 |
| `hpenv`, `bpenv` and their ADSR partners | the same for the other two filters | as above | 0 |

- `hpf` with a model name always runs the state-variable core. A self-oscillating filter (`res` above 1) sings
  for the whole note, release included.
- A model runs oversampled, so it is heavier to render than a plain stage. `drive` above 0.25 doubles that.
- `lpvel` and `lpenvvel` (section 5) also move the cutoff. With the defaults a soft note is darker.

```js
setcpm(128 / 4)
$: note("c2 c2 c3 c2 eb2 c2 g2 c2").s("sawtooth").ftype("diode").lpf(600).lpenv(3).lpd(0.18).res(0.85).drive(0.3)
$: note("<[c3,eb3,g3,bb3]>").s("sawtooth").ftype("ota").lpf(1400).lpq(6).lpkey(0.5).attack(0.3).release(0.8).gain(0.3)
$: note("<c2 f1>").s("sawtooth").ftype("ladder").lpf(ramp(150, 2000, 'exp')).res(0.6).rescomp(0.8).drive(0.4).gain(0.4)
$: note("c4*2").s("pulse").ftype("svf").lpf(1200).fmorph("<0 0.5 1>").velocity("1 0.4").lpvel(1).gain(0.3)
```

## 8. Chorus, phaser, tremolo, auto-pan

These are per note controls, and the same names are keys of `mix()` and `master()`. Order in a voice: `distort`,
tremolo, `compressor`, `pan` with auto-pan, phaser, chorus, `postgain`.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `chorus` | stereo chorus mix: two modulated delays moving in opposite directions. It widens a mono source | 0 to 1 | off |
| `chorusrate` | modulation rate. With a chorus type it overrides the type's rate | Hz | 0.6 |
| `chorusdepth` | modulation depth of the plain chorus | ms | 2 |
| `chorusdelay` | base delay of the plain chorus | ms | 8 |
| `chorustype` | a Juno-60 style chorus instead of the plain one, see the next table | a word | none |
| `phaser` (`ph`) | phaser sweep rate | Hz, try 0.1 to 1 | off |
| `phaserdepth` (`phd`) | wet amount | 0 to 1 | 0.75 |
| `phasercenter` (`phc`) | centre of the sweep | Hz | 1000 |
| `phasersweep` (`phs`) | width of the sweep | Hz | 2000 |
| `tremolo` (`trem`) | tremolo rate | Hz | off |
| `tremolosync` (`tremsync`) | instead of a rate: one tremolo period every this many cycles (0.25 is a quarter note) | cycles | off |
| `tremolodepth` (`tremdepth`) | 0.5 makes the gain swing between 0.5 and 1 | 0 to 1 | 1 |
| `tremoloshape` (`tremshape`) | ramp: rises, then drops. saw: falls. tri, sine, square | a word | ramp |
| `tremoloskew` (`tremskew`) | peak position of tri, duty of square | 0 to 1 | 0.5 |
| `tremolophase` (`tremphase`) | start phase, in periods | 0 to 1 | 0 |
| `autopan` | auto-pan rate (a sine). It adds to `pan` | Hz, try 0.1 to 1 | off |
| `autopandepth` | 1 is a full left to right swing | 0 to 1 | 1 |

| chorus type | rate | delay sweep | stereo |
|---|---|---|---|
| juno1 | 0.513 Hz triangle | 1.66 to 5.35 ms | left and right move in opposite directions |
| juno2 | 0.863 Hz triangle | 1.66 to 5.35 ms | left and right move in opposite directions |
| juno12 | 9.75 Hz sine | 3.3 to 3.7 ms | both channels together: a fast shimmer |

```js
setcpm(84 / 4)
$: note("<[e3,g3,b3] [d3,f#3,a3]>").s("felt_piano").tremolo(5).tremoloshape("sine").tremolodepth(0.4)
  .autopan(0.25).autopandepth(0.6)
$: note("<[c3,e3,g3,b3]>").s("pulse").pwm(0.3).lpf(1800).attack(0.3).release(1).chorus(1).chorustype("juno1").orbit(2)
$: note("e2*4").s("sawtooth").lpf(900).phaser(0.3).phaserdepth(0.6).phasercenter(800).phasersweep(1500).orbit(3)
mix(3, { chorus: 0.5, chorusrate: 0.4, autopan: 0.2, autopandepth: 0.3 })
master({ tremolosync: 0.25, tremolodepth: 0.3, tremoloshape: "sine" })
```

## 9. Source models: struck bars and plucked strings

Two synthesized sources, written as a sound name with a preset after a colon. A note plays like a one-shot: it
rings its natural length unless `clip` or `release` is set, and then the release is the damper. Pitch moves
(`penv`, `vib`, `bend`, `glide`, `drift`) retune the bar or string. No two hits are identical.

| sound | presets | what it is |
|---|---|---|
| `modal` | marimba (default), vibraphone, xylophone, glockenspiel, kalimba, bell | a bank of damped resonators struck by a mallet pulse |
| `pluck` | nylon (default), steel, harp, koto, synth | a plucked string with a small body; synth is a bright noise-burst pluck |

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `velocity` | also the hit: soft is dark, loud is bright | 0 to 1 | 1 |
| `hardness` | mallet or plectrum hardness: attack brightness around the velocity's, 2 octaves either way on `modal`, 1.5 on `pluck` | 0 (soft yarn, a fingertip) to 1 (hard plastic, a pick) | 0.5 |
| `strike` | where the bar or string is struck, as a part of its length. It changes which overtones sound: near the middle is hollow, near the end is bright | `modal` 0 to 1, `pluck` 0.02 to 0.5 | the preset's |
| `ring` | decay-time multiplier: 0.3 is damped, 2 rings longer than the real instrument | above 0 | 1 |
| `stiff` | inharmonicity: stretches the upper modes or partials. 0.1 to 0.3 on `pluck` is a piano-like stretch | 0 and up | 0 |

- A bell rings up to 12 s and a vibraphone up to 14 s: set `ring` or `release` where notes should not pile up.
- Keep the bar presets high in their range. Measured at full velocity, one note's peak rises steeply going
  down: vibraphone is 2 dB over full scale at C4 and 20 dB over at F3, xylophone 12 dB over at G4, marimba 11 dB
  over at C2. Write vibraphone from G4, xylophone from C6, marimba from C3, or play softer and read the peak line.
- Kalimba, bell and every `pluck` preset are even from C2 to C7. Glockenspiel peaks 1 to 6 dB over: lower its `gain`.
- No `pluck` preset has passed a blind test, and a hook on `pluck:nylon` was heard as "the synths part sounds too
  ai". Put no `pluck` model on a hook unless you render a recorded or designed alternative beside it and say why
  you chose (`patches.md` 3.5 is the designed pluck). `modal:marimba` passed as a riff.

```js
setcpm(100 / 4)
$: note("c4 e4 g4 [b4 c5]").s("modal:marimba").velocity("0.9 0.5 0.7 0.4").hardness(0.6)
$: note("<[g4,b4,e5] [a4,c5,e5]>").s("modal:vibraphone").ring(0.6).strike(0.3).gain(0.5)
$: note("c2 ~ g2 ~").s("pluck:nylon").hardness(0.3).ring(0.8)
$: note("~ e5 ~ [g5 b5]").s("pluck:koto").stiff(0.2).strike(0.1).clip(1).release(0.2)
$: note("<c6 ~ ~ ~>").s("modal:bell").ring(0.5).gain(0.3)
```

## 10. Composition helpers

### Voice-led chords: `lead()` and `.lead()`

Both turn chord symbols into voicings with a fixed number of voices. Common tones are held and every other voice
moves to the nearest tone of the next chord. Two forms:

- `lead()` is a plain function: a list of symbols, or one single-quoted string of symbols, gives one voicing per
  chord. Use it for tables and for `line()`.
- `.lead()` is a method on a chord pattern: `chord("<Dm9 G13>").lead({...})`. Every note comes out as a name. With
  `n` in the part, `n` indexes the led voicing, so an arpeggio keeps its shape across the changes.

| option | meaning | default |
|---|---|---|
| voices | number of upper voices, constant | 4 |
| range | lowest and highest note of the upper voices, as 'f3:d5' or a pair | 'f3:d5' |
| rootless | leave the root to the bass. It applies where enough other tones are left for every voice | false |
| top | a target top line: a note, a list with one note per chord (function), or a pattern read at each chord's start (method). A target that is a chord tone is always in the voicing, and the top voice is pulled hard toward it | none |
| bass | a range such as 'e1:e2': adds a bass voice below (the slash bass, else the root), nearest the one before | none |
| start | the voicing before the opening chord, to continue from an earlier section | none |
| format | function form: stack ('[F3,C4,E4,A4]' for a note pattern), notes ('F3 C4 E4 A4' for `line()`), midi (number lists) | stack |

- Symbols it reads: major, m, 7, maj7 (also ^7 and M7), m7, mM7, 6, m6, 69, 9, maj9, m9, 11, m11, 13, m13, 5,
  sus2, sus4 (also sus), 7sus4, dim (also o), dim7, m7b5 (also h), aug (also +), add9, add11, the alterations
  b5 #5 b9 #9 #11 b13, 7alt, and slash chords such as C/E. Explicit tones work too: 'f a c e'.
- `voicing()` drops several of these without an error (maj7, sus2, sus4, dim and others). `.lead()` reads them.
- An unreadable symbol throws in `lead()` and is silent in `.lead()`. `parseChord(symbol)` shows what was read.
- `.lead()` leads in time order from cycle 0, so a chord's voicing depends on the chords before it.
- The search avoids gaps over an octave between upper voices, close intervals below F3 and minor 9ths. With
  fewer voices than chord tones it keeps the 3rd, then the 7th or 6th, then extensions, then root and 5th.

```js
setcpm(88 / 4)
const V = lead('Dm9 G13 Cmaj9 A7b13', { rootless: true, range: 'f3:c5' })
$: note('<' + V.join(' ') + '>').s("felt_piano").gain(0.6)
$: n("0 1 2 3 [2 1] 0").chord("<Dm9 G13 Cmaj9 A7b13>").lead({ rootless: true, range: 'f3:c5' }).s("triangle").gain(0.3)
$: chord("<Dm9 G13 Cmaj9 A7b13>").lead({ range: 'f3:c5', top: "<c5 b4 b4 a4>", bass: 'e1:e2' })
  .s("strings_ensemble").gain(0.4)
```

### Approach notes: `.approach()` and `approachNotes()`

`.approach(kinds, options)` works on a line, usually the bass. A change is a note that starts on the grid with a
different pitch from the note before. The kinds pattern is read at each change; a rest in it leaves that change
alone. The note before is shortened and the approach fills the window before the change.

| kind | notes placed before the target |
|---|---|
| below, above | a half step below, a half step above |
| chromatic | a half step from the side of the note before |
| diatonic (also step) | the scale step from that side (a whole step when no scale is given) |
| dominant (also fifth) | the 5th above the target, in the octave nearest the note before. If that is the note before, a half step from its side |
| enclosure | the scale step above, then a half step below: two notes in the window |
| run | two chromatic steps from the side of the note before |
| push | no extra note: the target itself starts early by the window, and the note before ends there |

| option | meaning | default |
|---|---|---|
| len | length of the approach window, in cycles | 1/8 |
| grid | changes are looked for on this grid, in cycles (1 is bar lines) | 1 |
| scale | scale for diatonic steps and enclosures, such as 'C:major' | whole steps |
| velocity | approach notes play at this factor of the target's velocity | 0.8 |
| same | true: also approach a repeated pitch | false |

- With no kinds the method uses chromatic. Approach notes copy the target's sound and controls.
- A change that already has a note in its window is left alone. To push two parts together, stack them and
  call it on the stack.
- `approachNotes(target, kind, { from, scale })` returns the same notes as MIDI numbers, for hand-written lines:
  target 'c3' with enclosure in 'C:major' gives 50 then 47.

### A part written as events: `line()`

`line(events, { bars, grid })`. Each event is a list: bar (from 1), step, length in steps, notes, velocity.
Notes can tie over bar lines, start early, overlap, and carry their own velocity (default 1).

- grid is the number of steps per bar (default 16). bars is the loop length (default: up to the last event).
- notes is a single-quoted string of names ('f3 a3 c4 e4' is a chord), a MIDI number, or a list.

```js
setcpm(96 / 4)
$: note("<d2 g1 c2 a1>").struct("x ~ ~ x ~ ~ x ~")
  .approach("<below dominant ~ push enclosure ~ run diatonic>", { scale: 'C:major', len: 1/8 }).s("bass_finger")
const V = lead('Dm9 G13 Cmaj9', { rootless: true, format: 'notes' })
$: line([
  [1, 0, 14, V[0], 0.8],
  [1, 14, 18, V[1], 0.7],
  [3, 0, 32, 'e3 g3 b3 d4', 0.75],
], { bars: 4 }).s("felt_piano")
```

### Parts that take turns in one job: `cast()`

`cast(seat, members, plan)`. A seat is one job in the piece (the bass, the tops) that several parts hold in turn.
The second argument names its members and the third, the plan, names who plays each bar. It returns every member
under its own name, heard only in its bars. Write each member as a statement of its own, so each has its own name, lane and stem.

- The seat's name and the plan take single quotes.
- In the plan, a name is one bar. `name*3` holds three bars, `~` is a bar nobody holds, `a+b` is a bar two members
  share, and `|` between phrases is for the eye. The plan loops over its own length.
- A note that starts in a member's bar plays to its end. A note that starts outside is not heard.
- Give each member notes for every bar, so any bar can be handed to any member by changing one word.
- Inside `arrange()` the plan starts where its section starts.
- A name the plan uses that is not a member stops the piece and says which bar.
- The note checks read the seat. Their "who plays" row prints who is heard in each bar, as the plan is written, and says
  which member is never heard. A seat named for its job (bass, lead, tops) gives its members that role, so a
  noise bass is read as the bass and not as a drum.

```js
setcpm(172 / 4)
const bass = cast('bass', {
  call: note("e1@3 ~@2 e1 ~@2 g1@2 ~@2 e1@2 d1@2"),
  growl: note("~@2 e2@2 ~ e2 ~@2 g2@3 ~ e2@2 ~@2"),
  turn: note("<e2 [e2@3 d2]>"),
}, 'call growl call growl | call growl turn turn')
const tops = cast('tops', { hats: s("hh*8"), ride: s("rd*8") }, 'hats*6 ride*2 | hats*6 ~*2')
// part: Bass
$: bass.call.s("sine").clip(0.95).gain(0.5).orbit(2)
// part: Growl
$: bass.growl.s("sine").fmh(1).fmi(1).lfosync(8).lfofm(5).hpf(110).lpf(5000).gain(0.07).orbit(3)
// part: Reese
$: bass.turn.s("supersaw").unison(2).detune(0.3).ftype("ladder").lpf(saw.range(500, 2400).slow(2).cont()).gain(0.5).orbit(3)
// part: Hats
$: tops.hats.bank("RolandTR909").velocity("[.5 .9]*4").hpf(6000).gain(0.4).orbit(1)
// part: Ride
$: tops.ride.bank("RolandTR909").decay(0.16).sustain(0).hpf(5000).gain(0.35).orbit(1)
```

### The sections of a piece, named: `sections()`

`sections(plan, { block, phrase })`. The plan names each section and its length in bars, in order from bar 1:
`sections('intro 16 | drop 32 | break 16 | drop 32 | outro 8')`. It is a label. It changes no note, so a piece
sounds the same with it and without it. Write it once, at the top, under the tempo.

- A name is your own word, and may be several: `'build up 8'`. A name that comes again is counted for you: the
  two drops above are read as "drop 1" and "drop 2".
- A section is read in blocks of 16 bars, counted from its own first bar, and a block in phrases of 4. Another
  genre's unit is the second argument: `{ block: 8, phrase: 2 }`. A block is a whole number of phrases.
- Name every bar that sounds. A piece longer than its plan has bars with no section, and the checks say so.
- It does not arrange anything. What plays in a section is still what the patterns play there (`arrange()`,
  masks, `cast()`): keep the plan and the patterns in step when you move a section.
- The note checks read it. "sections" prints the plan back. "blocks that close" asks whether the last two bars of
  each block differ in their notes from the phrase before, and "blocks that turn" asks the same of the last two
  bars of a block's first half. A change of level or of a filter alone is not read, so a block marked only that
  way fails the row and is still marked: say so in the notes and move on.
- "ways into a block" asks what tells a listener that a block or a section is about to start. It reads four
  things from the notes: a part heard only in the bars before the line (a riser, a reversed note; a pickup when
  it then plays on), a hit on the line alone (a crash), a part that rests before the line (the kick leaves the
  last beat, the hats sit out a bar), and a fill. It names each line nothing leads into. A seat is one voice
  to this row: its members taking turns is the close, not a way in. A section shorter than a phrase (a last
  hit, a button) is not asked. A line with none of the four is a cut. A cut can be right: make it a choice and
  say so in the notes.
- A studio that shows the piece draws the names and the block lines on its ruler, and a note pinned to a moment
  says where it is in these words ("drop 1, block 2, bar 7").

```js
setcpm(172 / 4)
sections('intro 16 | drop 32 | break 16 | drop 32 | outro 8')
```

### A finished sound by name: `instrument()`

`instrument(name, notes, { orbit, space })` plays layers, a bus chain and shared reverbs as one sound: `round-bass`,
`warm-strings`, `glass-keys`, `chord-stab`, `brass-stab`, `wide-pad`, `pluck`, `lead`. `orbit` is a bus of its own and has to be given. `space` scales its
reverb and echo (1 as made, 0 dry). `mix()` on that bus changes any of its settings, before or after. What each is, and how it was
heard: `patches.md` 3.10.

```js
setcpm(120 / 4)
$: instrument('chord-stab', note("~ [c4,e4,g4,b4] ~ [a3,c4,f4,g4]"), { orbit: 5, space: 0.8 })
mix(5, { gain: 0.8 })
```

### Sections in order: `arrange()`

`arrange([bars, pattern], [bars, pattern], ...)` plays each pattern for its number of cycles, one after another,
then loops the whole.

- A section starts at its own cycle 0 where it begins, not at the piece's bar number. A four-bar pattern such as
  `"<1 1 1 [1 0]>"` therefore lines up with the section.
- When the whole arrangement loops, each section continues from the cycle where it stopped.
- A section that should rest takes `silence`.

```js
setcpm(120 / 4)
const drums = s("bd*4, ~ cp, hh*8").bank("RolandTR909")
const riff = note("<c2 c2 eb2 f2>*2").s("sawtooth").lpf(700)
$: arrange([4, riff], [8, stack(drums, riff)], [4, drums.mask("<1 1 1 [1 0]>")])
```

## 11. Dubstep tools: OTT, formant morph, clippers, per-note LFO, FM feedback, resampling

Each control below is measured by a probe in the engine's render tests (`test/dub.render.test.ts`, 43 probes).
Pieces that use none of them sound exactly as before.

### OTT (per note, on a bus, on the master)

Ableton's OTT preset: three bands split at 88.3 Hz and 2.5 kHz, each compressed downward (almost limiting) and
upward (4:1) towards about -13 dBFS rms, so the level holds through a filter sweep and quiet detail comes up. In a
voice it sits after `shape`/`distort`; on a bus after `sat`. Put a modulated bass on its own bus and use the bus OTT.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `ott` | amount (dry/wet of the whole stage). Setting it switches OTT on | 0 to 1, try 0.2 to 0.5 | off |
| `otttime` | multiplies attack and release (preset: 13.5 to 47.8 ms and 132 to 282 ms). 0.2 flattens a 1/4-note wobble | 0.05 to 4 | 1 |
| `ottlow`, `ottmid`, `otthigh` | each band's own amount. 0 leaves the band unprocessed: `ottlow: 0` keeps the sub out | 0 to 1 | 1 |
| `ottup`, `ottdown` | scale the upward / downward compression | 0 to 1 | 1 |
| `ottgain` | output trim | dB | 0 |
| `ottxlow`, `ottxhigh` | crossovers | Hz | 88.3, 2500 |

### Formant morph (per note)

Three band-passes (F1, F2, F3) that move along a vowel sequence. Vowels: `oo` `aw` `ah` `uh` `ae` `eh` `ih` `er`
`ee` (also `u` `o` `a` `e` `i`). It sits after the filters, before `shape`/`distort`: give it a bright source (a saw,
FM at index 3 or more, `drive`), or no vowel shows. Strudel's fixed `vowel` stays as it was.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `formant` | position along the sequence. A ramp, `.cont()` or `lfoformant` moves it inside the note | 0 to 1 | 0 |
| `formantseq` | the vowel sequence: `"aw:ah:ee"` is a yoi, `"oo:ah"` a wow | vowel names joined by `:` | `"oo:aw:ah:eh:ee"` |
| `formantq` | sharpness of the three peaks | 4 to 10 | 8 |
| `formantmix` | dry/wet. A growl's formant layer is about 0.4 | 0 to 1 | 1 |

### Clippers (per note, on a bus, on the master)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `clipper` | soft or hard clipping, 4x oversampled. Setting it switches the clipper on (`clip` is Strudel's legato) | soft, hard | off |
| `clipdb` | gain into the clipper | dB, try 2 to 6 on buses and the master, 6 to 18 on a bass | 0 |
| `clipceil` | the ceiling | dBFS | 0 |
| `clipknee` | soft only: the curve bends from this far under the ceiling | dB | 6 |

- Density comes from clipping layers (drum bus, bass bus) and then the master, with at most 2 to 3 dB of limiting
  after it: `master({ clipper: "soft", clipdb: 4, maxgr: 2 })`. Measured on a kick and saw loop: +6 dB into the
  soft clipper raised -14.6 to -9.9 LUFS with the peak held at 0 dBTP.
- On a bus, set `clipceil` where the bus's own peaks are (read them from a `--stems orbits` render: a drum bus
  peaking at -9 dBFS wants about -9.5). A soft clipper leaves everything further than `clipknee` under its ceiling
  as it is, so with the default ceiling of 0 dBFS a bus that peaks under -6 dBFS is not clipped at all and `clipdb`
  is only gain. A render says so: `advice: mix(1) clipper: no clipceil`. The master is where a mix arrives near
  full scale, so its default ceiling works there.
- The engine starts the voices that feed a clipper 4 ms early, so a clipped bus stays on time.

### Per-note LFO (per note)

One tempo-synced LFO per note, restarted at each note. It runs from 0 to 1 (sine, tri and ramp start at 0, so a
filter wobble starts closed) and drives any of the targets at once, each with its own depth.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `lfosync` | period as a note value: 4 quarter, 8 eighth, `"8t"` triplet eighth, `"8d"` dotted eighth, 16, `"16t"`, 1 a bar, 0.5 two bars. A pattern changes it per note: `"8 8t 16 4"` | note value | 8 |
| `lfohz` | a free rate instead | Hz | none |
| `lfoshape` | sine, tri, ramp (rises), saw (falls), square (high first), sh (sample and hold) | a word | sine |
| `lfodelay`, `lfofade` | no modulation for the delay, then the depth fades in | note values, try 16 or 8 | 0 |
| `lfophase` | start phase | 0 to 1 | 0 |
| `lforetrig` | 0: the LFO runs on the bar grid instead of restarting at each note | 0 or 1 | 1 |
| `lfolpf` | depth on the low-pass cutoff, added to its value, ramp or envelope | octaves, try 3 to 5 | none |
| `lfobpf` | depth on the band-pass centre | octaves | none |
| `lfofm` | depth on the FM index | index units, try 2 to 6 | none |
| `lfofb` | depth on the FM feedback (FM worklet) | 0 to 1 | none |
| `lfoformant` | depth on the formant position | 0 to 1 | none |
| `lfogain` | gain depth: at the LFO's 0 the gain is 1 minus this | 0 to 1 | none |
| `lfopitch` | depth on the pitch | semitones | none |

Rates at 140 BPM: bar 0.583 Hz, 1/2 1.167, 1/4 2.333, 1/8 4.667, 1/8T 7.0, 1/16 9.333, 1/16T 14.0 (at 150: x 1.071).
At 1/32 and faster it stops sounding like a wobble.

### FM index and feedback (per note)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `fmi` | FM index, now also a ramp, `.cont()` or `lfofm`: the wobble parameter of an FM growl | 0.5 (near sine) to 8 (buzzy) | 0 |
| `fmfb` | the modulator's feedback (towards a saw). On a `sine` voice it switches to the FM worklet | 0 to 1, try 0.1 to 0.3 | off |
| `fmos` | FM worklet oversampling. On a `sine` voice it switches to the worklet (same sound as the native FM, far less aliasing at high notes or high index) | 1, 2, 4, 8 | 4 with `fmfb` |

Ratios (`fmh`): 1 saw-like (default growl), 2 square-like (riddim), 3 or 4 metallic (tops), 1.498 grainy (never on
the sub-carrying layer). Bass notes are clean on the native FM; use `fmos` for high notes.

### Resampling: `bounce()` and `slice()`

`bounce(name, pattern, { bars, at, root, tail, fx })` renders `bars` cycles of a pattern (from cycle `at`, default
0) before the piece, then `fx` (any master keys: `ott`, `clipper`, `sat`, EQ) on the result. `s(name)` then plays
it like a sample, at its rendered level.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `bars` (option) | how much of the pattern is rendered | cycles | 1 |
| `root` (option) | the note that plays the bounce at its own speed; `note()` re-pitches relative to it | a note name | c3 |
| `tail` (option) | extra seconds so the last notes ring | s | 0 |
| `.slice(n, indices)` | cuts the sound into n equal slices and plays slice i at each event of the index pattern | n: 8 or 16; indices 0 to n-1, `~` rests | none |
| `speed` | varispeed, tape style (pitch, length and formants move together): 0.5 is an octave down | ratio, 0.25 to 4 | 1 |
| `slicefade` | fade at both ends of every slice of a bounce (other samples only when set) | s, 0.002 to 0.005 | 0.003 |

- A bounce may play an earlier bounce, so a sound can be bounced, chopped, re-processed and bounced again.
- A bounce renders its own pattern, not the piece's mix. To stretch it without changing its pitch, use `stretch`
  (section 12).
- A render held to a sound set holds what a bounce plays too: `--set cc0` refuses a piece whose heard bounce plays a
  credited sound, even a bounce of a bounce. A bounce the piece never plays is not held to the set.

```js
setcpm(140 / 4)
// a wobble: the LFO rate changes note by note, fading in over a 16th
$: note("g1 ~ g1 g1 ~ g1 bb1 ~").s("sawtooth").legato(1).lpf(160).ftype("ladder").res(0.3).drive(0.3)
  .lfosync("8 8t 16 8 4 8t 16 8").lfolpf(4.5).lfofade(16).hpf(120).orbit(3)
mix(3, { ott: 0.3, ottlow: 0 })
// an FM growl: feedback, one LFO on the index and a formant morph aw -> ah -> ee, clipped; OTT on its bus
$: note("~ ~ g2 ~ ~ g2 ~ ~").s("sine").fmh(1).fmi(1).fmfb(0.2).lfosync(4).lfofm(5)
  .lfoformant(1).formantseq("aw:ah:ee").formantmix(0.6).clipper("hard").clipdb(6).hpf(150).orbit(4)
mix(4, { ott: 0.4, ottlow: 0 })
// the sub ducked by kick and snare: 30 dB on the sub (bus 2), 3 dB on the wobble (bus 3), own releases
$: note("<g1 g1 eb1 f1>").s("sine").sustain(1).orbit(2)
$: s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR909").orbit(1).duck("2:3").duckdb("30:3").duckattack("0.1:0.12")
$: s("~ ~ ~ ~ ~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~").bank("RolandTR909").orbit(1).duck("2:3").duckdb("30:3").duckattack("0.06:0.07")
// a riddim chop: one bar of FM bass bounced through OTT and a clipper, sliced at 1/8 and re-pitched
bounce("chop", note("g1*4").s("sine").fmi(3).fmh(2).lfosync(8).lfofm(4).sustain(1), { bars: 1, root: "g1", fx: { ott: 0.6, clipper: "soft", clipdb: 6 } })
$: s("chop").slice(8, "0 0 3 ~ 5 2 7 ~").speed("1 1 0.5 1 0.75 1 2 1").hpf(150).orbit(4)
// the master clip chain: clip the drum bus, clip the master, then at most 2 dB of limiting
mix(1, { clipper: "soft", clipdb: 3 })
master({ clipper: "soft", clipdb: 4, clipceil: -0.3, maxgr: 2, ceiling: -1 })
```

## 12. Dubstep tools, round 2: voice, comb / flanger / phaser, mid/side, transients, wavetable, waveshapers, auto sub

Measured by the probes of `test/dub-round2.render.test.ts` (51). Pieces that use none of
these sound exactly as before.

### Voice source: `s("voice")` (per note)

A sung/spoken source (glottal pulses, breath, jitter, natural vibrato) for vocal chops, calls and tags that are not
flat. It says "ah" by default; `syllable` shapes the vowel over the note (the formant controls of section 11 also work).

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `syllable` (`syl`) | the vowel over the note: `ah ee oo eh ih uh aw ae er`, diphthongs `oh ay eye ow oy`, glides `yeah ya yo you wo wa we whoa`. Works on any bright source | a word | `ah` (voice) |
| `voq` | open quotient: low = pressed, bright; high = soft, breathy. Ramp or `lfooq` | 0.3 to 0.9 | 0.6 |
| `vtilt` | darkness of the source (spectral tilt). Ramp or `lfotilt` | 0 to 1 | 0.3 |
| `vbreath` | breath noise. Ramp or `lfobreath` | 0 to 1, try 0.1 to 0.4 | 0.12 |
| `vvib`, `vvibrate` | vibrato depth and rate (wanders a little, like a singer) | cents 0 to 80; Hz 4.5 to 6.5 | 30, 5.5 |
| `vvibdelay`, `vvibrise` | vibrato starts after this, then fades in over that | s | 0.25, 0.3 |
| `vscoop`, `vscooptime` | starts this far below the note and slides up | semitones 0 to 3; s | 0.3, 0.05 |
| `vfall`, `vfalltime` | falls off at the end of the note | semitones 0 to 12; s | 0, 0.15 |
| `vjitter`, `vshimmer` | period-to-period roughness of pitch / level | 0 to 1 | 0.3, 0.3 |
| `vcons` | a consonant first: `p b t d k g s sh f ch h` | a letter | none |
| `vconsdb`, `vconslen`, `vvot` | consonant level, its length, and when the voice starts after it | dB; s; s | 0, per letter |

`bend`, `glide`, `penv`, `lfopitch` and filters work as on any oscillator. A dry, clear call: `vbreath(0.1)`, a little
room, OTT 0.2-0.4 on its bus.

### Comb, flanger, multi-stage phaser (per note, on a bus)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `comb` | tuned comb filter, mix. Setting it switches it on | 0 to 1 | off |
| `combnote`, `combhz` | its tuning (per note: the note itself; on a bus C3) | a note, or Hz | note / C3 |
| `combfb` | feedback (ring); negative = hollow, an octave down | -0.95 to 0.95, try 0.8 to 0.93 | 0.7 |
| `combdetune`, `combdamp` | a detuned pair of combs; darker ring | cents 5 to 30; 0 to 1 | 0, 0 |
| `flanger` | flanger mix. Setting it switches it on | 0 to 1 | off |
| `flangerrate`, `flangersync` | LFO speed, free or tempo-synced (`4`, `"8t"`, `1` = a bar) | Hz; note value | 0.25 Hz |
| `flangerdepth`, `flangerdelay`, `flangerfb` | sweep depth, centre delay, feedback ("jet") | 0 to 1; ms 0.5 to 5; -0.95 to 0.95 | 0.9, 2, 0.5 |
| `flangerphase`, `flangerspread` | start phase; right channel ahead (stereo) | 0 to 1 | 0, 0 |
| `phaserstages` | switches `phaser` to the multi-stage phaser: this many allpass stages (half as many notches) | 4 to 12 | 8 |
| `phaserfb` | multi-stage phaser feedback (resonance) | -0.95 to 0.95, try 0.6 to 0.8 | 0 |

The multi-stage phaser takes `phaser` (rate Hz), `phaserdepth` (mix), `phasercenter` and `phasersweep` (the notch
sweeps between centre - sweep/2 and centre + sweep/2). Without `phaserstages`/`phaserfb`, `phaser` is unchanged.

### Mid/side, transients (per note, on a bus, on the master)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `monobelow` | removes the side signal below this: mono bass | Hz, try 120 to 180 | off |
| `widthabove` | `width` applies only above this | Hz, try 250 to 350 | off |
| `width` | width for `widthabove` (on a bus alone: the whole-band width, as before) | 0 to 2 | 1 |
| `tattack` | transient shaper: more (+) or less (-) attack (per note and on a bus) | dB, try +3 to +6 on drums | 0 |
| `tsustain` | transient shaper: longer (+) or tighter (-) tails | dB | 0 |

Both mid/side controls keep mono signals exactly mono and at their level. `mix(3, { monobelow: 150, widthabove: 300,
width: 1.6 })` is the research's bass-bus recipe.

### Drum bus (on a bus, on the master)

One effect for a group of drums, on `mix()` and `master()`. Any of the stages (all but `drumtype`, `drumboomhz`,
`drumboomdecay` and `drummix`) switches it on. It runs in the order of the table.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `drumcomp` | a fast compressor laid beside the drums: brings up what is between the hits | 0 to 1, try 0.3 to 0.6 | off |
| `drumbus` | drive. A hit that peaks at half scale keeps its peak; what is under it comes up, what is over it is held | 0 to 1, try 0.1 to 0.4 | 0 |
| `drumtype` | the drive's curve: "soft", "medium" (a limiter) or "hard" (a clip) | | soft |
| `drumcrunch` | grit above 500 Hz; the low end stays clean | 0 to 1, try 0.1 to 0.5 | off |
| `drumdamp` | low-pass after the drive and the crunch, against fizz | Hz, try 8000 to 14000 | off |
| `drumpunch` | more (+) or less (-) of each onset, above 100 Hz | dB, try 2 to 6 | 0 |
| `drumbody` | more (+) or less (-) of what follows the onset, above 100 Hz. Below 0 tightens a roomy kit | dB, try -6 to 6 | 0 |
| `drumboom` | a low ring after each hit | 0 to 1, try 0.2 to 0.5 | off |
| `drumboomhz` | its pitch: tune it to the key | Hz, 20 to 200 | 50 |
| `drumboomdecay` | seconds it takes to die away | 0.05 to 4 | 0.4 |
| `drummix` | the effect against the dry drums, in phase with them | 0 to 1 | 1 |

`drumtype`, `drumboomhz` and `drumboomdecay` are fixed for the piece; the others can be patterns. The drive adds
level, so set the bus `gain` after it and compare at equal loudness. The kick and the snare can each have a bus of
their own: a boom tuned for the kick is mud on a snare. Like OTT, the drive answers to everything on its bus, so in
per-part stems a bus shared by several parts does not add up to the mix exactly. It plays on the grid.
`sat` on a bus plays 4 ms late, so drums moved from `sat` to a drum bus land that much earlier.

```js
setcpm(174 / 4)
$: s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR909").orbit(1)
$: s("~ ~ ~ ~ sd ~ ~ ~ ~ ~ ~ ~ sd ~ ~ ~").bank("RolandTR909").orbit(2)
mix(1, { drumbus: 0.2, drumpunch: 4, drumboom: 0.3, drumboomhz: 52 })
mix(2, { drumbus: 0.2, drumpunch: 4, drumbody: 4, drumcrunch: 0.15, drumdamp: 12000 })
```

### Wavetable oscillator: `s("wt")` (per note)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `wtsrc` | the table: `fm` (FM spectra at rising index: a growl table), `saw2sq` (saw -> square -> vowel-shaped saw), `basic` (sine -> tri -> saw -> square) | a word | `fm` |
| `wtframes` | frames from code: a list of harmonic-amplitude lists, `[[1], [1, 0.5, 0.33]]`. One frame, `[[1, 0.5, 0.33]]`, is a wave that stands still | list | none |
| `wtwaves` | frames from code as single cycles (lists of samples) | list | none |
| `wtpos` | position in the table. A ramp moves it | 0 to 1 | 0 |
| `lfowt` | per-note LFO depth on the position (`lfosync`, `lfoshape` of section 11) | 0 to 1 | none |
| `wtenv`, `wtattack`, `wtdecay`, `wtsustain`, `wtrelease` | envelope on the position | depth 0 to 1; s | 0; 0.001, 0.25, 0, 0.1 |
| `wtn`, `wtratio`, `wtindex` | frames in a built-in table; `fm` ratio and top index | 2 to 256; integer; 2 to 12 | 32, 1, 6 |

Band-limited at every pitch; every frame at the same rms, so the position changes the tone, not the level.

### Waveshapers (per note, on a bus)

`shape` and `distort` (symmetric soft curves), `crush` (bits) and `coarse` (sample-rate reduction) are unchanged.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `wshape` | `tanh`, `hard`, `fold` (foldback), `sinefold`, `diode` (asymmetric: even harmonics), `asym` (biased tanh) | a word | off |
| `wsdrive` | drive into the curve. A ramp moves it | dB, try 6 to 24 | 12 |
| `wsmix` | parallel dry/wet (time-aligned) | 0 to 1 | 1 |
| `wsbias`, `wsout` | `asym` bias; output trim | 0 to 1; dB | 0.4, 0 |

### Auto sub (per note)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `autosub` | adds a clean mono sine sub under each note (lowest note of a chord), gated by the notes | gain, try 0.4 to 0.6 | off |
| `autosuboct` | octaves from the note | -1 or 0 | 0 |
| `autosuborbit` | the sub's own bus, so it can duck harder than the growl | orbit | the part's |
| `autosublpf`, `autosubrel` | its low-pass and release | Hz; s | 120, 0.03 |

### Time-stretch (samples and bounces)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `stretch` | plays a sample or `bounce()` this many times longer without changing its pitch (`speed` still varispeeds on top) | 0.25 to 8 | 1 |
| `formantshift` (`fshift`) | moves a sample's pitch by this many semitones and keeps its formants and its length (pitch-synchronous overlap-add), so a raised vocal does not turn into a chipmunk. `note` and `speed` still varispeed on top. Clean up to about 5 semitones either way; breaths and consonants pass unchanged | semitones, -12 to 12 | 0 |

```js
setcpm(150 / 4)
$: note("~ ~ g4 ~ ~ ~ bb4 ~ ~ ~ ~ ~ f4 ~ ~ ~").s("voice").syllable("<yeah wo oh>").vscoop(1).vfall("0 0 2").vbreath(0.2).legato(1.5).room(0.3).orbit(6)
mix(6, { ott: 0.3, monobelow: 200 })
$: note("g2 ~ g2 bb2 ~ g2 ~ f2").s("wt").wtsrc("fm").wtindex(8).lfosync("8 8t 16 4").lfowt(1).wshape("fold").wsdrive(9).wsmix(0.6)
  .hpf(150).autosub(0.5).autosuboct(-1).autosuborbit(2).orbit(3)
mix(3, { ott: 0.4, ottlow: 0, monobelow: 150, widthabove: 300, width: 1.6, phaserstages: 8, phaserfb: 0.6, phaser: 0.3, phaserdepth: 0.4 })
$: s("white").gain(0.2).comb(0.8).combnote("<g2 eb2>").combfb(0.93).combdetune(12).lpf(ramp(400, 9000, 'exp')).orbit(5)
$: s("bd ~ ~ ~ sd ~ ~ ~").bank("RolandTR909").orbit(1).duck(2).duckdb(30)
mix(1, { tattack: 4, tsustain: -2, clipper: "soft", clipdb: 3 })
```

## 13. Renders that repeat

The engine renders a piece the same every time, to the bit, from one render to the next and from one browser launch
to the next. Pieces need nothing for this. Chrome on its own sums three or more signals into one input in an order
that changes from page to page, and disconnects quiet nodes at random moments; the engine keeps every sum to two
terms and no input ever runs empty, so neither can happen, and its worklets keep time from a clock of their own.

- `vos-music render piece.js 48 out.wav --determinism` renders twice, each in its own browser launch, and refuses
  (exit 3, nothing written) if the two differ by more than -120 dBFS anywhere. Use it before releasing a track.
- A render costs about 30 % more time than it did without this.
- `VOICE_FLAT_SUM=1` in the environment renders the old way, to reproduce a difference.

## 14. Funk tools: pitch moves, wah, rotary speaker, vocoder, groove

Each is off until a part sets it; a piece that sets none renders as it did before, bit for bit. The neutral values
(`scoop(0)`, `autowah(0)`, `wahmix(0)`, `rotary(0)`, `vocmix(0)`, `groove("0")`, `grooveamt(0)`) render as if the
control were not there.

### Scoop, fall and doit (per note)

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `scoop` | the note starts this far under its pitch and bends up into it; its level starts at 0.75 and rises with it. A horn or a singer's attack | semitones, try 1 to 3 | 0 |
| `scooptime` | how long the scoop takes (a quadratic ease-out) | s, try 0.04 to 0.12 | 0.07 |
| `fall` | at the note's written end the pitch drops this far, faster and faster, while the level fades out. On a one-shot sample (a staccato note) the fall starts early enough to finish inside the file. The note ends with its fall | semitones, try 3 to 12 | 0 |
| `falltime` | how long the fall takes | s, try 0.15 to 0.5 | 0.3 |
| `doit` | the same upwards: a rise off the end of the note | semitones, try 2 to 7 | 0 |
| `doittime` | how long the doit takes | s | 0.2 |

They work on samples (varispeed) and on synth voices, and add to `bend`, `penv` and `vib`. A fall wants room
after the note: write the note shorter than its slot, or leave a rest after it.

### Envelope filter and wah pedal (per note, on a bus)

A resonant band-pass (or low-pass) whose centre sits between `wahlo` and `wahhi`. `wah` is the pedal position;
`autowah` makes the centre follow the part's level (an envelope filter: each pick or stab opens it, the decay closes
it). Both together: the follower moves from where the pedal stands. On a bus the follower hears the whole bus.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `autowah` | envelope-filter depth: how far a loud attack moves the centre, as a share of the sweep. Negative closes it instead | -2 to 2, try 0.6 to 1.2 | off |
| `wah` | pedal position: 0 heel (`wahlo`), 1 toe (`wahhi`). A pattern (`"0 1 0.5 1"`) or a ramp rocks it | 0 to 1 | 0 |
| `wahq` | resonance | Q, try 3 to 8 | 5 (`lp`: 2.5) |
| `wahlo`, `wahhi` | the sweep's range | Hz | 350, 2200 |
| `wahattack`, `wahrelease` | the follower's times | s | 0.004, 0.12 |
| `wahsens` | gain into the follower: more opens it further on quiet parts | dB | 0 |
| `wahtype` | `bp` a wah (band-pass, the peak about as loud as the dry part), `lp` a resonant low-pass (the synth-bass envelope filter) | a word | bp |
| `wahmix` | dry / filtered | 0 to 1 | 1 |

### Rotary speaker (per note, on a bus)

A treble horn and a bass drum turning behind a crossover at 800 Hz, each with its Doppler shift and level swing,
heard from two mics (stereo out). The rotors speed up and slow down with their own inertia: the horn in about
0.3 s, the drum in about 1.6 s, so a speed change is heard as a ramp. Put it on the organ's bus, so the speed change
carries across notes; on a note each note runs its own speaker (the rotors still turn together).

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `rotary` | the speaker's mix: 0 dry, 1 only the speaker | 0 to 1 | off |
| `rotaryspeed` | rotor speed: 0 or `slow` (chorale: horn about 0.8 Hz), 1 or `fast` (tremolo: about 6.6 Hz), in between. A pattern switches it (`"<0 0 1 0>"`) | 0 to 1 | 0 |
| `rotaryramp` | multiplies the rotors' speed-up and slow-down times | above 0, try 0.5 to 2 | 1 |

### Vocoder (per note, on a bus)

A 20-band channel vocoder: the part is the carrier (a chord on a bright synth or an organ works best), the modulator
gives its spectrum over time. On a note the modulator is a sample, played from the note's onset: `vocoder("vox_funk:3")`
or `vocoder("vox_cc0_m:10")` (name and `n`). On a bus it is another bus's sum: `mix(2, { vocoder: 3 })` vocodes
bus 2 by bus 3; set `mix(3, { gain: 0 })` to hear the modulator only through the vocoder.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `vocoder` | the modulator: a sample as `"name:n"` (per note) or a bus number (on a bus) | name or number | off |
| `vocbands` | how many bands, from 110 to 7600 Hz. Fewer is more robotic | 8 to 32 | 20 |
| `vocmix` | dry carrier / vocoded | 0 to 1 | 1 |
| `vocsib` | the modulator's own sibilance (above 5.5 kHz) added straight through, so consonants read | 0 to 1 | 0.25 |

- A sample the sound set does not hold is left out with its note, as any sample would be; its licence and credit
  go into the provenance like a played sample.

### Groove templates (per part)

A groove moves each note by the step it lands on (16 steps a cycle: the 16ths of a bar) and can scale its velocity.
It acts on the part's events, so the sends, the sidechain and every effect follow the moved notes.

| name | what it does | unit and useful range | default |
|---|---|---|---|
| `groove` | the timing table. `"mpc16:S"`: MPC-style 16th swing, every second 16th sits at S % of its eighth (`"mpc16"` alone is 58). `"mpc8:S"`: eighth swing (62 alone). Or a list of offsets per step as a share of a step, + late: `groove([0, 0.12, 0, 0.08])` or `"0:0.12:0:0.08"`; it repeats | S 50 to 75 | none |
| `groovevel` | velocity factors per step, repeating: `groovevel([1, 0.6, 0.85, 0.6])` | factors, try 0.5 to 1 | none |
| `grooveamt` | how much of the timing table to apply | 0 to 1.5 | 1 |
| `groovesteps` | steps per cycle: 16 for 16ths, 8 for eighths, 12 or 24 for triplets | steps | 16 |
| `groovehuman` | a further timing scatter per note, normally distributed, the same every render | ms SD, try 3 to 8 | 0 |

- Put one groove on every part that should sit in the pocket together (drums, bass, guitar); leave pads and the
  long notes of a hook off it. Swing 54 to 58 is a light push, 62 to 66 a hip-hop shuffle.
- `groove` moves notes, not the grid: a note written on an off-16th that the template moves late stays late against
  a part without the groove.

```js
setcpm(96 / 4)
$: s("kit_kick ~ ~ kit_kick ~ ~ kit_kick ~ ~ ~ kit_kick ~ ~ ~ ~ ~").velocity(0.9).groove("mpc16:60").orbit(1)
$: s("~ ~ ~ ~ snare_vd ~ ~ snare_vd ~ snare_vd ~ ~ snare_vd ~ ~ snare_vd").velocity("~ ~ ~ ~ 1 ~ ~ 0.15 ~ 0.2 ~ ~ 1 ~ ~ 0.18")
  .groove("mpc16:60").groovehuman(4).orbit(1)
$: s("hat_vd*16").velocity("[0.8 0.35 0.6 0.35]*4").groove("mpc16:60").groovevel([1, 0.8]).cut(1).gain(0.6).orbit(1)
$: note("a1 ~ [~ a1] ~ c2 ~ [~ a1] g1").s("bass_finger").vlayers(2).velocity("0.9 ~ 0.6 ~ 0.8 ~ 0.6 0.7").groove("mpc16:60").orbit(2)
$: s("guitar_scratch*16").n("0 1 2 3 4 5 6 7 0 1 2 3 4 5 6 7").velocity("[1 0.5 0.7 0.5]*4").autowah(1).wahq(6).groove("mpc16:60").gain(0.5).orbit(3)
$: note("<[a3,c4,e4,g4] [d4,f4,a4,c5]>").s("organ_drawbar").clip(1).gain(0.35).orbit(4)
mix(4, { rotary: 1, rotaryspeed: "<0 0 0 1>" })
$: note("~ ~ ~ ~ e5 ~ ~ ~ ~ ~ ~ ~ g5 ~ e5 ~").s("sax_alto").vlayers(1).velocity(0.9).scoop(2).fall("0 0 0 0 0 0 0 0 0 0 0 0 0 0 7 0").gain(0.6).orbit(5)
$: note("<[a3,c4,e4] ~>").struct("x ~ ~ ~").s("sawtooth").vocoder("vox_funk:3").gain(0.3).orbit(6)
```
