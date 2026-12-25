// Funk hip-hop: a funky boom-bap instrumental for a creator vlog. 90 BPM, C minor, 30 s.
// Bars (from 1): intro 1 (Rhodes loop + hats, snare pickup) | A 2-5 (beat drops: drums, finger bass, Rhodes)
// | B 6-9 (horn hook: call, answer with a new ending) | tag 10 (band stops on beat 4, snare pickup)
// | 11 button (Cm9 + horns + kick + crash at 26.67 s, rings). Loop: Cm9 | Abmaj9 - G7#9. Notes: funk-hiphop.md.
setcpm(90 / 4)

// ---------- helpers (single-quoted strings inside helpers: double quotes are mini-notation)
const NB = 12                                     // 11 bars of music + one empty bar (nothing loops back)
const ms = (x) => x * 90 / 240000                 // milliseconds -> cycles
const BASE = 20                                   // every part sits 20 ms late, so "ahead" parts can lead the grid
const at = (x) => ms(BASE + x)
const rep = (x, n) => Array(n).fill(x)
const SEC = (i) => i < 1 ? 'in' : i < 5 ? 'A' : i < 9 ? 'B' : i === 9 ? 'tag' : i === 10 ? 'end' : 'off'
// a drum lane from per-bar arrays of 16 velocities (0 = rest): the velocity pattern is the structure
const lane = (f) => velocity('<' + Array.from({ length: NB }, (_, i) => {
  const b = f(i, SEC(i)); return '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']'
}).join(' ') + '>')
// a per-bar value lane (one value per bar)
const perBar = (f) => '<' + Array.from({ length: NB }, (_, i) => String(f(i, SEC(i)))).join(' ') + '>'
// a melodic line from events [bar (0-based), 16th, length in 16ths, 'notes', velocity, scoop st, delay send]
const L = (evs) => {
  const ev = evs.map(([b, s, l, n, v, sc, d]) => ({ t: b * 16 + s, l, n, v: v ?? 1, sc: sc || 0, d: d || 0 })).sort((a, b) => a.t - b.t)
  let t = 0
  const N = [], V = [], P = [], D = []
  const rest = (k) => { const r = '~@' + k; N.push(r); V.push(r); P.push(r); D.push(r) }
  for (const e of ev) {
    if (e.t > t) rest(e.t - t)
    N.push('[' + e.n.split(' ').join(',') + ']@' + e.l); V.push(e.v + '@' + e.l); P.push(e.sc + '@' + e.l); D.push(e.d + '@' + e.l)
    t = e.t + e.l
  }
  if (t < NB * 16) rest(NB * 16 - t)
  const j = (a) => '[' + a.join(' ') + ']'
  return note(j(N)).velocity(j(V)).penv(j(P)).delay(j(D)).slow(NB)
}
const SW8 = 0.14                                  // MPC "8ths 57" on kick and snare
const SW16 = 0.24                                 // MPC 16th 62 on hats; 0.2 on the bass and keys

// ================= DRUMS (bus 1): sampled acoustic kit + an 80s sampler layer for punch and crack =================
// kick: on 1, the "a" of 2, the "and" of 3; the 2nd bar of the loop answers on 3 and the "and" of 3
const KA = [1, 0, 0, 0, 0, 0, 0, 0.75, 0, 0, 0.9, 0, 0, 0, 0, 0]
const KB = [1, 0, 0.55, 0, 0, 0, 0, 0, 0.85, 0, 0.8, 0, 0, 0, 0, 0]
const KICK = lane((i, s) => {
  if (s === 'in' || s === 'off') return rep(0, 16)
  if (s === 'end') return [1, ...rep(0, 15)]
  const b = (i % 2 ? KA : KB).slice()          // bar 2 (i = 1) starts the loop with KA
  if (s === 'tag') return [1, 0, 0, 0, 0, 0, 0, 0.75, 0, 0, 0.9, 0, 0, 0, 0, 0]
  if (i === 4 || i === 8) b[15] = 0.5         // a pickup kick into B and into the tag
  return b
})
$: KICK.s("kit_kick").veltone(0.4).decay(0.32).hpf(35).lpf(6000).gain(1.12).swingBy(SW8, 4).late(at(0)).orbit(1)
$: KICK.s("bd").bank("LinnDrum").hpf(45).lpf(5000).gain(0.48).swingBy(SW8, 4).late(at(0)).orbit(1)

// snare on 2 and 4, laid back 14-22 ms (varies per bar); acoustic body + the 80s sampler snare for the crack
const SN = lane((i, s) => {
  const b = rep(0, 16)
  if (s === 'off' || s === 'end') return b
  if (s === 'in') { b[14] = 0.55; b[15] = 0.8; return b }                     // pickup into the beat
  b[4] = 0.95; b[12] = 1
  if (s === 'tag') { b[12] = 0; b[14] = 0.6; b[15] = 0.85 }                    // beat 4 stops, a pickup into the button
  return b
})
const SNLATE = perBar((i) => at([18, 18, 15, 21, 17, 19, 14, 20, 18, 16, 18, 18][i]))
$: SN.s("kit_snare").veltone(0.6).decay(0.22).hpf(160).peak(220).peakdb(-4).peakq(1.4).gain(0.95).pan(0.48).swingBy(SW8, 4).late(SNLATE)
  .orbit(1)
$: SN.s("sd").bank("LinnDrum").hpf(350).gain(0.32).pan(0.52).swingBy(SW8, 4).late(SNLATE).orbit(1)
// ghost snares: soft, dark, a 16th before or after the backbeat; never 3 in a row; different per bar
const GH = lane((i, s) => {
  const b = rep(0, 16)
  if (s !== 'A' && s !== 'B') return b
  const P = [[7], [9, 15], [7, 14], [9], [7, 15], [10], [7, 14], [9, 15]][(i - 1) % 8]
  for (const k of P) b[k] = 0.22 + 0.04 * (k % 3)
  return b
})
$: GH.s("kit_snare").veltone(0.8).decay(0.12).hpf(200).gain(0.55).pan(0.46).swingBy(SW16, 8).late(at(8)).orbit(1)

// hats: 8ths with a 4-level accent map plus 16th pickups, swung 62 %, a hair ahead; open hat at the 2-bar turns
const HA = [0.85, 0, 0.5, 0.2, 0.75, 0, 0.55, 0.3, 0.8, 0, 0.5, 0, 0.75, 0, 0.6, 0.25]
const HB = [0.85, 0, 0.5, 0, 0.75, 0, 0.55, 0.22, 0.8, 0, 0.5, 0.28, 0.75, 0, 0, 0]
const HH = lane((i, s) => {
  if (s === 'off') return rep(0, 16)
  if (s === 'end') return [0.6, ...rep(0, 15)]
  let b = (i % 2 ? HA : HB).slice()
  if (s === 'in') b = b.map((v) => v * 0.8)
  if (s === 'B') { b[3] = 0.25; b[11] = b[11] || 0.25; b[15] = i % 2 ? 0.35 : 0 }   // B: more 16ths (the lift is in the hats)
  if (s === 'tag') b = b.map((v, k) => (k >= 12 ? 0 : v))
  return b
})
$: HH.s("kit_hat").mul(velocity(perlin.range(0.88, 1.05).fast(3))).veltone(0.5).decay(0.07).hpf(3800).lpf(13000).gain(0.5).pan(0.62)
  .swingBy(SW16, 8).late(at(-4)).cut(1).orbit(1)
const OH = lane((i, s) => (i % 2 === 0 && i > 0 && i < 9 ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0] : rep(0, 16)))
$: OH.s("kit_ohat").veltone(0.4).hpf(3000).decay(0.28).gain(0.32).pan(0.64).swingBy(SW16, 8).late(at(-4)).cut(1).orbit(1)
// crash on the beat drop, the horn entry and the button
$: lane((i) => ([1, 5, 10].includes(i) ? [i === 5 ? 0.7 : 0.9, ...rep(0, 15)] : rep(0, 16)))
  .s("kit_crash").decay(1.4).hpf(500).gain(0.3).pan(0.36).late(at(-3)).orbit(1)
mix(1, { comp: -18, ratio: 2.5, compattack: 0.015, comprelease: 0.12, knee: 6 })

// ================= BASS (bus 2): finger bass + sine sub, syncopated, ghosts, approach notes, scoops =================
// per bar: [16th, length, note, velocity, scoop]
const BC = [[0, 3, 'c2', 1, 1], [3, 1, 'c2', 0.35], [6, 1, 'eb2', 0.7], [8, 2, 'g2', 0.8], [11, 1, 'bb1', 0.6],
  [12, 2, 'c2', 0.8], [14, 2, 'g1', 0.75]]                                     // into Ab from a half step below
const BAG = [[0, 3, 'ab1', 1, 1], [3, 1, 'ab1', 0.35], [4, 1, 'eb2', 0.6], [6, 3, 'g1', 0.95], [9, 1, 'g1', 0.35],
  [10, 1, 'd2', 0.65], [11, 1, 'f2', 0.6], [12, 1, 'g2', 0.7], [13, 1, 'f2', 0.5], [14, 1, 'd2', 0.65], [15, 1, 'b1', 0.7]]
const BC2 = [[0, 3, 'c2', 1, 1], [3, 1, 'c2', 0.35], [6, 1, 'g2', 0.75], [7, 1, 'c3', 0.6], [8, 2, 'bb2', 0.8], [10, 1, 'g2', 0.6],
  [12, 2, 'eb2', 0.8], [14, 1, 'c2', 0.6], [15, 1, 'bb1', 0.7]]               // 2nd pass: octave pop, into Ab from above
const BAG2 = [[0, 3, 'ab1', 1, 1], [3, 1, 'ab1', 0.35], [4, 1, 'c2', 0.6], [6, 3, 'g1', 0.95], [9, 1, 'g1', 0.35],
  [10, 2, 'b1', 0.7], [12, 1, 'd2', 0.7], [13, 1, 'f2', 0.55], [14, 1, 'g2', 0.75], [15, 1, 'g1', 0.6]]     // into C from its 5th
const bar = (b, pat) => pat.map(([s, l, n, v, sc]) => [b, s, l, n, v, sc || 0])
const BASS = [
  [0, 14, 2, 'b1', 0.6],                                                       // intro: a pickup into the drop
  ...bar(1, BC), ...bar(2, BAG), ...bar(3, BC2), ...bar(4, BAG2),
  ...bar(5, BC), ...bar(6, BAG), ...bar(7, BC2), ...bar(8, BAG2),
  [9, 0, 3, 'c2', 1, 1], [9, 3, 1, 'c2', 0.35], [9, 6, 1, 'eb2', 0.7], [9, 8, 2, 'd2', 0.75], [9, 10, 2, 'g1', 0.9],   // tag: G on the push, out on beat 4
  [10, 0, 12, 'c1 c2', 1],
]
const bassNotes = L(BASS)
$: bassNotes.s("bass_finger").pattack(0.07).attack(0.003).release(0.06).clip(0.9).lpf(620).veltone(0.4).gain(0.9)
  .swingBy(0.2, 8).late(at(6)).orbit(2)
$: bassNotes.s("sine").pattack(0.07).attack(0.005).decay(0.25).sustain(0.65).release(0.06).clip(0.9).lpf(180).gain(0.3)
  .swingBy(0.2, 8).late(at(6)).orbit(2)
mix(2, { monobass: 140, peak: 260, peakdb: -4, peakq: 1.2 })

// ================= RHODES (bus 3): the loop. Rootless, voice-led: top D4 | Eb4 -> D4 =================
const RV = { Cm9: 'eb3 g3 bb3 d4', Ab9: 'g3 bb3 c4 eb4', G7: 'f3 a#3 b3 d4', Cend: 'eb3 g3 bb3 d4 g4' }
// comp: chord on 1 held, a soft restrike on the "a" of 2, a hit on the "and" of 3; G7#9 pushed an 8th before beat 3;
// on the 2nd pass Abmaj9 is pushed an 8th before the bar too
const comp = (b, full, push) => full ? [
  [b, 0, 6, RV.Cm9, 0.8], [b, 7, 2, RV.Cm9, 0.42], [b, 10, push ? 3 : 5, RV.Cm9, 0.65],
  ...(push ? [[b, 14, 8, RV.Ab9, 0.82]] : [[b + 1, 0, 6, RV.Ab9, 0.82]]),
  [b + 1, 6, 6, RV.G7, 0.85], [b + 1, 13, 2, RV.G7, 0.45],
] : [
  [b, 0, push ? 14 : 16, RV.Cm9, 0.7], ...(push ? [[b, 14, 8, RV.Ab9, 0.72]] : [[b + 1, 0, 6, RV.Ab9, 0.72]]), [b + 1, 6, 8, RV.G7, 0.75],
]
const RH = [
  [0, 0, 6, RV.Ab9, 0.75], [0, 6, 6, RV.G7, 0.8], [0, 13, 2, RV.G7, 0.45],     // intro: the turnaround bar
  ...comp(1, true, false), ...comp(3, true, true),
  ...comp(5, true, false), ...comp(7, true, true),                            // B: the loop goes on under the horns
  [9, 0, 6, RV.Cm9, 0.8], [9, 7, 2, RV.Cm9, 0.42], [9, 10, 2, RV.G7, 0.8],      // tag: G7#9 early, stop on beat 4
  [10, 0, 16, RV.Cend, 0.85],
]
const rhodes = L(RH)
const keys = (p) => p.s("rhodes").attack(0.004).release(0.35).strum(0.012).strumdir("<up up down up>").veltone(0.5)
  .hpf(150).vib(0.4).vibmod(0.06).swingBy(0.2, 8).late(at(10))
$: keys(rhodes).gain(0.16).pan(0.42).room(0.14).roomsize(1).roompre(0.015).roomhp(400).orbit(3)
// a quiet copy 4 cents up, 6 ms later, on the other side (the stereo spread of an EP's tremolo)
$: keys(rhodes).add(note(0.04)).gain(0.1).pan(0.7).late(at(16)).orbit(3)
mix(3, { autopan: 1.2, autopandepth: 0.25, hpf: 170, peak: 280, peakdb: -6, peakq: 0.8, hshelf: 2500, hshelfdb: 2 })
// intro: the Rhodes low-passed for the first bar (a "sample" filter that opens at the drop)
mix(3, { lpf: "<[2200 2800 3600 5000] 20000!11>" })

// ================= HORNS (bus 4): trombone + trumpet stabs, the hook in B =================
// call: C Eb F G~ ... F Eb C | C Eb D~ ; answer: same start, then C Eb F G F D B (to the leading tone)
const HC1 = (b) => [[b, 0, 1, 'c4', 0.9], [b, 2, 1, 'eb4', 0.8], [b, 3, 1, 'f4', 0.85], [b, 5, 3, 'g4', 1, 1],
  [b, 10, 1, 'f4', 0.7], [b, 11, 1, 'eb4', 0.7], [b, 12, 2, 'c4', 0.85]]
const HC2a = (b) => [[b, 2, 1, 'c4', 0.7], [b, 3, 2, 'eb4', 0.85]]          // + the fall on D (below)
const HC2b = (b) => [[b, 2, 1, 'c4', 0.7], [b, 3, 1, 'eb4', 0.8], [b, 4, 1, 'f4', 0.85], [b, 6, 2, 'bb4', 1], [b, 8, 1, 'g4', 0.75],
  [b, 9, 1, 'd4', 0.7]]                                                     // + the fall on B (below)
const HORN = [
  ...HC1(5), ...HC2a(6), ...HC1(7), ...HC2b(8),
  [9, 2, 1, 'c4', 0.75], [9, 3, 1, 'eb4', 0.8], [9, 4, 2, 'g4', 0.9], [9, 10, 2, 'f4 b3', 0.85],     // tag: a short answer, out on beat 4
  [10, 0, 6, 'g4 eb4 c4', 1],
]
const horn = (p) => p.s("brass_stab").pattack(0.05).attack(0.002).release(0.12).clip(0.9).veltone(0.3).hpf(180).lpf(8000)
  .swingBy(0.2, 8).late(at(-3))
$: horn(L(HORN)).gain(1.1).pan(0.55).delaytime(0.5).delayfeedback(0.25).delaylp(3000).delayhp(500)
  .room(0.18).roomsize(0.9).roompre(0.02).roomhp(450).orbit(4)
// the long notes at the phrase ends fall off (a horn "fall"), on their own lane
$: horn(L([[6, 6, 4, 'd4 bb3', 0.9, 0, 0.3], [8, 10, 4, 'b3 g3', 0.9]])).bend(ramp(0, -2.5, 'exp')).gain(1.1).pan(0.55)
  .delaytime(0.5).delayfeedback(0.25).delaylp(3000).delayhp(500).room(0.18).roomsize(0.9).roompre(0.02).roomhp(450).orbit(4)
mix(4, { peak: 350, peakdb: -2, peakq: 1 })

// ================= EAR CANDY =================
// a reversed Rhodes chord swelling into the horn entry (ends on bar 6's downbeat)
$: keys(L([[4, 8, 8, RV.Cm9, 0.8]])).delay(0).room(0.5).roomsize(1.6).gain(0.22).swell(1.4).swellat(5).orbit(6)
