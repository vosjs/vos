// Disco-funk: a disco / funk groove for a fashion reel. 120 BPM, A minor (Dorian colour), 24 bars of 2.0 s
// = 48.0 s. The groove and an octave bass from the first bar under a single guitar stab, the comp and a beat-4
// hook arriving after 4 bars, a harmonic move of 2 + 2 bars with the snare on every beat and the comp dropping
// out for its 2nd half, the vamp again, a 2-bar bass turnaround inside the vamp, fills at the seams, a hard
// ending. Notes: disco-funk.md.
// Bars from 1. Every part is a 1-, 2- or 4-bar cell placed by arrange() / block lists; nothing looks at the bar.
//
//   bars  1-4   drums + octave bass on Am9, one guitar stab a bar
//         5-12  + guitar comp (two takes), the brass hook on beat 4, strings held low underneath;
//               bar 12: snare roll and a chromatic bass walk-up into the move
//         13-16 the move: Fmaj9 (2 bars) -> G6/9 (2 bars), snare on every beat, strings up full; the
//               comp and hook drop out for 15-16; bar 16 stops on beat 4 under the hook's pickup alone
//         17-23 the vamp again, + strings; crash on 17; a brass delay throw in 20; an octave-up
//               string line for 21-24
//         24    the hit: everything on beat 1, then out                                               (hard end)
// Buses: 1 drums | 2 bass | 4 brass | 5 guitar | 7 strings | 9 silent sidechain key
setcpm(120 / 4)
const ms = (x) => x * 120 / 240000                        // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })
const Z = Array(16).fill(0)
const hit = (o) => { const a = Z.slice(); for (const k in o) a[+k] = o[k]; return a }
const lane = (bars) => velocity('<' + bars.map((b) => '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']').join(' ') + '>')
const blocks = (...bs) => bs.flatMap(([n, cells]) => Array.from({ length: n }, (_, i) => cells[i % cells.length]))

// ---------------------------------------------------------------- harmony (one chord for
// the vamp, a 2-bar turnaround on beat 4 inside it, a 2 + 2-bar move, the vamp again). Vamp: Am9; turnarounds on
// beat 4: G (bar 2 of 4) and C -> D (bar 4 of 4). Move: Fmaj9 | Fmaj9 | G6/9 | G6/9 (bVI -> bVII, lifting into i)
// guitar: three high voices; strings: four wide voices under a common E
const GV = { Am: 'g4 c5 e5', G: 'g4 b4 d5', C: 'e4 g4 c5', D: 'f#4 a4 d5', F: 'e4 a4 c5', G69: 'e4 a4 d5' }
const SV = { Am: 'c4 g4 b4 e5', F: 'a3 e4 g4 c5', G69: 'b3 e4 a4 d5' }

// ---------------------------------------------------------------- bass: disco octaves (low on the beat, the octave
// popped on the off-beat, louder than the low note; muted ghosts on the 16th after it), the
// turnaround notes on beat 4 of the loop's bars 2 and 4
const oct = (lo, hi, v = 1) => [[0, 2, lo, 0.8 * v], [2, 1, hi, 0.98 * v], [3, 1, hi, 0.42 * v], [4, 2, lo, 0.76 * v], [6, 1, hi, 0.95 * v],
  [7, 1, hi, 0.38 * v], [8, 2, lo, 0.78 * v], [10, 1, hi, 0.98 * v], [11, 1, hi, 0.42 * v]]
const bar = (b, evs) => evs.map(([s, l, n, v]) => [b, s, l, n, v])
const BASS_VAMP = [
  ...bar(1, [...oct('a1', 'a2'), [12, 2, 'a1', 0.76], [14, 1, 'a2', 0.95]]),
  ...bar(2, [...oct('a1', 'a2'), [12, 2, 'g1', 0.9], [14, 2, 'g2', 0.8]]),
  ...bar(3, [...oct('a1', 'a2'), [12, 2, 'a1', 0.76], [14, 1, 'a2', 0.95]]),
  ...bar(4, [...oct('a1', 'a2'), [12, 2, 'c2', 0.9], [14, 2, 'd2', 0.85]]),
]
// bar 12: the walk-up (D, D#, E -> F), in octaves, replacing the turnaround bar
const BASS_WALK = [...bar(4, [...oct('a1', 'a2').slice(0, 3), [4, 2, 'd2', 0.9], [6, 2, 'd3', 0.8], [8, 2, 'd#2', 0.92],
  [10, 2, 'd#3', 0.82], [12, 2, 'e2', 0.95], [14, 2, 'e3', 0.85]])]
const BASS_MOVE = [...bar(1, [...oct('f1', 'f2'), [12, 2, 'f1', 0.76], [14, 1, 'f2', 0.95]]),
  ...bar(2, [...oct('f1', 'f2'), [12, 2, 'f1', 0.76], [14, 1, 'f2', 0.95]]),
  ...bar(3, [...oct('g1', 'g2'), [12, 2, 'g1', 0.76], [14, 1, 'g2', 0.95]]),
  ...bar(4, [...oct('g1', 'g2')])]                                        // bar 16 stops on beat 4
const bassVamp = cell(BASS_VAMP, 4)
const bassVampWalk = cell([...BASS_VAMP.filter((e) => e[0] < 4), ...BASS_WALK], 4)
const bassMove = cell(BASS_MOVE, 4)
const bassEnd = cell([[1, 0, 3, 'a1', 1]], 1)

// ---------------------------------------------------------------- guitar: intro = one stab a bar on the "and of 2"
// (a single chop); from bar 5 the comp, on these 16th slots: chords on 2-3, 6-7, 10, 13 and
// 15 (the 2nd of each pair an up-stroke, softer), muted strokes on 1, 5 and 9
const COMP = [[2, 0.85], [3, 0.66], [6, 0.8], [7, 0.7], [10, 0.86], [13, 0.62], [15, 0.7]]
const compBar = (b, ch, turn) => COMP.map(([s, v]) => [b, s, 1, s >= 12 && turn ? turn[s >= 14 ? 1 : 0] : GV[ch], v])
const compVamp = cell([...compBar(1, 'Am'), ...compBar(2, 'Am', [GV.G, GV.G]), ...compBar(3, 'Am'), ...compBar(4, 'Am', [GV.C, GV.D])], 4)
const compMove = cell([...compBar(1, 'F'), ...compBar(2, 'F')], 2)          // bars 13-14 only (15-16: out)
const stabIntro = cell([[1, 6, 1, GV.Am, 0.8]], 1)
const compEnd = cell([[1, 0, 3, GV.Am, 0.9]], 1)
const CHUCK = hit({ 1: 0.5, 5: 0.45, 9: 0.5 })

// ---------------------------------------------------------------- hook (brass: trombone + trumpet an octave up):
// a 3-note pickup on beat 4 landing on the root, the same in the loop's bars 1-3; bar 4 answers with a longer line
// over the C -> D turnaround. In bar 16 the pickup alone fills the stop.
const PICK = [[12, 1, 'e4', 0.8], [13, 1, 'g4', 0.85], [14, 2, 'a4', 1]]
const ANSWER = [[6, 2, 'c5', 0.85], [9, 1, 'b4', 0.7], [10, 2, 'a4', 0.8], [12, 2, 'g4', 0.85], [14, 2, 'f#4', 0.9]]
const hookLoop = cell([...bar(1, PICK), ...bar(2, PICK), ...bar(3, PICK), ...bar(4, ANSWER)], 4)
const hookPick = cell(bar(1, PICK), 1)
const hookEnd = cell([[1, 0, 4, 'a4 e4', 1]], 1)

// ---------------------------------------------------------------- strings: enter on the move, hold the chord's top
// voices; in the return they hold Am9; a line an octave up joins for the last 4 bars
const strMove = cell([[1, 0, 32, SV.F, 0.75], [3, 0, 28, SV.G69, 0.8]], 4)
const strVamp = cell([[1, 0, 30, SV.Am, 0.72], [3, 0, 30, SV.Am, 0.7]], 4)
const strHigh = cell([[1, 0, 16, 'e6', 0.6], [2, 0, 12, 'd6', 0.55], [2, 12, 4, 'c6', 0.55], [3, 0, 16, 'b5', 0.6], [4, 0, 14, 'c6', 0.6]], 4)
// the last 4 bars: the 2nd held chord stops before the hit, then a stab with the hit
const strVampEnd = cell([[1, 0, 30, SV.Am, 0.72], [3, 0, 14, SV.Am, 0.7], [4, 0, 2, SV.Am, 0.85]], 4)
const strHighEnd = cell([[1, 0, 2, 'e6', 0.7]], 1)     // a stab with the hit

// ---------------------------------------------------------------- drums: kick on every
// beat; snare 2 and 4 with a ghost on the "and of 3" that changes level bar to bar, a pickup on the 4th bar; hats:
// closed on the beat, open on the off-beat, an extra closed 16th every 2nd bar. Move: snare on every beat.
const KICK = hit({ 0: 1, 4: 0.92, 8: 0.96, 12: 0.92 })
const SN = [hit({ 4: 0.9, 12: 0.95, 10: 0.5 }), hit({ 4: 0.9, 7: 0.36, 12: 0.95, 10: 0.42 }), hit({ 4: 0.9, 12: 0.95, 10: 0.48 }),
  hit({ 4: 0.9, 7: 0.36, 12: 0.95, 10: 0.4, 14: 0.5 })]
const SN_FILL = hit({ 4: 0.9, 9: 0.32, 10: 0.4, 11: 0.48, 12: 0.95, 13: 0.62, 14: 0.75, 15: 0.85 })
const SN_MOVE = hit({ 0: 0.85, 4: 0.92, 8: 0.85, 12: 0.95 }), SN_STOP = hit({ 0: 0.85, 4: 0.92, 8: 0.85 })
const HC = [hit({ 0: 0.55, 4: 0.5, 8: 0.55, 12: 0.5 }), hit({ 0: 0.55, 4: 0.5, 7: 0.28, 8: 0.55, 12: 0.5 })]
const HO = hit({ 2: 0.62, 6: 0.55, 10: 0.62, 14: 0.55 }), HO_STOP = hit({ 2: 0.62, 6: 0.55, 10: 0.62 })
const K_STOP = hit({ 0: 1, 4: 0.92, 8: 0.96 }), ONE = hit({ 0: 1 })
// tambourine 16ths (the disco shaker part), accents on the off-beat 8ths
const TAMB = hit({ 0: 0.3, 1: 0.2, 2: 0.6, 3: 0.24, 4: 0.3, 5: 0.2, 6: 0.6, 7: 0.26, 8: 0.3, 9: 0.2, 10: 0.6, 11: 0.24, 12: 0.3, 13: 0.2, 14: 0.6, 15: 0.3 })

// ---------------------------------------------------------------- the form: one block map per part
// bars:                     1-4           5-12             13-15            16          17-23          24
const kickL = lane(blocks([15, [KICK]], [1, [K_STOP]], [7, [KICK]], [1, [ONE]]))
const snL = lane(blocks([11, SN], [1, [SN_FILL]], [3, [SN_MOVE]], [1, [SN_STOP]], [7, SN], [1, [Z]]))
const hcL = lane(blocks([15, HC], [1, [hit({ 0: 0.55, 4: 0.5, 8: 0.55 })]], [7, HC], [1, [Z]]))
const hoL = lane(blocks([15, [HO]], [1, [HO_STOP]], [7, [HO]], [1, [hit({ 0: 0.7 })]]))
const crashL = lane(blocks([16, [Z]], [1, [ONE]], [7, [Z]]))
const tambL = lane(blocks([12, [TAMB]], [4, [Z]], [7, [TAMB]], [1, [Z]]))      // out for the move
const chuckL = lane(blocks([4, [Z]], [10, [CHUCK]], [2, [Z]], [7, [CHUCK]], [1, [Z]]))
const bassPat = arrange([8, bassVamp], [4, bassVampWalk], [4, bassMove], [4, bassVamp], [3, bassVamp], [1, bassEnd])
const gtrPat = arrange([4, stabIntro], [8, compVamp], [2, compMove], [2, silence], [7, compVamp], [1, compEnd])
const hookPat = arrange([4, silence], [8, hookLoop], [3, silence], [1, hookPick], [7, hookLoop], [1, hookEnd])
const strPat = arrange([12, silence], [4, strMove], [4, strVamp], [4, strVampEnd])
const strBedPat = arrange([4, silence], [8, strVamp], [12, silence])     // the same chord, held low under the comp
const strHighPat = arrange([20, silence], [3, strHigh], [1, strHighEnd])

// ---------------------------------------------------------------- sounds
// drums: the sampled acoustic kit (disco is a played kit) with a tight machine kick under it for the floor, a real
// clap layered on the backbeat, open hats choked by the closed
// part: kick
$: kickL.s("kit_kick").veltone(0.3).decay(0.3).hpf(35).lpf(6000).gain(0.58).orbit(1)
// part: kick
$: kickL.s("bd").bank("vosclean").hpf(40).lpf(3000).gain(0.34).orbit(1)
// part: snare
$: snL.s("kit_snare").veltone(0.6).decay(0.22).hpf(160).peak(240).peakdb(-4).peakq(1.3).gain(0.66).pan(0.47).orbit(1)
// part: snare
$: snL.mul(velocity(0.9)).s("realclaps").hpf(700).gain(0.22).late(ms(4)).pan(0.53)
  .room(0.18).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
// part: hats
$: hcL.s("kit_hat").veltone(0.5).decay(0.05).hpf(5000).gain(0.5).pan(0.62).cut(1).orbit(1)
// part: hats
$: hoL.s("kit_ohat").veltone(0.4).decay(0.16).hpf(4200).gain(0.3).pan(0.62).cut(1).orbit(1)
// part: tambourine
// (the tambourine, its one single-hit file (n 1); its hit peaks 30 ms into the file, so it is played 15 ms early)
$: tambL.mask(arrange([24, pure(1)], [1, pure(0)])).s("tambourine").n(1).hpf(3500).decay(0.12).sustain(0).gain(0.5).postgain(0.6)
  .early(ms(15)).pan(0.3).orbit(1)   // (the mask keeps the 25th bar's first hit, pulled early, out of the last 15 ms)
// part: crash
$: crashL.s("kit_crash").decay(1.6).hpf(600).gain(0.3).pan(0.36).orbit(1)

// bass: finger bass, short octaves, with a sine under the low notes; ducked a little by the kick
// part: bass
$: bassPat.s("bass_finger").attack(0.002).release(0.08).clip(1).lpf(800).veltone(0.5).gain(0.74).orbit(2)
// part: bass
$: bassPat.s("sine").attack(0.004).decay(0.15).sustain(0.6).release(0.05).clip(0.8).lpf(150).gain(0.3).orbit(2)

// guitar: clean archtop, short strummed chords (down on the even 16ths, up on the odd), two takes panned apart,
// the second a few ms late and a few cents off; muted chucks between
const gtr = (pan, late, det, dir, g) => gtrPat.add(note(det)).s("guitar_jazz").strum(0.006).strumdir(dir)
  .clip(0.7).release(0.04).veltone(0.4).hpf(320).peak(2800).peakdb(2).gain(g).pan(pan).late(ms(late))
  .room(0.12).roomsize(0.7).roomhp(500).orbit(5)
// part: guitar
$: gtr(0.2, 0, 0, "[down up]*8", 0.4)
// part: guitar
$: gtr(0.82, 12, 0.05, "[up down]*8", 0.34)
// part: chucks
$: chuckL.s("guitar_chuck").n("<0 3 1 4 2 5>*8").veltone(0.3).hpf(400).gain(0.55).pan("[0.24 0.8]*8").orbit(5)

// brass: trombone + trumpet stabs, short, a short plate; a dotted-8th delay throw once, on the answer's last two
// notes in bar 20
const brassThrow = arrange([19, '0'], [1, '[0 0 0 0.32]'], [4, '0'])
// part: brass
$: hookPat.s("brass_stab").attack(0.002).release(0.1).clip(0.85).veltone(0.3).hpf(180).lpf(9000).gain(0.64).pan(0.56)
  .room(0.16).roomtype('plate').roomsize(0.9).roompre(0.015).roomhp(500)
  .delay(brassThrow).delaytime(0.375).delayfeedback(0.3).delaylp(3500).delayhp(400).orbit(4)

// strings: the sampled section, slow attack, held, a little hall
const strings = (p, pan, g) => p.s("strings_ensemble").attack(0.12).release(0.7).hpf(250).lpf(7500).gain(g).pan(pan)
  .room(0.3).roomtype('hall').roomsize(1.4).roompre(0.025).roomhp(450).orbit(7)
// part: strings
$: strings(strPat, 0.4, 0.75)
// part: strings
$: strings(strBedPat, 0.4, 0.5)
// part: strings
$: strings(strHighPat, 0.64, 0.6)

// ---------------------------------------------------------------- mix
// a light kick sidechain on the bass and the strings (silent trigger on its own bus)
const duckTrig = (o, d) => kickL.s("bd").bank("vosclean").gain(0).duck(o).duckdepth(d).duckonset(0.004).duckattack(0.1).orbit(9)
$: duckTrig(2, 0.12)
$: duckTrig(7, 0.08)
mix(1, { comp: -18, ratio: 2.5, compattack: 0.008, comprelease: 0.1, knee: 6 })
mix(2, { monobass: 140, peak: 220, peakdb: -2, peakq: 1, peak2: 900, peak2db: -5, peak2q: 0.8 })
mix(5, { hpf: 300, width: 1.3, peak: 1000, peakdb: -4, peakq: 0.7, hshelf: 4000, hshelfdb: 1 })
mix(7, { width: 1.3 })
master({ monobass: 120, lufs: -15 })
