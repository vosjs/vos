// Synth-funk with its hook: synth-funk / electro-funk for a playful app promo. 112 BPM, B dorian, 37 s.
// Bars (from 1): intro 1-2 | A 3-6 (groove + stabs) | A' 7-10 (lead hook) | B 11-12 (lift: Gmaj9 A6/9, kick out,
// one-beat gap) | A'' 13-16 (hook + octave, cowbell, open hats) | 17 button (Bm9 hit at 34.29 s, rings to 37 s).
// Loop: Bm9 | E9 | Bm9 | E9 - G6 - A6 (the turnaround). Notes: synth-funk.md.
setcpm(112 / 4)

// ---------- helpers (single-quoted strings inside helpers: double quotes are mini-notation)
const NB = 18                                     // 17 bars of music + one empty bar (nothing loops back)
const ms = (x) => x * 112 / 240000                // milliseconds -> cycles
const BASE = 15                                   // every part sits 15 ms late, so "ahead" parts can lead the grid
const at = (x) => ms(BASE + x)
const rep = (x, n) => Array(n).fill(x)
const SEC = (i) => i < 2 ? 'in' : i < 6 ? 'A' : i < 10 ? 'A1' : i < 12 ? 'B' : i < 16 ? 'A2' : i === 16 ? 'end' : 'off'
// a drum lane from per-bar arrays of 16 velocities (0 = rest): the velocity pattern is the structure
const lane = (f) => velocity('<' + Array.from({ length: NB }, (_, i) => {
  const b = f(i, SEC(i)); return '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']'
}).join(' ') + '>')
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

// ---------- harmony. Stab voicings (guide tones held: D4 and F#4 stay through Bm9 -> E9)
const CH = {
  Bm9: 'c#4 d4 f#4 a4', E9: 'b3 d4 f#4 g#4', G6: 'b3 d4 e4 g4', A6: 'c#4 e4 f#4 a4',
  Gmaj9: 'a3 b3 d4 f#4', A69: 'b3 c#4 e4 f#4',
}
// which chord sounds where (for the parts that follow the harmony)
const LOOP = (b) => [[b, 'Bm9'], [b + 1, 'E9'], [b + 2, 'Bm9'], [b + 3, 'E9']]

// ================= DRUMS (bus 1: LinnDrum-style kit, light glue) =================
// kick: on 1, the "a" of 2 and 3, with a pickup on the "a" of 4 in the 2nd bar of each pair
const KA = [1, 0, 0, 0, 0, 0, 0, 0.8, 0.95, 0, 0, 0, 0, 0, 0, 0]
const KB = [1, 0, 0, 0, 0, 0, 0, 0.8, 0.95, 0, 0.7, 0, 0, 0, 0, 0.55]
const KICK = lane((i, s) => {
  if (s === 'off') return rep(0, 16)
  if (s === 'end') return [1, ...rep(0, 15)]
  if (s === 'B') return i === 10 ? rep(0, 16) : [1, 0, 0, 0, 0.8, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0]   // kick back on 1-2-3, then the gap
  if (i === 0) return [1, 0, 0, 0, 0, 0, 0, 0.8, 0.95, 0, 0, 0, 0, 0, 0, 0]
  const b = (i % 2 ? KB : KA).slice()
  if (i === 9 || i === 15) { b[10] = 0; b[15] = 0; b[12] = 0.7; b[13] = 0 }   // the turnaround bar: kicks with the stabs
  return b
})
$: KICK.s("bd").bank("LinnDrum").veltone(0.4).hpf(30).gain(0.95).late(at(0)).orbit(1)
// a short sine sub under the kick (the Linn kick is light below 60 Hz), tuned to B
$: KICK.s("sine").note("b1").penv(14).pdecay(0.03).psustain(0).attack(0.001).decay(0.16).sustain(0).release(0.04).gain(0.42).late(at(0)).orbit(1)

// snare + clap on 2 and 4; the clap 6 ms behind the snare (a wider, softer backbeat); ghost snares, never 3 in a row
const SN = lane((i, s) => {
  const b = rep(0, 16)
  if (s === 'off' || s === 'end') return b
  if (i === 0) { b[12] = 0.9; return b }                                       // the intro bar: only beat 4
  b[4] = 0.92; b[12] = 1
  if (s === 'B') {
    if (i === 10) return rep(0, 16)                                            // bar 11: the breakdown, drums out
    // bar 12: a rising roll over beats 1-3, then the gap (beat 4 empty)
    return [0.3, 0, 0.35, 0, 0.42, 0, 0.48, 0.3, 0.55, 0.4, 0.62, 0.5, 0, 0, 0, 0]
  }
  if (s !== 'in') { if (i % 2) b[7] = 0.22; else b[15] = 0.25 }               // ghosts, alternating place
  if (i === 5 || i === 9 || i === 15) { b[13] = 0.55; b[14] = 0.7; b[15] = 0.85 }   // a one-beat fill every 4 bars
  return b
})
$: SN.s("sd").bank("LinnDrum").veltone(0.6).hpf(170).peak(200).peakdb(-6).peakq(1.4).gain(0.62).late(at(4)).room(0.18).roomsize(0.8).roompre(0.015).roomhp(450).orbit(1)
const CL = lane((i, s) => {
  const b = rep(0, 16)
  if (s === 'off' || s === 'end' || s === 'B' || i === 0) return b
  b[4] = 0.9; b[12] = 1
  return b
})
$: CL.s("cp").bank("LinnDrum").rr(1).hpf(400).gain(0.42).pan(0.47).late(at(10)).room(0.25).roomsize(0.9).roompre(0.02).roomhp(500).orbit(1)

// hats: 16ths, four-level accent map, swung a little, 5 ms ahead; the open hat on the "and" of 4 at phrase turns (choked)
const HA = [0.75, 0.25, 0.5, 0.3, 0.7, 0.22, 0.55, 0.35, 0.78, 0.25, 0.5, 0.3, 0.7, 0.24, 0.6, 0.4]
const HB = [0.75, 0.25, 0.5, 0.32, 0.7, 0.22, 0.55, 0.4, 0.75, 0.28, 0.52, 0.34, 0.68, 0.3, 0.62, 0.45]
const HH = lane((i, s) => {
  if (s === 'off' || s === 'end' || i === 10) return rep(0, 16)
  let b = (i % 2 ? HB : HA).slice()
  // intro and A: 8ths plus the "a" of 2 and 4; B: 8ths; A' and A'': all 16ths
  if (s === 'in' || s === 'A') b = b.map((v, k) => (k % 2 === 0 || k === 7 || k === 15 ? v : 0))
  if (s === 'B') b = b.map((v, k) => (k % 2 || (i === 11 && k >= 12) ? 0 : v * 0.85))
  if ([5, 9, 15].includes(i)) b[14] = 0                                        // the open hat takes the "and" of 4
  if ([1, 3, 7, 13].includes(i)) b[14] = 0
  return b
})
$: HH.s("hh").bank("RolandTR909").mul(velocity(perlin.range(0.88, 1.06).fast(3))).decay(0.07).hpf(7500).lpf(15000)
  .gain(0.36).pan("[0.36 0.72]*8").swingBy(0.1, 8).late(at(-5)).cut(1).orbit(1)
const OH = lane((i, s) => {
  const b = rep(0, 16)
  if ([1, 3, 5, 7, 9, 13, 15].includes(i) || (s === 'A2' && i % 2 === 0)) b[14] = i === 5 || i === 9 || i === 15 ? 0.8 : 0.6
  if (s === 'A2' && i % 2 === 0) b[14] = 0.5
  return b
})
$: OH.s("oh").bank("RolandTR909").decay(0.35).hpf(6000).lpf(15000).gain(0.3).pan(0.74).swingBy(0.1, 8).late(at(-5)).cut(1).orbit(1)
// cowbell in A'' only (the playful lift of the last section), 808, soft, left
const CB = lane((i, s) => (s === 'A2' ? [0, 0, 0.6, 0, 0, 0, 0.45, 0, 0, 0, 0.6, 0, 0.4, 0, 0, 0] : rep(0, 16)))
$: CB.s("cb").bank("RolandTR808").hpf(500).gain(0.16).pan(0.3).swingBy(0.1, 8).late(at(-3)).orbit(1)
// toms: a 3-note fill into A' (bar 6, beat 4), replacing the snare fill there
$: lane((i) => (i === 5 ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8, 0.85, 0.9] : rep(0, 16)))
  .s("[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ht mt lt]").bank("LinnDrum").gain(0.5).pan("[0.5!13 0.38 0.5 0.62]").late(at(2)).orbit(1)
// crash: on the downbeats of A', A'' and the button
$: lane((i) => ([6, 12, 16].includes(i) ? [i === 6 ? 0.7 : 0.9, ...rep(0, 15)] : rep(0, 16)))
  .s("cr").bank("RolandTR909").hpf(1500).gain(0.28).pan(0.4).late(at(-3)).orbit(1)
// reverse crash into A'' (ends on bar 13's downbeat)
$: lane((i) => (i === 11 ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] : rep(0, 16)))
  .s("cr").bank("RolandTR909").hpf(1200).gain(0.3).room(0.4).roomsize(1.5).swell(1.6).swellat(12).orbit(6)
mix(1, { comp: -20, ratio: 2, compattack: 0.012, comprelease: 0.12, knee: 6,
  lpf: "<[1400 1700 2000 2400] [3000 4200 6500 12000] 20000!16>" })               // the intro opens up (a filtered start)

// ================= BASS (bus 2): squelchy synth bass + sine sub, mono, slides =================
// per bar: [16th, length, note, velocity]; velocity also darkens and shortens soft notes (veltone)
const BM = [[0, 2, 'b1', 1], [3, 1, 'b1', 0.4], [6, 1, 'b2', 0.85], [8, 2, 'd2', 0.9], [10, 1, 'b1', 0.6], [11, 1, 'a1', 0.45],
  [12, 2, 'b1', 0.85], [14, 1, 'd2', 0.7], [15, 1, 'd#2', 0.65]]
const E9 = [[0, 2, 'e2', 1], [3, 1, 'e2', 0.4], [6, 1, 'e3', 0.85], [8, 2, 'd2', 0.9], [10, 1, 'e2', 0.6], [11, 1, 'b1', 0.5],
  [12, 1, 'd2', 0.75], [13, 1, 'e2', 0.7], [14, 1, 'f#2', 0.75], [15, 1, 'c#2', 0.6]]       // into Bm9 from the step above
const E9b = [[0, 2, 'e2', 1], [3, 1, 'e2', 0.4], [6, 1, 'e3', 0.85], [7, 1, 'd3', 0.55], [8, 1, 'b2', 0.8], [9, 1, 'g#2', 0.6],
  [10, 2, 'e2', 0.75], [12, 1, 'd2', 0.75], [13, 1, 'e2', 0.65], [14, 1, 'f#2', 0.75], [15, 1, 'a#1', 0.6]]   // A' / A'': a run down the chord
const TA = [[0, 2, 'e2', 1], [3, 1, 'e2', 0.4], [6, 1, 'e3', 0.85], [8, 2, 'g1', 0.95], [10, 1, 'g2', 0.7],
  [11, 3, 'a1', 0.95], [14, 1, 'a2', 0.7], [15, 1, 'a#1', 0.65]]                 // E9 | G6 | A6 pushed a 16th
const BM2 = [[0, 2, 'b1', 1], [3, 1, 'b1', 0.4], [6, 1, 'b2', 0.85], [8, 2, 'd2', 0.9], [10, 1, 'f#2', 0.6], [11, 1, 'e2', 0.5],
  [12, 2, 'd2', 0.85], [14, 1, 'c#2', 0.65], [15, 1, 'b1', 0.7]]                // 2nd pass: into E from its 5th
const bar = (b, pat) => pat.map(([s, l, n, v]) => [b, s, l, n, v])
const BASS = [
  ...bar(0, BM), ...bar(1, TA),
  ...bar(2, BM), ...bar(3, E9), ...bar(4, BM2), ...bar(5, TA),
  ...bar(6, BM), ...bar(7, E9b), ...bar(8, BM2), ...bar(9, TA),
  // B: out for the first bar, then A with a 5th answer, then out for the gap
  [10, 15, 1, 'g#1', 0.6],                                                     // bar 11: out (the breakdown), a pickup into A
  [11, 0, 6, 'a1', 1], [11, 6, 2, 'a2', 0.7], [11, 8, 4, 'a1', 0.9],
  ...bar(12, BM), ...bar(13, E9b), ...bar(14, BM2), ...bar(15, TA),
  [16, 0, 10, 'b1', 1],
]
const bassNotes = L(BASS.map(([b, s, l, n, v]) => [b, s, l, n, v, (n === 'e2' || n === 'b1') && s === 0 ? 1 : 0]))
// designed patch: a Minimoog-style bass. Saw, plus a square detuned +9 cents (kept above 200 Hz, so the low end does not
// beat), both through a Moog transistor ladder with resonance and drive (the squelch now comes from the ladder's
// own resonance, which thins the bass as it rises and tames itself on loud notes), 33 % key tracking, velocity to
// the filter-envelope depth (accents snap harder), the same slow cutoff wander and envelope as before. Phase reset
// on every note (each note hits the same way), mono with retrigger from the current level
const moogBass = (p) => p.oscphase(0).mono(1).pattack(0.05).attack(0.003).release(0.04).clip(0.92)
  .ftype('ladder').lpf(sine.range(600, 850).slow(8)).res(0.45).rescomp(0.4).drive(0.3).lpenv(2.6).lpdecay(0.11).lpsustain(0.15)
  .lpkey(0.33).lpenvvel(0.75).veltone(0.5).late(at(3)).orbit(2)
$: moogBass(bassNotes.s("sawtooth")).decay(0.18).sustain(0.55).hpf(45).gain(0.24)
$: moogBass(bassNotes.s("square").add(note(0.09))).decay(0.2).sustain(0.5).hpf(200).gain(0.06)
$: bassNotes.s("sine").oscphase(0).mono(1).pattack(0.05).attack(0.004).decay(0.3).sustain(0.75).release(0.05).clip(0.92).lpf(180).gain(0.34).late(at(3)).orbit(2)
// the kick nods the bass (a gentle 3-5 dB dip, back within 80 ms)
$: KICK.s("sine").note("c4").gain(0).duck(2).duckdepth(0.12).duckonset(0.004).duckattack(0.08).late(at(0)).orbit(9)
mix(2, { monobass: 150 })

// ================= GUITAR (bus 5): funk comp, right; chord chops on the "and"s + muted scratches =================
// guitar_strum_m9 / _9 are real down-strums (14 ms between strings); played short = muted chops
const GCH = { Bm9: ['guitar_strum_m9', 'b2'], E9: ['guitar_strum_9', 'e3'], G6: ['guitar_strum_maj7', 'g2'], A6: ['guitar_strum_9', 'a2'] }
const chops = (s) => s === 'A' || s === 'A1' || s === 'A2' || s === 'in'
const gChord = (i) => (i % 2 === 0 ? 'Bm9' : 'E9')
const GT = []
for (let i = 0; i < 16; i++) {
  const s = SEC(i)
  if (!chops(s) || i === 0) continue
  const c = gChord(i), turn = [1, 5, 9, 15].includes(i)
  GT.push([i, 2, 2, c, 0.8], [i, 6, 1, c, 0.6])
  if (!turn) GT.push([i, 10, 2, c, 0.75], [i, 13, 1, c, 0.45])
  else GT.push([i, 8, 2, 'G6', 0.75], [i, 11, 3, 'A6', 0.85])
}
const gtr = (name) => GT.filter(([, , , c]) => GCH[c][0] === name).map(([b, s, l, c, v]) => [b, s, l, GCH[c][1], v])
const gtrPart = (name) => L(gtr(name)).s(name).attack(0.001).decay(0.1).sustain(0.08).release(0.04)
  .hpf(330).lpf(7000).veltone(0.5).gain(1.5).pan(0.84).swingBy(0.1, 8).late(at(8)).orbit(5)
$: gtrPart('guitar_strum_m9')
$: gtrPart('guitar_strum_9')
$: gtrPart('guitar_strum_maj7')
// muted scratches on the 16ths in between (the "chk"), soft, alternating up/down strokes
const SCR = lane((i, s) => chops(s) && i > 0 ? [0, 0, 0, 0.5, 0, 0, 0, 0.45, 0, 0.3, 0, 0.5, 0, 0, 0, 0.4] : rep(0, 16))
$: SCR.s("guitar_chuck").n("[0 1 2 3]*4").hpf(300).lpf(6500).gain(1.2).pan(0.18).swingBy(0.1, 8).late(at(8)).orbit(5)

// ================= STABS (bus 3): poly synth, two saws (one a few cents off, panned), filter envelope =================
// A: 1 (short), the "a" of 2, the "and" of 3; E9 pushed in on the last 16th of the Bm9 bar every 2nd pass
const ST = []
const stabBar = (i, c, push, pushedIn) => {
  if (!pushedIn) ST.push([i, 0, 2, CH[c], 0.85])
  ST.push([i, 7, 1, CH[c], 0.6], [i, 10, 3, CH[c], 0.75])
  if (push) ST.push([i, 15, 3, CH.E9, 0.85])                                   // E9 a 16th early, tied over the bar line
}
for (const base of [2, 12]) {
  stabBar(base, 'Bm9', base === 12); stabBar(base + 1, 'E9', false, base === 12); stabBar(base + 2, 'Bm9', true)
  ST.push([base + 3, 2, 2, CH.E9, 0.7], [base + 3, 8, 3, CH.G6, 0.85], [base + 3, 11, 4, CH.A6, 0.95])
}
// A': the stabs answer the hook (only where it rests)
ST.push([6, 0, 2, CH.Bm9, 0.75], [7, 10, 3, CH.E9, 0.7], [8, 0, 2, CH.Bm9, 0.75], [9, 8, 3, CH.G6, 0.8], [9, 11, 4, CH.A6, 0.9])
// intro: the turnaround only
ST.push([1, 8, 3, CH.G6, 0.75], [1, 11, 4, CH.A6, 0.85])
// B: held chords, the filter opens across the two bars (pad role)
ST.push([10, 0, 14, CH.Gmaj9, 0.8], [10, 14, 2, CH.Gmaj9, 0.5], [11, 0, 12, CH.A69, 0.85])
// button
ST.push([16, 0, 12, 'f#3 a3 c#4 d4 f#4', 1])
const stabNotes = L(ST)
const STABCUT = 1.35                              // designed patch: the section cutoffs, scaled for the 12 dB SEM filter
const stabLpf = '<' + Array.from({ length: NB }, (_, i) => {
  const s = SEC(i)
  const k = (x) => Math.round(x * STABCUT)
  return s === 'B' ? (i === 10 ? `[${k(900)} ${k(1100)} ${k(1300)} ${k(1500)}]` : `[${k(1700)} ${k(2000)} ${k(2300)} ${k(2600)}]`) : String(k(s === 'A2' ? 2700 : s === 'A1' ? 2100 : s === 'end' ? 2400 : 2300))
}).join(' ') + '>'
// designed patch: an Oberheim OB-Xa-style brass stab. Saw on the left, a pulse (width 0.42) 7 cents up on the right, both
// through the SEM state-variable 12 dB low-pass with some resonance and a little drive, the same fast filter
// envelope scaled by velocity (accents open further), half key tracking; the engine's analog tolerances replace
// the old generic drift
const stab = (p) => p.attack(0.004).decay(0.2).sustain(0.28).release(0.08).lpf(stabLpf).lpenv(1.3).lpdecay(0.12).lpsustain(0.2)
  .ftype('svf').res(0.25).drive(0.15).lpkey(0.5).lpenvvel(0.8).hpf(260).veltone(0.4).strum(0.004)
$: stab(stabNotes.s("sawtooth")).gain(0.34).pan(0.15).late(at(2)).room(0.07).roomsize(1.1).roompre(0.02).roomhp(400).orbit(3)
$: stab(stabNotes.s("pulse").pw(0.42).add(note(0.07))).gain(0.21).pan(0.86).late(at(5)).room(0.07).roomsize(1.1).roompre(0.02).roomhp(400).orbit(3)
$: stab(stabNotes.s("triangle").add(note(12))).lpf(3500).gain(0.16).pan(0.5).late(at(2)).orbit(3)
mix(3, { chorus: 0.35, chorusrate: 0.5, chorusdepth: 2.5, width: 1.7, hpf: 240, peak: 340, peakdb: -5, peakq: 0.9 })
$: KICK.s("sine").note("c4").gain(0).duck(3).duckdepth(0.1).duckonset(0.004).duckattack(0.12).late(at(0)).orbit(9)

// ================= LEAD HOOK (bus 4): one featured saw lead, filter moving inside each note, delayed vibrato =================
// call: D5 E5 F#5 ~ E5 D5 ~ B4 | A4 B4 G#4 ~ E4 ; answer: same start, ends rising to F#5 over A6
const H1 = (b) => [[b, 2, 1, 'd5', 0.8], [b, 3, 1, 'e5', 0.7], [b, 4, 3, 'f#5', 0.95, 1], [b, 8, 1, 'e5', 0.65], [b, 9, 2, 'd5', 0.8],
  [b, 12, 3, 'b4', 0.85]]
const H2a = (b) => [[b, 2, 1, 'a4', 0.7], [b, 3, 2, 'b4', 0.85, 1], [b, 6, 4, 'g#4', 0.8], [b, 11, 3, 'e4', 0.75, 0, 0.35]]
const H2b = (b) => [[b, 2, 1, 'a4', 0.7], [b, 3, 1, 'b4', 0.8], [b, 4, 2, 'd5', 0.85], [b, 6, 2, 'e5', 0.8], [b, 8, 2, 'd5', 0.75],
  [b, 10, 1, 'e5', 0.7], [b, 11, 5, 'f#5', 1, 2, 0.4]]
const H2c = (b) => [[b, 2, 1, 'a4', 0.7], [b, 3, 1, 'b4', 0.8], [b, 4, 2, 'd5', 0.85], [b, 6, 2, 'e5', 0.8], [b, 8, 2, 'f#5', 0.85],
  [b, 10, 1, 'e5', 0.7], [b, 11, 1, 'd5', 0.7], [b, 12, 3, 'c#5', 0.85]]
const HOOK = [
  ...H1(6), ...H2a(7), ...H1(8), ...H2b(9),
  // B: the head sequenced up a step, then the gap
  [10, 2, 1, 'd5', 0.75], [10, 3, 1, 'e5', 0.7], [10, 4, 6, 'f#5', 0.9, 1], [10, 12, 2, 'e5', 0.6],
  [11, 2, 1, 'e5', 0.8], [11, 3, 1, 'f#5', 0.75], [11, 4, 6, 'a5', 1, 2, 0.45],
  ...H1(12), ...H2a(13), ...H1(14), ...H2c(15),
  [16, 0, 8, 'b4', 0.9, 0, 0.3],
]
const hook = L(HOOK)
// designed patch: a Minimoog lead. Two VCOs (saw, and a saw 6 cents up a little quieter) with analog VCO drift, the
// mixer driven into a Moog ladder (resonance, 60 % key tracking so the hook is equally bright across its range,
// velocity to the envelope depth), the same filter and amp envelopes, mono with retrigger
const leadTone = (p) => p.mono(1).pattack(0.06).attack(0.004).decay(0.3).sustain(0.65).release(0.08).clip(0.95)
  .lpf(1700).lpenv(1.6).lpdecay(0.2).lpsustain(0.35).ftype('ladder').res(0.3).rescomp(0.5).drive(0.35).lpkey(0.6).lpenvvel(0.7).hpf(250).veltone(0.4)
  .vcodrift(1.5).vib(5.5).vibmod(0.14).vibdelay(0.22).vibrise(0.2)
  .delaytime(0.402).delayfeedback(0.3).delaylp(3500).delayhp(500).pingpong(1)
$: leadTone(hook.s("sawtooth")).gain(0.28).pan(0.52).late(at(-4)).orbit(4)
$: leadTone(hook.s("sawtooth").add(note(0.06))).gain(0.165).pan(0.52).late(at(-4)).orbit(4)
// a quiet square an octave down under the lead in A'' only (the counter-weight of the last section)
$: leadTone(L(HOOK.filter(([b]) => b >= 12 && b < 16)).s("pulse").pw(0.4)).add(note(-12)).lpf(1400).delay(0).gain(0.18).pan(0.44).late(at(-2)).orbit(4)
mix(4, { hpf: 280, peak: 400, peakdb: -3, peakq: 1 })
mix(5, { peak: 300, peakdb: -5, peakq: 1, width: 1.3 })

// ================= EAR CANDY =================
// a reversed stab chord into A' (ends on bar 7's downbeat)
$: stab(L([[5, 12, 4, CH.Bm9, 0.8]]).s("sawtooth")).delay(0).room(0.6).roomsize(1.8).gain(0.15).swell(1.2).swellat(6).orbit(7)
// a playful pitch "zip" up into A'' (bar 12, beat 3: a sine that rises an octave)
$: L([[11, 8, 4, 'b4', 0.8]]).delay(0).s("triangle").penv(12).pattack(0.5).attack(0.01).decay(0.5).sustain(0.4).release(0.05)
  .lpf(3000).gain(0.1).pan(0.6).room(0.2).roomsize(1).orbit(7)
