# Cinematic and ambient: hopeful cinematic, hybrid trailer, cinematic piano and strings, ambient piano, minimal ambient electronica

Piano, strings and percussion that build, and the quiet pieces next to them, between 60 and 120 BPM.
A piece here reads as made by a person when it has a shape over time: a quiet opening that already holds the idea, whole layers that enter at 4- or 8-bar seams, one peak near the end, on a piano that is pedalled and strings that are bowed.

## At a glance

Bars for 30 / 45 / 60 s are the whole bars that fit the length. The ending happens inside them, with 3 to 5 s for the last notes to ring or fade: see "Endings" below. No genre of this family swings.

| Genre | Tempo | Bar; bars for 30 / 45 / 60 s | Swing | Kit | Bass | Harmony | Hook |
|---|---|---|---|---|---|---|---|
| Hopeful cinematic | 96 to 104 | 2.35 s at 102; 12 / 18 / 25 | none | no kit: a sine low drum, `kit_rim`, `kit_hat` ticks; `taiko_ens` and a `timpani` roll at the lift | a sine plus a low-passed triangle under the low strings, from the big move on | a 4-bar loop of 3 chords, each change a beat early; the tonic waits for the last phrase | a violin tune in octaves, in the last 4 bars |
| Hybrid trailer | 96 to 120 | 2.00 s at 120; 14 / 22 / 29 | none | `taiko_ens`, `timpani`, `impact`, `riser`, `reverse_cymbal`; quiet machine hats if any | a synth pulse on the root plus a sine sub; no bass in the bar before the hit | a minor loop, 2 bars a chord; one chord from outside the key at the lift | minimal: a rising scale or one repeated note, in three octaves at the climax |
| Cinematic piano and strings | 76 to 88 | 2.93 s at 82; 10 / 15 / 20 | none | none until the build; then `taiko_ens`, ticks on `kit_hat`, a `timpani` roll | the piano's left hand and the celli; a sine sub at the climax | a 4-bar loop whose 4th bar is different on every pass | the piano tune; violins take it in octaves at the climax |
| Ambient piano | 60 to 76 | 3.33 s at 72; 9 / 13 / 18 | none | none | the piano's left hand; celli on root and fifth | 4 chords, 1 or 2 bars each; one borrowed chord before the end | a motif of 2 to 6 notes around one repeated note |
| Minimal ambient electronica | 100 to 116 | 2.14 s at 112; 13 / 20 / 27 | none | `.bank("vosclean")` kick over a sine, a `body_perc` snap, `.bank("RolandTR909")` hats | a sine sub plus a dark saw through `ftype("ladder")`, mono, held roots | 4 chords, 2 bars each, one top note held | a mallet riff written as a rhythm part; no lead |

## Drums and percussion

- The piano genres open with no percussion. Percussion is a layer that arrives at the big move or the lift, not a bed from bar 1.
- Light percussion is three sounds in a 2-bar profile: a low drum on 1, the "and" of 2 and beat 4; a cross-stick on beat 2; soft ticks on 8ths. The low drum is a sine with a fast pitch drop; a clean machine kick high-passed at 350 Hz may add its click.
- No two drums land at the same instant. Give each layer its own `late` of 3 to 9 ms.
- `taiko_ens` holds big hits at `n` 0 to 2, medium at 3 to 5 and rim accents at 6 and 7. Rotate `n` so a repeated hit is never the same recording, and keep the big ones for the last section.
- A roll is a velocity ramp over the last half bar before a seam, on `timpani` or `kit_snare`. Use one roll into one seam.
- A trailer runs taiko 16ths with accents grouped 3+3+2, quiet at the start and growing. Most of the cue builds; nothing before the end comes close to the final hit, and nothing plays after it. A trailer for a reveal is the one cue in this family that calls for a final hit.
- Minimal ambient electronica has a straight machine kit. Its drums were measured beat-heavy (0.63 of drum energy on the beat) in the piece that was marked AI-made, so let the off-beat hats lead and put one kick of each bar off the beat.

```js
setcpm(102 / 4)
const ms = (x) => x * 102 / 240000                 // milliseconds -> cycles
// light percussion, a 2-bar profile: a low drum (a sine drop), a cross-stick on 2, soft ticks
$: velocity("<[.85 ~ ~ ~ ~ ~ .6 ~ ~ ~ ~ ~ .72 ~ ~ ~] [~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ .5 ~]>")
  .s("sine").note("d1").penv(24).pdecay(0.045).attack(0.002).decay(0.38).sustain(0).orbit(4)
$: velocity("<[~ ~ ~ ~ .7 ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~] [~ ~ ~ ~ .66 ~ ~ ~ ~ ~ .3 ~ ~ ~ ~ ~]>").s("kit_rim").late(ms(6)).hpf(250).orbit(4)
$: velocity("[.5 .32 .42 .3]*2").s("kit_hat").late(ms(3)).hpf(5500).gain(0.8).orbit(4)
// for the lift: medium taiko hits that rotate (n 3 to 5), 5 ms behind so no two drums land together
$: velocity("<[.6 ~ ~ ~ ~ ~ .42 ~ ~ ~ ~ ~ .5 ~ ~ ~] [.55 ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ .45 ~]>").s("taiko_ens").n("<3 4 5>")
  .late(ms(5)).room(0.16).roomtype("hall").roomsize(1.8).roomhp(400).orbit(4)
// a timpani roll that grows through the last half bar before a seam (here every 8th bar)
$: velocity("~@8 .25 .33 .41 .49 .57 .65 .73 .81").s("timpani").n("[4 8]*8").mask("<0!7 1>").orbit(4)
```

## Bass

- In the piano genres the bass is the piano's left hand and the celli. A separate bass enters at the big move: a sine on the roots with a low-passed triangle an octave up for small speakers, 4 ms behind, no reverb.
- That bass holds. It may pulse the root in 8ths off the downbeat in every second bar, and it pushes to the next root with the chords.
- A trailer has a synth pulse: 16ths on the root with one tone that follows the chord, accents 3+3+2. Design it as a patch (`ftype("ladder")`, `lpkey`, `lpenvvel`, `oscphase(0)`) and let its filter open across the build. It stays under the strings.
- In a trailer, take the bass out for the bar or two before the final hit. The hit is the low octave coming back.
- Minimal ambient electronica holds one root per chord on a sine with a dark saw above it, `mono` with a short `glide`, with one octave pop per loop.

```js
setcpm(120 / 4)
// trailer pulse: 16ths on the root with one tone that follows the chord, accents grouped 3+3+2
const pulse = note("<[d2 d2 a2 d2 d2 a2 d2 f2]*2 [d2 d2 bb2 d2 d2 bb2 d2 f2]*2>").velocity("[1 .5 .55 .95 .5 .55 .9 .6]*2")
$: pulse.s("sawtooth").oscphase(0).ftype("ladder").lpf(700).res(0.18).lpenv(2).lpdecay(0.09).lpkey(0.5).lpenvvel(0.8)
  .attack(0.002).decay(0.14).sustain(0.05).release(0.05).gain(0.5).orbit(5)
// the sub under it: one long root per chord, a sine plus a low-passed triangle an octave up
const roots = note("<d1 bb0>").slow(2)
$: stack(roots.s("sine").attack(0.015).decay(0.4).sustain(0.7).release(0.25).gain(0.6),
  roots.add(note(12)).s("triangle").attack(0.015).sustain(0.5).release(0.2).lpf(320).gain(0.27)).orbit(6)
mix(5, { lpf: saw.rangex(500, 5000).slow(8) })     // the pulse opens across 8 bars: the build is the filter, not new notes
```

## Harmony and the chord part

- Few chords, held long: 3 or 4 in the whole cue, 1 to 2 bars each, in one loop that repeats. Ambient changes chord on the downbeat. The hopeful build pushes every change one beat early.
- A hopeful cue can circle the fourth, sixth and fifth degrees and keep the tonic for the last phrase: the ending is then the one arrival of the piece, landing softly and left to ring.
- A trailer loop is minor and diatonic. Play one chord from outside the key once, at the lift: the major chord on the fourth degree, or a major chord a third away. A minor tonic going to the major chord on the flat sixth, over and over, is the worn version.
- Keep common tones in place. On the piano one high note repeats over every chord while two inner notes move by step. In the strings each voice is its own line, and a voice that keeps its note is tied through the change, not bowed again.
- The piano part is a rhythm part: a 2-bar figure (one busy bar, one sparse bar) on a 4-bar loop, with soft notes between the accents. The left hand is 10 to 12 ms behind the right.
- Variation is small: the 4th bar of the loop changes (a minor fourth-degree chord, a suspension that resolves, two borrowed major chords into the end) and the rest repeats.

```js
setcpm(96 / 4)
const ms = (x) => x * 96 / 240000
// D | F#m | E | D in A major, each change on beat 4 of the bar before; the tonic A waits for the last phrase
const lh = line([[1, 0, 8, 'd2', 0.6], [1, 8, 4, 'a2', 0.4], [1, 12, 12, 'f#2', 0.55], [2, 8, 4, 'c#3', 0.4], [2, 12, 12, 'e2', 0.55],
  [3, 8, 4, 'b2', 0.4], [3, 12, 12, 'd2', 0.55], [4, 8, 8, 'a2', 0.4]], { bars: 4 })
// right hand: C#5 repeats over all three chords (7th of D, 5th of F#m, 6th of E) while two inner notes move by step
const rh = line([[1, 2, 4, 'c#5', 0.46], [1, 8, 4, 'f#4 a4', 0.4], [1, 12, 6, 'f#4 a4', 0.5], [2, 2, 4, 'c#5', 0.46], [2, 12, 6, 'e4 g#4', 0.5],
  [3, 2, 4, 'c#5', 0.46], [3, 8, 4, 'e4 b4', 0.4], [3, 12, 6, 'f#4 a4', 0.5], [4, 2, 6, 'c#5', 0.44]], { bars: 4 })
const pno = (p) => p.s("grand_pedal").clip(1.5).release(0.9).rcurve(3).veltone(0.5).orbit(1)
$: pno(rh).pan(0.62)
$: pno(lh).late(ms(10)).pan(0.36)                                    // the left hand a hair behind the right
// strings, one line per voice: A3 and F#3 are tied through the change to F#m, the third voice moves
const voices = [[[1, 0, 28, 'a3', 0.5], [2, 12, 16, 'g#3', 0.5], [3, 12, 20, 'a3', 0.5]], [[1, 0, 28, 'f#3', 0.5], [2, 12, 16, 'e3', 0.5], [3, 12, 20, 'f#3', 0.5]],
  [[1, 0, 12, 'd3', 0.5], [1, 12, 16, 'c#3', 0.5], [2, 12, 16, 'b2', 0.5], [3, 12, 20, 'd3', 0.5]]]
$: stack(...voices.map((v) => line(v, { bars: 4 }))).add(note(-0.06)).s("strings_ensemble").attack(0.22).release(1.1).rcurve(3)
  .room(0.24).roomtype("hall").roomsize(2.4).roompre(0.03).roomhp(350).roomlp(7000).orbit(2)
```

## Hook, riff or tune

- The tune is small and late. In a build it plays in the last section: stepwise, long notes, a rest in every bar, its top note once. In a trailer a rising scale or one repeated note is enough.
- At the climax the same tune sounds in two or three octaves (violins, an octave below, the low strings). Doubling in octaves all the way through sounds synthetic; keep it for that section.
- Ambient piano has a motif of 2 to 6 notes that returns to one note which belongs to every chord. The pickup into it changes on each pass and the goal does not. One higher note, once, is the peak.
- The tune is a hair ahead of the accompaniment (3 to 10 ms, with `early`).
- A repeated-note mallet riff is the idiom of minimal ambient electronica, and the producer of the tested piece feared it "sounds like a ringtone". Give it a 2-bar figure with a different tail in each bar, accents at 3 or 4 levels, and take it out for the last section.

```js
setcpm(72 / 4)
// ambient piano: E5 belongs to all four chords (5th of Am, root of Em, 6th of G, 9th of Dm); the pickup changes, the goal does not
const lh = note("<[a2 e3 a3 ~ e3 ~]!2 [g2 b2 e3 ~ b2 ~]!2 [g2 d3 g3 ~ d3 ~]!2 [f2 a2 d3 ~ a2 ~]!2>").velocity("[.5 .36 .44 ~ .4 ~]")
const top = note("<[~ ~ c5 d5 e5@2] e5 [~ ~ b4 d5 e5@2] [e5@4 d5@2] [~ ~ b4 d5 e5@2] e5 [~ ~ a4 d5 e5@2] [f5@4 e5@2]>")
  .velocity("<.6 .5 .6 .5 .6 .5 .65 .55>")
const felt = (p) => p.s("felt_piano").clip(1.6).release(1.2).veltone(0.5).room(0.2).roomtype("hall").roomsize(2.2).roomhp(300).orbit(1)
$: felt(lh).pan(0.4)
$: felt(top).early(0.003).pan(0.58)                                  // the tune a hair ahead of the left hand
// second pass: celli hold root and fifth and each note swells; the one higher note (F5, bar 8 and 16) is the peak
$: arrange([8, silence], [8, note("<[a2,e3]@2 [g2,b2]@2 [g2,d3]@2 [f2,c3]@2>")]).add(note(-0.06)).s("strings_ensemble")
  .attack(1.2).release(2.5).gain(ramp(0.6, 1, 's')).room(0.3).roomtype("hall").roomsize(2.6).roomhp(350).orbit(2)
```

## Sound: instruments and playing that worked

- Piano: `grand_pedal` (recorded with the pedal down) for pedalled parts, with `clip(1.5)` so notes overlap, `release(0.9)`, `rcurve(3)` and `veltone(0.5)`. Velocities stay between 0.3 and 0.7 and no two neighbours are equal. Roll a full chord with `strum(0.014)`.
- Felt piano: `felt_piano` (pedal down, soft and dark, its mechanical noise kept) for ambient pieces, `felt_piano_up` (pedal up, short and dry) for chord hits in electronica. This family does not need `rhodes`, which needs a credit (CC BY) and so cannot be in a CC0 release; `felt_piano` and `vibraphone` are the CC0 stand-ins.
- Strings: `strings_ensemble` with `attack(0.22)` for chords, `attack(0.08)` for a tune and above 1 s for an ambient swell; `release(1.1)` or longer so a note never ends abruptly. A held note swells with a per-note ramp on `gain`. The worked pieces tune the strings 6 cents down to sit with the piano recordings. Violins in octaves are two lines: the upper louder and further left, the lower an octave down beside it.
- The hall goes on the strings (`room(0.24)`, `roomtype("hall")`, `roomsize(2.4)`, `roompre(0.03)`, `roomhp(350)`, `roomlp(7000)`), less on the piano (0.18), 0.08 to 0.16 on percussion, none on the bass. This family passed with that much room; other families did not.
- Movement is in the mix: the piano bus opens its `lpf` over the quiet opening, the string bus brightens in steps with the form.
- Never as a sustained part: `gm_pad_warm`, `gm_choir_aahs`, `gm_synth_choir`, or the credited voices. A pad in electronica is a designed patch: the `jpsaw` bed through `ftype("ota")` with `chorustype("juno1")`, held across each chord's bars, rootless and wide (`patches.md` 3.1). The chillwave Juno pad (a saw with `subosc` and a PWM pulse) is not recommended: it sat in a piece marked AI-made and in both failed chill house pieces.
- Ambient advice often asks for room tone, hiss and a long bright reverb with a long delay after it. Leave the noise out (`room_tone` and `tape_hiss` were heard as murk); a quiet darker echo of the tune on the other side is enough.

```js
setcpm(82 / 4)
// strings: 6 cents down, a slow bow, a swell inside every held note, the hall on this bus
const str = (p) => p.add(note(-0.06)).s("strings_ensemble").attack(0.22).release(1.1).rcurve(3)
  .room(0.24).roomtype("hall").roomsize(2.4).roompre(0.03).roomhp(350).roomlp(7000).orbit(2)
$: str(note("<[f2,c3] [e2,c3] [d2,a2] [bb1,f2]>")).gain(ramp(1.4, 2, 's')).hpf(45).lpf(3500).pan(0.66)        // celli and basses
const tune = note("<[~@8 f5@2 g5@2 a5@4] [~@4 g5@4 e5@8] [~@8 d5@2 f5@2 a5@4] [g5@8 ~@8]>")
$: stack(str(tune).attack(0.08).hpf(250).gain(2.2).pan(0.3), str(tune.add(note(-12))).attack(0.08).hpf(250).gain(1.7).pan(0.42))
$: note("<[f2 c3 g3 a3]*2 [e2 c3 g3 c4]*2 [d2 a2 f3 c4]*2 [bb1 f2 c3 d3]*2>").velocity("[.62 .36 .44 .5 .56 .34 .42 .48]")
  .s("grand_pedal").clip(1.5).release(0.9).rcurve(3).veltone(0.55).room(0.18).roomtype("hall").roomsize(2.2).pan(0.36).orbit(1)
```

## Form: ranges and shapes

There is no form template on this page. A piece that followed one genre form bar for bar was called "it sucks",
and its next version "clearly AI made". The idea is audible in the first bars, with no slow fade up; one loop
repeats while layers enter at seams. Choose the form from the use of the video (its length, the second where it
has to open up, whether a voice speaks over the middle) and vary it. The shapes below are ones human cues and
pieces that passed take, not a plan to fill in.

Ranges measured on human library tracks of the family (6 cinematic, 7 minimal), the middle 80 % of them. Levels
and patterns are read from separated stems, so read them as rough.

| measure | human range | what it means for a cue |
|---|---|---|
| 4-bar block level range | cinematic 2 to 29 dB (median 2.9); minimal 0.3 to 10.7 dB (median 1.2) | a build has to be heard: 6 dB or more between the quietest and the loudest block. The piece marked AI-made had 3.5 |
| fewest stems sounding in a bar | cinematic 0.5 to 2 (median 1.5); minimal 1 to 3 (median 2) | the opening has a layer or two out |
| bar the drums enter | cinematic median 4, up to 10; minimal bar 1 in most, up to 17 | percussion is a layer that arrives |
| bar the bass enters | cinematic median 8, up to 13; minimal 1 to 6 | the separate bass arrives at the big move |
| composite 16th slots | cinematic 9.5 to 16 (median 14); minimal 8 to 16 | |
| drum energy on the beat | cinematic 0.26 to 0.55; minimal 0.35 to 0.67 | the AI-marked electronica piece read 0.63 |
| harmony | read from audio, 1.2 to 3.5 bars a chord (median 1.9); 3 to 5 distinct chords in most | few chords, held |
| endings | cinematic: 4 fade, 1 ring, 1 hard of 6 (7 of 9 fade in a wider count); minimal: 4 ring, 2 fade, 1 hard of 7 | see "Endings" |

Shapes; the first four come from pieces that passed or were rated usable:

```text
hopeful cinematic, 50 s at 102        1-4    piano alone, growing (velocity 0.6 to 1 across the 4 bars)
                                      5-8    strings come in under the piano
                                      9-16   the big move: light percussion and the bass arrive
                                      17-20  the lift: violins take the tune in octaves, a soft taiko joins
                                      21     the tune's last phrase lands on the tonic, which no earlier bar has
                                             played; the percussion is out and the strings ring
cinematic piano and strings, 50 s     1-4    piano alone, celli from bar 3
at 82                                 5-8    strings in; the loop's 4th bar turns minor
                                      9-12   the motif moves up by step, pulse and drums build, a suspension resolves
                                      13-16  the theme in octaves, everything in, two borrowed major chords
                                      17     the last chord rings 3 s while the strings fade
ambient piano, 32 s at 75             1-4    piano and low strings
                                      5-8    the same again, violins double the tune, a glockenspiel an octave above its long notes
                                      9      one borrowed minor chord
                                      10     the last chord, held
minimal ambient electronica, 45 s     1-4    drums, piano chord hits, a pad whose filter opens
at 112                                5-16   the big move: sub bass and the mallet riff; ticks join at 13
                                      17-21  riff out; the loop plays on and fades over its last 2 bars
hybrid trailer for a reveal, 48 s     1-6    the pulse alone, its filter opening, over a low string drone
at 120                                7-14   taiko and strings arrive; the pulse rests for 8 bars of the cue
                                      15-21  everything, the ostinato growing; the bass out for the last bar
                                      22     the reveal: one hit, its tail, then nothing
```

- One or two big moves, placed at 8-bar seams, each a whole layer. Devices at seams are different each time and
  used once: a crescendo, a timpani roll, a reversed cymbal (`swell`), the low boom of a hit.
- Contrast is measured, and it was the weak point of the piece that was marked AI-made: its loudest and quietest
  4-bar blocks were 3.5 dB apart, where a human track of the genre had 7.3. Start with fewer layers and lower
  velocities than feels safe.

### Endings

End the way human tracks end. In this family that is mostly a fade of the music that keeps playing (7 of 9
cinematic library tracks), or a last phrase that lands and rings out, and ambient holds the last chord and the
motif's home note and adds no new notes. Of 60 human library tracks measured, 29 fade, 15 ring out and 16 end
hard. A hopeful build lost the pick on its ending, a composed close on the piano: "the ending part of ai-made
usually very deliberate, not as natural as human-made". A fade is written on the master fader
(`engine-controls.md`, "Endings").

The exception is a cue that calls for a hit, such as a trailer whose reveal lands on the last bar. A hybrid
trailer that ended on an impact, a big taiko hit and a short tutti was taken for the human track. The trailer's
last bars:

```js
setcpm(120 / 4)
// the last 4 bars of a trailer cue for a reveal: taiko growing, a riser, half a bar with no drums and no bass, one hit, nothing after it
const taiko = velocity("[1 .4 .45 .85 .4 .45 .8 .45]*2").s("taiko_ens").n("<3 4 5 4>*16").late("[0 .002 .001 .003]*4")
$: arrange([2.5, taiko.mul(velocity(saw.range(0.5, 1).slow(2.5)))], [0.5, silence], [1, s("taiko_ens").n(0)], [4, silence]).orbit(4)
$: arrange([1, silence], [2, s("riser").n(0).slow(2)], [5, silence]).hpf(300).gain(0.6).orbit(5)
$: arrange([3, silence], [1, stack(s("impact").n(2), note("d1").s("sine").penv(12).pdecay(0.12).decay(1.8).sustain(0).gain(0.5))], [4, silence]).orbit(6)
$: arrange([3, silence], [2, note("[d2,a2,d3,f3,a3]").s("strings_ensemble").slow(2).attack(0.05).release(2)], [3, silence])
  .room(0.3).roomtype("hall").roomsize(3).orbit(2)
```

## What the blind tests said

One listener judged every piece without knowing its origin. "Passed" means the piece was not marked as AI-made.

- Cinematic with piano and strings, later with light percussion, passed every time. Cinematic piano and strings was rated 5 of 5.
- The hybrid trailer passed (taiko and impacts, a synth pulse, strings), and so did ambient piano.
- Minimal ambient electronica was rated 4 of 5 and marked AI-made. The reason is not confirmed. What was measured: the weakest contrast of its round (3.5 dB between the loudest and quietest 4-bar blocks, against 7.3 in a human track of the genre) and beat-heavy drums (0.63 of drum energy on the beat). Its own producer worried about the repeated-note riff on vibraphone and felt piano.
- The family tolerates more room than the listener accepts elsewhere: a hall on the strings and little anywhere else. The listener still prefers clear production to realistic production, so noise beds and saturation stay out here too.
- Across two rounds, pieces carried by recorded acoustic instruments (piano, strings, electric piano, guitar, finger bass, horns) passed more easily than pieces carried by oscillator synths, until the synths were designed as patches.

## Typical mistakes

Read these as limits and defaults, not as things to add: a model that is told what good music contains puts all of it everywhere, and those pieces tested worse.

- Everything big from bar 1, or a peak in the middle that matches the end. Fix: fewer layers at the start, one peak, at the end.
- Flat contrast: every 4-bar block as loud as the next. Fix: remove layers from the opening until the blocks differ by 6 dB or more.
- A new layer every 2 bars, a new melodic idea per chord, or a chord change in every bar of an ambient piece. Fix: one idea, layers at 4- or 8-bar seams, each chord held 1 to 2 bars under a common top note.
- Piano chords with all notes at once and equal velocities, one broken-chord bar repeated identically. Fix: `strum`, accents on 1 and 3, two velocity bars that alternate.
- String notes cut short to stand in for short bows, or ending abruptly. Fix: long notes with a long `release`; leave fast figures to the piano or the pulse.
- Every string voice bowed again at every chord. Fix: tie the common tones.
- Percussion layers that hit at the same instant, or the same hit repeated. Fix: a `late` per layer, `n` rotated.
- In a trailer, notes after the final hit. Fix: the hit, its ring, empty bars.
- A designed final hit or a composed close on a cue that did not call for one. Fix: the music fades, or the last phrase lands and rings. Of the cinematic library tracks measured, 7 of 9 fade.
- A pad or choir from the General MIDI style sounds, a hall on every bus, a noise bed for warmth. Fix: strings or a designed patch; the hall on the strings; no noise.
- A riff that is one note in one rhythm for the whole cue. Fix: a 2-bar figure with two tails, out for the last section.
