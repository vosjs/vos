// Disco-funk groove for a fashion reel: groovy, classy, fun. 122 BPM, G minor (Dorian colour), 23 bars of
// 1.967 s and a final hit on bar 24 at 45.25 s, ringing to 48 s. CC0 sounds only.
// The groove and an octave bass from bar 1 under one stab a bar, a 16th comp from bar 5, a snare fill closing
// the 8, a 2 + 2-bar move with the snare on every beat (comp busiest, then thinner), home again, one turnaround
// bar, a hard end. Notes: disco-funk-rich.md. Bars from 1. Every part is a 1-, 2- or 4-bar cell placed by arrange() or a
// per-bar block list; nothing inside a part looks at the bar number.
//
//   bars  1-4   drums (closed 8th hats) + octave bass on Gm, one guitar stab a bar; bar 4 a pickup figure
//         5-12  + 16th guitar comp and chucks, the brass hook on beats 3-4; the second guitar take
//               from bar 9; bar 12 snare run
//         13-14 the move: Cm9, snare on every beat, open hats on the off-beats, strings enter (pushed
//               a 16th), comp at its busiest; crash on 13
//         15-16 D7#9 (pushed an 8th): comp thins to one stab a bar, strings soft; bar 16 the drums
//               stop on beat 4, the bass walks down alone, a reversed crash swells into 17
//         17-22 home again with strings held under it; the hook's new ending (its one high F) and a
//               delay throw in bar 20
//         23    Ebmaj9 turnaround: comp and hook out, strings soft, three toms
//         24    the hit: everything on beat 1, then the ring                                          (hard end)
// Buses: 1 drums | 2 bass | 4 brass + flute | 5 guitar | 7 strings | 9 silent sidechain key
setcpm(122 / 4)
const LOOP = false                                        // true: the 4-bar loop of bars 5-8, played for 16 bars
const ms = (x) => x * 122 / 240000                        // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })
const Z = Array(16).fill(0)
const hit = (o) => { const a = Z.slice(); for (const k in o) a[+k] = o[k]; return a }
const lane = (bars) => velocity('<' + bars.map((b) => '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']').join(' ') + '>')
const blocks = (...bs) => bs.flatMap(([n, cells]) => Array.from({ length: n }, (_, i) => cells[i % cells.length]))
const bar = (b, evs) => evs.map(([s, l, n, v]) => [b, s, l, n, v])
const pick = (full, loop) => (LOOP ? loop : full)

// ---------------------------------------------------------------- harmony: a Gm vamp for
// the home sections (a bVII -> V7 turnaround on beat 4 of every 2nd bar, a Dorian IV on beat 4 of every 4th), the
// move iv -> V for 2 + 2 bars, home, one bar of bVI, the tonic on the hit. Strings keep D5 on top throughout.
const GV = { Gm: 'f4 bb4 d5', F: 'f4 a4 c5', D7: 'f#4 a4 c5', C: 'e4 g4 c5', Cm: 'eb4 g4 d5', D7s9: 'f#4 c5 f5',
  Eb: 'g4 d5 f5', GmEnd: 'f4 a4 bb4 d5' }
const SV = { Gm: 'g3 f4 bb4 d5', Cm: 'bb3 eb4 g4 d5', D7: 'c4 f#4 a4 d5', Eb: 'bb3 f4 g4 d5', End: 'g3 f4 a4 d5' }

// ---------------------------------------------------------------- bass: disco octaves. The low note on beats 1
// and 3, the octave on the off-8th (the louder one); beat 2 is left to the kick and the low note pushed to the
// 16th after it; a soft octave ghost after the 2nd octave, a dead low note after the 3rd. Beat 4 changes: plain, a bVII -> V approach, a run up the scale.
const oct = (lo, hi) => [[0, 2, lo, 0.82], [2, 2, hi, 1], [5, 1, lo, 0.7], [6, 1, hi, 0.96],
  [7, 1, hi, 0.4], [8, 2, lo, 0.8], [10, 1, hi, 1], [11, 1, lo, 0.34]]
const plain = (lo, hi) => [[12, 2, lo, 0.76], [14, 2, hi, 0.94]]
const HOME = [
  ...bar(1, [...oct('g1', 'g2'), ...plain('g1', 'g2')]),
  ...bar(2, [...oct('g1', 'g2'), [12, 2, 'f1', 0.9], [14, 2, 'f#1', 0.86]]),
  ...bar(3, [...oct('g1', 'g2'), ...plain('g1', 'g2')]),
  ...bar(4, [...oct('g1', 'g2'), [12, 1, 'bb1', 0.86], [13, 1, 'c2', 0.8], [14, 1, 'd2', 0.9], [15, 1, 'f2', 0.84]]),
]
// bar 12: a chromatic climb into the move's C
const HOME_FILL = [...HOME.filter((e) => e[0] < 4),
  ...bar(4, [...oct('g1', 'g2'), [12, 1, 'a1', 0.84], [13, 1, 'bb1', 0.82], [14, 1, 'b1', 0.88], [15, 1, 'c2', 0.92]])]   // c2 pushed with the strings
// the move; bar 16 walks down alone through the drums' gap on beat 4 into the return
const MOVE = [
  ...bar(1, [...oct('c2', 'c3'), ...plain('c2', 'c3')]),
  ...bar(2, [...oct('c2', 'c3'), [12, 2, 'c2', 0.76], [14, 2, 'd2', 0.9]]),          // D pushed an 8th early
  ...bar(3, [...oct('d2', 'd3'), ...plain('d2', 'd3')]),
  ...bar(4, [...oct('d2', 'd3'), [12, 1, 'd2', 0.9], [13, 1, 'c2', 0.84], [14, 1, 'a1', 0.86], [15, 1, 'f#1', 0.92]]),
]
const TURN = bar(1, [...oct('eb2', 'eb3'), [12, 2, 'eb2', 0.8], [14, 1, 'd2', 0.86], [15, 1, 'f#1', 0.92]])
const bassHome = cell(HOME, 4), bassHomeFill = cell(HOME_FILL, 4), bassMove = cell(MOVE, 4)
const bassTurn = cell(TURN, 1), bassEnd = cell([[1, 0, 8, 'g1', 1]], 1)
const bassPat = pick(
  arrange([8, bassHome], [4, bassHomeFill], [4, bassMove], [4, bassHome], [2, bassHome], [1, bassTurn], [1, bassEnd], [2, silence]),
  bassHome)

// ---------------------------------------------------------------- guitar: intro = one stab a bar on the "and of 2"
// with its up-stroke (a two-note chop), bar 4 a pickup into the comp. From bar 5 the 16th comp:
// strokes on 1, 3, 6-7, 10, 12-13, 15 (odd slots are up-strokes, softer), chucks on 5 and 9.
const COMP = [[1, 0.5], [3, 0.78], [6, 0.86], [7, 0.6], [10, 0.82], [12, 0.9], [13, 0.6], [15, 0.68]]
const BUSY = [...COMP, [5, 0.52], [9, 0.56], [14, 0.5]]
const compBar = (b, ch, turn, slots = COMP) => slots.map(([s, v]) => [b, s, 1, s >= 12 && turn ? turn[s >= 14 ? 1 : 0] : GV[ch], v])
const compHome = cell([...compBar(1, 'Gm'), ...compBar(2, 'Gm', [GV.F, GV.D7]), ...compBar(3, 'Gm'), ...compBar(4, 'Gm', [GV.C, GV.C])], 4)
// bar 12: the last stroke is the move's Cm, pushed a 16th; bar 14: D7#9 pushed an 8th, with the bass
const compHomeFill = cell([...compBar(1, 'Gm'), ...compBar(2, 'Gm', [GV.F, GV.D7]), ...compBar(3, 'Gm'), ...compBar(4, 'Gm', [GV.C, GV.Cm])], 4)
const compBusy = cell([...compBar(1, 'Cm', null, BUSY), ...compBar(2, 'Cm', [GV.Cm, GV.D7s9], BUSY)], 2)
const compThin = cell([[1, 6, 1, GV.D7s9, 0.86], [1, 7, 1, GV.D7s9, 0.6]], 1)
const stab = (ch) => [[6, 1, GV[ch], 0.82], [7, 1, GV[ch], 0.55]]
const stabIntro = cell([...bar(1, stab('Gm')), ...bar(2, stab('Gm')), ...bar(3, stab('Gm')),
  ...bar(4, [...stab('Gm'), [9, 1, GV.Gm, 0.6], [12, 1, GV.C, 0.85], [13, 1, GV.C, 0.6]])], 4)
const compTurn = cell(bar(1, stab('Eb')), 1)
const compEnd = cell([[1, 0, 4, GV.GmEnd, 0.92]], 1)
const gtrPat = pick(
  arrange([4, stabIntro], [4, compHome], [4, compHomeFill], [2, compBusy], [2, compThin], [6, compHome], [1, compTurn], [1, compEnd], [2, silence]),
  compHome)
const CHUCK = hit({ 5: 0.5, 9: 0.46 })

// ---------------------------------------------------------------- hook (brass stabs): a 3-note figure on beats
// 3-4 that rises to the 5th, three times, then a falling answer to the root. In the return the answer's first
// note is the hook's one high F, once, with a delay throw on its last note. (round 1: the flute that doubled
// the hook in the return was taken out: six layers at once, and the return sat 8 dB too loud)
const PICK = [[10, 1, 'bb4', 0.75], [12, 1, 'c5', 0.85], [14, 2, 'd5', 1]]
const ANS = [[2, 2, 'd5', 0.85], [6, 1, 'c5', 0.7], [7, 1, 'bb4', 0.75], [8, 2, 'a4', 0.8], [12, 3, 'g4', 0.92]]
const ANS2 = [[2, 2, 'f5', 0.95], [6, 1, 'd5', 0.75], [7, 1, 'c5', 0.75], [8, 2, 'bb4', 0.8], [10, 1, 'a4', 0.7], [12, 3, 'g4', 0.92]]
const hookLoop = cell([...bar(1, PICK), ...bar(2, PICK), ...bar(3, PICK), ...bar(4, ANS)], 4)
const hookLoop2 = cell([...bar(1, PICK), ...bar(2, PICK), ...bar(3, PICK), ...bar(4, ANS2)], 4)
const hookEnd = cell([[1, 0, 4, 'g4 d5', 1]], 1)
const hookPat = pick(
  arrange([4, silence], [8, hookLoop], [4, silence], [4, hookLoop2], [2, hookLoop], [1, silence], [1, hookEnd], [2, silence]),
  hookLoop)

// ---------------------------------------------------------------- strings: enter on the move's Cm, pushed a 16th
// before bar 13; the D7 pushed an 8th with the bass and played soft, for the move's thin half (the music
// drops 7 dB there), stopping with the drums on beat 4 of bar 16; Gm under the return; a soft Eb for the
// turnaround bar (8 dB down); the hit. (round 2: they left for 15-16 and 23 and came back,
// too many toggles; now they stay from bar 13 and the level makes the step)
const strMove = cell([[1, 15, 31, SV.Cm, 0.72], [3, 14, 30, SV.D7, 0.45]], 5)   // bars 12-16
const strHome = cell([[1, 0, 32, SV.Gm, 0.5], [3, 0, 32, SV.Gm, 0.48]], 4)
const strTurn = cell([[1, 0, 16, SV.Eb, 0.45]], 1)
const strEnd = cell([[1, 0, 8, SV.End, 0.85]], 1)
const strPat = pick(arrange([11, silence], [5, strMove], [6, strHome], [1, strTurn], [1, strEnd], [2, silence]), silence)

// ---------------------------------------------------------------- drums: kick on every beat; snare 2 and 4 with a
// ghost on the "and of 3" that changes level bar to bar; closed 8th hats with a 16th every 2nd bar; from the move
// on, closed on the beat and open on the off-beat. Seams: a snare run (12), a stop on beat 4 (16), toms (23).
// (round 1: kick, snare and hat levels were too even: an accent map per bar, and more snare ghosts)
const KICK = [hit({ 0: 1, 4: 0.74, 8: 0.92, 12: 0.7 }), hit({ 0: 0.94, 4: 0.72, 8: 0.86, 12: 0.78 }),
  hit({ 0: 1, 4: 0.76, 8: 0.9, 12: 0.68 }), hit({ 0: 0.9, 4: 0.7, 8: 0.84, 12: 0.8 })]
const K_FILL = hit({ 0: 1, 4: 0.84, 8: 0.95, 11: 0.45, 12: 0.86, 14: 0.55 })
const K_STOP = hit({ 0: 1, 4: 0.84, 8: 0.95 }), K_TURN = hit({ 0: 1, 4: 0.84, 8: 0.93, 12: 0.86, 14: 0.5 })
const ONE = hit({ 0: 1 })
const SN = [hit({ 4: 0.9, 10: 0.42, 12: 0.95, 14: 0.22 }), hit({ 4: 0.86, 7: 0.2, 10: 0.34, 12: 0.95, 15: 0.26 }),
  hit({ 4: 0.92, 10: 0.48, 12: 0.92 }), hit({ 4: 0.88, 7: 0.22, 10: 0.32, 12: 0.97, 14: 0.4 })]
const SN_FILL = hit({ 4: 0.9, 9: 0.3, 10: 0.38, 11: 0.46, 12: 0.9, 13: 0.6, 14: 0.72, 15: 0.84 })
const SN_MOVE = hit({ 0: 0.82, 4: 0.92, 8: 0.84, 10: 0.4, 12: 0.95 }), SN_STOP = hit({ 0: 0.82, 4: 0.92, 8: 0.84, 10: 0.42 })
const CLAP = hit({ 4: 0.9, 12: 0.95 })
const scale = (a, k) => a.map((v) => +(v * k).toFixed(3))
const HC1 = hit({ 0: 0.5, 2: 0.62, 4: 0.46, 6: 0.6, 8: 0.5, 10: 0.62, 12: 0.46, 14: 0.58 })
const HC2 = hit({ 0: 0.5, 2: 0.6, 4: 0.46, 6: 0.62, 7: 0.28, 8: 0.5, 10: 0.6, 12: 0.46, 14: 0.6 })
const HC = [HC1, scale(HC2, 0.8), scale(HC1, 0.92), scale(HC2, 0.74)]       // a 4-bar swell of the hand
const HCB1 = hit({ 0: 0.5, 4: 0.46, 8: 0.5, 12: 0.46 }), HCB2 = hit({ 0: 0.5, 4: 0.46, 7: 0.26, 8: 0.5, 12: 0.46 })
const HCB = [HCB1, scale(HCB2, 0.8), scale(HCB1, 0.92), scale(HCB2, 0.74)]
const HO1 = hit({ 2: 0.6, 6: 0.55, 10: 0.6, 14: 0.55 })
const HO = [HO1, scale(HO1, 0.82), scale(HO1, 0.94), scale(HO1, 0.76)]
const TOMS = hit({ 10: 0.8, 12: 0.84, 14: 0.9, 15: 0.6 })
const TOM_N = '<' + Array(22).fill('0').join(' ') + ' [0 0 0 0 0 0 0 0 0 0 0 0 4 0 8 8] 0 0 0>'
// bars:                      1-11          12             13-15             16            17-22         23            24
const kickL = lane(pick(blocks([11, KICK], [1, [K_FILL]], [3, KICK], [1, [K_STOP]], [6, KICK], [1, [K_TURN]], [1, [ONE]], [2, [Z]]), KICK))
const snL = lane(pick(blocks([11, SN], [1, [SN_FILL]], [3, [SN_MOVE]], [1, [SN_STOP]], [6, SN], [1, [hit({ 4: 0.9 })]], [1, [hit({ 0: 0.9 })]], [2, [Z]]), SN))
const clapL = lane(pick(blocks([15, [CLAP]], [1, [hit({ 4: 0.9 })]], [6, [CLAP]], [1, [hit({ 4: 0.9 })]], [1, [hit({ 0: 0.9 })]], [2, [Z]]), [CLAP]))
const hcL = lane(pick(blocks([12, HC], [3, HCB], [1, [hit({ 0: 0.5, 4: 0.46, 8: 0.5 })]], [7, HCB], [3, [Z]]), HC))
const hoL = lane(pick(blocks([12, [Z]], [3, HO], [1, [hit({ 2: 0.6, 6: 0.55, 10: 0.6 })]], [7, HO], [3, [Z]]), [Z]))
const crashL = lane(pick(blocks([12, [Z]], [1, [ONE]], [10, [Z]], [1, [ONE]], [2, [Z]]), [Z]))
const swellL = lane(pick(blocks([16, [Z]], [1, [ONE]], [9, [Z]]), [Z]))
const tomL = lane(pick(blocks([22, [Z]], [1, [TOMS]], [3, [Z]]), [Z]))
const chuckL = lane(pick(blocks([4, [Z]], [10, [CHUCK]], [2, [Z]], [6, [CHUCK]], [4, [Z]]), [CHUCK]))

// ---------------------------------------------------------------- sounds
// drums: the played kit (disco is a played kit) with a clean machine kick under it for the floor, a group clap
// layered on the backbeat, open hats choked by the closed. Straight, no swing; snare a little behind.
// part: kick
$: kickL.s("kit_kick").veltone(0.3).decay(0.2).hpf(35).lpf(4500).gain(0.52).late(ms(15)).orbit(1)
// part: kick
$: kickL.s("bd").bank("vosclean").hpf(40).lpf(3000).decay(0.3).gain(0.28).late(ms(15)).orbit(1)
// part: snare
$: snL.s("kit_snare").veltone(0.6).decay(0.22).hpf(160).peak(240).peakdb(-4).peakq(1.3).gain(0.64).pan(0.47).late(ms(22))
  .room(0.1).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
// part: clap
$: clapL.s("realclaps").hpf(700).gain(0.2).late(ms(19)).pan(0.54)
  .room(0.22).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
// part: hats
$: hcL.s("kit_hat").veltone(0.5).decay(0.05).hpf(5000).gain(0.42).pan(0.62).cut(1).late(ms(12)).orbit(1)
// part: hats
$: hoL.s("kit_ohat").veltone(0.4).decay(0.16).hpf(4200).gain(0.25).pan(0.62).cut(1).late(ms(12)).orbit(1)
// part: crash
$: crashL.s("kit_crash").decay(1.8).hpf(600).gain(0.3).pan(0.36).late(ms(15)).orbit(1)
// part: swell
$: swellL.s("kit_crash").swell(1.6).hpf(900).gain(0.26).pan(0.64).late(ms(15)).orbit(1)
// part: toms
$: tomL.s("kit_tom").n(TOM_N).veltone(0.4).decay(0.5).hpf(60).gain(0.5).pan("[0.4 0.5 0.6]").late(ms(18)).orbit(1)

// bass: finger bass, short octaves, with a sine under the low notes; ducked a little by the kick
// part: bass
$: bassPat.s("bass_finger").attack(0.002).release(0.08).clip(1).lpf(850).veltone(0.5).gain(0.62).late(ms(17)).orbit(2)
// part: bass
$: bassPat.s("sine").attack(0.004).decay(0.15).sustain(0.6).release(0.05).clip(0.8).lpf(150).gain(0.26).late(ms(17)).orbit(2)

// guitar: clean archtop, short strummed chords (down on the even 16ths, up on the odd), two takes panned apart,
// the second a few ms late and a few cents off; muted chucks between
const gtr = (pan, late, det, dir, g) => gtrPat.add(note(det)).s("guitar_jazz").strum(0.006).strumdir(dir)
  .clip(0.7).release(0.04).veltone(0.4).hpf(320).peak(2600).peakdb(1).gain(g).pan(pan).late(ms(late))
  .room(0.22).roomsize(0.8).roompre(0.012).roomhp(500).orbit(5)
// part: guitar
$: gtr(0.2, 20, 0, "[down up]*8", 0.3)
// part: guitar
// (the second take enters at the 8-bar seam, bar 9)
$: gtr(0.82, 31, 0.05, "[up down]*8", 0.25).mask(pick(arrange([8, pure(0)], [18, pure(1)]), pure(1)))
// part: chucks
$: chuckL.s("guitar_chuck").n("<0 3 1 4 2 5>*8").veltone(0.3).hpf(400).lpf(6000).gain(0.42).pan("[0.24 0.8]").late(ms(20)).orbit(5)

// brass: trombone + trumpet stabs, short, a short plate, a hair ahead of the band; a dotted-8th delay throw once,
// on the answer's last note in bar 20
const brassThrow = pick(arrange([19, '0'], [1, '[0 0 0 0.34]'], [6, '0']), 0)
// part: brass
$: hookPat.s("brass_stab").attack(0.002).release(0.1).clip(0.85).veltone(0.3).hpf(180).lpf(5500).gain(0.5).pan(0.56)
  .room(0.24).roomtype('plate').roomsize(0.9).roompre(0.015).roomhp(500)
  .delay(brassThrow).delaytime(0.369).delayfeedback(0.3).delaylp(3500).delayhp(400).late(ms(12)).orbit(4)

// strings: the sampled section, slow attack, held, a little hall, a few cents flat
const strings = (p, pan, g) => p.add(note(-0.06)).s("strings_ensemble").attack(0.15).release(0.8).hpf(150).lpf(6500).gain(g).pan(pan)
  .room(0.38).roomtype('hall').roomsize(1.3).roompre(0.025).roomhp(450).roomlp(7000).late(ms(25)).orbit(7)
// part: strings
$: strings(strPat, 0.42, 0.7)

// ---------------------------------------------------------------- mix
// a light kick sidechain on the bass and the strings (silent trigger on its own bus)
const duckTrig = (o, d) => kickL.s("bd").bank("vosclean").gain(0).duck(o).duckdepth(d).duckonset(0.004).duckattack(0.1).late(ms(15)).orbit(9)
$: duckTrig(2, 0.12)
$: duckTrig(7, 0.08)
// drums: no bus compressor (round 1 and 2 crest 12.5 and 11.8 dB)
mix(2, { monobass: 140, peak: 220, peakdb: -2, peakq: 1, peak2: 900, peak2db: -5, peak2q: 0.8 })
mix(5, { hpf: 300, width: 1.3, peak: 1000, peakdb: -4, peakq: 0.7, lpf: 6500 })
mix(7, { width: 1.3 })
master({ monobass: 120, lufs: -17 })   // round 4: at -16 the limiter needed 3.1 dB
