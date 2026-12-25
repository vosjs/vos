# Designed synth patches

A synth part in a piece is a patch: oscillators, a filter with its envelope, movement inside the note, and width.
This page gives the rules the blind tests support, the patches that sat in pieces a blind listener passed, one patch
that is not recommended, and the patches no listener has heard. Sampled sounds and their licences are on
[sounds.md](sounds.md); every control is on [engine-controls.md](engine-controls.md).

When there is a recording of the sound you want, start from it: `npx vos-music match <recording> patch.js --notes
"c3 eb3 g3"` searches for the nearest patch and says how near it is. It suits pads, stabs, keys and plucks, alone and
dry. Pass the same sound on other notes with `--check`, and keep the patch only if a person has listened to
`--compare`: the distance is a measurement, and no listener has judged these patches.

## 1. What the blind tests found

- A part made of one oscillator through one filter was heard as AI-made ("too simple, too cheap"; a static,
  bright, narrow chord layer was "cheap ... especially the harmony part", "like church organ").
- Redesigned patches gained one point with the listener on four of four pieces. The notes, drums and samples stayed
  as they were and the synths alone changed.
- The engine's analog defaults alone gained nothing. A render already gives every synth voice its own small errors
  in tuning, cutoff, envelope time and level, a slow drift and a free-running phase. Those are worth keeping, and
  they do not replace the design.
- Synth-led pieces passed once the patches were designed **and** the structure was a human one: two tech house
  pieces (passed; rated 5) and a trailer pulse (taken for the human track).
- A chord part on the sampled FM electric piano (`epiano_fm`) was the sound a listener named as one "AI uses a
  lot". Heard blind among twelve key sounds on one phrase, at one loudness, it was the only one called cheap;
  with tremolo, chorus and saturation added it was "fine". The designed keys in 3.9, `felt_piano`, a soft
  `grand_pedal` and `vibraphone` were all kept. Heard blind in a drum and bass piece with only the chord sound
  changed, the listener picked out the `epiano_fm` version and heard the other four as alike.
- Eight layered instruments were heard blind, each beside this page's patch for the job, on one phrase at one loudness, alone
  and then with drums. Six were picked over the patch and can be played by name (3.10). Two were not: for a
  sustained drum and bass line the sine sub and ladder saw of 3.2 (its `lpf` at 600) was picked over a detuned pair of saws with a moving
  filter, a phaser and drive, and the bed of 3.1 was picked over the same bed with strings and piano layered in. More layers
  helped a bass line, a stab, a pluck, a lead, keys and strings, and did not help a bed or a sub.
- A whole piece was then heard blind both ways: one minute of nu-disco with the same notes, drums and loudness, its bass, strings,
  keys, pluck and lead on this page's patches in one version and on the named instruments in the other. The named
  instruments were picked in the groove, in the quiet middle, with everything in, and as the piece to keep.
- Five more were heard the same way. Recorded trumpets, trombones and a baritone sax with a quiet saw were picked over the synth brass
  of 3.7, and are `brass-stab`. The acid patch of 5.1 was picked over one with more resonance and drive, a sine sub, an echo and a
  cutoff that climbs. The bass of 3.2 was picked a second time, now over itself with a gliding cutoff and tube warmth. An organ
  with a click, warmth and a changing rotary was heard as alike with `organ_drawbar` through a slow `rotary`. The bed of 3.1 against itself
  with a slower attack, more width and a long hall was left undecided: the wide one "like play in a large building", the plain one "more firm". So both went into one house track, the
  same but for its eight-bar breakdown: the wide one was picked there, for the return of the drums, and as the track to keep. It is `wide-pad`.
- In these tests every addition to a held drum and bass line or an acid line lost to the plain patch. The bouncing line of `round-bass` is the one
  bass that gained from layers.
- Patches do not rescue a weak composition. A chill house piece whose hook and pad were moved to recorded guitar
  and strings was still "clearly AI ... terrible"; a synth-funk piece kept its good patches through an over-filled
  rewrite and fell to 2.

## 2. Rules of patch design

1. **Two or three oscillators per voice, at small and unequal detune.** Two equal saws 5 to 9 cents either side
   of the note beat at 3 to 5 Hz, which is the dated sound ("a little sharp, like retro electronic music"). Use one
   main oscillator and quieter ones a few cents off, with different offsets on each side (for example -3 and +8).
2. **Mix families.** A saw with a narrow pulse, or a triangle or sine an octave up, reads as an instrument. The
   same wave three times reads as a preset.
3. **A modelled filter that follows the keyboard and the velocity.** Pick `ftype` for the part, set `lpkey` so high
   notes open, and `lpenvvel` so hard notes are brighter. A fixed cutoff over a moving line is the cheap sound.
4. **Movement inside the note.** A filter envelope on short notes; on long notes a slow change of cutoff, pulse
   width or drift. A static stack of partials is an organ.
5. **No constant vibrato on a pad**: it reads as out of tune. A lead gets vibrato that starts late (`vibdelay`)
   and grows (`vibrise`).
6. **Basses: mono, phase reset, legato.** `oscphase(0)` makes every attack the same, `mono` stops notes piling
   up, and notes that touch slide over `glide`.
7. **Chorus modelled on a specific unit** (`chorustype`) on pads and soft leads. None on basses.
8. **Drive sparingly.** A driven filter adds 3 to 5 dB to a part. Level the part again after changing `drive`
   or `res`.
9. **Width from copies, not from a bigger room.** The main voice near the middle, a copy about 11 ms later and 5
   cents off on the other side, a short room behind.
10. **Keep the top closed.** A steep low-pass on sustained parts; let short events (hats, picks, stabs) carry the
    brightness. No noise layer under a pad.
11. **Levels.** The chord layer sits 2 to 3 dB under the drums ("a pad as loud as the drums takes too much
    space"), the hook 3 to 6 dB over the chord layer.
12. **In a chord part, voice it.** Rootless and wide (about 20 semitones) over the bass's roots, the top note 3 to 6
    dB above the rest, each chord held across its bars rather than struck again every bar.

## 3. The patches that passed

Each block is a whole piece that plays a few bars of one patch. Render it alone, then move the helper into your
piece. "Start with" names the values to change before any other.

### 3.1 The house bed: jpsaw through the OTA filter, Juno chorus I

The default pad for house, tech house, tropical house and chill electronic pieces. It was the bed of a tropical
house piece picked over a human track, of a tech house piece that passed, of a tech house piece rated 5, and of a
tropical piece that gained a point when its synths were redesigned. In those pieces it **is** the bed: on through
most of the piece, about 10 dB under the hook, its filter moving every section, each chord held across its bars
(never struck again each bar), rootless and wide (19 to 21 semitones) over the bass's roots. An earlier version of
this page called it "used sparingly, not a bed under everything"; producers then took the chillwave pad of section 4
instead, and both pieces failed.

```js
setcpm(124 / 4)
// rootless, wide voicings held 2 + 4 + 2 bars over the bass's roots
const PAD = { Bbm: 'f3 db4 ab4 c5', Ab: 'eb3 c4 f4 bb4', Ebm: 'gb3 db4 f4 bb4' }
const padLoop = line([[1, 0, 32, PAD.Bbm, 0.9], [3, 0, 64, PAD.Ab, 0.88], [7, 0, 32, PAD.Ebm, 0.9]], { bars: 8 })
$: padLoop.s('jpsaw').detune(0.22).ssmix(0.35).spread(1)
  .attack(0.5).decay(1.8).sustain(0.7).release(1.2)
  .ftype('ota').lpf(sine.rangex(800, 1300).slow(8).cont()).res(0.1).lpkey(0.4).hpf(240)
  .chorus(0.6).chorustype('juno1')
  .room(0.25).roomtype('hall').roomsize(1.4).roompre(0.025).roomhp(400).gain(0.28).orbit(3)
$: s("bd*4").bank("RolandTR909").gain(0.7).orbit(1)
$: note("c6*4").s("sine").attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)   // silent sidechain key
mix(3, { comp: -22, ratio: 1.4, sidechain: 9, compattack: 0.003, comprelease: 0.15, knee: 4, peak: 850, peakdb: -3, peakq: 0.8 })
mix(9, { gain: 0 })
```

Start with: the `lpf` range per section (closed at a move, opening across it: `saw.rangex(480, 1500)` over the 8
bars of a move), `detune` (0.2 to 0.3; past 0.45 the pitch blurs), the level against the hook. Values that also
passed: `detune` 0.25 to 0.28, `ssmix` 0.35 to 0.4, a cutoff moving 900 to 2200 Hz over 16 bars.

### 3.2 Sine sub and ladder saw bass, ducked by a silent key

House, tech house and tropical. The sub plays throughout; the ladder layer can be held back and arrive as the move:
in a tech house piece rated 5 the sub played alone and quiet for 8 bars and the whole bass arrived at bar 9, which
took the 4-bar block range from 2.6 to 7.1 dB.

```js
setcpm(124 / 4)
const ms = (x) => x * 124 / 240000                       // milliseconds to cycles
const SW = 0.22                                          // one swing for the whole groove
const bassLoop = note("bb1 ~ ~ bb1 ~ ~ bb2 ~ ~ bb1 ~ ~ ab1 ~ bb1 ~").velocity("0.9 ~ ~ 0.7 ~ ~ 1 ~ ~ 0.75 ~ ~ 0.8 ~ 0.6 ~")
$: bassLoop.swingBy(SW, 8).s('sine').oscphase(0).analog(0.3).attack(0.003).decay(0.22).sustain(0.85).release(0.08)
  .legato(1).gain(0.56).late(ms(2)).orbit(2)
$: bassLoop.swingBy(SW, 8).s('sawtooth').oscphase(0).attack(0.002).decay(0.17).sustain(0.32).release(0.07)
  .ftype('ladder').lpf(380).res(0.25).lpenv(2.8).lpdecay(0.08).lpkey(0.5).lpenvvel(0.8).legato(0.92).gain(0.68).late(ms(2)).orbit(2)
$: s("bd*4").bank("RolandTR909").gain(0.7).orbit(1)
$: note("c6*4").s("sine").attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)   // silent sidechain key
mix(2, { comp: -20, ratio: 2.2, sidechain: 9, compattack: 0.002, comprelease: 0.1, knee: 3, monobass: 150 })
mix(9, { gain: 0 })
```

Start with: the ladder `lpf` (300 dark to 600 present), `lpenv` with `lpdecay` (the pluck of each note), the
sidechain depth (`comp`): a dip, not a cut.

### 3.3 Three-layer kick and the silent sidechain key

Tech house; both tech house pieces that passed. A machine click high-passed, a sine body tuned to the key with a fast
pitch drop, a 13 ms noise knock; a silent sine on its own bus keys the bus compressors.

```js
setcpm(124 / 4)
const trig = s("bd*4")
$: stack(
  trig.bank('vosclean').speed(0.97).gain(0.28).hpf(90).lpf(7000),
  trig.s('sine').note('bb1').clip(0.26).attack(0.002).decay(0.13).sustain(0.75).release(0.08).penv(24).pdecay(0.03).gain(0.47),
  trig.s('white').bpf(1600).bpq(0.9).attack(0.0005).decay(0.013).sustain(0).gain(0.75),
).orbit(1)
$: trig.s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)   // the key
mix(9, { gain: 0 })                                       // the key is taken before this gain
```

The machine layer here has no note, so it plays at its recorded pitch. Both passing pieces wrote their kick cells
at `'c3'` through `line()`, an octave up and half as long (`notation.md`, traps): decide which you want.

### 3.4 Ladder riff or stab: saw, narrow pulse, sine an octave up

The tech house hook: as a rootless chord stab (passed) and as a monophonic riff with ghost notes (rated 5). The
velocity scales the filter envelope, so ghosts come out dark and short. A riff of one pitch set under three chords
worked.

```js
setcpm(124 / 4)
const ms = (x) => x * 124 / 240000
const SW = 0.22
const riffNotes = note("bb3 ~ db4 bb3 ~ f4 ~ ab3 bb3 ~ ~ db4 ~ f4 ~ ~").velocity("1 ~ 0.4 0.8 ~ 0.9 ~ 0.35 0.85 ~ ~ 0.45 ~ 0.9 ~ ~")
const riffTone = (p) => stack(
  p.s('sawtooth').oscphase(0).attack(0.002).decay(0.34).sustain(0.07).release(0.2),
  p.s('pulse').pw(0.3).add(note(-0.06)).attack(0.002).decay(0.3).sustain(0.05).release(0.18).mul(velocity(0.5)),
  p.add(note(12)).s('sine').attack(0.002).decay(0.11).sustain(0).release(0.06).mul(velocity(0.22)),
).ftype('ladder').lpf(sine.rangex(900, 1500).slow(16)).res(0.32).lpenv(2.6).lpdecay(0.085).lpkey(0.4).lpenvvel(0.9).hpf(220)
const riffSw = riffNotes.swingBy(SW, 8)
$: stack(riffTone(riffSw).gain(0.96).pan(0.32), riffTone(riffSw.add(note(0.05))).late(ms(12)).gain(0.53).pan(0.84))
  .delay(0.27).delaytime(0.37).delayfeedback(0.33).delaylp(3200).delayhp(600).pingpong(1)
  .room(0.12).roomtype('plate').roomsize(0.9).roompre(0.015).roomhp(500).orbit(4)
```

The stab version: saw and a pulse (`pw(0.32)`) 7 cents sharp, `ftype('ladder')` with `res(0.28)`, `lpenv(2.2)`,
`lpdecay(0.11)`, `lpenvvel(0.9)`, the cutoff automated from 320 to 1100 Hz over the intro, `chorustype('juno2')`.

### 3.5 Designed VA pluck: the designed alternative to a `pluck` model

A UK garage hook that gained a point when its synths were redesigned (the piece's composition stayed "naive"). A
saw and a square 7 cents sharp through a ladder with a short envelope, a sine body, a copy 11 ms later on the other
side. For a plucked hook use this, a recorded instrument, or `modal:marimba`; a `pluck` model only with one of
these rendered beside it.

```js
setcpm(132 / 4)
const ms = (x) => x * 132 / 240000
const hookN = note("~ e4 ~ g4 a4 ~ e4 ~ ~ ~ d4 ~ e4 ~ ~ ~").velocity("~ 0.9 ~ 0.7 1 ~ 0.6 ~ ~ ~ 0.8 ~ 0.75 ~ ~ ~")
const pl = (p) => p.oscphase(0).attack(0.002).decay(0.32).sustain(0.06).release(0.14)
  .ftype('ladder').lpf(600).res(0.2).lpenv(1.9).lpdecay(0.1).lpkey(0.3).lpenvvel(0.7)
const hookCore = stack(
  hookN.s('sine').oscphase(0).attack(0.002).decay(0.2).sustain(0.12).release(0.1).gain(0.6),
  pl(hookN.s('sawtooth')).gain(0.3),
  pl(hookN.add(note(0.07)).s('square')).gain(0.18),
)
$: stack(hookCore.pan(0.42), hookCore.add(note(0.05)).late(ms(11)).mul(gain(0.55)).pan(0.85).lpf(5000))
  .delay(0.2).delaytime(0.341).delayfeedback(0.4).pingpong(1).delaylp(2800).delayhp(500)
  .room(0.12).roomtype('plate').roomsize(1.2).roompre(0.025).roomhp(500).orbit(4)
```

### 3.6 Trailer pulse: narrow pulse and sub oscillator through the OTA filter

A hybrid trailer that was taken for the human track and picked over it. A gallop (an 8th and two 16ths) on the
root, the 8th low and the 16ths an octave up. It rests for 8 of the piece's 24 bars, so it reads as an arranged
layer, and its cutoff opens across the intro and across the big move.

```js
setcpm(115.2 / 4)
const pulsePat = note("[f2@2 f3 f3]*4").velocity("[1@2 0.6 0.7]*4")
$: pulsePat.s('pulse').pw(0.32).subosc(0.45).oscphase(0).ftype('ota').res(0.22)
  .lpf(arrange([2, saw.rangex(320, 900)], [2, "1000"], [4, saw.rangex(1300, 2200).slow(4)]))
  .lpenv(2.2).lpdecay(0.09).lpsustain(0.1).lpenvvel(0.9).lpkey(0.3)
  .attack(0.002).decay(0.12).sustain(0.2).release(0.04).hpf(70).gain(arrange([4, "0.9"], [4, "1.4"])).orbit(3)
$: s("bd ~ ~ bd ~ ~ bd ~").bank("vosclean").gain(0.5).orbit(1)
mix(3, { hpf: 90, peak: 1500, peakdb: -1.5, peakq: 0.8 })
```

Start with: the cutoff ranges (the opening is the build), `pw` (0.25 thin to 0.45 round), the bars it rests.

### 3.7 Funk patches: ladder mono bass, poly stab, mono lead

From a synth-funk piece rated 4 of 5 for "how human" ("not perfect but I would use") when its synths alone were
redesigned. The same patches inside an over-filled rewrite of the piece scored 2: patches add to a clear
arrangement and do not carry a crowded one.

#### Ladder mono bass

For funk, disco and synth-pop bass lines. A saw carries the tone, a square 9 cents sharp is kept above 200 Hz so
the low end stays one clean pitch, and a sine is the sub. Values from
[synth-funk-hook.js](examples/synth-funk-hook.js).

```js
setcpm(112 / 4)
const riff = note("a1 ~ a1 a2 c2 a1 ~ g1").velocity("1 ~ 0.45 0.85 0.9 0.6 ~ 0.5")
const ladder = (p) => p.oscphase(0).attack(0.003).release(0.04).clip(0.92).ftype('ladder').lpf(700).res(0.45).rescomp(0.4)
  .drive(0.3).lpenv(2.6).lpdecay(0.11).lpsustain(0.15).lpkey(0.33).lpenvvel(0.75).veltone(0.5).orbit(2)
$: ladder(riff.s("sawtooth").mono(1)).decay(0.18).sustain(0.55).hpf(45).gain(0.24)
$: ladder(riff.s("square").mono(2).add(note(0.09))).decay(0.2).sustain(0.5).hpf(200).gain(0.06)
$: riff.s("sine").oscphase(0).mono(3).attack(0.004).decay(0.3).sustain(0.75).release(0.05).clip(0.92).lpf(180).gain(0.34).orbit(2)
mix(2, { monobass: 150 })
```

Start with: `lpf` (500 dark to 1100 bright), `lpenv` with `lpdecay` (the pluck of each note), `drive` (0.2 clean
to 0.5 growl; level again after).

#### Brass and poly stab

For funk and synth-pop chord hits. A saw on the left, a pulse 7 cents sharp on the right, a triangle an octave up
in the middle, through a 12 dB filter whose envelope follows velocity. The bus chorus makes the three one
instrument. Values from [synth-funk-hook.js](examples/synth-funk-hook.js).

```js
setcpm(112 / 4)
const hits = note("[b3,c4,e4,g4] ~ ~ [b3,c4,e4,g4] ~ [a3,c4,e4,f#4] ~ ~").velocity("0.85 ~ ~ 0.6 ~ 0.8 ~ ~")
const stab = (p) => p.attack(0.004).decay(0.2).sustain(0.28).release(0.08).clip(0.8).strum(0.004)
  .ftype('svf').lpf(3100).res(0.25).drive(0.15).lpenv(1.3).lpdecay(0.12).lpsustain(0.2).lpkey(0.5).lpenvvel(0.8)
  .hpf(260).veltone(0.4).room(0.07).roomsize(1.1).roompre(0.02).roomhp(400).orbit(3)
$: stab(hits.s("sawtooth")).gain(0.34).pan(0.15)
$: stab(hits.s("pulse").pw(0.42).add(note(0.07))).gain(0.21).pan(0.86)
$: stab(hits.s("triangle").add(note(12))).lpf(3500).gain(0.16)
mix(3, { chorus: 0.35, chorusrate: 0.5, chorusdepth: 2.5, width: 1.7, hpf: 240, peak: 340, peakdb: -5, peakq: 0.9 })
```

Start with: `lpf` and `lpenv` together (1800 with 2 is a soft brass swell, 3100 with 1.3 a bright stab), `attack`
(0.03 to 0.06 makes it brass), `clip` (the length of the hit).

#### Mono lead

For a sung synth line. Two saws 6 cents apart at unequal level, one ladder filter each, a 35 ms glide between
touching notes, vibrato that starts after 0.22 s, and oscillator drift. Values from
[synth-funk-hook.js](examples/synth-funk-hook.js).

```js
setcpm(112 / 4)
const tune = note("~ a4 c5 e5 _ _ d5 c5 _ ~ a4 _ g4 a4 _ ~").velocity("~ 0.8 0.7 0.95 _ _ 0.7 0.8 _ ~ 0.85 _ 0.6 0.8 _ ~")
const lead = (p) => p.attack(0.004).decay(0.3).sustain(0.65).release(0.08).clip(1.02).glide(0.035)
  .ftype('ladder').lpf(1700).res(0.3).rescomp(0.5).drive(0.35).lpenv(1.6).lpdecay(0.2).lpsustain(0.35).lpkey(0.6).lpenvvel(0.7)
  .hpf(250).veltone(0.4).vcodrift(1.5).vib(5.5).vibmod(0.14).vibdelay(0.22).vibrise(0.2).orbit(4)
$: lead(tune.s("sawtooth").mono(1)).gain(0.28)
$: lead(tune.s("sawtooth").mono(2).add(note(0.06))).gain(0.165)
mix(4, { hpf: 280, peak: 400, peakdb: -3, peakq: 1 })
```

Start with: `glide` (0.02 to 0.08; with `clip` under 1 the notes no longer touch and nothing slides), `vibdelay`
(longer than the short notes, so they stay straight), `lpf` (1200 round to 2600 cutting).

### 3.8 String-machine pad

For disco and nu-disco chords. Two saws at unequal offsets (-3 and +8 cents) on opposite sides, each with
its own drift rate, a chorus, and a cutoff that moves over 16 bars. Values from [nu-disco.js](examples/nu-disco.js).

```js
setcpm(118 / 4)
const chords = note("<[d3,f3,a3,c4] [g3,b3,d4,f4]>").clip(1)
const strings = (cents, pan, level, rate) => chords.add(note(cents / 100)).s("sawtooth")
  .attack(0.09).decay(0.9).sustain(0.7).release(0.6)
  .lpf(sine.range(1300, 2100).slow(16).cont()).lpenv(0.9).lpdecay(0.5).hpf(230)
  .drift(5).driftrate(rate).chorus(0.45).chorusrate(0.4).pan(pan).gain(0.27 * level)
  .room(0.6).roomsize(1.2).roomhp(450).roompre(0.02).orbit(3)
$: strings(-3, 0.1, 1, 0.21)
$: strings(8, 0.9, 0.85, 0.33)
```

Start with: the `lpf` range (the pad's place under the lead), the two offsets (keep them unequal and under 10
cents), `attack` (0.05 for stabs of strings, 0.3 for a slow bed).

A nu-disco piece passed with it. Two disco-funk pieces that passed or scored 4 used the sampled
`strings_ensemble` and recorded guitars instead.

### 3.9 Keys: designed electric piano, reed keys, poly keys

These three were heard blind alone, on one phrase of held chords, stabs at three velocities and a short tune, and
all three were kept. In a drum and bass piece with only the chord sound changed, the listener heard them
and `felt_piano` as alike, and picked out the sampled `epiano_fm` they replaced. They have not carried a
piece that was judged as a whole.

**Designed electric piano.** A CC0 stand-in for the credited `rhodes`. A sine modulated by a sine at the same
pitch, with the modulation falling away after the attack, gives the bark of a hard note that mellows; a second
layer at 14 times the pitch, about 50 ms long, is the tine. The slow `autopan` on the bus is the stereo tremolo.

```js
setcpm(90 / 4)
const comp = note("<[e3,g3,b3,d4] [a3,c4,e4,g4]>").struct("x@3 x@3 x@2").velocity("0.85 0.55 0.7")
const keys = (p) => p.attack(0.004).release(0.45).clip(1).strum(0.014).veltone(0.6).hpf(120).lpf(4200)
  .room(0.14).roomtype('plate').roomsize(1).roompre(0.015).roomhp(400).orbit(3)
$: keys(comp.s("sine").fmi(0.85).fmh(1).fmdecay(0.6).fmsustain(0.1)).decay(2.0).sustain(0.22)
  .chorus(0.25).chorustype("juno1").gain(0.3)
$: keys(comp.s("sine").fmi(0.5).fmh(14).fmdecay(0.05)).decay(0.1).sustain(0).gain(0.045)
mix(3, { autopan: 0.8, autopandepth: 0.25, width: 1.2, sat: 0.2, sattype: 'tube', satmix: 0.5 })
```

Start with: `fmi` on the body. 0.85 is the mellow piano above; 1.4 with the tine at `gain(0.08)` and no chorus is
a plainer stage piano; 2.0 barks, and went through a slow phaser on the bus (`phaser: 0.22, phaserdepth: 0.5`).
For a glassier tine give the second layer `fmi(1.1).fmh(3).fmdecay(0.18)` and `decay(0.5)`. All four were kept.

**Reed keys.** A narrow pulse and a triangle through the OTA filter, opened by each note and by how hard it is
played, with a mono tremolo and tube on the bus: the reed electric piano's place in a mix.

```js
setcpm(90 / 4)
const comp = note("<[e3,g3,b3,d4] [a3,c4,e4,g4]>").struct("x@3 x@3 x@2").velocity("0.85 0.55 0.7")
const keys = (p) => p.attack(0.003).decay(1.1).sustain(0.18).release(0.25).clip(1).strum(0.01).hpf(110)
  .ftype('ota').lpf(900).lpenv(2.6).lpdecay(0.35).lpsustain(0.15).lpkey(0.6).lpenvvel(0.8)
  .tremolo(5.6).tremoloshape("sine").tremolodepth(0.3)
  .room(0.14).roomtype('plate').roomsize(1).roompre(0.015).roomhp(400).orbit(3)
$: keys(comp.s("pulse").pw(0.32)).gain(0.7).pan(0.4)
$: keys(comp.s("triangle")).gain(0.64).pan(0.6)
mix(3, { sat: 0.4, sattype: 'tube', satmix: 0.6, peak: 2200, peakdb: -3, peakq: 0.9 })
```

Start with: `lpenv` (1.5 soft to 3.5 biting), `pw` (0.25 thin and nasal to 0.45 hollow), `tremolodepth` (0 for
none). At equal `gain` it is about 10 dB quieter than the electric piano above: the gains here are already raised.

**Poly keys.** A saw and a narrow pulse through the OTA filter with its chorus, a sine an octave up for the
attack: the chord sound of an analog polysynth, played short.

```js
setcpm(90 / 4)
const comp = note("<[e3,g3,b3,d4] [a3,c4,e4,g4]>").struct("x@3 x@3 x@2").velocity("0.85 0.55 0.7")
const keys = (p) => p.attack(0.004).decay(0.9).sustain(0.3).release(0.4).clip(1).strum(0.01).hpf(120)
  .ftype('ota').lpf(700).res(0.25).lpenv(2.8).lpdecay(0.5).lpsustain(0.2).lpkey(0.5).lpenvvel(0.7)
  .chorus(0.5).chorustype("juno1").room(0.12).roomtype('plate').roomsize(1).orbit(3)
$: keys(comp.s("sawtooth").vcodrift(2)).gain(0.44)
$: keys(comp.s("pulse").pw(0.28).pwm(0.1).pwmrate(0.3)).gain(0.28)
$: keys(comp.s("sine").add(note(12))).gain(0.08)
```

Start with: `lpf` and `lpenv` together (a lower `lpf` with more `lpenv` plucks; a higher `lpf` with less holds
open), `decay` (0.4 a stab to 1.5 a held chord), `chorus` (0.3 to 0.6).

### 3.10 Eight instruments by name

`instrument(name, notes, { orbit, space })` plays a finished sound: its layers, the chain of its bus, and its share of a
plate, a hall and an echo. Each was picked blind over the patch of this page that is named beside it, by one listener, on one phrase (`wide-pad` in a track).
Five of them (all but `chord-stab`, `brass-stab` and `wide-pad`) then carried a one-minute nu-disco piece that the same listener picked, section by section and
whole, over the same piece on the patches in that column. Try them first when a part is one of these jobs, and design a patch
when the part asks for something else. That piece and the house track of `wide-pad` are what is known: other genres are unheard.

| name | what it is | picked over | range it was heard in |
|---|---|---|---|
| `round-bass` | sine, filtered triangle and a finger bass | the ladder mono bass of 3.7 | F1 to A2 |
| `warm-strings` | two drifting saws under recorded strings, violins an octave up | 3.8 | A2 to F4 |
| `glass-keys` | FM body and a glass partial over soft vibraphone and felt piano | the electric piano of 3.9 with the glassier tine | G3 to G5 |
| `chord-stab` | two saws and a low pulse through a ladder, a hard piano on the front | the poly stab of 3.7 | A3 to B4 |
| `brass-stab` | short trumpets, trombones an octave down, baritone sax, a quiet saw | the brass stab of 3.7 with `attack(0.03)` | G3 to B4 |
| `wide-pad` | one soft supersaw a note, slow to open, in a long hall | 3.1, in a breakdown | D3 to Bb4 |
| `pluck` | saw and narrow pulse with a short filter envelope, marimba and kalimba | 3.5 | D4 to E5 |
| `lead` | gliding saw and pulse, late vibrato, a triangle below and a flute | the mono lead of 3.7 | A4 to F5 |

```js
setcpm(116 / 4)
$: s("bd*4").bank("RolandTR909").gain(0.55).orbit(1)
$: note("c6*4").s("sine").attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(10)   // silent sidechain key
$: instrument('round-bass', line([[1, 0, 5, 'a1', 1], [1, 6, 3, 'a1', 0.5], [1, 10, 4, 'a2', 0.8], [2, 0, 6, 'f1', 1], [2, 12, 5, 'c2', 0.8]], { bars: 2 }), { orbit: 2 })
$: instrument('warm-strings', line([[1, 0, 30, 'd3 a3 c4 f4', 0.85], [2, 0, 30, 'b2 a3 d4 f4', 0.85]], { bars: 2 }), { orbit: 5 })
$: instrument('pluck', note("e4 c5 b4 g4").velocity("1 0.7 0.85 0.6"), { orbit: 6, space: 0.7 })
mix(5, { comp: -24, ratio: 2, sidechain: 10, compattack: 0.004, comprelease: 0.16, gain: 0.6 })   // the strings breathe with the kick
mix(6, { gain: 0.8 })
mix(10, { gain: 0 })
```

- Each needs an `orbit` of its own. They all play at about -21 LUFS alone, so `gain` in `mix()` is the balance between them.
- Velocity opens the filters, so write it. The strings and the keys play their recorded layers at one strength.
- `mix()` changes any value of the bus and keeps the rest. The shared plate is bus 901 and the hall 902: `mix(902, { roomsize: 4 })`
  is a longer hall for all of them. `.duck(5)` on a kick ducks the instrument on orbit 5 and leaves its tail.
- Controls written after `instrument(...)` reach every layer: `.late()` and `.mask()` are safe, `.lpf()` or `.gain()` replaces each layer's own.
- `wide-pad` is for where the drums are out: a breakdown, an intro. Under a groove keep the firm bed of 3.1. In the track that was picked the bed
  played under the drums and the pad took over for the breakdown, 4 to 5 dB louder, on a bus of its own. The kick
  held its tail down when the drums came back: `mix(6, { comp: -24, ratio: 1.7, sidechain: 10, compattack: 0.004, comprelease: 0.2 })`, with
  the silent key on orbit 10 as in the block above.
- One lead and one or two others a piece. The same few in every piece will be heard as the same piece.

## 4. Not recommended: the chillwave Juno pad

A saw with `subosc(0.9)` on one side and a pulse with `pw(0.4)`, `pwm(0.25)` and `pwmrate(0.37)` on the other, both
through `ftype('ota')` at 1000 to 1700 Hz with `chorustype('juno1')` (in `examples/chillwave-one-cell.js`). It lifted
a chillwave piece from 2 to 3 and the piece was still marked AI-made; both failed chill house pieces used it as
their pad ("the synths part sounds too ai"). It is not a default bed: use 3.1.

The soft pulse lead below comes from the same flagged piece. It may serve a slow, hazy tune; render it beside
another lead before it carries one.

### Soft pulse lead (from a flagged piece)

For slow, hazy tunes. A pulse whose width moves, a louder triangle for the body, a quiet sine an octave up, a slow
attack, the fast chorus mode and a filtered echo. Values from
[chillwave-one-cell.js](examples/chillwave-one-cell.js).

```js
setcpm(92 / 4)
const tune = note("~ e5 g5 e5 _ _ d5 _ ~ b4 d5 _ _ ~ ~ ~")
const soft = (p) => stack(
  p.s("pulse").pw(0.36).pwm(0.12).pwmrate(0.6).vcodrift(1.5)
    .ftype('ladder').lpf(2200).res(0.15).lpenv(0.8).lpdecay(0.3).lpsustain(0.5).lpkey(0.5).gain(0.17),
  p.s("triangle").vcodrift(1.5).gain(0.33),
  p.s("sine").add(note(12)).gain(0.05),
).attack(0.02).decay(0.4).sustain(0.8).release(0.25).clip(1.02).glide(0.05)
  .vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).chorus(0.6).chorustype('juno2')
  .delay(0.1).delaytime(0.489).delayfeedback(0.35).delaylp(2400).delayhp(500).pingpong(1)
  .room(0.18).roomsize(2).roomhp(500).roompre(0.03).orbit(6)
$: soft(tune)
```

Start with: the pulse-to-triangle balance (more pulse is reedier), `pwm` (0.05 still to 0.25 wide), `delaytime`
(0.489 is three sixteenths at 92 BPM; work it out again for the piece's tempo).

## 5. Unheard, but for 5.1: render it beside a tested alternative before it carries a part

No listener has judged these. Each renders and was measured.

### 5.1 Acid bass

For acid and techno lines. One saw through the diode model with high resonance; the accent is the velocity opening
the envelope, and a note whose `clip` is over 1 overlaps the next and slides. Picked blind over a brighter, driven version with a
sub and an echo, on one line alone and with drums; not judged in a piece.

```js
setcpm(126 / 4)
const acid = note("a1 a1 a2 a1 c2 a1 e2 g1").velocity("1 0.5 0.8 0.5 1 0.55 0.7 0.9")
$: acid.s("sawtooth").oscphase(0).mono(1).glide(0.05).clip("0.55 0.55 1.05 0.55")
  .attack(0.002).decay(0.2).sustain(0.4).release(0.03)
  .ftype('diode').lpf(380).res(0.8).drive(0.25).lpenv(3).lpdecay(0.16).lpsustain(0.05).lpkey(0.3).lpenvvel(0.85)
  .hpf(40).gain(0.4).orbit(2)
mix(2, { monobass: 150 })
```

Start with: `res` (0.6 round to 0.95 whistling), `lpf` (250 to 900, or a slow ramp over a section), `lpdecay`
(0.1 tight to 0.3 open). `s("square")` gives the hollow version.

### 5.2 Supersaw lift

For one lift in a dance piece, a drop: the jpsaw played bright and open, its cutoff opening across each bar. This
use is unheard. The same oscillator held low and closed as a bed is the tested pad of 3.1. `s("jpsaw")` is a
seven-saw oscillator of the JP-8000 kind: `detune` and `ssmix` are its two knobs, 0 to 1.

```js
setcpm(124 / 4)
$: note("<[a3,c4,e4,g4] ~ [f3,a3,c4,e4] ~>").s("jpsaw").detune(0.3).ssmix(0.45).spread(0.7)
  .attack(0.03).decay(0.8).sustain(0.6).release(0.4).clip(1)
  .ftype('ota').lpf(saw.rangex(700, 4500).cont()).res(0.15).lpkey(0.4).hpf(200)
  .gain(0.3).room(0.25).roomsize(1.2).roompre(0.02).roomhp(400).orbit(3)
```

Start with: `detune` (0.2 tight to 0.45 wide; past that the pitch blurs), `ssmix` (how loud the six side saws
are), the top of the `lpf` range. Seven saws already fill the band: one stack per piece, high-passed, with nothing
else sustained beside it.

### 5.3 The `pluck` models

Not on a hook: a chill house hook on `pluck:nylon` was heard as "the synths part sounds too ai". For an arpeggio
under other parts, with a recorded or designed alternative (3.5) rendered beside it. `pluck:steel` is a string model: every note decays by its own pitch and
velocity. Two takes, the second 5 cents sharp and about 11 ms late on the other side. The models are `pluck:nylon`,
`pluck:steel`, `pluck:harp`, `pluck:koto` and `pluck:synth`. Not heard by the listener.

```js
setcpm(100 / 4)
const arp = note("e4 b4 g4 d5 b4 g4 e5 b4").velocity("0.9 0.6 0.7 0.8 0.55 0.65 0.85 0.6")
const pick = (p) => p.s("pluck:steel").hardness(0.6).ring(0.7).hpf(180)
  .room(0.2).roomsize(1).roompre(0.02).roomhp(450).orbit(5)
$: pick(arp).gain(2).pan(0.25)
$: pick(arp.add(note(0.05))).late(0.0046).gain(1.5).pan(0.8)
```

Start with: `hardness` (0.3 flesh of the finger to 0.8 a pick), `ring` (0.4 damped to 1.5 ringing), the model
name. The pluck models are 12 dB or more quieter than an oscillator at equal `gain`: a `gain` of 1.5 to 2.5 is
normal here.

## 6. The parts of a patch

| part | controls | what to know |
|---|---|---|
| oscillators | `s("sawtooth")`, `s("square")`, `s("triangle")`, `s("sine")`, `s("pulse")` | `pw` is the pulse width, `pwm` and `pwmrate` move it |
| | `subosc`, `suboct` | a sub oscillator one or two octaves under the main one; `subosc` is its level |
| | `vcodrift`, `drift`, `driftrate` | slow pitch wander in cents, per voice |
| | `s("jpsaw")`, `s("supersaw")` | seven-saw stacks: `detune`, `ssmix`, `spread`; `unison` on the second |
| filter | `ftype('ladder')` | 24 dB transistor ladder: loses bass as `res` rises, `rescomp` gives it back |
| | `ftype('ota')` | 24 dB cascade of the Juno-60 kind: clean, a round resonance |
| | `ftype('diode')` | diode ladder of the TB-303 kind: the squelch, takes high `res` |
| | `ftype('svf')` | 12 dB state-variable: more top gets through; `fmorph` moves it toward a notch and a high-pass |
| | `ftype('skf')` | 12 dB Sallen-Key: no bass loss, and its resonance clips |
| | `lpf`, `res`, `drive` | `res` runs 0 to 1.5 and 1 is where the filter starts to sing; `drive` runs 0 to 1 |
| filter envelope | `lpenv`, `lpattack`, `lpdecay`, `lpsustain` | `lpenv` is the depth in octaves above `lpf` |
| tracking | `lpkey`, `lpenvvel`, `veltone` | 0 to 1: cutoff follows pitch; envelope depth follows velocity; soft notes darker |
| movement | `vib`, `vibmod`, `vibdelay`, `vibrise` | rate in Hz, depth in semitones, seconds before it starts, seconds to full depth |
| voice | `mono`, `glide`, `oscphase` | layers that share a sound name and a bus need different `mono` numbers |
| chorus | `chorus`, `chorustype('juno1')`, `chorustype('juno2')` | the slow and the fast mode of the Juno-60 chorus |
| models | `modal:vibraphone`, `pluck:steel` and their kin | `hardness`, `strike`, `ring`, `stiff` |

## 7. After changing a patch

1. Render the part alone and read its loudness. A filter change moves a part by several dB.
2. Check the pitch: play the part against a sine on the same notes and listen for beating on long notes.
3. Check the part in its register. With `lpkey` at 0 the cutoff stays put and the patch dulls as the line climbs.
4. Check it in mono. Layers a few cents apart on opposite sides must not hollow out when summed.
5. Then hear it in the piece. A patch that is good alone can still crowd the tune: the lead stays 3 to 6 dB
   above the chord layer.

## 8. Limits

- No patch but the keys of 3.9 has a verdict of its own. A verdict belongs to a whole piece; "passed" above means
  the patch sat in a piece that passed, and 3.9 says what its own test was.
- The synth-funk patches with every note rewritten into a busier arrangement scored 2 of 5, under the piece they
  came from. Patches add to a clear arrangement and do not carry a crowded one.
- The engine has no patch store. A patch is a helper function in the piece's own code, as in the blocks above.
- The measurements on this page catch a silent, clipped or mistuned part. They cannot say that a patch sounds good.
