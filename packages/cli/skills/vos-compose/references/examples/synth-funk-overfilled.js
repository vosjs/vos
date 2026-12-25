// Synth-funk, over-filled (a cautionary example): synth-funk / electro-funk for a playful app promo. 108 BPM, B (minor-dorian funk vamp), 37 s.
// The notes of synth-funk-hook.js re-composed and rewritten to match a set of numbers (see synth-funk.md): the
// hook dropped, the groove over-filled with chops; one 8-bar loop of every part; the cue is that loop with whole parts switched on
// and off at 4- and 8-bar seams (the ARR table below), two big moves, and a hard stop.
//   bars 1-2 drums alone (lighter) | 3-4 + guitar chop on the "a"s | 5-8 MOVE 1: bass (held root + pickup), shape
//   riff call / response, harmony bed | 9-16 MOVE 2: kit full strength + clap, open hat, cowbell; syncopated bass
//   riff; the call now answered by a comp bar on the "and"s | 17 one hit on beat 1, then stop (no ring).
// Ear candy, each once: a bass slide into bar 5, a tom pickup into bar 9, a pitch zip into bar 13.
// Harmony (8-bar loop): I I I I I I IV IV  =  Bm | | | | | | E9 |  (a vamp on one chord that moves only to IV;
// IV takes the last 2 bars of the loop and resolves on the 8-bar seam).
setcpm(108 / 4)

// ---------- helpers (single-quoted strings inside helpers: double quotes are mini-notation)
const LOOP = 8                                    // the loop: 8 bars
const ms = (x) => x * 108 / 240000                // milliseconds -> cycles
const BASE = 15                                   // every part sits 15 ms late, so "ahead" parts can lead the grid
const at = (x) => ms(BASE + x)
const SW = (p) => p.swingBy(0.07, 8)              // ONE groove for every part: off-16ths 9.7 ms late
// the arrangement: one character per bar (bars 1-17), 1 = the part plays its loop bar there (a mask)
const ARR = (bits) => '<' + bits.split('').join(' ') + ' 0>'
// a drum lane from 16-step velocity bars (0 = rest), looping every bars.length bars
const lane = (bars) => velocity('<' + bars.map((b) => '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']').join(' ') + '>')
// a pitched line from events [bar (0-based), 16th, length in 16ths, 'notes', velocity, scoop st], looping every nb bars
const L = (evs, nb = LOOP) => {
  const ev = evs.map(([b, s, l, n, v, sc]) => ({ t: b * 16 + s, l, n, v: v ?? 1, sc: sc || 0 })).sort((a, b) => a.t - b.t)
  let t = 0
  const N = [], V = [], P = []
  const rest = (k) => { const r = '~@' + k; N.push(r); V.push(r); P.push(r) }
  for (const e of ev) {
    if (e.t > t) rest(e.t - t)
    N.push('[' + e.n.split(' ').join(',') + ']@' + e.l); V.push(e.v + '@' + e.l); P.push(e.sc + '@' + e.l)
    t = e.t + e.l
  }
  if (t < nb * 16) rest(nb * 16 - t)
  const j = (a) => '[' + a.join(' ') + ']'
  return note(j(N)).velocity(j(V)).penv(j(P)).slow(nb)
}
const bar = (b, pat, tr = 0) => pat.map(([s, l, n, v]) => [b, s, l, tr ? n.split(' ').map((x) => x + '+' + tr).join(' ') : n, v])
// note names transposed: 'b1+5' -> 'e2' (so a bar can be written once and moved to IV / V)
const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b']
const tp = (n) => {
  const m = /^([a-g]#?)(\d)\+(\d+)$/.exec(n)
  if (!m) return n
  const k = NAMES.indexOf(m[1]) + 12 * Number(m[2]) + Number(m[3])
  return NAMES[k % 12] + Math.floor(k / 12)
}
const TP = (evs) => evs.map(([b, s, l, n, v, sc]) => [b, s, l, n.split(' ').map(tp).join(' '), v, sc])

// ================= THE ARRANGEMENT (bars 1..17) =================
//                  1   5   9   13  17
const DRUMS  = ARR('11111111111111110')
const MOVE2D = ARR('00000000111111110')   // clap, open hat and cowbell: the second move
const CHOP   = ARR('00111111111111110')
const BASS1  = ARR('00001111000000000')
const BASS2  = ARR('00000000111111110')
const RIFF   = ARR('00001111000000000')   // shape riff: call / response
const RIFF2  = ARR('00000000111111110')   // shape riff: call / full comp bar
const BED    = ARR('00001111111111110')
// the kit plays lighter before the second move (velocity also picks the softer sample layers)
const KITLV = "<0.65!8 1!9>"


// ================= DRUMS (bus 1: LinnDrum-style kit, light glue). A 2-bar cycle, the same in every bar pair ==========
//            1 e & a 2 e & a 3 e & a 4 e & a
const KA = [1, 0, 0, .75, 0, 0, 0, 0, .85, 0, .8, 0, 0, 0, 0, 0]
const KB = [1, 0, 0, .75, 0, 0, 0, .7, 0, 0, .85, 0, 0, 0, 0, 0]
const KICK = lane([KA, KB])
$: KICK.mul(velocity(KITLV)).s("bd").bank("LinnDrum").veltone(0.4).hpf(30).gain(0.95).swingBy(0.07, 8).late(at(0)).mask(DRUMS).orbit(1)
// a short sine sub under the kick (the Linn kick is light below 60 Hz), tuned to B
$: KICK.mul(velocity(KITLV)).s("sine").note("b1").penv(14).pdecay(0.03).psustain(0).attack(0.001).decay(0.16).sustain(0).release(0.04).gain(0.42)
  .swingBy(0.07, 8).late(at(0)).mask(DRUMS).orbit(1)
// snare: 2 and 4; in the second bar an off-beat hit on the "and" of 4 and a ghost after it
const SA = [0, 0, 0, 0, .95, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
const SB = [0, 0, 0, 0, .95, 0, 0, 0, 0, 0, 0, 0, 1, 0, .6, .2]
const SN = lane([SA, SB])
$: SN.mul(velocity(KITLV)).s("sd").bank("LinnDrum").veltone(0.6).hpf(170).peak(200).peakdb(-6).peakq(1.4).gain(0.62)
  .swingBy(0.07, 8).late(at(4)).mask(DRUMS).room(0.18).roomsize(0.8).roompre(0.015).roomhp(450).orbit(1)
// hats: 8ths with the "a" of 1 and 3 as soft 16ths; one pattern for the whole cue
const HH = lane([[.58, 0, .62, .3, .54, 0, .62, 0, .58, 0, .62, .3, .54, 0, .62, 0]])
$: HH.mul(velocity(KITLV)).s("hh").bank("RolandTR909").mul(velocity(perlin.range(0.9, 1.05).fast(3))).decay(0.07).hpf(7500).lpf(15000)
  .gain(0.36).pan(0.62).swingBy(0.07, 8).late(at(-5)).mask(DRUMS).cut(1).orbit(1)
// MOVE 2: a clap 6 ms behind the snare's backbeat, and an open hat on the "and" of 4
const clap = lane([[0, 0, 0, 0, .9, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]])
$: clap.s("cp").bank("LinnDrum").rr(1).hpf(400).gain(0.42).pan(0.47)
  .swingBy(0.07, 8).late(at(10)).mask(MOVE2D).room(0.25).roomsize(0.9).roompre(0.02).roomhp(500).orbit(1)
const OH = lane([[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .45, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .6, 0]])
$: OH.s("oh").bank("RolandTR909").decay(0.3).hpf(6000).lpf(15000).gain(0.3).pan(0.74)
  .swingBy(0.07, 8).late(at(-5)).mask(MOVE2D).cut(1).orbit(1)
// and a soft 808 cowbell, left, on the "and"s around beat 2 and 4 (the playful colour of the second move)
const CB = lane([[0, 0, .5, 0, 0, 0, .35, 0, 0, 0, .5, 0, 0, 0, .35, .25]])
$: CB.s("cb").bank("RolandTR808").hpf(500).gain(0.15).pan(0.3).swingBy(0.07, 8).late(at(-3)).mask(MOVE2D).orbit(1)
mix(1, { comp: -20, ratio: 2, compattack: 0.012, comprelease: 0.12, knee: 6 })

// ================= BASS (bus 2): Minimoog-style bass + sine sub, mono =================
// MOVE 1 bass: the root held through beat 4, then an octave pop and the b7 below as a pickup; chromatic approaches
// only into IV and into the seam
const BH = [[0, 13, 'b1', 1], [13, 1, 'b2', 0.7], [14, 2, 'a1', 0.75]]
const bass1 = L(TP([
  ...bar(0, BH), ...bar(1, BH), ...bar(2, BH), ...bar(3, BH), ...bar(4, BH),
  [5, 0, 13, 'b1', 1], [5, 13, 1, 'b2', 0.7], [5, 14, 1, 'd2', 0.7], [5, 15, 1, 'd#2', 0.7],
  ...bar(6, BH, 5),
  [7, 0, 13, 'e2', 1], [7, 13, 1, 'e3', 0.7], [7, 14, 1, 'c#2', 0.7], [7, 15, 1, 'a#1', 0.75],
]))
// MOVE 2 bass: a 2-bar riff on four pitch classes (B D E A), around the kick rather than on it; notes run into each
// other; the root sounds at both half-bars. Bar 2 opens with a long root.
const R1 = [[0, 2, 'b1', 1], [2, 3, 'b2', 0.75], [5, 1, 'd2', 0.75], [6, 1, 'e2', 0.8], [7, 4, 'b1', 0.85], [11, 2, 'a1', 0.65], [13, 1, 'b1', 0.7], [14, 2, 'd2', 0.8]]
const R2 = [[0, 5, 'b1', 1], [5, 1, 'b2', 0.6], [6, 2, 'd2', 0.8], [8, 3, 'b1', 0.75], [11, 1, 'e2', 0.7], [12, 3, 'd2', 0.75], [15, 1, 'a1', 0.7]]
// the same riff shape on IV (E D B, C#-A# leading back to B on the seam)
const R1E = [[0, 2, 'e2', 1], [2, 3, 'e3', 0.75], [5, 1, 'b1', 0.7], [6, 1, 'd2', 0.75], [7, 4, 'e2', 0.85], [11, 2, 'd2', 0.65], [13, 1, 'e2', 0.7], [14, 2, 'f#2', 0.8]]
const R2E = [[0, 5, 'e2', 1], [5, 1, 'e3', 0.6], [6, 2, 'd2', 0.8], [8, 3, 'e2', 0.75], [11, 1, 'b1', 0.7], [12, 3, 'e2', 0.75], [15, 1, 'a#1', 0.75]]
const bass2 = L([...bar(0, R1), ...bar(1, R2), ...bar(2, R1), ...bar(3, R2), ...bar(4, R1), ...bar(5, R2), ...bar(6, R1E), ...bar(7, R2E)])
const bassEnd = L([[16, 0, 4, 'b1', 1]], 17)
// designed patch: saw + square (+9 cents, kept above 200 Hz) through a Moog ladder, and a sine sub
const moogBass = (p) => p.oscphase(0).mono(1).pattack(0.05).attack(0.003).release(0.04).clip(0.9)
  .ftype('ladder').lpf(sine.range(600, 850).slow(8)).res(0.45).rescomp(0.4).drive(0.3).lpenv(2.6).lpdecay(0.11).lpsustain(0.15)
  .lpkey(0.33).lpenvvel(0.75).veltone(0.5).swingBy(0.07, 8).late(at(3)).orbit(2)
const bassSaw = (n) => moogBass(n.s("sawtooth")).decay(0.18).sustain(0.55).hpf(45).gain(0.38)
const bassSq = (n) => moogBass(n.s("square").add(note(0.09))).decay(0.2).sustain(0.5).hpf(200).gain(0.095)
const bassSub = (n) => n.s("sine").oscphase(0).mono(1).pattack(0.05).attack(0.004).decay(0.3).sustain(0.75).release(0.05).clip(0.9)
  .lpf(180).gain(0.54).swingBy(0.07, 8).late(at(3)).orbit(2)
$: bassSaw(bass1).mask(BASS1)
$: bassSq(bass1).mask(BASS1)
$: bassSub(bass1).mask(BASS1)
$: bassSaw(bass2).mask(BASS2)
$: bassSq(bass2).mask(BASS2)
$: bassSub(bass2).mask(BASS2)
// the kick nods the bass (a gentle dip, back within 80 ms)
$: KICK.s("sine").note("c4").gain(0).duck(2).duckdepth(0.08).duckonset(0.004).duckattack(0.08).swingBy(0.07, 8).late(at(0)).orbit(9)
mix(2, { monobass: 150 })

// ================= GUITAR (bus 5): a muted chord chop on the "a" of every beat, from bar 3 to the end =================
const GCH = { I: ['guitar_strum_m9', 'b2'], IV: ['guitar_strum_9', 'e3'] }
const HARM = ['I', 'I', 'I', 'I', 'I', 'I', 'IV', 'IV']          // the loop's harmony, one entry per bar
const CHOPBAR = [[3, 1, 0.8], [7, 1, 0.55], [11, 1, 0.7], [15, 1, 0.5]]
const GT = HARM.flatMap((c, b) => CHOPBAR.map(([s, l, v]) => [b, s, l, c, v]))
const gtrChop = (name) => L(GT.filter(([, , , c]) => GCH[c][0] === name).map(([b, s, l, c, v]) => [b, s, l, GCH[c][1], v]))
  .s(name).attack(0.001).decay(0.1).sustain(0.08).release(0.04).hpf(330).lpf(7000).veltone(0.5).gain(2.0).pan(0.8)
  .swingBy(0.07, 8).late(at(8)).orbit(5)
$: stack(gtrChop('guitar_strum_m9'), gtrChop('guitar_strum_9')).mask(CHOP)
mix(5, { peak: 300, peakdb: -5, peakq: 1, width: 1.3 })

// ================= STABS (bus 3): the OB-Xa-style brass stab patch =================
// designed patch: saw on the left, a pulse (width 0.42) 7 cents up on the right, SEM 12 dB low-pass, filter envelope
// by velocity, a triangle an octave up
const stab = (p) => p.attack(0.004).decay(0.2).sustain(0.28).release(0.08).lpf(3100).lpenv(1.3).lpdecay(0.12).lpsustain(0.2)
  .ftype('svf').res(0.25).drive(0.15).lpkey(0.5).lpenvvel(0.8).hpf(260).veltone(0.4).strum(0.004).swingBy(0.07, 8)
const stabSaw = (n) => stab(n.s("sawtooth")).gain(0.7).pan(0.15).late(at(2)).room(0.07).roomsize(1.1).roompre(0.02).roomhp(400).orbit(3)
const stabPulse = (n) => stab(n.s("pulse").pw(0.42).add(note(0.07))).gain(0.44).pan(0.86).late(at(5)).room(0.07).roomsize(1.1).roompre(0.02).roomhp(400).orbit(3)
const stabTri = (n) => stab(n.s("triangle").add(note(12))).lpf(3500).gain(0.34).pan(0.5).late(at(2)).orbit(3)
// the shape riff: a call (two shapes, i and IV of the dorian vamp, top voice repeating B4, inner voices stepping
// D-E and F#-G#) answered in MOVE 1 by two hits (the last anticipating the next bar), in MOVE 2 by a comp bar on the
// "and"s
const S1 = 'd4 f#4 b4', S2 = 'e4 g#4 b4', S1E = 'd4 g#4 b4', S2E = 'e4 g#4 c#5'
const CV = { I: 'c#4 d4 f#4 a4', IV: 'd4 e4 g#4 b4' }
const call = (b, X, Y) => [[b, 0, 2, X, 0.9], [b, 2, 1, X, 0.6], [b, 5, 2, Y, 0.85], [b, 8, 1, X, 0.7], [b, 9, 2, Y, 0.8], [b, 12, 3, X, 0.9]]
const resp = (b, X, P) => [[b, 6, 1, X, 0.55], [b, 14, 2, P, 0.75]]
const comp = (b, C) => [[b, 2, 2, C, 0.85], [b, 6, 2, C, 0.65], [b, 10, 3, C, 0.8], [b, 14, 2, C, 0.6]]
const stabRiff = L([...call(0, S1, S2), ...resp(1, S1, S2), ...call(2, S1, S2), ...resp(3, S1, S2),
  ...call(4, S1, S2), ...resp(5, S1, S2), ...call(6, S1E, S2E), ...resp(7, S1E, S1)])
const stabRiff2 = L([...call(0, S1, S2), ...comp(1, CV.I), ...call(2, S1, S2), ...comp(3, CV.I),
  ...call(4, S1, S2), ...comp(5, CV.I), ...call(6, S1E, S2E), ...comp(7, CV.IV)])
// MOVE 1 darker; in MOVE 2 the stab filter opens across the 8 bars
const OPEN = saw.range(2400, 5200).slow(8)
$: stabSaw(stabRiff).lpf(2200).mask(RIFF)
$: stabPulse(stabRiff).lpf(2200).mask(RIFF)
$: stabTri(stabRiff).lpf(2600).mask(RIFF)
$: stabSaw(stabRiff2).lpf(OPEN).mask(RIFF2)
$: stabPulse(stabRiff2).lpf(OPEN).mask(RIFF2)
$: stabTri(stabRiff2).mask(RIFF2)
mix(3, { chorus: 0.35, chorusrate: 0.5, chorusdepth: 2.5, width: 1.7, hpf: 240, peak: 340, peakdb: -5, peakq: 0.9 })
$: KICK.s("sine").note("c4").gain(0).duck(3).duckdepth(0.05).duckonset(0.004).duckattack(0.12).swingBy(0.07, 8).late(at(0)).orbit(9)

// ================= HARMONY BED (bus 6): the stab oscillators as a soft held pad, wide voicings, one chord per harmony
const BV = { I: 'f#3 c#4 d4 a4 e5', IV: 'g#3 d4 f#4 b4 e5' }
const padNotes = L([[0, 0, 32, BV.I, 0.8], [2, 0, 32, BV.I, 0.75], [4, 0, 32, BV.I, 0.8], [6, 0, 32, BV.IV, 0.8]])
// the bed's filter opens across the 8 bars of the second move
const pad = (p) => p.attack(0.25).decay(1.2).sustain(0.7).release(0.3).lpf(saw.range(1300, 2800).slow(8)).lpenv(0.8).lpdecay(0.8).lpsustain(0.3)
  .ftype('svf').res(0.15).hpf(200).orbit(6)
$: pad(padNotes.s("sawtooth")).gain(0.17).pan(0.3).mask(BED)
$: pad(padNotes.s("pulse").pw(0.42).add(note(0.07))).gain(0.12).pan(0.7).mask(BED)
mix(6, { chorus: 0.4, chorusrate: 0.3, chorusdepth: 3, width: 1.6 })
$: KICK.s("sine").note("c4").gain(0).duck(6).duckdepth(0.1).duckonset(0.004).duckattack(0.15).swingBy(0.07, 8).late(at(0)).orbit(9)

// ================= EAR CANDY: three moments, three devices, each once =================
const fxSlide = L([[3, 12, 4, 'b1', 0.8, 7]], 17)
const fxZip = L([[11, 12, 4, 'b4', 0.8, 0]], 17)
const gtrEnd = L([[16, 0, 4, 'b2', 0.9]], 17)
// 1. into MOVE 1: the bass slides up a 5th into the downbeat (bar 4, last beat)
$: fxSlide.s("sawtooth").ftype('ladder').lpf(700).res(0.4).lpenv(2).lpdecay(0.2).pattack(0.45).psustain(1).panchor(1)
  .attack(0.05).decay(0.4).sustain(0.6).release(0.05).hpf(45).gain(0.2).late(at(3)).orbit(2)
// 2. into MOVE 2: a three-tom pickup on the last beat of bar 8
const toms = lane([...Array(7).fill(Array(16).fill(0)), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.8, 0.85, 0.9], ...Array(9).fill(Array(16).fill(0))])
$: toms.s("[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ht mt lt]").bank("LinnDrum").gain(0.5).pan("[0.5!13 0.38 0.5 0.62]").late(at(2)).orbit(1)
// 3. halfway through MOVE 2: a playful pitch "zip" (a triangle rising an octave) on the last beat of bar 12
$: fxZip.s("triangle").penv(12).pattack(0.5).attack(0.01).decay(0.5).sustain(0.4).release(0.05)
  .lpf(3000).gain(0.1).pan(0.6).room(0.2).roomsize(1).orbit(7)

// ================= THE END: bar 17, one hit on beat 1, held a beat, then nothing =================
const endHit = lane([...Array(16).fill(Array(16).fill(0)), [1, ...Array(15).fill(0)]])
$: endHit.s("bd").bank("LinnDrum").gain(0.95).late(at(0)).orbit(1)
$: endHit.s("cp").bank("LinnDrum").hpf(400).gain(0.42).late(at(6)).orbit(1)
$: bassSaw(bassEnd)
$: bassSq(bassEnd)
$: bassSub(bassEnd)
$: stabSaw(L([[16, 0, 4, CV.I, 1]], 17))
$: stabPulse(L([[16, 0, 4, CV.I, 1]], 17))
$: gtrEnd.s("guitar_strum_m9").attack(0.001).decay(0.3).sustain(0.2).release(0.06).hpf(330).lpf(7000).gain(1.5).pan(0.8).late(at(8)).orbit(5)
