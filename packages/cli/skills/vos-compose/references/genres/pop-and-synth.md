# Pop and synth: indie electro-pop, feel-good indie pop, synth-funk, chillwave

Song-shaped genres between 88 and 132 BPM: a groove, a chord bed and one hook.
A piece here reads as made by a person when the hook repeats exactly over a groove whose parts do not all move together: each part keeps its own cell, the bass stays off the kick, and nothing is added that the groove does not need.

## At a glance

Bars for 30 / 45 / 60 s are the whole bars that fit the length. The ending happens inside them: see "Endings" below.

| Genre | Tempo | Bar; bars for 30 / 45 / 60 s | Swing | Kit | Bass | Harmony | Hook |
|---|---|---|---|---|---|---|---|
| Indie electro-pop | 100 to 124 | 2.00 s at 120; 15 / 22 / 30 | none; accents carry the feel | `.bank("RolandTR909")` or `.bank("LinnDrum")`, kick in layers, clap with a noise body, machine hats | sine sub on the root, a filtered saw on the off-beat 8ths with octave pickups | one loop of 4 chords, 1 bar each, voiced around a common tone | yes: a riff of about four notes around one anchor note |
| Feel-good indie pop | 116 to 132 | 1.90 s at 126; 15 / 23 / 31 | none; snare and claps a few ms late, hats 2 ms early | `kit_kick`, `kit_snare`, `kit_hat`, `realclaps`; `tambourine` in the lift | `bass_finger` roots and octaves on 3 + 3 + 2, a sine under it | an 8-bar loop of 3 or 4 chords with uneven lengths (a whole bar, then two half bars) | yes: a guitar riff in every bar |
| Synth-funk | 104 to 116 | 2.14 s at 112; 14 / 21 / 28 | hats, open hat and guitar, `swingBy(0.07, 8)` to `swingBy(0.1, 8)`; the rest straight | `.bank("LinnDrum")` kick, snare and clap, a sine under the kick, 16th hats | mono synth bass through `ftype("ladder")`: syncopated 16ths with octave pops | a two-chord vamp, 1 bar each, with a turnaround in every 4th bar | yes, and the genre fails without it: a 2-bar lead call and answer |
| Chillwave | 88 to 100 | 2.50 s at 96; 12 / 18 / 24 | none, or the whole kit together | `.bank("LinnDrum")`, snare 8 ms late with a gated room, a clap behind it | square through `ftype("ladder")` plus a sine: one 16th figure on the root, a new root each bar | a pad of two chords, 2 bars each, over the moving roots | a guitar riff on three pitch classes in every bar; a lead phrase once per 4-bar loop |

## Drums

- Electro-pop and chillwave use machines throughout, hats included. A recorded hi-hat in electro-pop was heard as not belonging.
- Feel-good indie pop is a played kit (`kit_kick`, `kit_snare`, `kit_hat`, `kit_tom`, `kit_crash`), as a 4-bar cycle: three bars with the kick on the 1st, 9th and 11th 16ths, one bar with the kick on the 1st, 7th, 9th and 15th and a snare pickup. Hats are 8ths leaning on the "and"s. `realclaps` double the backbeat 9 ms behind. The drums come in on beat 3 of the bar before the full band, with a pickup.
- Synth-funk: kick on 1, on the "a" of 2 and on 3, with a pickup every second bar. Snare and clap on 2 and 4, the clap 6 ms behind the snare. 16th hats on a four-level accent map, lightly swung.
- Chillwave: a 2-bar loop. Kick on 1, on the 7th and on the 10th 16th. Hats on the off-beat 8ths with two soft 16ths.
- The snare is not backbeat alone. Add one or two ghosts in the second bar of a pair, 10 dB down, in a different place each time and never three in a row. In human library tracks about one snare hit in five is off the backbeat.
- If you swing, swing the kit together. Swing on the hats alone was named by the listener as the thing that made a piece sound machine-made.
- A fill belongs to a seam. Use one per seam and a different one each time: a rising snare run, three toms, a pickup.

```js
setcpm(96 / 4)
const ms = (x) => x * 96 / 240000                                   // milliseconds to cycles
$: velocity("<[1 ~ ~ ~ ~ ~ .8 ~ ~ .85 ~ ~ ~ ~ ~ ~] [1 ~ ~ ~ ~ ~ .8 ~ ~ .85 ~ ~ ~ ~ ~ .45]>").s("bd").bank("LinnDrum").gain(0.65).orbit(1)
$: velocity("<[~ ~ ~ ~ .95 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~] [~ ~ ~ ~ .95 ~ ~ ~ ~ ~ .3 ~ 1 ~ ~ .35]>").s("sd").bank("LinnDrum")
  .late(ms(8)).hpf(150).gain(0.55).room(0.4).roomsize(1.2).roomgate(0.16).roomhp(400).orbit(4)       // late, ghosts in bar 2, gated room
$: velocity("~ ~ ~ ~ .95 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~").s("cp").bank("LinnDrum").late(ms(12)).hpf(900).gain(0.12).pan(0.54).orbit(4)
$: velocity("[~ ~ .6 .22 ~ ~ .55 ~ ~ ~ .6 .22 ~ ~ .5 ~]").s("hh").bank("LinnDrum").cut(1).hpf(6500).gain(0.34).orbit(4)
```

## Bass

- The bass has its own rhythm. It starts a note with the kick on the downbeat and almost nowhere else: in human library tracks about one kick in five starts a bass note, in our chillwave and synth-funk pieces that were marked machine-made it was three or four in five.
- Synth-funk: root on 1, a soft ghost, an octave pop on the 7th 16th, the minor 3rd on beat 3, and a chromatic step into the next chord on the last 16th. The second pass changes the tail, nothing else. Play it mono.
- Chillwave: the same 16th figure on the root in every bar (octave pops on the 6th and 12th 16ths), while the root changes each bar under a pad that changes every two.
- Feel-good indie pop: `bass_finger` roots and octaves on 3 + 3 + 2, leaving the kick's off-beat slots empty, one chord change pushed a 16th, one leading tone back into the loop. It may slide in at its entrance with `bend(ramp(-12, 0, 'exp', 0.14))`.
- Electro-pop: a sine holds the root while a filtered saw plays the off-beat 8ths, with an octave pickup at the end of the bar from the second section on. In the lift the bass may drive 8ths on a tonic pedal.

```js
setcpm(112 / 4)
const I = [[0, 2, 'b1', 1], [3, 1, 'b1', 0.4], [6, 1, 'b2', 0.85], [8, 2, 'd2', 0.9], [10, 1, 'b1', 0.6], [11, 1, 'a1', 0.45], [12, 2, 'b1', 0.85], [14, 1, 'd2', 0.7], [15, 1, 'd#2', 0.65]]
const IV = [[0, 2, 'e2', 1], [3, 1, 'e2', 0.4], [6, 1, 'e3', 0.85], [8, 2, 'd2', 0.9], [10, 1, 'e2', 0.6], [11, 1, 'b1', 0.5], [12, 1, 'd2', 0.75], [13, 1, 'e2', 0.7], [14, 1, 'f#2', 0.75], [15, 1, 'c#2', 0.6]]
const bar = (b, ev) => ev.map(([s, l, n, v]) => [b, s, l, n, v])
const bass = line([...bar(1, I), ...bar(2, IV)], { bars: 2 })
const moog = (p) => p.oscphase(0).attack(0.003).release(0.05).clip(0.92).ftype("ladder").lpf(700).res(0.45).rescomp(0.4).drive(0.3)
  .lpenv(2.6).lpdecay(0.11).lpsustain(0.15).lpkey(0.33).lpenvvel(0.75).veltone(0.5).orbit(2)
$: moog(bass.s("sawtooth")).mono(1).decay(0.18).sustain(0.55).hpf(45).gain(0.24)
$: moog(bass.s("square").add(note(0.09))).mono(1).decay(0.2).sustain(0.5).hpf(200).gain(0.06)    // 9 cents up, kept above 200 Hz
$: bass.s("sine").oscphase(0).mono(1).decay(0.3).sustain(0.75).release(0.05).clip(0.92).lpf(180).gain(0.34).orbit(2)
$: velocity("<[1 ~ ~ ~ ~ ~ ~ .8 .95 ~ ~ ~ ~ ~ ~ ~] [1 ~ ~ ~ ~ ~ ~ .8 .95 ~ .7 ~ ~ ~ ~ .55]>").s("bd").bank("LinnDrum").orbit(1)
```

## Harmony and the chord part

- Few chords, held. Synth-funk vamps on two (i9 and IV9). Chillwave is two pad chords of two bars each: a bed, not a progression. Pop loops 3 or 4 chords with uneven lengths. A new colour chord in every bar was called a beginner's writing.
- The lift keeps the chords. It adds parts, opens the register and raises the hook's ceiling by 2 to 5 semitones; it does not bring a new progression or a new key.
- Voice the chords around a note that stays: an add9 cluster with one common tone through three of four chords, guide tones held in funk stabs, one common top note over the piano in the lift. Spread a pad over about two octaves.
- Give each part its own rhythm. Feel-good indie pop: palm-muted 8ths on `guitar_stac` in two takes for the first half, open strums on `guitar_jazz` in two takes and high piano quarters in the lift. Synth-funk: stabs on 1, on the "a" of 2 and on the "and" of 3, one change pushed a 16th on every second pass, and once the hook plays the stabs sound in its rests alone. Electro-pop: a low-passed pad in three registers under a riff or an arpeggio.
- Push some changes, not all, and never the same way twice in a row.

```js
setcpm(126 / 4)
const sh = note("<[a2,e3,a3] [[d3,a3,d4] [e3,b3,e4]]>")              // root, 5th, octave: one chord, then two half-bar chords
const mute = sh.struct("x ~ x x x ~ x ~ x ~ x x x ~ x ~").velocity("[.9 0 .58 .36 .8 0 .6 0 .86 0 .58 .36 .8 0 .62 0]")
const take = (pan, late, cents) => mute.add(note(cents / 100)).s("guitar_stac").strum(0.005).veltone(0.5)
  .clip(0.9).release(0.04).hpf(140).lpf(2600).pan(pan).late(late).orbit(3)
$: take(0.2, 0, 0).gain(0.36)
$: take(0.8, 0.0047, -5).gain(0.32)                                   // the second take: 9 ms late, 5 cents down
```

## Hook or riff

- All four genres want a hook. Write it as a 1- or 2-bar cell with few pitches and repeated notes, repeat it exactly, and change its ending at a seam.
- A riff that is a rhythm part may play in every bar (the guitar riff of indie pop, the three-note riff of chillwave). A lead may not: in human library tracks a lead plays in under half the bars, uses about 4 pitches and repeats a quarter of its notes. A riff may use a few more pitch classes than that, with double stops and an octave answer; what makes it a riff is that it repeats.
- One or two rhythmic ideas carry a piece; a third only from played instruments. Feel-good indie pop carries three on recorded guitars, bass and a kit. On synths, two: the synth pieces that passed had 6.5 to 8.2 pitched 16th slots a bar over riff, comp, bass and pad together, the ones that failed 10.4 and 10.8 from three busy figures. Do not fill slots to reach a number.
- Feel-good indie pop: a 2-bar call played three times, then the call with a new ending, as an 8-bar loop that never stops. Play it as a guitar: picked notes on `guitar_jazz`, hammer-ons on `guitar_hammer`, a slide into a target with `bend`, dead notes on `guitar_mute`.
- Synth-funk: the lead enters in the second section as a call and an answer, both starting the same way. Keep it when you revise: the version that lost its hook lost two points.
- Chillwave: the riff's three pitch classes belong to both pad chords. The lead is one phrase in the last two bars of each 4-bar loop.
- Electro-pop: one anchor note with short higher neighbours that fall back to it; the 4th bar ends differently.

```js
setcpm(126 / 4)
const R1 = [[0, 3, 'e5', 0.92, 'p'], [3, 2, 'e5', 0.7, 'p'], [6, 3, 'c#5', 0.84, 's'], [10, 2, 'a4', 0.72, 'p'], [12, 1, 'b4', 0.66, 'p'], [13, 3, 'c#5', 0.76, 'h']]
const R2 = [[0, 3, 'e5', 0.88, 'p'], [3, 2, 'e5', 0.68, 'p'], [6, 2, 'f#5', 0.82, 'p'], [8, 3, 'e5', 0.86, 'p'], [11, 3, 'b4', 0.74, 'p']]
const by = (how) => line([R1, R2].flatMap((r, k) => r.filter((e) => e[4] === how).map(([s, l, n, v]) => [k + 1, s, l, n, v])), { bars: 2 })
$: by('p').s("guitar_jazz").veltone(0.4).release(0.1).gain(1.2).orbit(4)                                  // picked
$: by('s').s("guitar_jazz").bend(ramp(-1, 0, 'exp', 0.06)).veltone(0.4).release(0.1).gain(1.2).orbit(4)   // slid in from a half step below
$: by('h').s("guitar_hammer").release(0.08).gain(0.9).orbit(4)                                            // hammer-on
```

## Sound: patches that worked

- Pad (chillwave, electro-pop): the `jpsaw` bed through `ftype("ota")` with `lpkey`, a slowly moving cutoff and `chorustype("juno1")` (`patches.md` 3.1), each chord held across its bars, rootless and wide, 2 to 3 dB under the drums. The chillwave Juno pad that came before it (a `sawtooth` with `subosc(0.9)` on one side, a PWM `pulse` on the other) lifted one piece from 2 to 3 and that piece was still marked AI-made; both failed chill house pieces used it as their bed. It is not recommended.
- Bass (chillwave): a `square` through `ftype("ladder")` near 950 Hz with `res(0.22)`, `drive(0.15)`, `oscphase(0)` and `mono`, over a sine.
- Lead (chillwave): a narrow `pulse` with slow width modulation through `ftype("ladder")`, a `triangle` body, `vcodrift(1.5)`, late vibrato and `chorustype("juno2")`.
- Bass (synth-funk): the block under Bass. Stabs: a `sawtooth` on the left and a `pulse` 7 cents up on the right through `ftype("svf")` with a fast envelope scaled by velocity. Lead: two saws 6 cents apart through a driven `ftype("ladder")`, mono, no glide.
- Driven filters add 3 to 5 dB to a part: trim its `gain` after adding `drive`.
- Keys: `rhodes` needs a credit. Without one use `grand_pedal`, `felt_piano` or `vibraphone`.
- Space: guitars, stabs and lead share one short plate (`roomtype("plate")`, `roompre` near 0.015 to 0.03, `roomhp` near 450). Chillwave may add slow tape movement on the master; nothing else needs saturation.

```js
setcpm(96 / 4)
const pad = note("[c3,g3,a3,f4] [g3,d4,e4,a4]").slow(4)                              // two chords, 2 bars each, rootless and wide
$: pad.s("jpsaw").detune(0.25).ssmix(0.35).spread(1).attack(0.5).decay(1.8).sustain(0.7).release(1.2)
  .ftype("ota").lpf(sine.rangex(900, 1600).slow(8).cont()).res(0.1).lpkey(0.4).hpf(240)
  .chorus(0.6).chorustype("juno1").gain(0.24).orbit(3)                              // the bed, held across its bars
$: note("[f1 c2]").slow(4).s("sine").oscphase(0).attack(0.01).release(0.3).clip(1).gain(0.3).orbit(2)   // the roots under it
const sigh = note("~ ~ [~@6 c6@2 c6@3 a5@5] [~@4 d5@6 ~@6]").slow(4)                 // the lead: once per 4-bar loop
$: stack(sigh.s("pulse").pw(0.36).pwm(0.12).pwmrate(0.6).vcodrift(1.5).ftype("ladder").lpf(1700).res(0.15).lpkey(0.5).gain(0.17),
  sigh.s("triangle").vcodrift(1.5).gain(0.33)).attack(0.02).decay(0.4).sustain(0.8).release(0.25).glide(0.05)
  .vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).chorus(0.6).chorustype("juno2").orbit(6)
master({ wow: 6, wowrate: 0.45, flutter: 1.5 })
```

```js
setcpm(112 / 4)
const st = note("<[c#4,d4,f#4,a4] [b3,d4,f#4,g#4]>").struct("x@2 ~@5 x ~@2 x@3 ~@3")     // 1, the "a" of 2, the "and" of 3
const stab = (p) => p.attack(0.004).decay(0.2).sustain(0.28).release(0.08).ftype("svf").lpf(3100).res(0.25).drive(0.15)
  .lpenv(1.3).lpdecay(0.12).lpsustain(0.2).lpkey(0.5).lpenvvel(0.8).hpf(260).strum(0.004).orbit(3)
$: stab(st.s("sawtooth")).pan(0.15).gain(0.34)
$: stab(st.s("pulse").pw(0.42).add(note(0.07))).pan(0.86).gain(0.21)
const hook = note("<[~ ~ d5 e5 f#5@3 ~ e5 d5@2 ~ b4@3 ~] [~ ~ a4 b4@2 ~ g#4@4 ~ e4@3 ~@2]>")
const lead = (p) => p.attack(0.004).decay(0.3).sustain(0.65).release(0.08).clip(0.95).ftype("ladder").lpf(1700).res(0.3).rescomp(0.5).drive(0.35)
  .lpenv(1.6).lpdecay(0.2).lpsustain(0.35).lpkey(0.6).lpenvvel(0.7).hpf(250).vcodrift(1.5).vib(5.5).vibmod(0.14).vibdelay(0.22).vibrise(0.2).orbit(4)
$: lead(hook.s("sawtooth")).mono(1).gain(0.28)
$: lead(hook.s("sawtooth").add(note(0.06))).mono(2).gain(0.17)                 // its own mono group: both layers are saws
```

## Form: ranges and shapes

There is no form template on this page. A piece that followed one genre form bar for bar was called "it sucks",
and its next version "clearly AI made". Write one loop of every part and finish it first; then choose the form from
the use of the video (its length, the second where it has to open up, whether a voice speaks) and vary it. The
shapes below are ones human tracks use, not a plan to fill in.

Ranges measured on 12 human upbeat library tracks, the middle 80 % of them. Levels and patterns are read from
separated stems, so read them as rough.

| measure | human range | what it means for a cue |
|---|---|---|
| 4-bar block level range | 2.8 to 15 dB (median 5) | the lift has to be heard: a whole layer or two arriving together |
| fewest stems sounding in a bar | 0 to 2 (median 1) | an intro or a break where the drums or the bass are out |
| bar the drums enter | 1 to 10 (median 4.5) | a thin start of 2 to 8 bars is common |
| bar the bass enters | 1 to 9 (median 4.5) | often with the drums, as the first move |
| composite 16th slots | 9 to 15 (median 12) | from parts with their own cells, never by filling |
| kicks that start a bass note | 0.01 to 0.40 (median 0.10) | together on the downbeat, apart elsewhere |
| snare off the backbeat | 0.05 to 0.25 (median 0.14) | |
| hat 16th swing | -1 to 8 ms (median 3) | nearly straight; a swung piece swings the kit together |
| harmony | about 1.5 to 2.5 bars a chord; 3 to 7 distinct chords | read from audio: short turnarounds read as changes |
| a lead | in under half the bars | the riff may play in every bar, the lead may not |
| endings | 7 fade, 3 hard, 2 ring out of 12 | see "Endings" |

Shapes human cues take, for about 18 to 21 bars (40 to 45 s); scale by whole bars:

```text
band first, the lift on the same chords   1-4   the guitars alone, their bus opening a low-pass; the drums
                                                 come in on beat 3 of bar 4 with a pickup, the bass slides in
                                          5-12  the band: kit, claps, bass, riff; a tom fill into 13
                                         13-18  the lift: open strums in two takes, piano, tambourine;
                                                 the same chords, the same riff
                                         19-21  the riff's new ending, the band playing on as it fades

drums held back                           1-8   pad, bass and riff; the riff's filter opens; a snare pickup
                                          9-14  the drums arrive; the lead's phrase in the last 2 bars of each 4
                                         15-16  the bass figure stops, a held root swells under the pad
                                         17-18  the bass back, everything plays, fading over the last 2 bars

groove from bar 1, one 2-bar lift         1-2   drums and the turnaround stabs
                                          3-6   groove and stabs, then the hook as call and answer
                                          7-8   the lift: two held chords, the kick out, a snare run
                                          9-16  the hook again with one saved layer
                                         17     the hook's last phrase rings out on the tonic

payoff on a second                        1-n   the riff and the pad, thin, until the payoff bar
                                          n     drums, bass and the lift arrive together on its bar line
                                          n-end the full band to the end, fading
```

- For 60 s repeat the full section with one part added. For 30 s keep a short thin start, one section of the band
  and the lift.
- Use two to four small one-off events in a cue (a slide, a delay throw, a pickup, a `swell`), each a different
  device.

### Endings

End the way human tracks end: the music fading while it keeps playing, a soft resolution, or a phrase that rings
out. Of 60 human library tracks measured, 29 fade, 15 ring out and 16 end hard. The listener heard designed
endings as the tell: "the ending part of ai-made usually very deliberate, not as natural as human-made", and of a
piece that had passed for 46 s and then ended on a hit with a sub drop and a dub echo, "I almost think C is human
made until I hear the ending part." A big final hit belongs only to a cue that calls for one, such as a reveal on
the last bar. The render does not fade for you: write the fade on the master fader (`engine-controls.md`,
"Endings").

```js
setcpm(96 / 4)
const bars = (s) => '<' + s.replace(/\s/g, '').split('').join(' ') + '>'       // one character per bar: 1 plays, 0 rests
const pad = note("[c3,g3,a3,f4] [g3,d4,e4,a4]").slow(4).s("sawtooth").lpf(1300).attack(0.25).release(1).gain(0.2)
const bass = note("<a1 f1 c2 bb1>").struct("x@2 ~ x ~ x ~ x@3 x x@2 ~ x@2").s("square").lpf(900).gain(0.25)
const kit = stack(velocity("1 ~ ~ ~ ~ ~ .8 ~ ~ .85 ~ ~ ~ ~ ~ ~").s("bd"), s("~ sd ~ sd")).bank("LinnDrum").gain(0.6)
$: pad.mask(bars('1111 1111 1111 11 1111'))
$: bass.mask(bars('1111 1111 1111 00 1111'))                                    // out for bars 13-14: the one move
$: kit.mask(bars('0000 0000 1111 11 1111'))                                     // the drums held back to bar 9
master({ gain: arrange([16, "1"], [2, saw.range(1, 0).slow(2)], [8, "0"]) })    // bars 17-18: the loop fades
```

## What the blind tests said

One listener judged each piece without knowing its origin; "passed" means it was not marked as machine-made.

- Indie electro-pop: rated usable (5 of 5) and marked machine-made, "like music in video games". A recorded hi-hat was heard as not belonging to the genre. Of the versions, the clear one was the one the listener would use.
- Feel-good indie pop: passed. It had a guitar riff in every bar, a played kit entering in the middle of a bar, claps, finger bass, and piano in the lift.
- Synth-funk: the version with the designed mono bass and lead, the two-oscillator stabs and a hook was rated 4 of 5 for sounding human ("rhythm is better, not perfect but I would use"). A later version dropped the hook and filled the groove with off-beat chops, answering stabs in every bar and swing on every part. It fell to 2 of 5: "chaotic, messy, not a smooth music".
- Chillwave: marked machine-made, and the listener named the rhythm. Every part followed the same 2-bar cell, the hats alone were swung, and the bass played on every kick. The chorused pad helped the sound. Written again with the drums held back to bar 9, the bass out for 2 bars while a low synth swells, and each part a 4-bar loop gated by one lane, it rose from 3 to 4 of 5, and the human track beside it was still picked. Chillwave and synth-funk have not passed: treat a new piece there as an experiment.

## Typical mistakes

Read these as limits, not as a list of things to add: a model told what good music contains put all of it everywhere and was heard as less human than before.

- Every part changing on the same 2-bar cell. Fix: give each part its own cell length and its own slots.
- The bass on every kick. Fix: together on the downbeat, apart elsewhere.
- Swing on the hats alone. Fix: the whole kit, or straight.
- A snare on 2 and 4 and nowhere else. Fix: a ghost or two in the second bar of a pair.
- A new colour chord in every bar and a new progression at the lift. Fix: one loop; the lift adds parts and range.
- No hook, or a hook that is new every time. Fix: one cell, repeated exactly, with a changed ending at a seam.
- A lead in every bar, wandering over many pitches. Fix: about 4 pitches, repeated notes, rests in half the bars.
- Off-beat chops, answering stabs and percussion on every free 16th. Fix: few parts, each a simple repeating figure.
- A guitar line with no slides, hammer-ons or dead notes. Fix: write the articulations, and double the rhythm guitar in two takes.
- A recorded hi-hat or kit in electro-pop. Fix: machines.
- Bare oscillators as pad, bass and lead. Fix: the designed patches.
- A `pluck:*` string model on the hook. Fix: a recorded guitar, a designed VA pluck (`patches.md` 3.5), or render the model beside one of those and give a reason.
- Every part on from the first bar to the last. Fix: rest whole parts for bars at a time.
- A final hit or a hard stop where nothing called for one. Fix: let the loop fade, or the last phrase ring out.
- A pad as loud as the drums. Fix: 2 to 3 dB under them.
- A rewrite of a piece that works. Fix: change the measured fault and leave the rest.
- The same crash and reverse cymbal at every seam. Fix: a different device at each seam, each used once.
