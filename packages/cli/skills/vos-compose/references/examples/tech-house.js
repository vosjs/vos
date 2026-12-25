// Tech house: minimal tech house for a product UI demo (sleek, hypnotic, confident).
// 124 BPM, Bb minor, bar = 1.935 s; 23 bars of music + a final hit on bar 24 that rings to 48.0 s.
// Loop first: the full section (bars 9-16) was written and levelled as a loop; the cue holds the bass back to bar 9
// so the move lands. Notes: tech-house.md. Drum cells are written at 'c3' (an octave up and half as long: a note on
// an unpitched sample transposes from C2), as the listener heard them. Bars counted from 1.
// Every part is a 1-, 2-, 4- or 8-bar cell placed by arrange() blocks; nothing inside a part looks at the bar number.
//
//   bars  1-4   the riff (full, with its ghost notes), pad, a quiet sub, a rim on 2 (and 4)
//         5-8   kick, galloping swung 16th hats and the clap arrive; the bass stays sub-only
//               bar 8: clap fill, the kick leaves beat 4 (the gap before the move)
//         9-16  the move: the bass arrives whole, hats switch to off-beat open hats, the riff
//               thins to its accents, the pad's filter closes and opens across the 8 bars
//        17-22  galloping hats back over the off-beats, the pad open, a low tom joins
//        23     hats and tom out for a bar (iv chord); soft snare ghosts end each 4 bars from 12
//        24     final hit on Bb minor: kick, sub drop, pad, the riff's last note echoing out
// Harmony (chords of 2 + 4 + 2 bars): Bbm Bbm | Ab Ab Ab Ab | Ebm Ebm.
// The riff never changes pitch set (Bb Db F Ab); the chords move under it.
// Ear candy, one device each: clap fill + kick gap (8) | beat-repeat stutter of the riff (end of 16) |
// sub drop on the final hit (24) | the final riff note's echo (24).
// Buses: 1 drums | 2 bass | 3 pad | 4 riff | 5 tom | 6 fx | 9 silent sidechain key
const MODE = 'cue'                                       // 'loop' = bars 9-16 (+ the 17-22 layers), looped
setcpm(124 / 4)
const ms = (x) => x * 124 / 240000                       // milliseconds -> cycles
const SW = 0.22                                          // 16th swing on everything but the kick: odd 16ths ~27 ms late
const cell = (ev, bars) => line(ev, { bars })            // a loop written as [bar, step, len, notes, vel]
const cue = (...blocks) => arrange(...blocks, [8, silence])   // the form, then silence (arrange would loop to bar 1)
const hits = (slots, vel, bar = 1) => slots.map((s, i) => [bar, s, 1, 'c3', Array.isArray(vel) ? vel[i] : vel])
const NN = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
const nm = (m) => NN[m % 12] + (Math.floor(m / 12) - 1)

// ---------------------------------------------------------------- harmony
// pad: rootless, wide (19-20 semitones), the bass has the roots
const PAD = { Bbm: 'f3 db4 ab4 c5', Ab: 'eb3 c4 f4 bb4', Ebm: 'gb3 db4 f4 bb4' }
const ROOT = { Bbm: 34, Ab: 32, Ebm: 39 }                // Bb1, Ab1, Eb2
const LOOP = ['Bbm', 'Bbm', 'Ab', 'Ab', 'Ab', 'Ab', 'Ebm', 'Ebm']
// held across the bars of one chord (2, 4 and 2 bars), not re-struck every bar
const padEv = [[1, 0, 32, PAD.Bbm, 0.9], [3, 0, 64, PAD.Ab, 0.88], [7, 0, 32, PAD.Ebm, 0.9]]
const padLoop = cell(padEv, 8)

// ---------------------------------------------------------------- the riff (hook): a rhythm part, 2-bar cell
// accents off the kick (A: 2 7 11 | B: 2 7 10 13), ghosts on the same home note between them. Pitch set Bb Db F Ab:
// over Bbm it is m7, over Ab a 6/9sus4, over Ebm an m11. From bar 9 only the accents play.
const RIFF = [
  [1, 2, 3, 'bb4', 1], [1, 5, 1, 'bb4', 0.42], [1, 7, 2, 'f5', 0.9], [1, 9, 1, 'bb4', 0.45], [1, 11, 3, 'db5', 0.95], [1, 14, 1, 'bb4', 0.4],
  [2, 2, 3, 'bb4', 1], [2, 5, 1, 'bb4', 0.42], [2, 7, 2, 'f5', 0.9], [2, 10, 2, 'ab4', 0.85], [2, 13, 3, 'db5', 0.8], [2, 15, 1, 'bb4', 0.38],
]
const riffFull = cell(RIFF, 2)
const riffAcc = cell(RIFF.filter((e) => e[4] > 0.6), 2)
const riffEnd = cell([[1, 0, 4, 'bb4', 1]], 1)

// ---------------------------------------------------------------- bass: rolling swung 16ths around the kick
// one 2-bar rhythm on each chord's root (+ octave pops); bar 6 of the loop climbs Bb1 Db2 into Eb2, bar 8 steps
// C2 B1 down into Bb1. Kick slots left free except one soft downbeat per 2 bars.
const BR = [
  [1, 0, 2, 0, 0.45], [1, 3, 3, 0, 0.95], [1, 6, 1, 12, 0.7], [1, 7, 2, 0, 0.8], [1, 10, 3, 0, 0.9], [1, 14, 1, 0, 0.6], [1, 15, 1, 12, 0.55],
  [2, 2, 3, 0, 0.95], [2, 6, 1, 12, 0.65], [2, 10, 3, 0, 0.88], [2, 13, 3, 0, 0.85],
]
const bassBars = (root, b0, tail) => BR.map(([b, s, l, iv, v]) => [b0 + b - 1, s, l, nm(root + iv), v])
  .filter((e) => !(tail && e[0] === b0 + 1 && e[1] >= 13))
const bassEv = [
  ...bassBars(ROOT.Bbm, 1), ...bassBars(ROOT.Ab, 3), ...bassBars(ROOT.Ab, 5, true),
  [6, 13, 1, nm(ROOT.Ab + 2), 0.75], [6, 14, 2, nm(ROOT.Ab + 5), 0.85],                // Bb1 Db2: up into Eb2
  ...bassBars(ROOT.Ebm, 7, true),
  [8, 13, 1, nm(ROOT.Ebm - 3), 0.75], [8, 14, 2, nm(ROOT.Ebm - 4), 0.85],              // C2 B1: down into Bb1
]
const bassLoop = cell(bassEv, 8)
const bassEnd = cell([[1, 0, 6, 'bb1', 1]], 1)

// ---------------------------------------------------------------- drums
const kickLoop = cell(hits([0, 4, 8, 12], [1, 0.93, 0.97, 0.93]), 1)
const kickGap = cell(hits([0, 4, 8], [1, 0.93, 0.97]), 1)                       // bar 8: beat 4 left empty
const kickEnd = cell(hits([0], 1), 1)
// closed hats: the gallop, three swung 16ths and a rest per beat, off-beat loudest
const HHV = [0.5, 0.32, 0.66, 0]
const hhLoop = cell([0, 1, 2, 3].flatMap((q) => HHV.map((v, i) => [1, q * 4 + i, 1, 'c3', v * [1, 0.92, 0.97, 0.94][q]])).filter((e) => e[4] > 0), 1)
const ohLoop = cell(hits([2, 6, 10, 14], [0.7, 0.62, 0.74, 0.66]), 1)
// clap: beat 2 every bar, beat 4 every second bar
const clapLoop = cell([...hits([4, 12], [0.95, 0.9]), ...hits([4], [0.93], 2)], 2)
const clapFill = cell([...hits([4, 12], [0.95, 0.85]), [1, 14, 1, 'c3', 0.55], [1, 15, 1, 'c3', 0.75]], 1)   // bar 8
const rimLoop = cell([...hits([4, 12], [0.8, 0.7]), ...hits([4], [0.78], 2)], 2)                         // bars 1-4
const tomLoop = cell(hits([3, 9, 11], [0.7, 0.85, 0.6]), 1)
// soft snare ghosts that roll into each new 4-bar phrase
const ghostLoop = cell([[4, 7, 1, 'c3', 0.3], [4, 14, 1, 'c3', 0.42]], 4)
const endHit = cell(hits([0], 0.95), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:              1-4   5-7  8   9-16  17-22  23   24
const F = (MODE === 'loop')
  ? { kick: kickLoop, hh: arrange([8, silence], [8, hhLoop]), oh: ohLoop, clap: clapLoop, rim: silence, tom: arrange([8, silence], [8, tomLoop]), ghost: ghostLoop,
      sub: bassLoop, subGain: '0.56', mid: bassLoop, riff: riffAcc, pad: padLoop, padGain: arrange([8, '0.29'], [8, '0.31']), padLpf: arrange([8, saw.rangex(480, 1500).slow(8)], [8, sine.rangex(1300, 1700).slow(8)]), riffEcho: silence, drop: silence, stutter: [] }
  : {
    kick: cue([4, silence], [3, kickLoop], [1, kickGap], [15, kickLoop], [1, kickEnd]),
    hh: cue([4, silence], [4, hhLoop], [8, silence], [6, hhLoop], [2, silence]),
    oh: cue([8, silence], [14, ohLoop], [1, silence], [1, silence]),
    clap: cue([4, silence], [3, clapLoop], [1, clapFill], [15, clapLoop], [1, endHit]),
    rim: cue([4, rimLoop], [20, silence]),
    tom: cue([16, silence], [6, tomLoop], [2, silence]),
    ghost: cue([8, silence], [12, ghostLoop], [4, silence]),
    sub: cue([8, bassLoop], [8, bassLoop], [7, bassLoop], [1, bassEnd]),
    subGain: cue([4, '0.2'], [4, '0.28'], [16, '0.56']),            // the bass held back until bar 9
    mid: cue([8, silence], [8, bassLoop], [7, bassLoop], [1, silence]),
    riff: cue([8, riffFull], [15, riffAcc], [1, riffEnd]),
    pad: cue([8, padLoop], [8, padLoop], [7, padLoop], [1, cell([[1, 0, 12, PAD.Bbm, 0.9]], 1)]),
    padGain: cue([8, '0.28'], [8, '0.29'], [8, '0.31']),
    // the pad's filter: drifting in 1-8, closed at 9 and opening across the drop into 17, then drifting high
    padLpf: cue([8, sine.rangex(800, 1300).slow(8)], [8, saw.rangex(480, 1500).slow(8)], [8, sine.rangex(1300, 1700).slow(8)]),
    riffEcho: cue([23, silence], [1, riffEnd]),
    drop: cue([23, silence], [1, cell([[1, 0, 12, 'bb1', 1]], 1)]),
    stutter: [[15 + 13 / 16 + SW / 16, 1 / 32, 6, 0.7, 0, 0.88]],   // on the swung 16th 13 of bar 16
  }

// ---------------------------------------------------------------- sounds
// kick: machine click, a sine body tuned to Bb, a short noise knock
const kick = stack(
  F.kick.s('bd').bank('vosclean').speed(0.97).gain(0.28).hpf(90).lpf(7000),
  F.kick.s('sine').note('bb1').clip(0.26).attack(0.002).decay(0.13).sustain(0.75).release(0.08).penv(24).pdecay(0.03).gain(0.47),
  F.kick.s('white').bpf(1600).bpq(0.9).attack(0.0005).decay(0.013).sustain(0).gain(0.75),
).orbit(1)
const key = F.kick.s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)

const hats = F.hh.swingBy(SW, 8).s('hh').bank('vos909').veltone(0.6).cut(1).hpf(5500).gain(1.4).pan('[0.22 0.78]*8').orbit(1)
const ohats = F.oh.swingBy(SW, 8).s('oh').bank('vos909').veltone(0.5).cut(1).decay(0.16).sustain(0).hpf(5500).gain(1.05).pan(0.74)
  .room(0.16).roomtype('plate').roomsize(0.6).roomhp(4000).orbit(1)
// clap: 909 clap + snap a few ms apart, pushed 3 ms early; swing first, shift after
const clapSw = F.clap.swingBy(SW, 8)
const claps = stack(
  clapSw.s('cp').bank('vos909').hpf(450).gain(1.1).early(ms(3)).pan(0.38),
  clapSw.s('perc').bank('vosclean').hpf(700).gain(0.6).pan(0.68),
).room(0.2).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
const rims = F.rim.swingBy(SW, 8).s('rim').bank('vos909').veltone(0.5).hpf(500).gain(0.7).pan(0.4)
  .room(0.25).roomtype('plate').roomsize(1).roompre(0.015).roomhp(600).orbit(1)
const ghosts = F.ghost.swingBy(SW, 8).s('sd').bank('vos909').veltone(0.8).hpf(300).gain(0.9).pan(0.56)
  .room(0.2).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
const toms = F.tom.swingBy(SW, 8).s('lt').bank('vos909').veltone(0.6).speed(1.06).decay(0.14).hpf(120).gain(0.16)
  .pan('[0.5 0.5 0.5 0.32 0.5 0.5 0.5 0.5 0.5 0.66 0.5 0.4 0.5 0.5 0.5 0.5]').orbit(5)

// bass: sine sub (always) + a ladder-saw mid layer with a filter envelope (from bar 9); mono, ducked by the key
const sub = F.sub.swingBy(SW, 8).s('sine').oscphase(0).analog(0.3).attack(0.003).decay(0.22).sustain(0.85).release(0.08)
  .legato(1).gain(F.subGain).late(ms(2)).orbit(2)
const mid = F.mid.swingBy(SW, 8).s('sawtooth').oscphase(0).attack(0.002).decay(0.17).sustain(0.32).release(0.07)
  .ftype('ladder').lpf(380).res(0.25).lpenv(2.8).lpdecay(0.08).lpkey(0.5).lpenvvel(0.8).legato(0.92).gain(0.68).late(ms(2)).orbit(2)

// pad: JP supersaw through the OTA filter, slow filter drift, Juno chorus, short hall; a bed, well under the riff
const pad = F.pad.s('jpsaw').detune(0.22).ssmix(0.35).spread(1)
  .attack(0.5).decay(1.8).sustain(0.7).release(1.2)
  .ftype('ota').lpf(F.padLpf.cont()).res(0.1).lpkey(0.4).hpf(240)
  .gain(F.padGain).orbit(3).chorus(0.6).chorustype('juno1')
  .room(0.25).roomtype('hall').roomsize(1.4).roompre(0.025).roomhp(400)

// riff: saw + narrow pulse + a quiet sine octave through a resonant ladder; snappy velocity-scaled filter
// envelope (ghosts come out dark and short), cutoff drifting over 16 bars; light dotted-8th ping-pong
const riffTone = (p) => stack(
  p.s('sawtooth').oscphase(0).attack(0.002).decay(0.34).sustain(0.07).release(0.2),
  p.s('pulse').pw(0.3).add(note(-0.06)).attack(0.002).decay(0.3).sustain(0.05).release(0.18).mul(velocity(0.5)),
  p.add(note(12)).s('sine').attack(0.002).decay(0.11).sustain(0).release(0.06).mul(velocity(0.22)),
).ftype('ladder').lpf(sine.rangex(900, 1500).slow(16)).res(0.32).lpenv(2.6).lpdecay(0.085).lpkey(0.4).lpenvvel(0.9).hpf(220)
// the riff a little left, a Haas copy 12 ms later and 5 cents up on the right for width
const riffSw = F.riff.swingBy(SW, 8)
const riff = stack(riffTone(riffSw).gain(0.96).pan(0.32), riffTone(riffSw.add(note(0.05))).late(ms(12)).gain(0.53).pan(0.84))
  .delay(0.27).delaytime(0.37).delayfeedback(0.33).delaylp(3200).delayhp(600).pingpong(1)
  .room(0.12).roomtype('plate').roomsize(0.9).roompre(0.015).roomhp(500).orbit(4)
// the final note's echo: the same tone, a long dub feedback on its own bus
const riffEcho = riffTone(F.riffEcho).gain(0.5).pan(0.47).delay(0.55).delaytime(0.37).delayfeedback(0.56)
  .delaylp(2400).delayhp(500).pingpong(1).dry(0).orbit(6)
// the sub drop under the final hit: a sine diving an octave over 1.6 s
const drop = F.drop.s('sine').bend(ramp(0, -12, 'log', 1.6)).attack(0.005).decay(2.4).sustain(0).release(0.2).gain(0.42).orbit(6)

$: kick
$: key
$: sub
$: mid
$: pad
$: riff
$: riffEcho
$: drop
$: hats
$: ohats
$: claps
$: rims
$: ghosts
$: toms

// ---------------------------------------------------------------- mix
mix(1, { comp: -16, ratio: 2.5, compattack: 0.01, comprelease: 0.12, knee: 6, compmix: 0.6, width: 1.4 })
mix(2, { comp: -20, ratio: 2.2, sidechain: 9, compattack: 0.002, comprelease: 0.1, knee: 3, monobass: 150 })
mix(3, { comp: -22, ratio: 1.4, sidechain: 9, compattack: 0.003, comprelease: 0.15, knee: 4, peak: 850, peakdb: -3, peakq: 0.8 })
mix(4, { comp: -24, ratio: 2, sidechain: 9, compattack: 0.003, comprelease: 0.12, knee: 4, hpf: 180, ...(F.stutter.length ? { stutter: F.stutter } : {}) })
mix(5, { hpf: 100 })
mix(9, { gain: 0 })
master({ monobass: 120, lufs: -14 })
