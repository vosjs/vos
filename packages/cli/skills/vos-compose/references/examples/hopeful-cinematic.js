// Hopeful cinematic: a build for a non-profit story. Piano, strings, light percussion.
// 102 BPM, D major, 20 bars of 2.353 s + the final hit on bar 21 (47.06 s), ringing to 50 s.
// One big move: piano alone for 8 bars, then percussion and bass in together; see hopeful-cinematic.md.
// Bars counted from 1. Every part is a 1-, 2- or 4-bar cell placed by arrange()
// blocks; nothing inside a part looks at the bar number.
//
//   bars  1-4   piano alone, growing
//         5-8   strings come in under the piano
//         9-16  the big move: light percussion and the bass arrive
//        17-20  the lift: violins take a tune in octaves, a soft taiko joins (the brief says rising)
//        21     the hit on D, the first tonic of the piece, rings out
// Harmony: a 4-bar loop, IV for 8 beats, vi 4, V 4, every change a beat early: G G Bm A, the
// changes on beat 4 of the bar before. The cue never touches I until the final hit (IV -> I).
// Ear candy, one device each: the intro crescendo | a timpani roll into bar 9 | a reversed cymbal into 17 |
// the hit's low boom.
setcpm(102 / 4)
const ms = (x) => x * 102 / 240000                         // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })              // a loop written as [bar, step, len, notes, vel]
const hits = (slots, vel, bar = 1, note = 'c3') => slots.map((s, i) => [bar, s, 1, note, Array.isArray(vel) ? vel[i] : vel])
const nth = (s, i) => s.split(' ')[i]

// ---------------------------------------------------------------- harmony: one 4-bar loop
// chord at (bar of the loop, 16th): bar 1 G, Bm pushed on beat 4; bar 2 Bm, A on beat 4; bar 3 A, G on beat 4; bar 4 G
const chordAt = (b, s) => [['G', 'Bm'], ['Bm', 'A'], ['A', 'G'], ['G', 'G']][b - 1][s >= 12 ? 1 : 0]
// piano: right hand three chord tones under a repeated F#5 (maj7 of G, 5th of Bm, 6th of A); left hand roots
const RH = { G: 'd4 g4 b4', Bm: 'd4 f#4 b4', A: 'c#4 e4 a4', D: 'd4 f#4 a4' }
const TOP = 'f#5'
const LH = { G: 'g2 d3', Bm: 'b1 f#2', A: 'a1 e2', D: 'd2 a2' }

// ---------------------------------------------------------------- piano: a rhythm part, 2-bar figure on the
// 4-bar loop. Bar A (busy): 8ths, the top note on 2 and 8, the next chord pushed on 12.
// Bar B (sparse): the top on 2, two quick notes on 3-4, the push on 12. Soft 16ths around them: 1 3 11 13 (A), 7 15 (B).
const FIG_A = [[0, 'lo', 0.62], [1, 2, 0.26], [2, 'top', 0.5], [3, 1, 0.3], [4, 2, 0.4], [6, 1, 0.38], [8, 'top', 0.46], [10, 2, 0.38], [11, 1, 0.28], [12, 'lo', 0.58], [13, 1, 0.26], [14, 2, 0.36]]
const FIG_B = [[2, 'top', 0.48], [3, 2, 0.34], [4, 1, 0.38], [7, 2, 0.3], [8, 1, 0.32], [12, 'lo', 0.56], [14, 1, 0.34], [15, 2, 0.28]]
const rhNotes = (c, w) => (w === 'top' ? TOP : w === 'lo' ? nth(RH[c], 0) + ' ' + nth(RH[c], 1) : nth(RH[c], w))
const rhEv = [1, 2, 3, 4].flatMap((b) => (b % 2 ? FIG_A : FIG_B).map(([s, w, v]) => [b, s, s === 12 || s === 0 ? 3 : 2, rhNotes(chordAt(b, s), w), v]))
const rhLoop = cell(rhEv, 4)
// intro right hand: only the top note and the push (the figure's skeleton), so the intro can grow into it
const rhIntro = cell([1, 2, 3, 4].flatMap((b) => [[b, 2, 4, TOP, 0.42], [b, 12, 4, rhNotes(chordAt(b, 12), 'lo'), 0.5]]), 4)
// left hand: the root on 1 held, the fifth on 8, the next root pushed on 12 when the chord changes
const lhEv = [1, 2, 3, 4].flatMap((b) => [[b, 0, 8, nth(LH[chordAt(b, 0)], 0), 0.6], [b, 8, 4, nth(LH[chordAt(b, 8)], 1), 0.4],
  ...(chordAt(b, 12) !== chordAt(b, 0) ? [[b, 12, 4, nth(LH[chordAt(b, 12)], 0), 0.55]] : [])])
const lhLoop = cell(lhEv, 4)
const pianoEnd = cell([[1, 0, 16, RH.D + ' ' + TOP + ' d2 a2 d3', 0.7]], 1)

// ---------------------------------------------------------------- strings
// mid strings (violas, celli high): three voices, common tones tied (D3 and B3 through G -> Bm)
const MID = { G: 'd3 g3 b3', Bm: 'd3 f#3 b3', A: 'c#3 e3 a3', D: 'd3 f#3 a3' }
const LOW = { G: 'g1 g2', Bm: 'b1 b2', A: 'a1 a2', D: 'd2 d3' }
// held chords of one loop: G 0-12, Bm 12-28, A 28-44, G 44-64 (16ths from the loop start)
const SPANS = [[1, 0, 12, 'G'], [1, 12, 16, 'Bm'], [2, 12, 16, 'A'], [3, 12, 20, 'G']]
const voiceCell = (map, i, v) => {
  const ev = []
  for (const [b, s, l, c] of SPANS) {
    const n = nth(map[c], i), prev = ev[ev.length - 1]
    if (prev && prev[3] === n) prev[2] += l
    else ev.push([b, s, l, n, v])
  }
  return cell(ev, 4)
}
const midCell = (v) => stack(...[0, 1, 2].map((i) => voiceCell(MID, i, v)))
const lowCell = (v) => stack(...[0, 1].map((i) => voiceCell(LOW, i, v)))
const midEnd = cell([[1, 0, 16, MID.D, 0.75]], 1), lowEnd = cell([[1, 0, 16, LOW.D, 0.85]], 1)
// bass (from bar 9). Bar A of the 2-bar rhythm pulses the root in 8ths off the
// downbeat (2 4 6 8); the next root is pushed on 12 and held; bar B only holds, with a pickup on 12-14 into the loop.
const BR = { G: 'g1', Bm: 'b1', A: 'a1', D: 'd2' }
const bassCell = cell([
  [1, 2, 2, BR.G, 0.55], [1, 4, 2, BR.G, 0.5], [1, 6, 2, BR.G, 0.55], [1, 8, 4, BR.G, 0.5], [1, 12, 16, BR.Bm, 0.75],
  [2, 12, 6, BR.A, 0.75], [3, 2, 2, BR.A, 0.55], [3, 4, 2, BR.A, 0.5], [3, 6, 2, BR.A, 0.55], [3, 8, 4, BR.A, 0.5],
  [3, 12, 16, BR.G, 0.75], [4, 12, 2, BR.G, 0.5], [4, 14, 4, BR.G, 0.6],
], 4)
const bassEnd = cell([[1, 0, 16, BR.D, 0.9]], 1)
// the tune (violins, bars 17-20 only): stepwise, long notes, a rest in every bar, the top note A5 once
const TUNE = cell([
  [1, 0, 8, 'f#5', 0.62], [1, 8, 4, 'g5', 0.6], [1, 12, 12, 'a5', 0.74],
  [2, 8, 4, 'g5', 0.6], [2, 12, 12, 'f#5', 0.66],
  [3, 8, 4, 'e5', 0.6], [3, 12, 6, 'f#5', 0.64],
  [4, 2, 6, 'g5', 0.62], [4, 8, 8, 'a5', 0.7],
], 4)
const tuneEnd = cell([[1, 0, 16, 'a5 d6', 0.8]], 1)

// ---------------------------------------------------------------- light percussion: a 2-bar kit
// loop. Low drum on 1, the "and" of 2, beat 4 (0 6 12) in bar A and a pickup on 14 in bar B; a cross-stick on
// beat 2 every bar plus a ghost on 10 in bar B; ticks on 8ths with 16ths on 3 and 11 in bar A.
const kickLoop = cell([...hits([0, 6, 12], [0.85, 0.6, 0.72], 1), ...hits([14], [0.5], 2)], 2)
const rimLoop = cell([...hits([4], [0.7], 1), ...hits([4, 10], [0.66, 0.3], 2)], 2)
const TICK_A = { 0: 0.5, 2: 0.32, 3: 0.2, 4: 0.42, 6: 0.3, 8: 0.48, 10: 0.3, 11: 0.2, 12: 0.42, 14: 0.32 }
const TICK_B = { 0: 0.46, 2: 0.3, 4: 0.4, 6: 0.3, 8: 0.44, 10: 0.32, 12: 0.4, 14: 0.34 }
const tickLoop = cell([...Object.entries(TICK_A).map(([s, v]) => [1, +s, 1, 'c3', v]), ...Object.entries(TICK_B).map(([s, v]) => [2, +s, 1, 'c3', v])], 2)
const taikoLoop = cell([...hits([0, 6, 12], [0.6, 0.42, 0.5], 1), ...hits([0, 14], [0.55, 0.45], 2)], 2)
const rollCell = cell([8, 9, 10, 11, 12, 13, 14, 15].map((s, k) => [1, s, 1, 'c3', 0.25 + k * 0.08]), 1)   // bar 8
const crashSwell = cell([[1, 0, 4, 'c3', 0.7]], 1)                                                       // into 17
const hitCell = cell(hits([0], 1), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:                 1-4   5-8   9-16  17-20  21
const rhPat = arrange([4, rhIntro], [16, rhLoop], [1, silence])
const lhPat = arrange([20, lhLoop], [1, silence])
const pianoEndPat = arrange([20, silence], [1, pianoEnd])
const midPat = arrange([4, silence], [4, midCell(0.45)], [8, midCell(0.6)], [4, midCell(0.7)], [1, midEnd])
const lowPat = arrange([8, silence], [8, lowCell(0.6)], [4, lowCell(0.72)], [1, lowEnd])
const bassPat = arrange([8, silence], [12, bassCell], [1, bassEnd])
const tunePat = arrange([16, silence], [4, TUNE], [1, tuneEnd])
const kickPat = arrange([8, silence], [12, kickLoop], [1, hitCell])
const rimPat = arrange([8, silence], [12, rimLoop], [1, silence])
const tickPat = arrange([8, silence], [12, tickLoop], [1, silence])
const taikoPat = arrange([16, silence], [4, taikoLoop], [1, hitCell])
const rollPat = arrange([7, silence], [1, rollCell], [13, silence])
const swellPat = arrange([16, silence], [1, crashSwell], [4, silence])
const boomPat = arrange([20, silence], [1, hitCell])

// ---------------------------------------------------------------- sounds (those of cinematic-piano.js, which passed)
// the intro grows: velocity per bar 0.6 -> 1 over bars 1-4 (about 6 dB)
const growV = (p) => p.mul(velocity(arrange([1, '0.6'], [1, '0.7'], [1, '0.8'], [1, '0.9'], [17, '1'])))
const pianoRoom = (p) => p.drift(1).room(0.18).roomtype('hall').roomsize(2.2).roompre(0.022).roomhp(300).roomlp(8000).orbit(1)
const pianoRH = pianoRoom(growV(rhPat).s('grand_pedal').clip(1.6).release(0.9).rcurve(3).veltone(0.5).gain(0.8).pan(0.62))
const pianoLH = pianoRoom(growV(lhPat).late(ms(10)).s('grand_pedal').clip(1.5).release(0.9).rcurve(3).veltone(0.55).gain(0.7).pan(0.36))
const pianoHit = pianoRoom(pianoEndPat.s('grand_pedal').strum(0.016).clip(1).release(2.2).rcurve(3).veltone(0.5).gain(0.8).pan(0.5))

const str = (p) => p.add(note(-0.06)).s('strings_ensemble').attack(0.22).release(1.1).rcurve(3)
  .room(0.24).roomtype('hall').roomsize(2.4).roompre(0.03).roomhp(350).roomlp(7000).orbit(2)
const mid = str(midPat).clip(1.04).hpf(160).lpf(4200).gain(1.5).pan(0.58)
const low = str(lowPat).clip(1.04).hpf(40).lpf(3000).gain(1.6).pan(0.66)
const vln = str(tunePat).attack(0.12).hpf(250).lpf(6500)
const violins = stack(vln.gain(2.0).pan(0.3), vln.add(note(-12)).gain(1.5).pan(0.42))
// bass: a soft sub (sine + a low-passed triangle for the small speakers), under the low strings
const bass = stack(
  bassPat.s('sine').attack(0.015).decay(0.4).sustain(0.7).release(0.25).gain(0.6),
  bassPat.s('triangle').attack(0.015).decay(0.3).sustain(0.5).release(0.2).lpf(320).gain(0.27),
).late(ms(4)).orbit(6)

const kick = stack(
  kickPat.s('sine').note('d1').penv(24).pdecay(0.045).attack(0.002).decay(0.38).sustain(0).gain(1.3),
  kickPat.s('bd').bank('vosclean').hpf(350).gain(0.34),
).orbit(4)
const rim = rimPat.s('kit_rim').late(ms(6)).hpf(250).gain(0.75).pan(0.44)
  .room(0.14).roomtype('hall').roomsize(1.6).roompre(0.015).roomhp(400).orbit(4)
const ticks = tickPat.s('kit_hat').late(ms(3)).hpf(5500).lpf(14000).gain(0.85).pan(0.68)
  .room(0.08).roomtype('hall').roomsize(1.5).orbit(4)
const taiko = taikoPat.late(ms(5)).s('taiko_ens').n('<3 4 5>').hpf(40).gain(1.1).pan(0.5)
  .room(0.16).roomtype('hall').roomsize(1.8).roompre(0.02).roomhp(400).orbit(4)
const timp = rollPat.s('timpani').n('[4 8]*8').gain(1.3).pan(0.4).room(0.16).roomtype('hall').roomsize(1.8).orbit(4)
const revCrash = swellPat.s('kit_crash').swell(2.2).hpf(600).gain(0.3).pan(0.42).orbit(5)
const boom = boomPat.s('sine').note('d1').penv(12).pdecay(0.12).attack(0.003).decay(1.8).sustain(0).gain(0.5).orbit(6)

$: pianoRH
$: pianoLH
$: pianoHit
$: mid
$: low
$: violins
$: bass
$: kick
$: rim
$: ticks
$: taiko
$: timp
$: revCrash
$: boom

// ---------------------------------------------------------------- mix
// the piano is warm and closed through the first 8 bars, slowly opening, and opens fully on the big move at bar 9;
// the strings brighten in steps with the form (continuous movement)
mix(1, { peak: 380, peakdb: -4.5, peakq: 0.9, lpf: arrange([8, saw.rangex(1200, 2800).slow(8)], [13, '14000']) })
mix(2, { peak: 330, peakdb: -4, peakq: 0.9, width: 1.15, lpf: arrange([8, '2200'], [8, '4500'], [5, '9000']) })
mix(4, { comp: -18, ratio: 2, compattack: 0.01, comprelease: 0.15, knee: 6, compmix: 0.5 })
