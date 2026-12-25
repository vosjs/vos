// Chillwave, re-composed: a chillwave / dream-pop instrumental for a sunset lifestyle reel. 96 BPM, F major,
// 17 bars of 2.5 s + a final hit on bar 18 (42.5 s) ringing to 45 s. The sounds of chillwave-one-cell.js with the
// notes re-composed loop first: one 4-bar loop (a root a bar under a pad that changes every 2 bars), drums held
// back to bar 9, the bass out for 2 bars, each part gated by one lane. Notes: chillwave.md.
//
// arrangement:
//   1-4   pad + bass + guitar riff; the riff's filter opens over the 4 bars
//         snare pickup on bar 4, beats 3-4
//   5-12  + drums (2-bar loop); the lead sigh on loop bars 3-4 from bar 7
//   13-14 the bass pulse stops; a held root swells in under the pad
//   15-17 bass back, full
//   18    the loop stops on bar 18's downbeat: one hit, tails ring
setcpm(96 / 4)
const ms = (x) => x * 96 / 240000
// one lane per part: which bars it plays (1) or rests (0); whole parts enter and leave, nothing else changes
const bars = (s) => '<' + s.replace(/\s/g, '').split('').join(' ') + '>'
const ARR = {
  pad:   bars('1111 1111 1111 11 110 0'),
  padEnd: bars('0000 0000 0000 00 001 0'),
  riff:  bars('1111 1111 1111 11 111 0'),
  bass:  bars('1111 1111 1111 00 111 0'),
  hold:  bars('0000 0000 0000 11 000 0'),
  drums: bars('0000 1111 1111 11 111 0'),
  lead:  bars('0000 1111 1111 11 111 0'),
  fill:  bars('0001 0000 0000 00 000 0'),
  end:   bars('0000 0000 0000 00 000 1'),
}

// ---------- the loop (4 bars). Harmonic rhythm: the bass changes root every bar,
// the pad (its low synth) changes every 2 bars, and the pad's colour carries over bass changes. Bass A | F | C |
// Bb, pad F6/9 for bars 1-2 and C6/9 for bars 3-4 (each pad chord sits first on its own root, then over a bass
// note a step or a third away). What sounds: F/A | F6/9 | C6/9 | C6/9 over Bb (Bb lydian),
// I6 I V IV, the IV falling back to I6 at the loop seam: two colours, a bed rather than a progression. The pad is a
// wide stack (~21-24 semitones); the riff's A C D sits in both pad chords
const padEv = [[1, 0, 32, 'f2 c3 g3 a3 f4', 0.8], [3, 0, 32, 'c3 g3 d4 e4 a4', 0.8]]
// bass: the same 16th rhythm every bar on the root (octave pops on 5 and 11); half its notes on odd 16ths,
// on the kick only on the downbeat: a 16th pulse on the root that leaves the kick its slots
const ROOT = ['a1', 'f1', 'c2', 'bb1'], OCT = ['a2', 'f2', 'c3', 'bb2']
const BR = [[0, 2, 0, 0.95], [3, 1, 0, 0.6], [5, 1, 1, 0.7], [7, 3, 0, 0.75], [10, 1, 0, 0.5], [11, 2, 1, 0.75], [14, 2, 0, 0.7]]
const bassEv = []
for (let i = 0; i < 4; i++) for (const [k, len, o, v] of BR) bassEv.push([i + 1, k, len, o ? OCT[i] : ROOT[i], v])
// riff (clean guitar): a rhythm part on three pitch classes (A C D) held over every chord (3/5/6 over F,
// 13/1/9 over C, maj7/9/3 over Bb); hammer-ons on 3 and the pull-off on 11; loop bar 1 adds one high
// ping (C6), a bell note
const RIFF = [[0, 2, 'c5', 0.85, 0], [2, 1, 'a4', 0.55, 0], [3, 3, 'c5', 0.7, 1], [6, 2, 'c5', 0.7, 0], [8, 1, 'd5', 0.8, 0],
  [9, 2, 'c5', 0.6, 0], [11, 2, 'a4', 0.7, 1], [13, 3, 'c5', 0.6, 0]]
const pickEv = [], hamEv = []
for (let i = 0; i < 4; i++) for (const [k, len, n, v, h] of RIFF) (h ? hamEv : pickEv).push([i + 1, k, len, n, v])
pickEv.push([1, 10, 6, 'c6', 0.45])
// lead (soft synth): one sigh per loop, loop bar 3 into bar 4; it rests the other bars
const leadEv = [[3, 6, 2, 'c6', 0.75], [3, 8, 3, 'c6', 0.85], [3, 11, 9, 'a5', 0.9], [4, 4, 6, 'd5', 0.7]]
// drums: a 2-bar loop, straight. Kick 1, the "a" of 2, the "e" of 3; snare
// 2 and 4 with two ghosts in the second bar; hats on the off-beat 8ths with two 16th ghosts
const kick = "<[1 ~ ~ ~ ~ ~ 0.8 ~ ~ 0.85 ~ ~ ~ ~ ~ ~] [1 ~ ~ ~ ~ ~ 0.8 ~ ~ 0.85 ~ ~ ~ ~ ~ 0.45]>"
const snare = "<[~ ~ ~ ~ 0.95 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~] [~ ~ ~ ~ 0.95 ~ ~ ~ ~ ~ 0.3 ~ 1 ~ ~ 0.35]>"
const hats = "[~ ~ 0.6 0.22 ~ ~ 0.55 ~ ~ ~ 0.6 0.22 ~ ~ 0.5 ~]"

// ---------- sounds: the designed patches of chillwave-one-cell.js and its sampled guitar and LinnDrum
// pad: Juno-60 (DCO saw + square sub; DCO pulse with slow PWM), OTA 24 dB low-pass, Juno chorus I; ducked by the kick
const junoPad = (p, pan, g) => p.attack(0.25).decay(1.2).sustain(0.75).release(1.0)
  .ftype('ota').lpf(1300).res(0.2).lpenv(0.7).lpattack(0.5).lpdecay(1.2).lpsustain(0.4).lpkey(0.5).hpf(90)
  .chorus(1).chorustype('juno1').pan(pan).gain(0.8).postgain(g)
  .room(0.34).roomsize(2.2).roomhp(400).roompre(0.025).orbit(3)
const padLine = line(padEv, { bars: 4 }).mask(ARR.pad)
// part: pad
$: junoPad(padLine.s("sawtooth").subosc(0.9), 0.25, 0.22)
// part: pad
$: junoPad(padLine.s("pulse").pw(0.4).pwm(0.25).pwmrate(0.37), 0.75, 0.17)
// the pad's last chord (bar 17) is held only through the final downbeat (bar 18 beat 1), then releases
const padLast = line([[1, 0, 20, 'f2 c3 g3 a3 f4', 0.8]], { bars: 4 }).mask(ARR.padEnd)
// part: pad
$: junoPad(padLast.s("sawtooth").subosc(0.9), 0.25, 0.22)
// part: pad
$: junoPad(padLast.s("pulse").pw(0.4).pwm(0.25).pwmrate(0.37), 0.75, 0.17)

// guitar: clean archtop, chorus, dotted-8th ping-pong echo; a second take a few ms late on the other side.
// The filter opens over bars 1-4 (ear candy 1)
const riffCut = "<800 1050 1400 1800 1800!14>"
const gtrFx = (p) => p.attack(0.002).release(0.3).hpf(300).lpf(riffCut).chorus(0.6).chorusrate(0.7).chorusdepth(2.5)
  .delay(0.16).delaytime(0.469).delayfeedback(0.28).delaylp(2200).delayhp(500).pingpong(1).room(0.15).roomsize(1.6).roomhp(450).orbit(5)
const dbl = (p) => p.add(note(0.05)).late(ms(9)).pan(0.84).postgain(0.82)
const gtrRiff = line(pickEv, { bars: 4 }).mask(ARR.riff), gtrHam = line(hamEv, { bars: 4 }).mask(ARR.riff)
// part: guitar riff
$: gtrFx(gtrRiff.s("guitar_jazz").veltone(0.4).gain(0.7).postgain(1.4).pan(0.22))
// part: guitar riff
$: gtrFx(gtrHam.s("guitar_hammer").gain(0.7).postgain(2.7).pan(0.22))
// part: guitar riff
$: dbl(gtrFx(gtrRiff.s("guitar_jazz").veltone(0.4).gain(0.7)))

// bass: SH-101 / Juno-style mono (square through a ladder low-pass + sine), every note hits the same way
const bassLine = line(bassEv, { bars: 4 }).mask(ARR.bass)
const bassSq = (p) => p.s("square").oscphase(0).mono(1).attack(0.005).decay(0.3).sustain(0.6).release(0.08).clip(0.95)
  .ftype('ladder').lpf(950).res(0.22).drive(0.15).lpenv(1.2).lpdecay(0.15).lpkey(0.5).veltone(0.5).gain(0.18).orbit(2)
const bassSine = (p) => p.s("sine").oscphase(0).mono(1).attack(0.005).decay(0.3).sustain(0.85).release(0.08).clip(0.95).gain(0.27).orbit(2)
// part: bass
$: bassSq(bassLine)
// part: bass
$: bassSine(bassLine)
// the move at bars 13-14: the pulse stops and the roots hold (sine, swelling in)
// part: bass hold
$: bassSine(line([[1, 0, 16, 'a1', 0.8], [2, 0, 16, 'f1', 0.8]], { bars: 4 }).mask(ARR.hold)).attack(0.35).decay(0.1).sustain(1).release(0.3).gain(0.24)

// lead: soft Juno/Prophet-style synth (narrow pulse with PWM through a ladder, triangle body, quiet octave
// sine, VCO drift, late vibrato, Juno chorus II). Its last note before the bass drops out is thrown into a
// long echo (bar 12, ear candy 3)
const leadSyn = (p) => stack(
  p.s("pulse").pw(0.36).pwm(0.12).pwmrate(0.6).vcodrift(1.5).ftype('ladder').lpf(1700).res(0.15).lpenv(0.8).lpdecay(0.3).lpsustain(0.5).lpkey(0.5).gain(0.17),
  p.s("triangle").vcodrift(1.5).gain(0.33),
  p.s("sine").add(note(12)).gain(0.05),
).attack(0.02).decay(0.4).sustain(0.8).release(0.25).clip(1.02).glide(0.05)
  .vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).chorus(0.6).chorustype('juno2')
  .delay("<0.12!11 0.4 0.12!6>").delaytime(0.469)
  .delayfeedback("<0.3!11 0.55 0.3!6>").delaylp(2400).delayhp(500).pingpong(1)
  .room(0.18).roomsize(2).roomhp(500).roompre(0.03).orbit(6)
// part: lead
$: leadSyn(line(leadEv, { bars: 4 }).mask(ARR.lead))

// drums: LinnDrum (the 80s kit); snare with a short gated room and a clap a few ms behind it, laid back
// part: kick
$: velocity(kick).mask(ARR.drums).s("bd").bank("LinnDrum").gain(0.8).lpf(9000).orbit(1)
const duckTrig = (o, d) => velocity(kick).mask(ARR.drums).s("bd").bank("LinnDrum").gain(0).duck(o).duckdepth(d).duckonset(0.012).duckattack(0.22).orbit(9)
$: duckTrig(3, 0.45)
$: duckTrig(2, 0.15)
$: duckTrig(5, 0.15)
// part: snare
$: velocity(snare).mask(ARR.drums).s("sd").bank("LinnDrum").late(ms(8)).gain(0.55).hpf(150).room(0.4).roomsize(1.2).roomgate(0.16).roomhp(400).orbit(4)
// part: snare
$: velocity(snare).mask(ARR.drums).s("cp").bank("LinnDrum").late(ms(12)).gain(0.12).hpf(900).pan(0.54).orbit(4)
// part: hats
$: velocity(hats).mask(ARR.drums).s("hh").bank("LinnDrum").cut(1).gain(0.34).hpf(6500).lpf(11000).pan("[0.5 0.5 0.78 0.25 0.5 0.5 0.72 0.5 0.5 0.5 0.25 0.75 0.5 0.5 0.7 0.5]").orbit(4)
// snare pickup into the drums (ear candy 2), bar 4 beats 3-4, rising
// part: fill
$: velocity("[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ 0.4 ~ 0.55 0.6 0.75 0.9]").mask(ARR.fill).s("sd").bank("LinnDrum").late(ms(8)).gain(0.55).hpf(150)
  .room(0.4).roomsize(1.2).roomgate(0.16).roomhp(400).orbit(4)

// ---------- the end (bar 18): the loop stops on loop bar 2's downbeat; one hit of kick, bass and the riff's
// first note (the pad's F6/9 holds through the downbeat, padLast), then the tails (ear candy 4: the hard stop)
// part: end hit
$: velocity("[1 ~ ~ ~]").mask(ARR.end).s("bd").bank("LinnDrum").gain(0.8).lpf(9000).orbit(1)
// part: end hit
$: bassSine(note("[f1 ~ ~ ~]").mask(ARR.end).legato(0.6))
// part: end hit
$: bassSq(note("[f1 ~ ~ ~]").mask(ARR.end).legato(0.6))
// part: end hit
$: gtrFx(note("[c5 ~ ~ ~]").mask(ARR.end).legato(0.5).s("guitar_jazz").gain(0.7).postgain(1.4).pan(0.22))

// ---------- master: slow tape wow (a few cents) for the nostalgic drift; bass mono
master({ wow: 6, wowrate: 0.45, flutter: 1.5, monobass: 120 })
