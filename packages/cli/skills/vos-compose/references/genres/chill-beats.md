# Chill beats: lo-fi hip-hop, neo-soul and R&B groove, funk hip-hop, downtempo

Head-nod genres between 70 and 100 BPM: a kit, a finger bass, a keyboard and one melodic voice.
A piece here reads as made by a person when every instrument is played the way its player plays it (a kit with a pocket, a bass with ghosts and approach notes, rolled chords, a guitar or horn line with articulations) over one committed loop, in a clear and close mix.

## At a glance

Bars for 30 / 45 / 60 s are the whole bars that fit the length. The ending happens inside them, with room for the last notes to ring: see "Endings" below.

| Genre | Tempo | Bar; bars for 30 / 45 / 60 s | Swing | Kit | Bass | Harmony | Hook |
|---|---|---|---|---|---|---|---|
| Lo-fi hip-hop | 70 to 88 | 2.93 s at 82; 10 / 15 / 20 | kick and snare `swingBy(0.14, 4)`, hats `swingBy(0.24, 8)`; or one 16th swing of 0.2 to 0.3 on every part | `kit_kick`, `kit_snare`, `kit_hat`, dry, with a quiet `.bank("LinnDrum")` kick and snare under them | `bass_finger` or `bass_upright`: roots, one fill a bar | 2 to 4 seventh and ninth chords, 1 or 2 bars each, in a loop that avoids the tonic chord | a short answer line that rests half the time |
| Neo-soul, R&B groove | 80 to 95 | 2.67 s at 90; 11 / 16 / 22 | one 16th swing on every part: `swingBy(0.33, 8)` in the piece that passed, `swingBy(0.08, 8)` in the one that did not | the acoustic kit, dry and close: ghost snares, an open hat closing into beat 1 | `bass_finger` plus a sine sub: root on 1, a ghost, a half step into each change | 2 to 4 chords, 1 or 2 bars each, one top note held through all of them (a chord a bar was flagged once) | a guitar call and answer, in the second half of the cue |
| Funk hip-hop | 86 to 96 | 2.67 s at 90; 11 / 16 / 22 | kick and snare `swingBy(0.14, 4)`, hats and ghosts `swingBy(0.24, 8)`, bass, keys and horns `swingBy(0.2, 8)` | the acoustic kit with a `.bank("LinnDrum")` kick and snare under it for punch | `bass_finger` plus a sine sub, syncopated; the second pass changes its ending | a 2-bar loop of 2 or 3 chords | yes, the genre wants one: a `brass_stab` call and answer |
| Downtempo | 85 to 100 | 2.61 s at 92; 11 / 17 / 22 | hats `swingBy(0.16, 8)`, everything else straight | machines: `.bank("vosclean")` kick and hats, `.bank("RolandTR909")` snare with a `.bank("RolandTR808")` clap | `bass_finger` plus a sine sub, ducked lightly by the kick | 4 chords, 1 bar each, one top note held; 2 borrowed chords in a 2-bar middle | a guitar motif of 2 to 6 notes, answered higher once |

## Drums and percussion

- Write a 2-bar kit loop and repeat it. The kick plays 2 or 3 hits a bar; the kick on beat 1 is on the grid at full velocity and the others are softer. The second bar moves one kick.
- The snare sits on 2 and 4 and is late: 10 to 25 ms, with `late`. Ghost snares are few (2 a bar, never two in a row), at velocity 0.2 to 0.3, and darker and shorter than the backbeat: `veltone(0.8)` and `decay(0.1)`.
- Hats are 8ths with 3 or 4 velocity levels and a few soft 16ths between them. An open hat on the last 8th of the second bar closes into beat 1 when both share `cut(1)`.
- Swing is set per genre (the table). In the two hip-hop genres the bass and keys swing with the kit. Swing on the hats alone, under a straight band, was heard as a machine in another genre.
- The kit is dry: no reverb send on kick, snare or hats. On the drum bus, 2 to 3 dB of compression and nothing else.
- Lo-fi drums are dark. Get that from `lpf` on the hats near 10 kHz and a soft touch on the kit, not from `crush`, `coarse` or a noise layer.
- Downtempo uses a machine kit: a clean kick over a sine with a fast pitch drop, a machine snare with a clap 4 ms behind it, a rim and ghost snares that join a few bars in.

```js
setcpm(88 / 4)
const ms = (x) => x * 88 / 240000                  // milliseconds -> cycles
const SW8 = 0.14, SW16 = 0.24                      // 8th swing for kick and snare, 16th swing for hats and ghosts
// the velocity lane is the rhythm: 16 steps a bar, a rest where nothing plays
$: velocity("<[1 ~ ~ .62 ~ ~ ~ ~ ~ ~ .88 ~ ~ ~ ~ ~] [1 ~ ~ ~ ~ ~ ~ .7 ~ ~ .85 ~ ~ ~ ~ ~]>").s("kit_kick").veltone(0.4).swingBy(SW8, 4).orbit(1)
$: velocity("~ ~ ~ ~ .95 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~").s("kit_snare").veltone(0.5).late(ms(18)).orbit(1)
$: velocity("<[~ ~ ~ ~ ~ ~ ~ .26 ~ ~ ~ ~ ~ ~ ~ .22] [~ ~ ~ ~ ~ ~ ~ ~ ~ .24 ~ ~ ~ .28 ~ ~]>").s("kit_snare")
  .veltone(0.8).decay(0.1).late(ms(10)).swingBy(SW16, 8).orbit(1)          // ghosts: darker, shorter, behind the beat
$: velocity("[.85 .2 .5 ~ .75 ~ .55 .22]*2").s("kit_hat").veltone(0.5).decay(0.07).hpf(3800).cut(1).swingBy(SW16, 8).early(ms(4)).orbit(1)
mix(1, { comp: -18, ratio: 2.5, compattack: 0.015, comprelease: 0.12, knee: 6 })
```

## Bass

- Use `bass_finger` with a sine playing the same notes under it: the sample's fundamental is weak. Low-pass the bass between 480 and 700 Hz and the sine near 180 Hz, with the sine at about a third of the level.
- The bass sits 2 to 6 ms behind the kick, and the bus is mono below 140 Hz (`monobass`).
- Lock the downbeat to the kick and nothing else. A bass that doubled nearly every kick was one of the measured tells in another genre.
- One bar holds: the root on 1, a fifth or octave, one ghost a 16th long at velocity 0.3 to 0.35, and a half step into the next root on the last 8th. Note lengths differ. One fill a bar is the limit.
- A slide is a bend into a downbeat, written on its own line so it does not touch the other notes. Use it on one or two notes of the loop.
- On the second pass change the ending of the line, or let its last bar walk down to the first root. Keep the rest.

```js
setcpm(88 / 4)
// [bar, 16th, length, note, velocity]: a fifth, the octave held, one ghost, a third, a half step into the next root
const plain = line([
  [1, 3, 3, 'd2', 0.7], [1, 6, 4, 'g2', 0.85], [1, 10, 1, 'g1', 0.32], [1, 11, 3, 'bb1', 0.72], [1, 14, 2, 'b1', 0.74],
  [2, 3, 3, 'g2', 0.7], [2, 6, 4, 'c3', 0.85], [2, 10, 1, 'c2', 0.32], [2, 11, 3, 'e2', 0.72], [2, 14, 2, 'f#1', 0.74]], { bars: 2 })
const slid = line([[1, 0, 3, 'g1', 1], [2, 0, 3, 'c2', 1]], { bars: 2 })      // the roots on 1, slid into from a half step below
const finger = (p) => p.s("bass_finger").attack(0.003).release(0.06).clip(0.88).lpf(520).veltone(0.4)
const sub = (p) => p.s("sine").attack(0.005).decay(0.3).sustain(0.3).release(0.06).clip(0.88).lpf(180).gain(0.3)
$: stack(finger(plain), finger(slid).bend(ramp(-1, 0, 'exp', 0.06)), sub(plain), sub(slid)).late(0.002).orbit(2)
mix(2, { monobass: 140 })
```

## Harmony and the chord part

- Commit to one loop of 2 to 4 chords and repeat it literally for 8 to 16 bars. A new colourful chord every bar with no repeat was heard as a beginner.
- Hold chords where the genre allows: 1.5 to 2 bars or more a chord. The lo-fi and neo-soul pieces that were flagged both kept a chord-a-bar clock (about 1.1 bars a chord). A neo-soul piece with a chord a bar passed on other sounds, so the clock is a suspect, not a proven cause; if you keep a chord a bar, write it down as a doubt.
- Chords are ninths, thirteenths and altered dominants. Neo-soul and downtempo take a dorian key, where the major chord on the fourth degree is the colour. A lo-fi loop floats when it never lands on the tonic chord.
- Voice the right hand without the root, four notes between about G3 and A4, the upper extensions close together. Hold one top note through every chord and move the inner voices by step. A stack of thirds from the root, moved in parallel, is a tell.
- `chord("...").voicing()` drops several chord types without a warning. Write the notes, or use `lead()`.
- The comp is a rhythm: the chord on 1, a softer restrike on the "and" of 3, sometimes a ghost on the last 16th. Push about half of the changes an 8th early. All of them pushed is as mechanical as none.
- Roll every chord with `strum`, 8 to 15 ms a note, and turn one roll in four downward with `strumdir`.
- On a repeat, switch one chord (a dominant replaced by the one a half step above the target). Do not change the progression.

```js
setcpm(88 / 4)
// Gm9 | C13 | Ebmaj9#11 | D7#9b13 without roots: A4 stays on top for three chords and rises a half step on the dominant
const V = { Gm: 'bb3 d4 f4 a4', C: 'bb3 d4 e4 a4', Eb: 'g3 d4 f4 a4', D: 'f#3 c4 f4 bb4' }
const comp = line([
  [1, 0, 7, V.Gm, 0.8], [1, 10, 3, V.Gm, 0.5], [1, 14, 8, V.C, 0.78],      // C13 pushed an 8th early
  [2, 10, 3, V.C, 0.5], [2, 15, 1, V.C, 0.32],
  [3, 0, 7, V.Eb, 0.8], [3, 10, 3, V.Eb, 0.5], [3, 14, 8, V.D, 0.78],      // D7 pushed an 8th early
  [4, 10, 4, V.D, 0.55]], { bars: 4 })
const keys = (p) => p.s("felt_piano_up").strum(0.012).strumdir("<up up down up>").veltone(0.5).release(0.4).hpf(140)
$: keys(comp).pan(0.26).gain(0.45).orbit(3)                                // take one
$: keys(comp).add(note(0.04)).late(0.002).pan(0.78).gain(0.3).orbit(3)     // take two: 4 cents up, 5 ms late, quieter
$: note("<g1 c2 eb2 d2>").s("bass_finger").lpf(520).orbit(2)
```

## Hook, riff or tune

- Funk hip-hop needs its hook. Neo-soul and downtempo take a guitar line. Lo-fi takes an answer line at most.
- One or two rhythmic ideas carry a piece; a third only from played instruments. This family is played by recorded players (kit, finger bass, keys, guitar or horns), so a comp, a bass line and a hook can live together, each a simple repeating figure with holes for the others. On synths keep to two.
- The hook plays in the second half of the cue, for about 8 bars, and it rests: half of its bars' time is silence.
- Write a 4-bar call and answer: the same opening twice, a different ending the second time. Keep it within about an octave, mostly by step, with tensions on strong beats that resolve by step. A line made of chord tones alone sounds assembled.
- Repeat the hook exactly. Change its ending at a seam, nothing else.
- A guitar line is written in three lines, one per way of playing: picked notes on `guitar_jazz`, hammer-ons on `guitar_hammer` (no pick attack), and goal notes slid into with `bend`. Long notes get a delayed vibrato (`vibdelay`, `vibrise`). Dead strokes between phrases come from `guitar_mute`.
- A horn hook is short `brass_stab` notes, 3 ms ahead of the band; the long note that ends a phrase falls with `.bend(ramp(0, -2.5, 'exp'))`.

```js
setcpm(88 / 4)
const ms = (x) => x * 88 / 240000
// a 4-bar call and answer: the same three-note opening twice, a new ending the second time, half of it rest
const pick = line([[1, 10, 1, 'd5', 0.62], [2, 2, 1, 'f5', 0.66], [2, 3, 2, 'd5', 0.7], [2, 6, 5, 'c5', 0.74],
  [3, 10, 1, 'd5', 0.64], [4, 2, 1, 'bb5', 0.7], [4, 6, 2, 'a5', 0.66], [4, 8, 6, 'g5', 0.74]], { bars: 4 })
const hammer = line([[1, 11, 1, 'f5', 0.6], [3, 11, 1, 'f5', 0.62]], { bars: 4 })
const slide = line([[1, 12, 4, 'g5', 0.82], [3, 12, 4, 'g5', 0.84], [4, 3, 3, 'c6', 0.8]], { bars: 4 })
const take = stack(
  pick.s("guitar_jazz").veltone(0.4).release(0.14),
  hammer.s("guitar_hammer").release(0.1),
  slide.s("guitar_jazz").bend(ramp(-1, 0, 'exp', 0.07)).vib(5).vibmod(0.12).vibdelay(0.3).vibrise(0.3).release(0.16))
$: take.hpf(220).lpf(3800).pan(0.7).orbit(4)
$: take.add(note(0.05)).late(ms(11)).pan(0.22).postgain(0.75).orbit(4)      // the double: 5 cents up, 11 ms late, quieter
```

## Sound: instruments and playing that worked

- Every piece of this family that passed had recorded instruments in front: electric piano, finger bass, guitar or horns, an acoustic kit or clean machines.
- The electric piano of those pieces is `rhodes` (also reached as `gm_epiano1`). It needs a credit (CC BY), so a CC0 release cannot use it. The CC0 stand-ins are `felt_piano_up` (short and dry), `felt_piano`, `piano` or `grand_pedal`, `vibraphone`, or the synth patch below. None of the stand-ins has been through a blind test in this family.
- The `rhodes` recording is dark and mono. High-pass it between 140 and 260 Hz, and either layer a quiet `grand_pedal` high-passed at 600 Hz for the attack, or lift the bus with `hshelf` at 2500 Hz.
- Width comes from two takes panned apart: the second 4 or 5 cents up, 5 to 11 ms late and quieter. On the keys bus, `autopan` at 1.2 Hz with `autopandepth` 0.25 to 0.35 is the stereo tremolo of the instrument.
- Space is close: no reverb on drums and bass, a short plate on keys and guitar (`room(0.14)` to `room(0.18)`, `roomtype("plate")`, `roomsize(1)`, `roompre(0.015)`, `roomhp(400)`), one delay throw in the cue.
- A synth pad is optional under the keys. If there is one, use the `jpsaw` bed through the OTA filter with the Juno chorus (`patches.md` 3.1), held across each chord's bars, 2 to 3 dB under the drums. Not the chillwave Juno pad (a saw with `subosc` and a PWM pulse): it sat in a piece marked AI-made and in both failed chill house pieces.
- Leave out `vinyl_crackle`, `tape_hiss`, `room_tone`, saturation on every bus and master `wow`. The usual lo-fi advice asks for them; in the blind tests they were heard as murk.

```js
setcpm(88 / 4)
// a synth electric piano for a CC0 release: a sine whose FM bark dies fast, a short high tine, velocity to tone
const body = (p) => p.s("sine").fmh(1).fmi(1.6).fmdecay(0.35).fmsustain(0.1).attack(0.004).decay(1.8).sustain(0.2).release(0.4)
// the tine is on another source name, so strum rolls each layer by itself
const tine = (p) => p.s("triangle").fmh(14).fmi(0.5).fmdecay(0.06).fmsustain(0).attack(0.002).decay(0.5).sustain(0).release(0.2).gain(0.25)
const ep = (p) => stack(body(p), tine(p)).veltone(0.6).strum(0.012).hpf(120).lpf(4500).gain(0.5).orbit(3)
$: ep(note("<[bb3,d4,f4,a4] [bb3,d4,e4,a4] [g3,d4,f4,a4] [f#3,c4,f4,bb4]>").velocity("<.8 .6 .75 .65>"))
mix(3, { autopan: 1.2, autopandepth: 0.3, chorus: 0.3 })
```

## Form: ranges and shapes

There is no form template on this page. A piece that followed one genre form bar for bar was called "it sucks",
and its next version "clearly AI made". Finish one loop of all parts, then choose the form from the use of the
video (its length, where it has to open up, whether a voice speaks over the middle) and build the cue from literal
copies of the loop. Parts enter and leave whole, at 4- or 8-bar seams. The shapes below are ones human cues take,
not a plan to fill in.

Ranges measured on 12 human chill library tracks, the middle 80 % of them. Levels and patterns are read from
separated stems, so read them as rough.

| measure | human range | what it means for a cue |
|---|---|---|
| 4-bar block level range | 0.2 to 6.4 dB (median 1.1) | this family moves little in level: the moves are entries, the hook, a thinner bar |
| fewest stems sounding in a bar | 0 to 3 (median 2) | a bar or two with the drums or the bass out |
| bar the drums and the bass enter | bar 1 in nearly all; the drums up to 8, the bass up to 5 | the groove is there at once, or after a short keys intro |
| composite 16th slots | 7 to 16 (median 10) | a laid-back groove can use fewer slots |
| kicks that start a bass note | 0.06 to 0.46 (median 0.28) | lock beat 1, apart elsewhere |
| snare off the backbeat; snare ghosts | 0 to 0.44 (median 0.12); 0.08 to 0.60 (median 0.21) | a few ghosts, never three in a row |
| hat 16th swing | from straight to over 50 ms | swing the band together, or play straight |
| harmony | read from audio, 1.0 to 4.1 bars a chord (median 1.2); 3 to 5 distinct chords | short turnarounds read as changes |
| endings | 5 hard, 4 fade, 3 ring out of 12 | see "Endings" |

Shapes of cues in this family, the first three from pieces that passed:

```text
funk hip-hop, 30 s at 90     1      keys loop low-passed, hats, a snare pickup
                             2-5    the beat drops: drums, bass, keys
                             6-9    the horn hook: call, then answer with a new ending
                             10-11  the answer lands on the tonic; the band thins to keys and bass, which ring
downtempo, 45 s at 92        1-2    keys, the guitar motif, kick, bass, 8th hats
                             3-10   snare in; a pad from 5, a rim from 7
                             11-12  kick out, two borrowed chords, the motif answered higher
                             13-16  pad out, a mallet doubles the motif's goal notes, the guitar's top note
                             17     the last chord rings 3 s
neo-soul, 30 s at 88         1      a turnaround bar: the last two chords of the loop
                             2-5    the groove: kit, bass, keys, muted guitar stabs on off-16ths
                             6-9    the guitar hook, a ride joins; a tom fill led into it
                             10-11  a tag on two chords, the last chord rings
lo-fi, 45 s at 82            1-2    keys alone, low-passed
                             3-10   kit and bass; the answer line from 7, resting half the time
                             11-12  the kit drops to hats and rim, the bass holds
                             13-15  the loop again, fading over its last 2 bars, unresolved on the loop's first chord
```

- One or two big moves a cue: the band's entry and the hook's entry. The intro shows the idea in the first 2 or 3
  bars.
- Mark 2 to 4 moments, each with a different device, each used once: a low-passed first bar, a snare drag into the
  hook, the hook's last note thrown into an echo, a reversed cymbal into the return.

### Endings

End the way human tracks end: the last phrase landing and ringing out, a soft resolution, or the loop fading while
it keeps playing. Of 60 human library tracks measured, 29 fade, 15 ring out and 16 end hard. The listener heard
designed endings as the tell: "the ending part of ai-made usually very deliberate, not as natural as human-made",
and of a piece that ended on a hit with a sub drop and a dub echo, "I almost think C is human made until I hear the
ending part." A lo-fi cue may end on the loop's first chord and stay unresolved. A fade is written on the master
fader (`engine-controls.md`, "Endings"). Add empty bars after the last chord so `arrange` does not loop back inside
the render.

```js
setcpm(90 / 4)
// every part's sections add up to the same 21 bars: 1-2 drums | 3-6 + bass and keys | 7-14 + the hook | 15-18 hook out,
// the kit stops after beat 2 of bar 18 | 19 keys and bass alone on the tonic, soft, ringing | 20-21 empty
const kit = stack(velocity("1 ~ ~ .6 ~ ~ ~ ~ ~ ~ .85 ~ ~ ~ ~ ~").s("kit_kick"), velocity("~ ~ ~ ~ 1 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~").s("kit_snare").late(0.007))
const bass = (n) => note(n).s("bass_finger").lpf(500)
const keys = (n) => note(n).s("felt_piano_up").strum(0.012).gain(0.5)
const hook = note("<[~@10 d5 f5 g5@4] [~@2 f5 d5@2 ~ c5@5 ~@5]>").s("guitar_jazz")
$: arrange([17, kit], [1, kit.mask("1 1 0 0")], [3, silence])
$: arrange([2, silence], [16, bass("<g1 c2 eb2 d2>")], [1, bass("g1")], [2, silence])
$: arrange([2, silence], [16, keys("<[bb3,d4,f4,a4] [bb3,d4,e4,a4] [g3,d4,f4,a4] [f#3,c4,f4,bb4]>")],
  [1, keys("[g2,bb3,d4,f4,a4]").velocity(0.5)], [2, silence])
$: arrange([6, silence], [8, hook], [7, silence])
```

## What the blind tests said

One listener judged every piece without knowing its origin. "Passed" means the piece was not marked as AI-made.

- Funk hip-hop (electric piano, horns, finger bass) and downtempo (electric piano, guitar, finger bass) passed.
- Neo-soul passed once and failed once. The piece that passed: 88 BPM, a dorian key, altered dominants, one top note held through the chords, a 4-bar loop with a chord a bar. The piece that failed: 90 BPM, a two-chord vamp of a major ninth and a minor ninth with a chord a bar, acoustic kit, electric piano, jazz guitar, finger bass. The reason is not known. The chord-a-bar clock does not explain it by itself, since both had it. Hypotheses, none confirmed: the sound of the electric piano and jazz guitar recordings; the comping; the two-chord vamp, which has no dominant to pull the loop round; the swing, 0.08 where the piece that passed had 0.33.
- Lo-fi hip-hop was marked AI-made in every test that included it, and a human lo-fi track was marked AI-made once too, so the listener may distrust the genre. Known tells: General MIDI style sounds; a single-line guitar hook with no slides, bends, mutes or string noise ("guitar doesn't sound guitar"); murk when realism was pushed with rooms, saturation and noise ("like recorded in a live house or in a room"). A version with all space removed and its notes rewritten to satisfy a composition checklist was the least human of all.
- Across two rounds, pieces carried by recorded acoustic instruments passed more easily than pieces carried by oscillator synths, until the synths were designed as patches.
- The listener prefers clear production to realistic production, and picks the clear version even when another sounds more real. Realism has to come from the playing and the arrangement.

## Typical mistakes

Read these as limits and defaults, not as things to add: a model that is told what good music contains puts all of it everywhere, and those pieces tested worse.

- Noise beds, saturation on every bus, a room on the kit, bit reduction, tape wobble. Fix: remove them; a dark sound is a low-pass on one part.
- Everything dried to zero. Fix: keep the short plate on keys and guitar.
- A hook played like a keyboard line. Fix: write picks, hammer-ons, slides and dead notes on their own lines, or give the line to the keys.
- General MIDI style sounds, or a pad and choir, in front. Fix: recorded instruments, or a designed patch.
- A new chord every bar with no loop, or a different variation in every bar. Fix: one loop repeated; changes at seams, by parts entering or leaving.
- Block chords, all notes at once, in root position, on every downbeat. Fix: voicings without the root, `strum`, half the changes pushed.
- Bass on every kick, with one note length and no approach notes. Fix: lock beat 1, then a ghost, a held note, a half step into the change.
- Ghost snares as quieter copies of the backbeat, three in a row. Fix: `veltone`, a short `decay`, never two in a row.
- Even hat velocities, or swing on the hats alone in a hip-hop groove. Fix: 3 or 4 levels; swing the band together.
- A lead in every bar. Fix: the hook for 8 bars, resting half the time.
- Busy off-beat chops and an answer on every bar. Fix: a few parts, each with one simple repeating figure.
- Notes rewritten to satisfy a checklist. Fix: change one thing per revision and keep what works.
- Every part on from the first bar to the last. Fix: rest whole parts for bars at a time.
- A stop and a final hit where nothing called for one. Fix: let the last phrase land and ring, or let the loop fade.
