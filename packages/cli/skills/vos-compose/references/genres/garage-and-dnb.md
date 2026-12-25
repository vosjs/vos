# Garage and drum and bass: future garage, UK garage (2-step), liquid and minimal drum and bass

Broken-beat genres: the kick plays twice a bar, not four times, and the snare holds 2 and 4.
A piece here reads as made by a person when the drums shuffle as one kit around a straight kick and backbeat, and the cue is carried by one short figure (a chopped voice, a riff, a piano phrase) that repeats and builds, not by a chord in every bar.

## At a glance

Bars for 30 / 45 / 60 s are the whole bars that fit the length. The ending happens inside them: see "Endings" below.

| Genre | Tempo | Bar; bars for 30 / 45 / 60 s | Swing | Kit | Bass | Harmony | Hook |
|---|---|---|---|---|---|---|---|
| Future garage | 130 to 138 | 1.78 s at 135; 16 / 25 / 33 | hats, rims, ghost snares and the hook, `swingBy(0.2, 8)` to `swingBy(0.28, 8)`; kick and backbeat straight | `.bank("RolandTR909")` kick in layers, snare plus clap, rim from `.bank("RolandTR808")` | sine sub on the roots, struck with the kick; the next root arrives an 8th early with a scoop | 4 chords, 1 bar each, three of four voices held through the loop | yes: a chopped voice cell of 2 to 4 notes, mostly rest |
| UK garage (2-step) | 128 to 134 | 1.82 s at 132; 16 / 24 / 32 | everything except the kick and the backbeat, `swingBy(0.28, 8)` to `swingBy(0.36, 8)` | `.bank("RolandTR909")` kick tuned up with `speed(1.12)`, three clap layers, hats from `.bank("vosclean")`, two rims | organ bass over a sine sub, octave pops on the swung 16ths, glides | 2 to 4 chords as short swung stabs; a one-chord vamp works only under a strong riff | yes, and the cue depends on it: a 2-bar riff with a call and an answer |
| Liquid drum and bass | 170 to 176 | 1.38 s at 174; 21 / 32 / 42 | none; the feel comes from ghost snares and a break layer | `.bank("RolandTR909")` kick in layers, snare plus clap plus a noise body, `breaks165` under it, ride later | sine sub plus a filtered saw an octave up; 3 + 3 + 2 eighths, or a held root struck again on the "and" of 3 | 1 chord a bar, a 4-bar phrase played twice, the second ending on a major V | optional: the keys carry the tune; a designed pluck phrase from the second drop on |
| Minimal drum and bass | 170 to 174 | 1.41 s at 170; 21 / 31 / 42 | none | the liquid kit; hats in 8ths, a ride only where the block turns | a family of three to five bass sounds that take turns in one seat, a sine sub under each | a pedal: the bass keeps one small pitch set, a pad moves over it or there is none | none: who answers the bass line is the hook |

## Drums

- The kick is on beat 1 and on the "and" of 3 (the 11th 16th). It stays on the grid. Vary it by the bar, not by the hit: every second bar adds one kick (on the 2nd or the 7th 16th), every fourth bar a pickup.
- Snare or clap on 2 and 4, straight, in layers a few ms apart: the main clap 4 ms early, others later and panned out, a quiet snare under them.
- Swing every other drum voice by one amount: hats, rims, ghost snares, toms. `swingBy(x, 8)` moves only the even 16ths.
- Garage hats avoid a clean open hat on every off-beat, which turns the beat into house. Put the accents on the last 16th of each beat, and alternate a busy bar with a sparse bar.
- Rims work as a call and an answer: one louder, one softer and 2 semitones up (`speed(1.12)`), on opposite sides, off the backbeat.
- Ghost snares are 6 to 12 dB under the backbeat, darker (`veltone`, a lower `lpf`), never three in a row, and not in every bar.
- Liquid drum and bass is straight: hats in 8ths with the off-beats accented and one 16th ghost, ghost snares on the 8th, 10th and 16th 16ths, and `breaks165` high-passed near 350 Hz at low level for texture. The drums stay nearly dry.
- Use the machines. A played acoustic kit or a room on the drums was heard as less clear, and the listener chose the clear version.

```js
setcpm(132 / 4)
const sw = (p) => p.swingBy(0.34, 8)                  // 67 %: every voice except the kick and the backbeat
$: s("<[bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~] [bd bd ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~]>").bank("RolandTR909")
  .speed(1.12).velocity("<[1@10 .9@6] [1 .7 .88@14]>").orbit(1)
$: s("~ cp ~ cp").bank("RolandTR909").early(0.0022).hpf(300).gain(0.4).orbit(1)
$: s("~ cp ~ cp").bank("RolandTR808").late(0.005).hpf(1200).gain(0.28).pan(0.85).orbit(1)
$: sw(s("<[~ hh hh hh]*4 [~ ~ ~ hh ~ ~ hh hh ~ ~ hh hh ~ ~ ~ hh]>")).bank("vosclean").velocity("[0 .32 .55 .9]*4")
  .cut(1).hpf(3000).gain(0.5).pan("[0.3 0.72 0.42 0.62]*4").orbit(1)
$: sw(s("<[~@7 rim ~ rim ~@6] [~@3 rim ~@10 rim ~]>")).bank("RolandTR808").speed("<1 1.12>").hpf(400).gain(0.3).pan("<0.3 0.72>").orbit(1)
$: sw(s("<[~@7 sd ~@7 sd] [~@9 sd ~@6]>")).bank("RolandTR909").velocity(0.3).hpf(300).lpf(4000).gain(0.22).orbit(1)   // ghosts
```

## Bass

- Future garage: a sine sub on the chord roots, struck with the kick on 1 and on the "and" of 3. The next root arrives on the 15th 16th with a short scoop up into it (`penv(-3)` with a `pdecay` near 0.14). Add a quiet low-passed saw on the same notes so small speakers carry it.
- UK garage: the organ bass (see Sound). Root on 1, the octave popped on a swung 16th, the 5th before beat 4, an approach note into about half the changes and a push into some. Play it mono with a short `glide`.
- Liquid drum and bass: a new note every three 8ths (3 + 3 + 2 in the bar) on roots, 5ths and 3rds, with a run at the end of every second 4-bar pass. Or hold the root and strike it again on the "and" of 3. Rest the bass for the last two beats of a 16-bar section. Keep sub roots between about E1 and Eb2, and put a filtered saw an octave above the sine, with a gap around the snare.
- A root held for the whole bar, every bar, is the machine-made version of all three.

```js
setcpm(174 / 4)
const A = '[f1@3 c2@3 ab1@2] [db2@3 ab1@3 f1@2] [eb2@3 bb1@3 g1@2] [c2@3 g1@3 c2@2]'
const B = '[f1@3 f1@3 ab1@2] [db2@3 f2@3 ab1@2] [eb2@3 eb2@3 bb1@2] [c2@3 e1 g1 bb1 c2 e2]'     // the second pass ends with a run
const bass = note('<' + A + ' ' + B + '>')
$: bass.s("sine").attack(0.008).release(0.05).clip(0.96).gain(0.5).orbit(2)
$: bass.add(note(12)).s("sawtooth").decay(0.25).sustain(0.55).release(0.05).clip(0.9).lpf(380).lpenv(1.8).lpdecay(0.18).shape(0.15).gain(0.3).orbit(2)
$: s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR909").orbit(1)
$: s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR909").gain(0).duck(2).duckdepth(0.4).duckattack(0.13).orbit(9)
```

## Minimal drum and bass: a drop cast in blocks

A roller has no tune to carry it. What changes is who plays the bass. Heard once (see "What the blind tests
said"): a drop written this way was kept over the same drop with one bass line throughout. One listener and one
piece, so read it as this genre's default, not as a law.

- **The unit is a block of 16 bars**: four phrases of four. A drop is one to four blocks.
- **Write a family of three to five bass sounds, one job each**: the line (the call), one or two answers of
  another colour (a growl, a noise bass), and one voice for the turn (a reese, or the line an octave up through
  an opening filter). Level each member alone before you cast it.
- **One member holds the bass seat in a bar.** The call plays the odd bars. An answer takes the even ones. The
  turn voice has bars 7 and 8 and bars 15 and 16 to itself. Write the cast as a table before any note: a row a
  seat, a column a bar, a name a cell.
- **Nothing else changes inside a block.** The kick, the snare, the break layer and the pad play through. This is
  what keeps it from being R3's over-filled groove: one seat, one voice at a time, fixed bars.
- **The tops mark the same bars**: the hats give way to a ride at 7 and 8 and to nothing at 15 and 16.
- **Mark the end of a block once**: a riser that ends on the next downbeat (the helper that plays a sound one time,
  in `techniques-production.md`), or two empty beats.
- **Keep a sine sub under every member.** The answers are mid-range sounds: high-pass them near 110 Hz and give
  the low end to the sine, at one level for the whole family. The listener did not tell a version whose low end
  rested under the answers from one where it did not, and kept the one where it did not.
- **A drop called repetitive is fixed by taking out before adding**: give two bars of the line to another member
  before you write a new part.
- **Name every member** (`// part: Growl`) so that each can be heard alone.
- **Name the sections** with `sections()` (`engine-controls.md`), so the checks can ask whether each block turns
  at bars 7 and 8 and closes at 15 and 16, and what leads into the next one.

In the piece that was kept, every bar of the drop was within about 1 dB of a bar of the call, whoever held
the seat, and the band under 90 Hz stayed within 3 dB from bar to bar.

```js
const BPM = 172
setcpm(BPM / 4)
sections('drop 16')
// who holds each seat, a name a bar
const bass = cast('bass', {
  call: note("e1@3 ~@2 e1 ~@2 g1@2 ~@2 e1@2 d1@2"),     // the line
  growl: note("~@2 e2@2 ~ e2 ~@2 g2@3 ~ e2@2 ~@2"),     // an answer
  noise: note("e1@4 ~@2 e1@2 ~@2 e1@6"),                // another answer
  turn: note("<e1 [e1@3 d1]>"),                         // alone for the last two bars of every eight
}, 'call growl call noise | call growl turn turn | call growl call noise | call growl turn turn')
const tops = cast('tops', { hats: s("hh*8"), ride: s("rd*8") }, 'hats*6 ride*2 | hats*6 ~*2')
const sub = (p) => p.s("sine").attack(0.005).release(0.05).clip(0.95).gain(0.5).orbit(2)   // one sub for the family
// part: Kick
$: s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~").bank("RolandTR909").orbit(1)
// part: Snare
$: s("~ sd ~ sd").bank("RolandTR909").orbit(1)
// part: Hats
$: tops.hats.bank("RolandTR909").velocity("[.5 .9]*4").hpf(6000).gain(0.4).orbit(1)
// part: Ride
$: tops.ride.bank("RolandTR909").velocity("[.85 .5]*4").decay(0.16).sustain(0).hpf(5000).gain(0.35).orbit(1)
// part: Bass
$: stack(sub(bass.call), bass.call.add(note(12)).s("sawtooth").ftype("ladder").lpf(600).lpenv(2).lpdecay(0.12)
  .decay(0.2).sustain(0.4).release(0.05).clip(0.9).gain(0.5).orbit(2))
// part: Growl
$: stack(sub(bass.growl.sub(note(12))), bass.growl.s("sine").fmh(1).fmi(1).fmfb(0.2).lfosync(8).lfofm(5).clipper("hard").clipdb(6)
  .hpf(110).lpf(5000).clip(0.95).release(0.04).gain(0.07).orbit(3))
// part: Noise bass
$: stack(sub(bass.noise), bass.noise.s("sawtooth").noise(0.6).bpf(700).bpq(1.2).lfosync(4).lfobpf(2).hpf(110)
  .clip(0.95).release(0.05).gain(0.5).orbit(3))
// part: Reese
$: stack(sub(bass.turn), bass.turn.add(note(12)).s("supersaw").unison(2).detune(0.3).spread(0.7).ftype("ladder")
  .lpf(saw.range(500, 2400).slow(2).cont()).res(0.15).hpf(90).clip(1).release(0.05).gain(0.5).orbit(3))
mix(2, { monobass: 150 })
```

## Harmony and the chord part

- Slow harmony under fast drums. One chord a bar is the fastest these genres go; at 174 BPM that is one chord every 1.4 s.
- Future garage: a 4-bar loop voiced so three of the four upper voices stay where they are from chord to chord. The root is in the bass alone. The dominant is minor (v, not V). A quiet designed pad holds the chords, strings double its top two voices, a soft piano strikes them from the middle of the cue.
- UK garage: rootless 4-voice stabs, short, swung, off the kick, as a 2-bar cell. The second bar pushes the next chord in on the 15th 16th and the following bar then skips its beat 1. Two common tones stay through three of the chords.
- Liquid drum and bass: major 7th and minor 9th voicings. Play a 4-bar phrase twice and end the second pass on a major V (C7 in F minor) so the loop lifts back to its start. Comp like a player: the full chord on beat 1 and on the "and" of 3, the top two voices alone on two other 16ths.
- `rhodes` is the usual stab and comp sound and needs a credit. Without one use `grand_pedal`, `felt_piano` or `vibraphone`.

```js
setcpm(174 / 4)
const full = "<[ab3,c4,eb4,f4] [bb3,c4,f4,g4] [g3,bb3,eb4,f4] [c4,eb4,g4,ab4] [ab3,c4,eb4,f4] [bb3,c4,f4,g4] [g3,bb3,eb4,f4] [bb3,db4,e4,g4]>"
const top = "<[eb4,f4] [f4,g4] [eb4,f4] [g4,ab4] [eb4,f4] [f4,g4] [eb4,f4] [e4,g4]>"
const keys = (p) => p.s("grand_pedal").clip(0.95).release(0.25).hpf(250).room(0.25).roomsize(2.5).orbit(3)
$: keys(note(full).struct("x@3 ~@7 x@4 ~@2")).gain(0.5).pan(0.3)                  // full chord on 1 and on the "and" of 3
$: keys(note(top).struct("~@3 x@3 ~@8 x@2")).velocity("[.62 .75]").gain(0.5).pan(0.7)   // top voices between
$: note("<db2 eb2 c2 f1 db2 eb2 c2 c2>").s("sine").clip(0.96).gain(0.5).orbit(2)        // the last bar is C7, the major V
```

## Hook or riff

- Future garage: a chopped voice. A cell of 2 to 4 notes on the swung 16ths, a 2-bar phrase in which the second bar answers the first, one scoop per phrase, a quiet echo three 16ths later on the far side. Most of each bar is rest. A continuous synth lead does not belong here.
- UK garage: write the riff before the chords. A 2-bar call and answer on a designed VA pluck (`patches.md` 3.5, and the block under Sound), a ladder stab or a recorded mallet: few pitch classes, repeated notes allowed, mostly the same slots, the same opening every time; double stops and an octave answer are fine. It enters in the second section, its ending changes in the last one, and it reaches its highest note once. A `pluck:*` string model only with one of those rendered beside it: a hook on `pluck:nylon` was heard as "the synths part sounds too ai".
- Liquid drum and bass: the keys are the tune. A designed pluck phrase may enter at the second drop as a call and an answer over the 8-bar loop; a counter-line shares the keys' rhythm and contour.
- The hook repeats exactly for 8 bars. Change its last one or two notes at a seam, not in every bar.
- One or two rhythmic ideas carry a piece; a third only from played instruments. Here the kit is busy, so keep the pitched parts to the riff and the bass, with the chords as short stabs or a held bed. The synth pieces that passed had 6.5 to 8.2 pitched 16th slots a bar over riff, comp, bass and pad together; the ones that failed had 10.4 and 10.8 from three busy figures.

```js
setcpm(135 / 4)
const cell = note("<[~ ~ f#5 ~ ~ ~ e5 ~ ~ d5 ~ ~ b4 ~ ~ ~] [~ ~ f#5 ~ ~ a5 ~ f#5 ~ ~ e5 ~ d5 ~ ~ ~]>").swingBy(0.28, 8)
$: cell.penv("<[0 0 -2 0 0 0 0 0 0 0 0 0 0 0 0 0] 0>").pattack(0.001).pdecay(0.09).psustain(0)   // one scoop per phrase
  .off(3 / 16, (x) => x.mul(velocity(0.32)).pan("[0.9 0.1]"))
  .s("gm_choir_aahs").begin(0.04).clip(1.6).release(0.09).hpf(350).lpf(6000).pan("[0.3 0.7]*4").gain(0.75).room(0.35).roomsize(4).orbit(5)
$: s("<[bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~] [bd ~ ~ ~ ~ ~ bd ~ ~ ~ bd ~ ~ ~ ~ ~]>").bank("RolandTR909").orbit(1)
```

The hook that passed was this one: `gm_choir_aahs` started 4 % into the recording and cut short, so its slow attack and its sustain are never heard. `vox_chop` is a recorded short "ah" for the same job. Neither works as a held part.

## Sound: patches that worked

- Organ bass: two drawbar-like sources above the sub, a `triangle` an octave up and a `square` a twelfth up, each through `ftype("ladder")` with a short velocity-scaled envelope and `oscphase(0)`, a 12 ms noise key click, and `chorustype("juno1")` on the organ layers alone. The sub stays a mono sine with `oscphase(0)`.
- Pad: a `pulse` with slow width modulation (`pwm(0.28)`, `pwmrate(0.37)`) through `ftype("ota")` with `lpkey(0.4)` and `chorustype("juno2")`, an octave above the stabs, very quiet, ducked by the kick. No listener verdict sits on this pad alone; under a house-like groove the tested bed is the `jpsaw` pad through the OTA filter (`patches.md` 3.1). Not the chillwave Juno pad (a saw with `subosc` and a PWM pulse with the slow chorus): it sat in a piece marked AI-made and in both failed chill house pieces.
- Designed VA pluck riff (`patches.md` 3.5): a `sawtooth` and a `square` 7 cents apart through `ftype("ladder")` with `lpenv(1.9)` over 100 ms, an amp decay near 0.32 s with a release long enough not to chop, and a sine body under them.
- Kick: a machine kick for the click, a sine at the root with `penv(24)` for the body, a 20 ms band-passed noise burst for the knock.
- Space: a plate under 1.5 s on keys, pad and hook, with `roompre` near 0.02 and `roomhp` near 450. Delay as a throw on a phrase's last note. No crackle or hiss bed: noise beds were heard as murk.

```js
setcpm(132 / 4)
const b = note("<[g1@3 g2@3 g1@2 ~@2 d2@2 ~ g1 a1@2] [c2@2 ~ c2 ~@2 c3@2 c2@2 ~ g1@2 ~ d2@2]>").swingBy(0.34, 8)
const organ = (p) => p.legato(1).glide(0.045).oscphase(0).attack(0.003).decay(0.22).sustain(0.45).release(0.06)
  .ftype("ladder").lpf(1200).res(0.12).lpenv(2.4).lpdecay(0.12).lpkey(0.5).lpenvvel(0.7).chorus(0.5).chorustype("juno1")
$: organ(b.add(note(12)).s("triangle")).mono(1).gain(0.3).orbit(2)                    // drawbar an octave up
$: organ(b.add(note(19)).s("square")).mono(3).gain(0.17).orbit(2)                     // drawbar a twelfth up
$: b.s("white").attack(0.0005).decay(0.012).sustain(0).lpf(3500).hpf(600).gain(0.05).orbit(2)   // key click
$: b.s("sine").oscphase(0).analog(0.3).legato(1).mono(2).glide(0.045).decay(0.4).sustain(0.75).release(0.06).gain(0.56).orbit(2)
```

```js
setcpm(132 / 4)
$: note("<[d5,f5,a5] [d5,eb5,g5] [d5,f5,g5] [d5,f5,a5]>").s("pulse").pwm(0.28).pwmrate(0.37)
  .attack(0.25).decay(1).sustain(0.7).release(0.6).ftype("ota").lpf(sine.rangex(1300, 2800).slow(8).cont()).res(0.1).lpkey(0.4).hpf(500)
  .chorus(0.7).chorustype("juno2").gain(0.15).room(0.3).roomtype("plate").roompre(0.03).roomhp(500).orbit(6)   // pad
const riff = note("<[~ ~ d5 f5@2 ~ g5@3 ~ f5 d5@2 ~@3] [~@6 bb4 c5@4 ~@5]>").swingBy(0.34, 8)
const pl = (p) => p.oscphase(0).attack(0.002).decay(0.32).sustain(0.06).release(0.14)
  .ftype("ladder").lpf(600).res(0.2).lpenv(1.9).lpdecay(0.1).lpkey(0.3).lpenvvel(0.7)
$: pl(riff.s("sawtooth")).gain(0.5).orbit(4)
$: pl(riff.add(note(0.07)).s("square")).gain(0.3).orbit(4)
$: riff.s("sine").oscphase(0).decay(0.2).sustain(0.12).release(0.1).gain(0.9).orbit(4)
```

## Form: ranges and shapes

There is no form template on this page. A piece that followed one genre form bar for bar was called "it sucks",
and its next version "clearly AI made". Something plays in the first two seconds, and the build has to be heard.
Choose the form from the use of the video (its length, the second where it has to open up, whether a voice
speaks) and vary it. The shapes below are ones human cues take, not a plan to fill in.

Ranges measured on 12 human upbeat library tracks (7 minimal tracks where they differ), the middle 80 % of them.
Levels and patterns are read from separated stems, so read them as rough.

| measure | human range | what it means for a cue |
|---|---|---|
| 4-bar block level range | 2.8 to 15 dB (median 5); minimal 0.3 to 10.7 | the loudest block about 8 dB over the quietest in a building cue; the pieces called naive had 3 |
| fewest stems sounding in a bar | 0 to 2 (median 1) | an intro or a break without the drums or the bass |
| bar the drums and the bass enter | 1 to 10 and 1 to 9 (median 4.5 each) | the kick and the bass arriving together is the first move |
| composite 16th slots | 9 to 15 (median 12) | |
| kicks that start a bass note | 0.01 to 0.40 (median 0.10) | |
| snare off the backbeat | 0.05 to 0.25; minimal 0.12 to 0.50 | ghosts, a rim call and answer |
| endings | upbeat: 7 fade, 3 hard, 2 ring out of 12; minimal: 4 ring, 2 fade, 1 hard of 7 | see "Endings" |

Shapes:

```text
garage, 132 to 135 BPM, about 26 bars   1-2   stabs or pad, swung hats, the hook's first notes; no kick, a low-pass opening
                                        3-10  kick, snare, bass and chord part: the full 2-step
                                       11-18  the riff enters; pad and one more percussion voice from bar 15
                                       19-20  break: kick out, bass held, a rising snare run on the last two beats
                                       21-26  everything, the riff with its changed ending, fading over the last 2 bars

garage, riff first                      1-4   the riff alone over a filtered pad, rims
                                        5-12  the kit and the organ bass arrive together
                                       13-14  two beats empty, then the stabs alone with the hats
                                       15-22  the full groove; the riff's last phrase ends on the root and rings

liquid drum and bass, 174, 33 bars      1-4   keys and pad; the kick enters in bar 2 under a low-pass; a snare roll into 5
                                        5-12  drop: full kit, sub, comping keys
                                       13-20  the same with the lead and the ride added; bar 20 stops on beat 4
                                       21-24  no drums, no bass: piano chords, strings; 16th snares rise through 24
                                       25-33  drop again, with strings; the master fades over the last 2 bars

liquid drum and bass, short             1-8   keys, pad and the break layer, the kick from bar 3
                                        9-20  drop: full kit and sub; the bass rests the last two beats of bar 20
                                       21-22  the keys' phrase alone, ending on the major V, ringing
```

- Hold whole parts back and let them arrive together.
- For 30 s keep a short intro, one 8-bar section, a 2-bar break and 4 bars of everything. For 60 s repeat the full
  section once more with one part added.
- Mark each seam with a different device, used once: a snare run, two empty beats, a `swell` into the downbeat, a
  crash.

### Endings

End the way human tracks end: the drop playing on while the master fades, a soft resolution, or a phrase that
rings out. Of 60 human library tracks measured, 29 fade, 15 ring out and 16 end hard. The listener heard designed
endings as the tell: "the ending part of ai-made usually very deliberate, not as natural as human-made", and of a
piece whose last hit had a sub drop and a dub echo, "I almost think C is human made until I hear the ending part."
A big final hit belongs only to a cue that calls for one. The render does not fade for you: write the fade on the
master fader (`engine-controls.md`, "Endings").

```js
setcpm(174 / 4)
const kit = stack(s("bd ~ ~ ~ ~ ~ ~ ~ ~ ~ bd ~ ~ ~ ~ ~"), s("~ sd ~ sd"), s("hh*8").velocity("[.5 1]*4").gain(0.35)).bank("RolandTR909")
const roll = s("sd*16").bank("RolandTR909").velocity(saw.range(0.15, 0.95)).hpf(250).gain(0.4)
const sub = note("<f1 db2 eb2 c2>").s("sine").gain(0.5)
$: arrange([15, kit], [1, kit.mask("1 1 1 0")], [3, silence], [1, roll], [13, kit], [8, silence]).orbit(1)
$: arrange([15, sub], [1, sub.mask("1 1 1 0")], [4, silence], [13, sub], [8, silence]).orbit(2)
master({ gain: arrange([31, "1"], [2, saw.range(1, 0).slow(2)], [8, "0"]) })   // the drop plays on; bars 32-33 fade
```

## What the blind tests said

One listener judged each piece without knowing its origin; "passed" means it was not marked as machine-made.

- Future garage: passed, and it was the one synth-led piece of its round that did. Its hook was the short chopped voice sound above.
- UK garage: marked machine-made twice. The organ bass patch improved the sound, but the writing was called naive both times. The second version was a one-chord vamp whose measured numbers matched a human track, and it was still naive. The genre needs a strong riff and a build that is heard.
- Liquid drum and bass: rated usable (5 of 5) and marked machine-made. Of the versions the listener preferred the clear one ("clear and with beat feeling") to one made to sound more live.
- Minimal drum and bass: not yet heard beside human tracks. One 32-bar drop was written three ways and heard unlabelled, in step, at one loudness. The listener kept a cast drop (a family of five basses taking turns, as above), named it the one that held attention best, and named the drop with one bass line throughout the weakest. The two cast versions, with and without a sub under the answers, were "too similar". The single-line version had a stab riff and the cast versions had none, so how much of the verdict is the cast and how much is the riff's absence is a hypothesis.

## Typical mistakes

Read these as limits, not as a list of things to add: a model told what good music contains put all of it everywhere and was heard as less human than before.

- A kick on every beat, or a clean open hat on every off-beat. Fix: two kicks a bar, accents on the last 16th of the beat.
- Every hit on the grid, or swing on the hats alone. Fix: one swing amount on every voice except the kick and the backbeat.
- Ghost snares as loud as the backbeat, or in a row of three. Fix: quieter, darker, sparse.
- A chord in root position on beat 1 of every bar over a root-per-bar sub. Fix: stabs off the kick, held common tones, a bass with its own rhythm.
- A one-chord vamp with no riff over it. Fix: write the riff, then decide the chords.
- A lead that plays in every bar and wanders over many pitches. Fix: a short cell that repeats, with rests.
- Sections of 4 bars that all sound equally full. Fix: 8-bar sections and parts held back for the return.
- Minimal drum and bass with one bass sound through the whole drop, and parts entering at 8-bar seams as the only change. Fix: a family that takes turns in the bass seat, in blocks of 16 bars.
- A held pad or choir from General MIDI, or a held voice sample. Fix: the designed pad; voices as short chops.
- A crackle or hiss bed, long reverb on the drums, a played kit for realism. Fix: dry machines and a short plate on the music.
- A pure sine sub with nothing above it. Fix: a filtered saw an octave up.
- The music buried under drums and bass. Fix: keys and pad forward, drums nearly dry.
- The same crash and reverse cymbal at every seam. Fix: a different device at each seam, each used once.
- A final hit or a stop where nothing called for one. Fix: let the drop play on and fade, or let the last phrase ring out.
