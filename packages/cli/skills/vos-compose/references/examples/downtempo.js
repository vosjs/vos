// Downtempo: downtempo electronica for a product walkthrough. 92 BPM, D dorian, 16 bars + button (45 s).
// Notes: downtempo.md. Bars counted from 1 (bar = 2.609 s).
// Form: intro 1-2 (Rhodes, guitar motif, kick, bass, 8th hats) | A 3-10 (snare in; pad from 5, rim from 7) |
//       B 11-12 (kick out, minor iv and bVII, the motif answered higher) | A' 13-16 (pad out, vibes double the motif's
//       goal notes, guitar peaks on A5 in bar 14) | 17 button (Dm6/9, rings ~3.3 s)
// Buses: 1 drums | 2 bass | 3 pad | 4 Rhodes + grand | 5 guitar | 6 vibes + fx | 9 silent sidechain key
setcpm(92 / 4)
const NB = 18
const ms = (x) => x * 92 / 240000
const perBar = (f) => '<' + Array.from({ length: NB }, (_, i) => f(i + 1)).join(' ') + '>'
const sec = (b) => b <= 2 ? 'intro' : b <= 10 ? 'A' : b <= 12 ? 'B' : b <= 16 ? 'A2' : 'end'
const lane = (f) => velocity(perBar((b) => { const v = f(b); return v ? '[' + v.map((x) => x ? x : '~').join(' ') + ']' : '~' }))
const steps = (pos, vel, n = 16) => Array.from({ length: n }, (_, i) => { const k = pos.indexOf(i); return k < 0 ? 0 : (Array.isArray(vel) ? vel[k] : vel) })

// ---------------------------------------------------------------- harmony
// loop i9 - IV13 - bVImaj9 - V7sus4 (dorian: the IV13's B natural is the colour), one chord per bar, every voicing
// keeps A4 on top, inner voices move by step (C -> B -> C, E -> D, F -> E; the sus chord drops C4 to G3).
// Intro = the loop's last two bars.
// B: iv9 (borrowed) | bVImaj9 - bVII6/9 (pushed). Second pass ends sus -> V7 (C#). Button: i6/9 (B natural).
const V = {
  Dm: 'c4 e4 f4 a4', G: 'b3 e4 f4 a4', Bb: 'c4 d4 f4 a4', As: 'g3 d4 e4 a4', A7: 'g3 c#4 e4 a4',
  Gm: 'bb3 d4 f4 a4', C: 'd4 e4 g4 a4', D69: 'b3 e4 f4 a4',
}
const ROOT = { Dm: 'd2', G: 'g1', Bb: 'a#1', As: 'a1', A7: 'a1', Gm: 'g1', C: 'c2', D69: 'd2' }
const LOOP = ['Dm', 'G', 'Bb', 'As']
const pos = (b) => b === 1 ? 2 : b === 2 ? 3 : b <= 10 ? (b - 3) % 4 : (b - 13) % 4
const chordAt = (b) => b >= 17 ? 'D69' : b === 11 ? 'Gm' : b === 12 ? 'Bb' : b === 10 || b === 16 ? 'A7' : LOOP[pos(b)]
// changes pushed an 8th: into the IV13 and into the V7sus (and into C inside bar 12); the rest land on 1
const pushNext = (b) => (sec(b) === 'A' || sec(b) === 'A2' || sec(b) === 'intro') && (pos(b) === 0 || pos(b) === 2) && b < 16
const pushedIn = (b) => b > 1 && pushNext(b - 1)

// ---------------------------------------------------------------- Rhodes: struck on 1 (or pushed on the "and" of 4),
// a soft re-strike on the "and" of 2, the upper three notes again on the "a" of 3; pedalled in B. Rolled up/down.
const rhEv = []
for (let b = 1; b <= 17; b++) {
  const c = V[chordAt(b)], nx = V[chordAt(b + 1)] || c, s = sec(b)
  const top2 = c.split(' ').slice(1).join(' ')               // the upper three notes
  if (s === 'end') { rhEv.push([b, 0, 20, c, 0.72]); continue }
  if (b === 11) { rhEv.push([b, 0, 16, c, 0.66], [b, 10, 4, top2, 0.4]); continue }
  if (b === 12) { rhEv.push([b, 0, 6, c, 0.62], [b, 6, 10, V.C, 0.68]); continue }   // C6/9 on the "and" of 2
  const end = pushNext(b) ? 14 : 16
  if (!pushedIn(b)) rhEv.push([b, 0, 5, c, b % 2 ? 0.7 : 0.66])
  rhEv.push([b, 6, 3, c, 0.42], [b, 11, end - 11, top2, 0.48])
  if (pushNext(b)) rhEv.push([b, 14, 8, nx, 0.72])
}
// section dynamics: the band leans in from bar 7, backs off in B, plays out in A'
const DYN = (b) => b <= 2 ? 0.94 : b <= 6 ? 0.94 : b <= 10 ? 0.98 : b <= 12 ? 0.9 : b <= 16 ? 1.0 : 0.94
const rhLine = line(rhEv.map(([b, st, l, n, v]) => [b, st, l, n, v * DYN(b)]), { bars: NB })
const rhodes = stack(
  rhLine.s('rhodes').veltone(0.5).strum(0.012).strumdir('<up down>').release(0.5).rcurve(3).drift(3).gain(0.3).pan(0.36),
  rhLine.s('grand_pedal').veltone(0.6).strum(0.012).strumdir('<up down>').release(0.3).hpf(600).gain(0.11).pan(0.5),
).autopan(3.4).autopandepth(0.55).chorus(0.35).chorusrate(0.3)
  .room(0.14).roomtype('plate').roomsize(1.3).roompre(0.022).roomhp(500).late(ms(8)).orbit(4)
// reverse swell of bar 13's chord out of B
const swellChord = line([[13, 0, 8, V.Dm, 0.8]], { bars: NB }).s('rhodes')
  .room(1).roomtype('plate').roomsize(2.4).roomhp(400).dry(0.2).swell(2.2).gain(0.2).pan(0.5).orbit(6)

// ---------------------------------------------------------------- pad: oscillator bed in bars 5-12 (soft until 7) and the button, two detuned saw pairs,
// filter breathing over 4 bars; a little softer in B; out in A'; back for the button
const padEv = []
for (let b = 5; b <= 17; b++) {
  if (b >= 13 && b <= 16) continue                                            // out in A' (the vibes take its place)
  const v = b <= 6 ? 0.7 : b >= 11 && b <= 12 ? 0.8 : 0.95
  if (b === 17) { padEv.push([b, 0, 18, V.D69, 0.8]); continue }
  // the pad moves with the pushed changes (an 8th early, held over the bar line)
  const st = pushedIn(b) && b > 5 ? 2 : 0, en = pushNext(b) && b !== 12 ? 14 : 16
  if (st) padEv.push([b - 1, 14, 2 + en, V[chordAt(b)], v]); else padEv.push([b, 0, en, V[chordAt(b)], v])
}
const padNotes = line(padEv, { bars: NB })
const padV = (det, pan) => padNotes.add(note(det)).s('sawtooth')
  .attack(0.8).acurve(3).decay(2).sustain(0.8).release(1.6).rcurve(4)
  .lpf(sine.rangex(600, 1500).slow(4).cont()).lpq(0.7).hpf(420)
  .drift(5).driftrate(0.12).pan(pan).gain(0.1).orbit(3)
const pad = stack(padV(-0.07, 0.18), padV(0.07, 0.82)).chorus(0.4).chorusrate(0.25)
  .room(0.25).roomtype('hall').roomsize(1.8).roompre(0.03).roomhp(450)

// ---------------------------------------------------------------- guitar motif (archtop, played): pick, hammer-on a step
// up, then a goal note slid into from a half step below; a tail that changes every bar. [16th, len, note, vel, how]
// how: p = picked, h = hammer-on (no pick attack), s = slide in, g = ghost (soft thumb)
const G = {
  Dm: [[2, 1, 'a4', 0.62, 'p'], [3, 3, 'c5', 0.7, 'h'], [6, 4, 'e5', 0.8, 's'], [10, 2, 'd5', 0.6, 'p'], [12, 4, 'a4', 0.66, 'p']],
  G: [[2, 1, 'a4', 0.6, 'p'], [3, 3, 'b4', 0.68, 'h'], [6, 4, 'e5', 0.78, 's'], [10, 2, 'f5', 0.64, 'p'], [12, 2, 'e5', 0.7, 'p']],
  Bb: [[2, 1, 'a4', 0.62, 'p'], [3, 3, 'c5', 0.7, 'h'], [6, 4, 'd5', 0.76, 's'], [10, 2, 'f5', 0.66, 'p'], [12, 4, 'c5', 0.64, 'p']],
  As: [[2, 1, 'g4', 0.6, 'p'], [3, 3, 'a4', 0.68, 'h'], [6, 4, 'd5', 0.74, 's'], [10, 4, 'e5', 0.72, 'p']],
  A7: [[2, 1, 'g4', 0.6, 'p'], [3, 3, 'a4', 0.68, 'h'], [6, 2, 'c#5', 0.72, 'p'], [8, 2, 'e5', 0.7, 'p'], [10, 4, 'g5', 0.74, 's']],
  // B: the head a fifth higher, answered in long notes
  Gm: [[2, 1, 'd5', 0.62, 'p'], [3, 3, 'f5', 0.7, 'h'], [6, 8, 'g5', 0.78, 's']],
  Bb2: [[2, 1, 'c5', 0.6, 'p'], [3, 3, 'd5', 0.66, 'h'], [6, 4, 'f5', 0.76, 's'], [10, 4, 'e5', 0.7, 'p']],
  // bar 7: same head, the tail turns up to F and settles on D
  Dm2: [[2, 1, 'a4', 0.62, 'p'], [3, 3, 'c5', 0.7, 'h'], [6, 4, 'e5', 0.8, 's'], [10, 2, 'f5', 0.64, 'p'], [12, 4, 'd5', 0.66, 'p']],
  // A' second bar: the peak (the only A5 before the button, slid into on beat 3)
  Gpk: [[2, 1, 'a4', 0.6, 'p'], [3, 3, 'b4', 0.68, 'h'], [6, 2, 'e5', 0.76, 's'], [8, 4, 'a5', 0.84, 's'], [12, 2, 'g5', 0.68, 'p']],
  end: [[0, 14, 'e5', 0.66, 's']],                                         // the 9th, slid into
}
const gKey = (b) => b === 17 ? 'end' : b === 11 ? 'Gm' : b === 12 ? 'Bb2' : b === 14 ? 'Gpk' : b === 7 ? 'Dm2' : chordAt(b)
const gEv = { p: [], h: [], s: [], g: [] }
for (let b = 1; b <= 17; b++) for (const [st, l, n, v, how] of G[gKey(b)]) gEv[how].push([b, st, l, n, v * Math.min(1, DYN(b) + 0.06)])
// dead-note ghosts (fret-hand muted strings) before the head every second bar, in A and A'
const deadV = (b) => b >= 3 && b <= 16 && b % 2 === 0 && sec(b) !== 'B' ? steps([0, 1], [0.5, 0.4]) : null
const gtrFx = (p) => p.hpf(220).lpf(4000).pan(0.7).chorus(0.22).chorusrate(0.4).delay(perBar((b) => b === 10 || b === 12 || b === 16 ? '[0.16 0.16 0.16 0.4]' : '0.16'))
  .delaytime(0.489).delayfeedback(0.36).delaylp(2600).delayhp(600).pingpong(1)
  .room(0.18).roomtype('plate').roomsize(1.2).roompre(0.02).roomhp(500).gain(1.1).orbit(5)
const guitar = stack(
  line(gEv.p, { bars: NB }).s('guitar_jazz').veltone(0.4).release(0.12).vib(5).vibmod(0.12).vibdelay(0.35).vibrise(0.3).gain(1.5),
  line(gEv.h, { bars: NB }).s('guitar_hammer').release(0.1).gain(1.0),
  line(gEv.s, { bars: NB }).s('guitar_jazz').bend(ramp(-1, 0, 'exp', 0.07)).release(0.15).vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).gain(1.45),
  lane(deadV).s('guitar_mute').n(perBar((b) => b % 4 ? '[8 9 8 8 8 8 8 8 8 8 8 8 8 8 8 8]' : '[10 11 10 10 10 10 10 10 10 10 10 10 10 10 10 10]')).release(0.02).gain(0.55),
)
const gtr = gtrFx(guitar).late(ms(4))

// ---------------------------------------------------------------- vibes (A' and button): the motif's goal notes an octave
// up, soft mallets, ringing
const vibEv = [[13, 6, 6, 'e6', 0.6], [14, 8, 6, 'a6', 0.55], [15, 6, 6, 'd6', 0.55], [16, 10, 6, 'g6', 0.5], [17, 0, 16, 'a6', 0.45]]
const vibes = line(vibEv, { bars: NB }).s('gm_vibraphone').veltone(0.4).release(1.2).gain(0.22).hpf(400).pan(0.3)
  .room(0.3).roomtype('plate').roomsize(1.6).roompre(0.02).roomhp(500).late(ms(4)).orbit(6)

// ---------------------------------------------------------------- bass: finger bass + sine sub. Root on 1, a ghost on
// the "a" of 2, the kick's 16th 10 answered with the 5th or octave, approach or anticipation into the next bar
const nm = (n, k) => { const m = { c: 0, 'c#': 1, d: 2, 'd#': 3, e: 4, f: 5, 'f#': 6, g: 7, 'g#': 8, a: 9, 'a#': 10, b: 11 }
  const [, l, o] = /^([a-g]#?)(\d)$/.exec(n); const x = m[l] + 12 * (+o + 1) + k; const N = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b']; return N[x % 12] + (Math.floor(x / 12) - 1) }
const APPR = { 5: 'below', 8: 'fifth', 9: 'below', 14: 'fifth', 15: 'below', 16: 'walk' }
const bassEv = []
for (let b = 1; b <= 17; b++) {
  const r = ROOT[chordAt(b)], nx = ROOT[chordAt(b + 1)] || r
  if (b === 17) { bassEv.push([b, 0, 18, 'd2', 0.95]); continue }
  if (b === 11) { bassEv.push([b, 0, 12, r, 0.9], [b, 12, 2, nm(r, 7), 0.6], [b, 14, 2, nm(nx, -1), 0.6]); continue }
  if (b === 12) { bassEv.push([b, 0, 6, r, 0.85], [b, 6, 8, 'c2', 0.8], [b, 14, 2, 'c#2', 0.62]); continue }
  if (!pushedIn(b)) bassEv.push([b, 0, 5, r, 1])
  if (b === 7 || b === 13) bassEv.push([b, 5, 1, nm(r, 12), 0.3], [b, 8, 1, r, 0.36], [b, 10, 3, nm(r, 12), 0.74])   // a busier answer
  else bassEv.push([b, 7, 1, r, 0.34], [b, 10, 3, b % 2 ? nm(r, 7) : nm(r, 12), 0.74])
  if (pushNext(b)) { bassEv.push([b, 14, 6, nx, 0.88]); continue }
  const ap = APPR[b]
  if (ap === 'below') bassEv.push([b, 14, 2, nm(nx, -1), 0.64])
  else if (ap === 'fifth') bassEv.push([b, 14, 2, nm(nx, 7), 0.62])
  else if (ap === 'walk') bassEv.push([b, 13, 1, 'a1', 0.55], [b, 14, 1, 'b1', 0.6], [b, 15, 1, 'c#2', 0.66])
  else bassEv.push([b, 13, 2, r, 0.5])
}
const bassLine = line(bassEv, { bars: NB })
const bass = stack(
  bassLine.s('bass_finger').veltone(0.4).attack(0.003).release(0.06).lpf(600).gain(1.1),
  bassLine.s('sine').attack(0.005).decay(0.3).sustain(0.7).release(0.06).lpf(220).gain(0.3),
).late(ms(5)).orbit(2)

// ---------------------------------------------------------------- drums: broken beat on the clean machine kit + 909 snare.
// Kick on the grid; snare 14 ms late (laid back); swung 16th hats with a 4-level accent map; ghosts on the snare
const drumsOn = (b) => sec(b) === 'A' || sec(b) === 'A2'
const KA = steps([0, 7, 10], [1, 0.7, 0.86]), KB = steps([0, 7, 10, 15], [1, 0.66, 0.84, 0.5])
const kickV = (b) => b === 17 ? steps([0], 0.95) : b === 11 ? steps([0], 0.9) : b === 12 ? null
  : b <= 2 ? steps([0, 7, 10], [0.9, 0.6, 0.76]) : !drumsOn(b) ? null
  : b === 16 ? steps([0, 7, 10], [1, 0.7, 0.8]) : b % 4 === 2 ? KB : KA
const kickPat = lane(kickV)
const kick = stack(
  kickPat.s('bd').bank('vosclean').speed(1.06).gain(0.46).lpf(5000),
  kickPat.s('sine').note('a1').clip(0.35).attack(0.002).decay(0.09).sustain(0.75).release(0.1).penv(18).pdecay(0.03).gain(0.45),
  kickPat.s('white').bpf(1500).bpq(0.9).attack(0.0005).decay(0.014).sustain(0).gain(0.42),
).orbit(1)
const key = kickPat.s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)

const snV = (b) => b === 16 ? steps([4, 12], [1, 0.92]) : drumsOn(b) ? steps([4, 12], b % 2 ? [1, 0.94] : [0.97, 1]) : null
const snPat = lane(snV)
const snare = stack(
  snPat.s('sd').bank('RolandTR909').veltone(0.5).hpf(300).lpf(9000).gain(0.48).pan(0.48),
  snPat.s('cp').bank('RolandTR808').hpf(600).gain(0.3).late(ms(4)).pan(0.56),
).late(ms(14)).room(0.2).roomtype('plate').roomsize(1.0).roompre(0.01).roomhp(600).orbit(1)
// ghosts: soft, darker, never 3 in a row; a 3-note pickup into bars 11 and 13
const ghV = (b) => b === 2 ? steps([13, 14, 15], [0.22, 0.3, 0.4]) : b === 6 ? steps([6, 9, 14, 15], [0.2, 0.24, 0.26, 0.34]) : b === 10 ? steps([9, 13, 14, 15], [0.22, 0.25, 0.32, 0.42]) : b === 12 ? steps([13, 14, 15], [0.25, 0.34, 0.45])
  : drumsOn(b) ? (b % 2 ? steps([6, 9], [0.2, 0.24]) : steps([3, 9, 14], [0.18, 0.24, 0.2])) : null
const ghosts = lane(ghV).s('sd').bank('RolandTR909').veltone(0.8).hpf(400).gain(0.4).late(ms(10)).pan(0.46).orbit(1)
// side-stick in B (instead of the snare), rim clicks from bar 7
const rimV = (b) => b === 11 || b === 12 ? steps([4, 12], [0.8, 0.75]) : (b >= 7 && drumsOn(b)) ? steps([3, 11], [0.5, 0.42]) : null
const rim = lane(rimV).s('rim').bank('RolandTR909').veltone(0.5).hpf(250).gain(0.32).late(ms(8)).pan(0.64).orbit(1)

const HAT = [0.7, 0.28, 0.5, 0.32, 0.66, 0.26, 0.48, 0.36, 0.72, 0.3, 0.52, 0.3, 0.64, 0.28, 0.5, 0.4]
const HAT2 = [0.7, 0.28, 0.5, 0.32, 0.66, 0.26, 0.48, 0.36, 0.7, 0.3, 0.52, 0.34, 0.62, 0.36, 0.56, 0.5]
const hhV = (b) => b >= 17 ? null : b <= 2 ? steps([0, 2, 4, 6, 8, 10, 12, 14], [0.5, 0.36, 0.46, 0.38, 0.52, 0.36, 0.46, 0.42]) : b === 11 || b === 12 ? steps([2, 6, 10, 14], [0.45, 0.4, 0.45, 0.42])
  : (b % 2 ? HAT : HAT2).map((v, i) => (b === 16 && i >= 12) ? 0 : v)
const jit = (p) => p.late(perlin.range(0, ms(4)).fast(2).segment(16))
const hats = stack(
  jit(lane(hhV)).s('hh').bank('vosclean').veltone(0.6).cut(1).hpf(6500).lpf(11000).gain(0.32).pan(0.3),
  lane((b) => drumsOn(b) && b % 2 === 0 && b !== 16 ? steps([14], 0.55) : null).s('oh').bank('vosclean').cut(1).decay(0.18).sustain(0)
    .hpf(6000).lpf(10000).gain(0.16).pan(0.66),
).swingBy(0.16, 8).room(0.1).roomtype('room').roomsize(0.4).roomhp(3000).orbit(1)
// a soft reversed cymbal into bar 13 and a crash-free button (a ride bell tap)
const fx = stack(
  lane((b) => b === 11 ? steps([9], 1) : null).s('reverse_cymbal').n(1).hpf(1500).gain(0.12),   // file 1 peaks at 3.743 s: lands on bar 13
  lane((b) => b === 17 ? steps([0], 0.5) : null).s('rd').bank('vosclean').hpf(2000).gain(0.1),
).orbit(6)

$: kick
$: key
$: bass
$: pad
$: rhodes
$: swellChord
$: gtr
$: vibes
$: snare
$: ghosts
$: rim
$: hats
$: fx

// ---------------------------------------------------------------- mix
mix(1, { comp: -16, ratio: 2, compattack: 0.012, comprelease: 0.12, knee: 6, compmix: 0.5, peak: 320, peakdb: -5, peakq: 0.9 })              // light drum glue
mix(2, { comp: -24, ratio: 3, sidechain: 9, compattack: 0.003, comprelease: 0.12, knee: 4, monobass: 140,
  peak: 270, peakdb: -7, peakq: 0.8 }) // the kick tucks the bass; 270 Hz dip keeps the low mids clear
mix(3, { hpf: 300 })
mix(4, { hpf: 240, peak: 330, peakdb: -8, peakq: 0.7, hshelf: 2500, hshelfdb: 5, width: 1.2 })
mix(5, { width: 1.15, peak: 3000, peakdb: -4.5, peakq: 0.9 })
mix(9, { gain: 0 })
master({ monobass: 120, lufs: -14 })
