// Hybrid trailer: a hybrid cinematic trailer cue for a product reveal. Pulses, strings, big drums.
// 115.2 BPM, F minor, 24 bars of 2.083 s = 50.0 s. One loop of harmony, a pulse that rests for 8 bars, one big
// move at bar 15, and a final hit because the cue is a reveal. Notes: trailer-hybrid.md.
// Bars counted from 1. Every part is a 1-, 2-, 4- or 8-bar cell placed by arrange() blocks.
//
//   bars  1-2   the pulse alone (gallop on F, filter opening) over a low string drone
//         3-6   drums in: dotted big taiko (0 3 6), 16th ticks, hats, the sub pedal; the piano pings the hook's
//               first two notes, soft
//         7-14  ticks and pulse out; the whole piano hook and the string chords over the F pedal. Sub drop on 7
//               (ear candy 1). From 11 medium-taiko 16ths creep in under it; the strings' bus filter and the big
//               taiko grow across the 8 bars
//         14    beats 3-4: a gap, the strings' own reverse swell into 15                    (ear candy 2)
//        15-22  the big move: braam + crash (ear candy 3), the bass leaves the pedal for the roots, the pulse comes
//               back opened, taiko 16ths, rims, snare, horns in thirds, the hook continues; violins (the chords
//               an octave up) join on 19
//        22     beats 3-4: no bass, a taiko fill and a cymbal swell into                    (ear candy 4)
//        23-24  the hit: trailer impact + big taiko + timpani + a short tutti F minor, then only its ring
// Harmony: one 8-bar loop with two bars a chord, every change half a bar early:
// Fm (1.5 bars) | Eb | Db | C | Fm..., i bVII bVI V. Over the F pedal in 7-14, on its roots in 15-22.
// Hook: the piano's 2-bar cell "C C X", the top C held over all four chords (5th, 6th, maj7, root), X following
// the chord (Ab Bb Ab G); the horns double X in long notes in 15-22.
// Buses: 1 drums | 2 sub | 3 pulse | 4 strings | 5 horns | 6 piano | 7 fx | 9 silent sidechain key
setcpm(115.2 / 4)
const ms = (x) => x * 115.2 / 240000                      // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })             // a loop written as [bar, step, len, notes, vel]
const hits = (slots, vel, b = 1, n = 'c2') => slots.map((s, i) => [b, s, 1, n, Array.isArray(vel) ? vel[i] : vel])
const at = (b, ev) => ev.map((e) => [b, ...e.slice(1)])
const one = (n = 'c2', len = 1, v = 1) => cell([[1, 0, len, n, v]], 1)

// ---------------------------------------------------------------- harmony: the 8-bar loop as windows of 16ths
// end: 'loop' (Fm comes back on bar 8 beat 3), 'C' (C held to the end: before the hit), 'gap' (silent from 120)
const WIN = (end) => [[0, 24, 'Fm'], [24, 32, 'Eb'], [56, 32, 'Db'], end === 'C' ? [88, 40, 'C'] : [88, 32, 'C'],
  ...(end === 'loop' ? [[120, 8, 'Fm']] : [])]
const ev16 = (s, len, n, v) => [Math.floor(s / 16) + 1, s % 16, len, n, v]
const chordCell = (map, v, end = 'loop') => cell(WIN(end).map(([s, l, c]) => ev16(s, l, map[c], v)), 8)
const ROOT = { Fm: 'f', Eb: 'eb', Db: 'db', C: 'c' }
const UP = { Fm: 'ab3 c4 f4', Eb: 'g3 bb3 eb4', Db: 'f3 ab3 db4', C: 'e3 g3 c4' }   // upper strings, planing
const LOWS = { Fm: 'f2 f3', Eb: 'eb2 eb3', Db: 'db2 db3', C: 'c2 c3' }             // celli + basses on the roots
const HORN = { Fm: 'f3 ab3', Eb: 'g3 bb3', Db: 'f3 ab3', C: 'e3 g3' }              // horns in thirds, X on top

// ---------------------------------------------------------------- the hook (piano): C C X on bars 1 3 5 7 of the
// loop, dotted 8ths, X held; the even bars are left to the delay
const X = ['ab5', 'bb5', 'ab5', 'g5']
const HOOK = [0, 1, 2, 3].flatMap((k) => [[2 * k + 1, 0, 3, 'c6', 0.86], [2 * k + 1, 3, 3, 'c6', 0.66], [2 * k + 1, 6, 9, X[k], 0.8]])
const hookCell = cell(HOOK, 8)
// the last statement's ending: bar 8 gets a pickup E5 F5 into the hit (the leading tone)
const hookEnd = cell([...HOOK, [8, 10, 2, 'e5', 0.6], [8, 13, 3, 'f5', 0.74]], 8)

// ---------------------------------------------------------------- the pulse: a gallop (8th + two 16ths) on the
// root, low on the 8th, the octave on the 16ths; accents on the big taiko's dotted grid (0 3 6), so the gallop's
// 4 against the drums' 3 pulls
const GAL = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15]
const GVEL = { 0: 1, 2: 0.5, 3: 0.82, 4: 0.6, 6: 0.86, 7: 0.48, 8: 0.66, 10: 0.74, 11: 0.5, 12: 0.62, 14: 0.56, 15: 0.5 }
const galBar = (r) => GAL.map((s) => [1, s, 1, s % 4 === 0 ? r + '2' : r + '3', GVEL[s]])
const pulsePedal = cell(galBar('f'), 1)
const chordAt = (s, end) => WIN(end).find(([a, l]) => s >= a && s < a + l)
const pulseLoop = (end) => cell(Array.from({ length: 8 }, (_, b) => galBar('x').map((e) => {
  const s = b * 16 + e[1], w = chordAt(s, end)
  return w ? [b + 1, e[1], 1, e[3].replace('x', ROOT[w[2]]), e[4]] : null
}).filter(Boolean)).flat(), 8)

// ---------------------------------------------------------------- bass: the sub. A pedal F1 struck each bar in
// 1-14; in 15-22 the root of each window, struck at the change and on each downbeat inside it
const subPedal = cell([[1, 0, 14, 'f1', 1]], 1)
const subLoop = (end) => cell(WIN(end).flatMap(([s, l, c]) => {
  const out = [], e = s + l
  for (let t = s; t < e;) { const nx = Math.min(e, (Math.floor(t / 16) + 1) * 16); out.push(ev16(t, nx - t, ROOT[c] + '1', t === s ? 1 : 0.8)); t = nx }
  return out
}), 8)

// ---------------------------------------------------------------- drums
// big taiko: a dotted figure 0 3 6, the 4th bar answers with 8; in 15-22 it adds 10, and the
// 4th bar runs a crescendo 8-15
const BIG_A = hits([0, 3, 6], [1, 0.78, 0.9]), BIG_A4 = hits([0, 3, 6, 8], [1, 0.78, 0.9, 0.72])
const bigGroove = cell([...BIG_A, ...at(2, BIG_A), ...at(3, BIG_A), ...at(4, BIG_A4)], 4)
const BIG_F = hits([0, 3, 6, 10], [1, 0.78, 0.9, 0.8])
const BIG_F4 = hits([0, 3, 6, 8, 10, 12, 13, 14, 15], [1, 0.78, 0.9, 0.6, 0.66, 0.72, 0.8, 0.88, 0.96])
const bigFull = cell([...BIG_F, ...at(2, BIG_F), ...at(3, BIG_F), ...at(4, BIG_F4)], 4)
const bigPreHit = cell([...BIG_F, ...at(2, BIG_F), ...at(3, BIG_F), ...at(4, hits([0, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15],
  [1, 0.78, 0.9, 0.5, 0.56, 0.62, 0.68, 0.76, 0.84, 0.92, 1]))], 4)
// medium taiko 16ths in the gaps of the big drums (15-22)
const MED = [1, 2, 4, 5, 7, 8, 9, 11, 13, 14, 15]
const MVEL = [0.3, 0.42, 0.55, 0.32, 0.4, 0.62, 0.34, 0.45, 0.36, 0.58, 0.42]
const medFull = cell(hits(MED, MVEL), 1)
const medFill = cell(hits([1, 2, 4, 5, 7], [0.3, 0.42, 0.55, 0.32, 0.4]), 1)      // the 4th bar leaves 8-15 to the run
// taiko rims (15-22): stick clicks on off-16ths
const rimFull = cell(hits([2, 7, 15], [0.5, 0.42, 0.56]), 1)
const rimPat = arrange([14, silence], [7, rimFull], [3, silence])
// snare (15-22): beat 4 with a soft drag before it
const snFull = cell(hits([11, 12], [0.22, 1]), 1)
// ticks (3-6): 16ths, accents on the dotted grid
const TVEL = [0.9, 0.36, 0.5, 0.8, 0.38, 0.52, 0.84, 0.36, 0.6, 0.38, 0.52, 0.44, 0.7, 0.38, 0.5, 0.44]
const ticks = cell(TVEL.map((v, s) => [1, s, 1, 'c2', v]), 1)
// hats: 16ths in 3-14 (soft, the off-16ths lower); in 15-22 three of four
const hatGroove = cell([0.62, 0.3, 0.46, 0.3, 0.6, 0.3, 0.48, 0.32, 0.62, 0.3, 0.46, 0.3, 0.58, 0.3, 0.5, 0.34].map((v, s) => [1, s, 1, 'c2', v]), 1)
const hatFull = cell([0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map((s) => [1, s, 1, 'c2', s % 4 === 0 ? 0.72 : s % 4 === 1 ? 0.36 : 0.5]), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:                     1-2            3-6            7-14              15-22             23-24
const pulsePat = arrange([6, pulsePedal], [8, silence], [7, pulseLoop('C')], [1, cell(galBar('c').filter((e) => e[1] < 8), 1)], [2, silence])
const subPat = arrange([13, subPedal], [1, cell([[1, 0, 8, 'f1', 1]], 1)], [7, subLoop('C')],
  [1, cell([[1, 0, 8, 'c1', 1]], 1)], [1, one('f1', 32, 1)], [1, silence])
const bigGap = cell([...BIG_A, ...at(2, BIG_A), ...at(3, BIG_A), ...at(4, BIG_A)], 4)   // bar 14: beats 3-4 left empty
const bigPat = arrange([2, silence], [8, bigGroove], [4, bigGap], [4, bigFull], [4, bigPreHit], [1, one()], [1, silence])
// it creeps in under the second half of 7-14 (11-14, growing), full from 15
const medPat = arrange([10, silence], [3, medFull], [1, medFill], [3, medFull], [1, medFill], [3, medFull], [1, medFill], [2, silence])
const snPat = arrange([14, silence], [7, snFull], [1, cell(hits([8, 10, 12, 13, 14, 15], [0.4, 0.5, 0.62, 0.74, 0.86, 1]), 1)], [2, silence])
const tickPat = arrange([2, silence], [4, ticks], [18, silence])
const HATV = [0.62, 0.3, 0.46, 0.3, 0.6, 0.3, 0.48, 0.32, 0.62, 0.3, 0.46, 0.3, 0.58, 0.3, 0.5, 0.34]
const hatPat = arrange([2, silence], [11, hatGroove], [1, cell(HATV.slice(0, 8).map((v, s) => [1, s, 1, 'c2', v]), 1)], [8, hatFull], [2, silence])
// 3-6: the hook's first two notes alone, soft, a quiet repeated high ping
const ping = cell([[1, 0, 3, 'c6', 0.5], [1, 3, 6, 'c6', 0.38]], 2)
const hookPat = arrange([2, silence], [4, ping], [8, cell(HOOK.filter((e) => e[0] < 8), 8)], [8, hookEnd], [1, cell([[1, 0, 16, 'f3 c6', 0.92]], 1)], [1, silence])
const upPat = arrange([6, silence], [8, chordCell(UP, 0.8, 'gap')], [8, chordCell(UP, 1, 'C')],
  [1, cell([[1, 0, 10, 'ab3 c4 f4', 1]], 1)], [1, silence])
const lowPat = arrange([6, cell([[1, 0, 96, 'f2 c3', 1]], 6)], [8, cell([[1, 0, 56, 'f2 f3', 1], [4, 8, 64, 'f2 f3', 1]], 8)],
  [8, chordCell(LOWS, 1, 'gap')], [1, cell([[1, 0, 10, 'f1 f2 c3', 1]], 1)], [1, silence])
const hornPat = arrange([14, silence], [8, chordCell(HORN, 1, 'C')], [1, cell([[1, 0, 10, 'f3 ab3 c4', 1]], 1)], [1, silence])
// the reverse swell into 15: bar 15's chord rendered on its own, reversed, ending on 15's downbeat
const swellPat = arrange([14, silence], [1, cell([[1, 0, 8, 'f2 ab3 c4 f4', 1]], 1)], [9, silence])

// ---------------------------------------------------------------- sounds
const HALL = (p, amt, pre = 0.02) => p.room(amt).roomtype('hall').roomsize(1.8).roompre(pre).roomhp(420).roomlp(7500)
const DRUMROOM = (p, amt) => p.room(amt).roomtype('room').roomsize(1.2).roompre(0.012).roomhp(450).roomlp(7000)
// drums
const taikoBig = DRUMROOM(bigPat.s('taiko_ens').n('[0 1 2 1]').hpf(32).gain(arrange([6, '1.5'], [8, saw.range(1.45, 1.9).slow(8)], [10, '2.6'])).pan(0.5), 0.14).orbit(1)
const key = stack(bigPat, snPat).s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)
const taikoMed = DRUMROOM(medPat.s('taiko_ens').n('[3 4 5 4]*2').hpf(60).gain(arrange([10, '0'], [4, saw.range(0.8, 1.5).slow(4)], [10, '2.4'])).pan(0.4).late(ms(5)), 0.12).orbit(1)
const rims = DRUMROOM(rimPat.s('taiko_ens').n('[6 7]*2').hpf(400).gain(5.5).pan(0.64).late(ms(4)), 0.1).orbit(1)
const snare = DRUMROOM(snPat.s('kit_snare').veltone(0.5).hpf(150).peak(450).peakdb(-3).peak2(4000).peak2db(2).gain(1.3).pan(0.52).late(ms(7)), 0.26).orbit(1)
const tick = tickPat.s('click').n('<0 1>*8').hpf(1200).lpf(6500).peak(2500).peakdb(3).gain(0.9).pan(0.62).late(ms(2)).orbit(1)
const hats = hatPat.s('hh').bank('RolandTR909').hpf(4500).lpf(8500).gain(0.44).pan(0.66).early(ms(3)).orbit(1)

// sub: a sine with a soft triangle an octave up, ducked lightly by the big drums
const sub = stack(
  subPat.s('sine').attack(0.008).decay(0.5).sustain(0.55).release(0.22).gain(arrange([14, '0.28'], [10, '0.68'])),
  subPat.add(note(12)).s('triangle').attack(0.008).decay(0.3).sustain(0.3).release(0.2).lpf(380).gain(arrange([14, '0.06'], [10, '0.14'])),
).orbit(2)

// pulse: a narrow pulse wave with a sub square through an OTA low-pass; a short filter snap per note, the soft
// 16ths darker (velocity to cutoff); the cutoff opens over the intro and is wide open in 15-22
const pulse = pulsePat.s('pulse').pw(0.32).subosc(0.45).oscphase(0).ftype('ota').res(0.22)
  .lpf(arrange([2, saw.rangex(320, 900)], [4, '1000'], [8, '1000'], [8, saw.rangex(1300, 2200).slow(8)], [2, '1000']))
  .lpenv(2.2).lpdecay(0.09).lpsustain(0.1).lpvel(0.9).lpkey(0.3)
  .attack(0.002).decay(0.12).sustain(0.2).release(0.04).hpf(70).gain(arrange([6, '0.9'], [8, '0'], [10, '1.8'])).pan(0.5).orbit(3)

// strings (sampled section): planing chords up top, the roots below; a slow swell inside each chord
// the hit's chord is short and rings out on a long release
const STR = (p) => HALL(p.add(note(-0.04)).s('strings_ensemble').release(arrange([22, '1.2'], [2, '2.8'])).rcurve(3), 0.24).orbit(4)
const upper = STR(upPat).attack(0.12).clip(1.03).hpf(160).lpf(5200)
  .velocity(arrange([6, '0'], [8, '0.4'], [8, '0.78'], [2, '0.95'])).gain(ramp(2.1, 2.9, 's')).pan(0.4)
const low = STR(lowPat).attack(0.2).clip(1.03).hpf(38).lpf(3600)
  .velocity(arrange([6, '0.3'], [8, '0.34'], [8, '0.78'], [2, '0.95'])).gain(ramp(1.2, 1.7, 's')).pan(0.62)
// violins join for the second half of the climax (19), the planing chords an octave up
const vlnPat = arrange([18, silence], [4, cell([[1, 0, 24, UP.Db, 1], [2, 8, 40, UP.C, 1]], 4)], [1, cell([[1, 0, 10, 'ab3 c4 f4', 1]], 1)], [1, silence])
const violins = STR(vlnPat.add(note(12))).attack(0.1).clip(1.03).hpf(300).lpf(5500).velocity(0.7).gain(ramp(1.6, 2.2, 's')).pan(0.32)
const swell = STR(swellPat).velocity(0.9).gain(6).room(0.9).dry(0).swell(1.0).pan(0.5)

// horns (VSCO sustains) in thirds, a hair behind
const horns = HALL(hornPat.s('gm_french_horn').attack(0.05).release(arrange([22, '0.6'], [2, '2.2'])).clip(1.02).hpf(90).velocity(0.85).gain(0.72).pan(0.56).late(ms(12)), 0.2).orbit(5)

// piano (VCSL grand): the hook, its octave below softer; dotted-8th delay throws into the empty bars
const PIANO = (p) => HALL(p.s('piano').veltone(0.4).clip(1.4).release(0.8).early(ms(6)), 0.16, 0.025)
  .delay(0.28).delaytime(0.39).delayfeedback(0.38).delaylp(3800).delayhp(500).pingpong(1).orbit(6)
const piano = stack(PIANO(hookPat).gain(arrange([6, '0.6'], [8, '0.7'], [10, '0.85'])).pan(0.54), PIANO(hookPat.add(note(-12))).gain(arrange([14, '0.34'], [10, '0.42'])).pan(0.46))

// fx
const fxAt = (bar, step, len = 1) => arrange([bar - 1, silence], [1, cell([[1, step, len, 'c2', 1]], 1)], [24 - bar, silence])
const subDrop = fxAt(7, 0).s('impact').n(3).hpf(28).gain(0.7).orbit(7)
const braam = fxAt(15, 0).note('f1').s('braam').gain(0.7).orbit(7)
const crash = fxAt(15, 0).s('kit_crash').velocity(0.9).hpf(400).gain(0.55).pan(0.6).orbit(7)
const riser = fxAt(21, 0).s('riser').n(0).hpf(500).gain(0.6).pan(0.45).orbit(7)
const hit = fxAt(23, 0).s('impact').n(2).gain(0.85).orbit(7)
const timp = fxAt(23, 0).s('timpani').n(9).gain(1.1).pan(0.42).orbit(7)

$: taikoBig
$: key
$: taikoMed
$: snare
$: rims
$: tick
$: hats
$: sub
$: pulse
$: upper
$: low
$: violins
$: swell
$: horns
$: piano
$: subDrop
$: braam
$: crash
$: riser
$: hit
$: timp

// ---------------------------------------------------------------- mix
// the drum bus is cut for the gap (bar 14, beats 3-4): the taikos' ring and room stop, like an editor's hard cut
mix(1, { comp: -16, ratio: 2.5, compattack: 0.015, comprelease: 0.15, knee: 6, compmix: 0.5, peak: 320, peakdb: -2, peakq: 0.9,
  gain: arrange([13, '1'], [1, '[1 0.12]'], [10, '1']) })
mix(2, { comp: -26, ratio: 4, sidechain: 9, compattack: 0.003, comprelease: 0.14, knee: 4, monobass: 120 })
mix(3, { hpf: 90, peak: 1500, peakdb: -1.5, peakq: 0.8, comp: -20, ratio: 3, sidechain: 9, compattack: 0.003, comprelease: 0.11 })
mix(4, { hpf: 35, peak: 300, peakdb: -2, peakq: 0.8, peak2: 3000, peak2db: -4, peak2q: 0.7, width: 1.2,
  lpf: arrange([6, '3000'], [8, saw.rangex(2400, 7000).slow(8)], [10, '14000']),
  comp: -30, ratio: 3, sidechain: 9, compattack: 0.004, comprelease: 0.17, knee: 6 })
mix(5, { hpf: 80, peak: 400, peakdb: -2, peakq: 1, peak2: 2800, peak2db: -3.5, peak2q: 0.8,
  comp: -28, ratio: 2.5, sidechain: 9, compattack: 0.004, comprelease: 0.17, knee: 6 })
mix(6, { hpf: 120, peak: 2500, peakdb: -1.5, peakq: 0.9 })
mix(9, { gain: 0 })
master({ monobass: 110, lufs: -14 })
