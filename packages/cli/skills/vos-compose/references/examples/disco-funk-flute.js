// Disco-funk with a flute hook: a disco-funk groove for a fashion reel. 115 BPM, G dorian, 23 bars of 2.087 s = 48.0 s.
// Drums alone, then a quiet one-pitch chop, then the bass held back until a first move (a held root with a
// pickup, a shape riff answering a chop bar in 2-bar units), then a second move where the kit lifts and the bass
// turns into a syncopated riff under a comp on the "and"s, later one harmonic event (IV - I - IV - V) and back to
// the vamp, and a hard stop at full level. Notes: disco-funk-flute.md.
// Bars from 1. Every part is a 1-, 2- or 4-bar cell placed by arrange() / block lists; nothing looks at the bar.
//
//   bars  1-2   drums alone (a played funk kit, 2-bar kick cell)
//         3-4   + a muted guitar chop: octave D on the "and" of 1 and 3
//         5-12  move 1 (drummer a little lighter): the bass enters after a 2-note pickup (a held G
//               with an octave answer; a walk every 4th bar); an organ shape riff answering itself
//               in 2-bar units; the chop on; a dark string-machine bed underneath; bar 12: tom fill
//         13-16 move 2, the disco lift: crash, four on the floor, open hats on the off-beat, clap +
//               tambourine on the backbeat; syncopated bass riff; guitar comp on the "and"s; the bed
//               opens up; the flute hook (a 2-bar phrase twice, the 2nd hanging on the 9th, thrown)
//         17-20 the event: C9 | Gm9 | C9 | D7#9 (IV - i - IV - V); the bass slides up into it; the
//               hook rests; bar 20: a snare build on beat 4
//         21-22 the vamp again, the hook once more, landing on the root; the band pushes on the
//               "and" of 4
//         23    the hit: everything on beat 1, held half a second, then out                         (hard end)
// Buses: 1 drums | 2 bass | 3 organ | 4 flute | 5 guitar | 6 pad | 9 silent sidechain key
setcpm(115 / 4)
const LOOPTEST = 0                                        // 1: the move-2 loop (bars 13-16) x 4, for the loop check
const ms = (x) => x * 115 / 240000                        // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })
const Z = Array(16).fill(0)
const hit = (o) => { const a = Z.slice(); for (const k in o) a[+k] = o[k]; return a }
const lane = (bars) => velocity('<' + bars.map((b) => '[' + b.map((v) => (v ? String(v) : '~')).join(' ') + ']').join(' ') + '>')
const blocks = (...bs) => bs.flatMap(([n, cells]) => Array.from({ length: n }, (_, i) => cells[i % cells.length]))
const bar = (b, evs) => evs.map(([s, l, n, v]) => [b, s, l, n, v])
const F = (full, loop) => (LOOPTEST ? loop : full)
const SW = 0.06                                            // one light swing for every part (about 8 ms on the off-16ths)

// ---------------------------------------------------------------- harmony: one chord (Gm9) for the vamp; the event
// is IV - i - IV - V. Guitar: three top strings (D5 held on top through Gm9 -> C9); pad: five wide voices with
// G3 / Bb3 / A4 / D5 common, only F4 -> E4 moving into C9
const GV = { Gm: 'f4 a4 d5', C: 'e4 bb4 d5', D: 'f#4 c5 f5' }
const PV = { Gm: 'g3 bb3 f4 a4 d5', C: 'g3 bb3 e4 a4 d5', D: 'f#3 c4 f4 a4' }

// ---------------------------------------------------------------- bass
// move 1, a 4-bar cell: a held root with an octave answer at the end of the bar, then a bar that leaves the downbeat
// half-empty (the funk space), the same again, then a walk up into the next G
const M1A = [[0, 8, 'g1', 0.95], [12, 2, 'g2', 0.85], [14, 1, 'f2', 0.7], [15, 1, 'd2', 0.75]]
const M1B = [[0, 2, 'g1', 0.85], [3, 1, 'g2', 0.45], [7, 1, 'f2', 0.5], [8, 3, 'd2', 0.78]]
const M1W = [[0, 2, 'g1', 0.85], [3, 1, 'g2', 0.45], [8, 2, 'bb1', 0.75], [10, 2, 'c2', 0.8], [13, 1, 'c#2', 0.65], [14, 2, 'd2', 0.85]]
const soft = (evs, k) => evs.map(([s, l, n, v]) => [s, l, n, v * k])          // the player holds back in move 1
const bassM1 = cell([...bar(1, soft(M1A, 0.85)), ...bar(2, soft(M1B, 0.85)), ...bar(3, soft(M1A, 0.85)), ...bar(4, soft(M1W, 0.9))], 4)
// move 2: a syncopated 2-bar riff around the four-on-the-floor kick (most notes between the kicks): root, octave
// pop on the "a" of 1, b7 on the "and" of 2, a long root on beat 4 in the 2nd bar
const RA = [[0, 2, 'g1', 1], [3, 1, 'g2', 0.85], [6, 1, 'f2', 0.75], [7, 1, 'g2', 0.4], [10, 2, 'bb1', 0.85], [12, 1, 'c2', 0.8], [14, 2, 'd2', 0.8]]
const RB = [[0, 2, 'g1', 1], [3, 1, 'g2', 0.85], [6, 1, 'f2', 0.75], [8, 2, 'd2', 0.85], [10, 1, 'f2', 0.7], [11, 1, 'f2', 0.35], [12, 3, 'g1', 0.9]]
const RB2 = [[0, 2, 'g1', 1], [3, 1, 'g2', 0.85], [6, 1, 'f2', 0.75], [8, 2, 'd2', 0.85], [10, 1, 'f2', 0.7]]   // its last note is the slide (below)
const bassM2 = cell([...bar(1, RA), ...bar(2, RB), ...bar(3, RA), ...bar(4, RB)], 4)
const bassM2in = cell([...bar(1, RA), ...bar(2, RB), ...bar(3, RA), ...bar(4, RB2)], 4)
// the event, the same rhythm on C, G, C, D
const RC = [[0, 2, 'c2', 1], [3, 1, 'c3', 0.85], [6, 1, 'bb2', 0.75], [7, 1, 'c3', 0.4], [10, 2, 'e2', 0.85], [12, 1, 'f2', 0.8], [14, 2, 'f#2', 0.8]]
const RC2 = [[0, 2, 'c2', 1], [3, 1, 'c3', 0.85], [6, 1, 'bb2', 0.75], [8, 2, 'g2', 0.85], [10, 1, 'bb2', 0.7], [12, 2, 'c2', 0.85], [14, 1, 'c#2', 0.7]]
const RD = [[0, 2, 'd2', 1], [3, 1, 'd3', 0.85], [6, 1, 'c3', 0.75], [8, 2, 'a1', 0.85], [10, 1, 'c2', 0.7], [12, 2, 'd2', 0.85], [14, 1, 'f2', 0.7], [15, 1, 'f#2', 0.8]]
const bassEv = cell([...bar(1, RC), ...bar(2, RB), ...bar(3, RC2), ...bar(4, RD)], 4)
const bassRet = cell([...bar(1, RA), ...bar(2, RB.filter((e) => e[0] < 12))], 2)
const bassEnd = cell([[1, 0, 4, 'g1', 1]], 1)
const bassIn = cell([[1, 13, 1, 'd2', 0.6], [1, 14, 2, 'f2', 0.7]], 1)              // the pickup into the entrance
// the slide into the event: bar 16's last note rises from G1 to C2 (one note, its own part)
const slide = cell([[1, 12, 4, 'g1', 0.9]], 1)

// ---------------------------------------------------------------- guitar
// the chop (bars 3-12): octave D, muted short, on the "and" of 1 and 3; a soft pickup on the last 16th every 2nd bar;
// dead-string scratches before each (in move 2, soft ticks on the "e"s of 2, 3 and 4: the hand keeps moving)
const CHOP = cell([[1, 2, 1, 'd4 d5', 0.75], [1, 10, 1, 'd4 d5', 0.7], [2, 2, 1, 'd4 d5', 0.75], [2, 10, 1, 'd4 d5', 0.68], [2, 15, 1, 'd4 d5', 0.42]], 2)
const SCR = hit({ 1: 0.42, 9: 0.4 }), SCR2 = hit({ 5: 0.3, 9: 0.26, 13: 0.3 })
// the comp (move 2): chords on the "and"s with an up-stroke after some; in the vamp's 2nd bar the IV shape over the
// G pedal answers on beats 3-4
const cA = (ch) => [[2, 1, GV[ch], 0.85], [3, 1, GV[ch], 0.62], [6, 1, GV[ch], 0.8], [10, 1, GV[ch], 0.85], [11, 1, GV[ch], 0.62], [14, 1, GV[ch], 0.8]]
const cB = [[2, 1, GV.Gm, 0.85], [6, 1, GV.Gm, 0.8], [7, 1, GV.Gm, 0.62], [10, 1, GV.C, 0.85], [14, 1, GV.C, 0.8], [15, 1, GV.C, 0.6]]
const compVamp = cell([...bar(1, cA('Gm')), ...bar(2, cB)], 2)
const compEv = cell([...bar(1, cA('C')), ...bar(2, cA('Gm')), ...bar(3, cA('C')), ...bar(4, cA('D'))], 4)
const compEnd = cell([[1, 0, 6, GV.Gm, 0.95]], 1)
const CHUCK = hit({ 4: 0.42, 12: 0.45 })

// ---------------------------------------------------------------- organ: the shape riff of move 1 in the first bar of each
// pair (pentatonic dyads, Bb/F - C/G - Bb/F - G/D), a light answer in the second
const organRiff = cell([[1, 2, 1, 'f4 bb4', 0.8], [1, 3, 1, 'f4 bb4', 0.4], [1, 6, 1, 'g4 c5', 0.85], [1, 7, 1, 'g4 c5', 0.4],
  [1, 9, 1, 'f4 bb4', 0.7], [1, 10, 2, 'd4 g4', 0.8], [2, 6, 1, 'f4 bb4', 0.55], [2, 14, 1, 'g4 c5', 0.6], [2, 15, 1, 'f4 bb4', 0.42]], 2)

// ---------------------------------------------------------------- hook (flute): a 2-bar phrase with a pickup, played
// twice in move 2 (the 2nd time it hangs on the 9th), silent through the event, then once more ending on the root
const PICK = [[14, 1, 'd5', 0.7], [15, 1, 'f5', 0.8]]
const H1 = [[0, 2, 'g5', 1], [3, 1, 'g5', 0.7], [4, 1, 'f5', 0.75], [6, 2, 'g5', 0.9], [10, 1, 'bb5', 0.85], [11, 3, 'a5', 0.85]]
const H2 = [[2, 1, 'g5', 0.75], [3, 1, 'f5', 0.7], [4, 5, 'd5', 0.85]]
const H2b = [[2, 1, 'g5', 0.75], [3, 1, 'f5', 0.7], [4, 2, 'd5', 0.8], [8, 1, 'f5', 0.7], [9, 1, 'g5', 0.75], [10, 4, 'a5', 0.85]]
const H2end = [[2, 1, 'bb5', 0.75], [3, 1, 'a5', 0.7], [4, 6, 'g5', 0.9]]
const hookPick = cell(bar(1, PICK), 1)
const hook = cell([...bar(1, H1), ...bar(2, H2), ...bar(3, H1), ...bar(4, H2b)], 4)
const hookLast = cell([...bar(1, H1), ...bar(2, H2end)], 2)
const hookEnd = cell([[1, 0, 4, 'g5', 0.85]], 1)

// ---------------------------------------------------------------- pad (string machine), move 2 on: the chord held
const padVamp = cell([[1, 0, 31, PV.Gm, 0.7], [3, 0, 31, PV.Gm, 0.66]], 4)
const padEv = cell([[1, 0, 15, PV.C, 0.72], [2, 0, 15, PV.Gm, 0.68], [3, 0, 15, PV.C, 0.72], [4, 0, 15, PV.D, 0.74]], 4)
const padRet = cell([[1, 0, 31, PV.Gm, 0.68]], 2)
const padEnd = cell([[1, 0, 6, PV.Gm, 0.8]], 1)

// ---------------------------------------------------------------- drums
// funk kit (bars 1-12): kick on 1 and 3 with syncopated extras, a 2-bar cell; snare 2 and 4 with ghosts that move
const KF = [hit({ 0: 1, 6: 0.62, 8: 0.9, 11: 0.72 }), hit({ 0: 1, 3: 0.6, 8: 0.88, 10: 0.7, 15: 0.5 })]
const SF = [hit({ 4: 0.92, 7: 0.28, 12: 0.95, 14: 0.3 }), hit({ 4: 0.9, 9: 0.26, 12: 0.95, 13: 0.3, 15: 0.38 })]
const SF_FILL = hit({ 4: 0.92, 7: 0.28 })                              // bar 12: the toms take beats 3-4
const TOMS = hit({ 8: 0.75, 10: 0.7, 11: 0.72, 13: 0.8, 14: 0.85, 15: 0.9 })
const TOMN = '[0 0 0 0 0 0 0 0 0 0 1 4 0 4 8 8]'                       // high, mid, low
// hats: 8ths, the beat louder, a soft 16th on the "e" of 4; the same every bar
const HC = [hit({ 0: 0.7, 2: 0.48, 4: 0.66, 6: 0.48, 8: 0.7, 10: 0.5, 12: 0.66, 13: 0.2, 14: 0.5 })]
// disco kit (bars 13-22): four on the floor; snare 2 and 4 + ghosts; closed hats on the beat and the soft 16ths,
// open hats on the off-beat 8ths (choked by the next closed); clap and tambourine on the backbeat
const KD = hit({ 0: 1, 4: 0.86, 8: 0.95, 12: 0.86 })
const SDA = hit({ 4: 0.92, 10: 0.25, 12: 0.95 }), SD = [SDA, SDA, SDA, hit({ 4: 0.9, 7: 0.28, 12: 0.95, 15: 0.34 })]
const SD_BUILD = hit({ 4: 0.9, 12: 0.6, 13: 0.68, 14: 0.78, 15: 0.9 })   // bar 20: a 16th build on beat 4
const SD_PUSH = hit({ 4: 0.92, 10: 0.25, 12: 0.95, 14: 0.85 }), KD_PUSH = hit({ 0: 1, 4: 0.86, 8: 0.95, 12: 0.86, 14: 0.9 })   // bar 22: the push into the hit
const HCD = [hit({ 0: 0.62, 4: 0.58, 8: 0.62, 12: 0.58, 13: 0.2 })]
const HO = hit({ 2: 0.66, 6: 0.56, 10: 0.66, 14: 0.58 })
const CLAP = hit({ 4: 0.85, 12: 0.9 })
const TAMB = hit({ 4: 0.7, 6: 0.22, 12: 0.72, 14: 0.25 })
const ONE = hit({ 0: 1 })

// ---------------------------------------------------------------- the form: one block map per part (24 bars, the
// last silent so nothing loops back into the render)
// bars:                     1-2   3-4   5-11   12   13-19   20   21-22   23   24
const kickL = lane(F(blocks([12, KF], [9, [KD]], [1, [KD_PUSH]], [1, [ONE]], [1, [Z]]), blocks([16, [KD]])))
const snL = lane(F(blocks([11, SF], [1, [SF_FILL]], [7, SD], [1, [SD_BUILD]], [1, SD], [1, [SD_PUSH]], [2, [Z]]), blocks([16, SD])))
const tomL = lane(F(blocks([11, [Z]], [1, [TOMS]], [12, [Z]]), blocks([16, [Z]])))
const hcL = lane(F(blocks([12, HC], [10, HCD], [2, [Z]]), blocks([16, HCD])))
const hoL = lane(F(blocks([12, [Z]], [10, [HO]], [2, [Z]]), blocks([16, [HO]])))
const clapL = lane(F(blocks([12, [Z]], [10, [CLAP]], [2, [Z]]), blocks([16, [CLAP]])))
const tambL = lane(F(blocks([12, [Z]], [10, [TAMB]], [2, [Z]]), blocks([16, [TAMB]])))
const crashL = lane(F(blocks([12, [Z]], [1, [ONE]], [9, [Z]], [1, [ONE]], [1, [Z]]), blocks([16, [Z]])))
const scrL = lane(F(blocks([2, [Z]], [10, [SCR]], [10, [SCR2]], [2, [Z]]), blocks([16, [SCR2]])))
const chuckL = lane(F(blocks([12, [Z]], [10, [CHUCK]], [2, [Z]]), blocks([16, [CHUCK]])))
const bassPat = F(arrange([3, silence], [1, bassIn], [8, bassM1], [4, bassM2in], [4, bassEv], [2, bassRet], [1, bassEnd], [1, silence]),
  arrange([16, bassM2]))
const slidePat = F(arrange([15, silence], [1, slide], [8, silence]), silence)
const chopPat = F(arrange([2, silence], [10, CHOP], [12, silence]), silence)
const compPat = F(arrange([12, silence], [4, compVamp], [4, compEv], [2, compVamp], [1, compEnd], [1, silence]), arrange([16, compVamp]))
const organPat = F(arrange([4, silence], [8, organRiff], [12, silence]), silence)
const hookPat = F(arrange([11, silence], [1, hookPick], [4, hook], [3, silence], [1, hookPick], [2, hookLast], [1, hookEnd], [1, silence]),
  arrange([3, silence], [1, hookPick], [4, hook], [3, silence], [1, hookPick], [4, hook]))
const padPat = F(arrange([12, silence], [4, padVamp], [4, padEv], [2, padRet], [1, padEnd], [1, silence]), arrange([16, padVamp]))
const padLoPat = F(arrange([4, silence], [8, padVamp], [12, silence]), silence)

// the drummer's level per section: the intro played lighter, move 1 medium, move 2 full (velocity also picks the layer)
const DYN = F(arrange([4, '0.8'], [8, '0.84'], [12, '1']), '1')
const dyn = (l) => l.mul(velocity(DYN))

// ---------------------------------------------------------------- sounds
// drums: the sampled acoustic kit (a played kit; velocity picks the layer), a light swing on the whole kit,
// snare and clap a few ms behind, hats a hair ahead
// part: kick
$: dyn(kickL).s("kit_kick").veltone(0.3).decay(0.32).hpf(35).lpf(7000).gain(0.38).swingBy(SW, 8).orbit(1)
// part: kick
$: dyn(kickL).s("bd").bank("vosclean").hpf(40).lpf(2500).gain(0.16).swingBy(SW, 8).orbit(1)
// part: snare
$: dyn(snL).s("kit_snare").veltone(0.6).decay(0.22).hpf(150).peak(420).peakdb(-4).peakq(1.2).gain(0.5).pan(0.47)
  .swingBy(SW, 8).late(ms(5)).orbit(1)
// part: toms
$: tomL.s("kit_tom").n(TOMN).veltone(0.4).hpf(70).gain(0.4).pan("[0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.62 0.5 0.5 0.5 0.38 0.38]")
  .swingBy(SW, 8).late(ms(3)).orbit(1)
// part: clap
$: clapL.s("realclaps").hpf(650).gain(0.22).pan(0.53).swingBy(SW, 8).late(ms(9))
  .room(0.16).roomtype('plate').roomsize(0.9).roompre(0.012).roomhp(600).orbit(1)
// part: hats
$: dyn(hcL).s("kit_hat").veltone(0.5).decay(0.06).hpf(6000).gain(0.56).pan(0.62).cut(1).swingBy(SW, 8).orbit(1)
// part: hats
$: hoL.s("kit_ohat").veltone(0.4).decay(0.2).hpf(5000).gain(0.4).pan(0.62).cut(1).swingBy(SW, 8).orbit(1)
// part: tambourine
// (VCSL single-hit file n 1; its hit peaks ~30 ms into the file, so it is played 15 ms early)
$: tambL.s("tambourine").n(1).hpf(3500).decay(0.14).sustain(0).gain(0.9).postgain(2.2).pan(0.32).swingBy(SW, 8).early(ms(15)).orbit(1)
// part: crash
$: crashL.s("kit_crash").decay(1.8).hpf(600).gain(0.32).pan(0.38).orbit(1)

// bass: finger bass with a sine under the low notes, slightly behind the kick; a light kick duck in move 2
// part: bass
$: bassPat.s("bass_finger").attack(0.002).release(0.08).clip(1).ftype("24db").lpf(750).veltone(0.5).gain(1).swingBy(SW, 8).late(ms(4)).orbit(2)
// part: bass
$: bassPat.s("sine").attack(0.004).decay(0.15).sustain(0.6).release(0.05).clip(0.85).lpf(150).gain(0.36).swingBy(SW, 8).late(ms(4)).orbit(2)
// part: bass
$: slidePat.s("bass_finger").attack(0.002).release(0.08).clip(1).ftype("24db").lpf(750).bend(ramp(0, 5, 'exp')).gain(1).late(ms(4)).orbit(2)
// part: bass
$: slidePat.s("sine").attack(0.004).sustain(0.6).release(0.05).clip(1).lpf(150).bend(ramp(0, 5, 'exp')).gain(0.36).late(ms(4)).orbit(2)

// guitar: clean archtop. The chop: muted octave plucks; the comp: short strummed chords (down on the even 16ths,
// up on the odd), two takes panned apart, the second a few ms late and a few cents off; dead-string scratches
const gtr = (p, pan, late, det, dir, g) => p.add(note(det)).s("guitar_jazz").strum(0.006).strumdir(dir)
  .clip(0.6).release(0.04).veltone(0.4).hpf(300).peak(2800).peakdb(2).gain(g).pan(pan).swingBy(SW, 8).late(ms(late))
  .room(0.1).roomsize(0.7).roomhp(500).orbit(5)
// part: guitar
$: gtr(chopPat, 0.3, 0, 0, "up", 0.36).clip(0.35)
// part: guitar
$: gtr(compPat, 0.22, 0, 0, "[down up]*8", 0.33)
// part: guitar
$: gtr(compPat, 0.8, 6, 0.05, "[up down]*8", 0.28)
// part: scratches
$: scrL.s("guitar_mute").n("<2 3 6 7>").release(0.02).hpf(300).gain(0.5).pan(0.3).swingBy(SW, 8).orbit(5)
// part: chucks
$: chuckL.s("guitar_chuck").n("<0 3 1 4>").veltone(0.3).hpf(400).gain(0.42).pan("[0.24 0.8]").swingBy(SW, 8).late(ms(5)).orbit(5)

// organ: the percussive drawbar organ (setBfree), short stabs, a touch of chorus for the rotary, a little left
// part: organ
$: organPat.s("organ_perc").clip(0.45).release(0.05).hpf(350).lpf(7000).chorus(0.25).gain(0.17).pan(0.38).swingBy(SW, 8).orbit(3)

// flute hook: staccato (tongued) notes for the short ones, the non-vibrato sustain for the held ones; a hair ahead;
// a short plate; one dotted-8th delay throw on the held A that ends the phrase in bar 16, into the event
const flShort = hookPat.filterHaps((h) => h.whole.end.sub(h.whole.begin).valueOf() <= 1 / 16 + 1e-6)
const flLong = hookPat.filterHaps((h) => h.whole.end.sub(h.whole.begin).valueOf() > 1 / 16 + 1e-6)
const throwL = F(arrange([15, '0'], [1, '[0 0 0.3 0]'], [8, '0']), '0')
const flute = (p) => p.hpf(400).lpf(9000).pan(0.55).swingBy(SW, 8).early(ms(4))
  .room(0.18).roomtype('plate').roomsize(1).roompre(0.015).roomhp(500)
  .delay(throwL).delaytime(0.391).delayfeedback(0.3).delaylp(4000).delayhp(500).orbit(4)
// part: flute
$: flute(flShort.s("flute_stac")).gain(0.125)
// part: flute
$: flute(flLong.s("flute_nv").begin(0.04).clip(1).release(0.12)).gain(0.1)

// pad: a string machine. A pulse with slow PWM and a saw an octave up, quiet, through the Juno filter and
// chorus; slow attack, the filter opening a little across each held chord
const padV = (p) => p.attack(0.35).decay(1.5).sustain(0.8).release(0.6).ftype("ota").lpf(ramp(1200, 2200, 's')).lpq(1.5)
  .hpf(300).chorus(0.8).chorustype("juno2").pan(0.5).swingBy(SW, 8).room(0.22).roomtype('hall').roomsize(1.3)
  .roompre(0.02).roomhp(450).orbit(6)
// part: pad
$: padV(padPat.s("pulse").pwm(0.3).pwmrate(0.45)).gain(0.1)
// part: pad
$: padV(padLoPat.s("pulse").pwm(0.3).pwmrate(0.45)).lpf(ramp(700, 1000, 's')).gain(0.1)
// part: pad
$: padV(padPat.add(note(12)).s("sawtooth")).lpf(ramp(2400, 4200, 's')).gain(0.05)

// ---------------------------------------------------------------- mix
// a light kick sidechain on the bass and the pad (silent trigger on its own bus)
const duckTrig = (o, d) => kickL.s("bd").bank("vosclean").gain(0).duck(o).duckdepth(d).duckonset(0.004).duckattack(0.1).swingBy(SW, 8).orbit(9)
$: duckTrig(2, 0.1)
$: duckTrig(6, 0.15)
mix(1, { comp: -16, ratio: 2, compattack: 0.012, comprelease: 0.1, knee: 6 })
mix(2, { monobass: 140, peak: 220, peakdb: -2, peakq: 1, peak2: 1000, peak2db: -6, peak2q: 0.7 })
mix(5, { hpf: 280, width: 1.25, peak: 1000, peakdb: -3, peakq: 0.7 })
mix(6, { width: 1.3, lshelf: 400, lshelfdb: -3, peak: 3500, peakdb: -3, peakq: 0.8 })
master({ monobass: 120, lufs: -15 })
