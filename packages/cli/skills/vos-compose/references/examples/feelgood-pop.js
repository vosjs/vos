// Feel-good indie pop for a brand launch. 126 BPM, A major, 21 bars = 40.0 s
// (bar = 1.905 s). A thin guitar intro, the band at bar 5, a lift at 13: see
// feelgood-pop.md. Bars counted from 1. Every part is one loop (1-, 2-, 4- or 8-bar cell) placed by arrange() blocks;
// nothing inside a part looks at the bar number.
//
//   bars  1-4   the guitars alone: the riff over palm-muted 8ths; the guitar bus opens up
//         4     drums come in on beat 3 with a pickup, the bass slides in
//         5-12  the band: kit + claps, driving finger bass, riff, muted 8ths; crash on 5
//        12     tom fill on beat 4                                                            (ear candy)
//        13-20  the lift: open strummed guitars (double-tracked), piano, tambourine join
//        21     one hit on A, rings out
// Harmony: an 8-bar loop on one chord clock (one chord, then two half-bar chords, three times; then
// two whole bars): A | D E | A | D E | A | D E | F#m7 | Esus4 E.
// Buses: 1 drums | 2 bass | 3 rhythm guitars | 4 riff guitar | 5 piano | 9 silent sidechain key
setcpm(126 / 4)
const ms = (x) => x * 126 / 240000                       // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })            // a loop written as [bar, step, len, notes, vel]
const hits = (slots, vel, b = 1) => slots.map((s, i) => [b, s, 1, 'c3', Array.isArray(vel) ? vel[i] : vel])

// ---------------------------------------------------------------- harmony: the 8-bar chord clock
// [bar in loop, step, chord]: durations 1 | 1/2 1/2, three times, then 1 | 1/2 1/2
const CLOCK = [[1, 0, 'A'], [2, 0, 'D'], [2, 8, 'E'], [3, 0, 'A'], [4, 0, 'D'], [4, 8, 'E'],
  [5, 0, 'A'], [6, 0, 'D'], [6, 8, 'E'], [7, 0, 'F#m7'], [8, 0, 'Esus4'], [8, 8, 'E']]
const chordAt = (i, st) => CLOCK.filter(([j, t]) => j < i || (j === i && t <= st)).pop()[2]   // a table lookup
const LOOP8 = [1, 2, 3, 4, 5, 6, 7, 8]
// palm-muted shapes (root, 5th, octave); open strum voicings; piano right hand, every voicing under one common top
// note, E5 (the root, 9th, 5th, 7th or 4th of each chord)
const MUTE = { A: 'a2 e3 a3', D: 'd3 a3 d4', E: 'e3 b3 e4', 'F#m7': 'f#2 c#3 f#3', Esus4: 'e3 b3 e4' }
const OPEN = { A: 'e3 a3 c#4 e4 a4', D: 'd3 a3 d4 f#4 a4', E: 'e3 b3 e4 g#4 b4', 'F#m7': 'f#3 c#4 e4 a4 c#5', Esus4: 'e3 b3 e4 a4 b4' }
const PNO = { A: 'a4 c#5 e5', D: 'f#4 a4 d5 e5', E: 'g#4 b4 e5', 'F#m7': 'a4 c#5 e5', Esus4: 'a4 b4 e5' }

// ---------------------------------------------------------------- the riff (the hook): one clean guitar, a rhythm
// part with few pitches and repeated notes. Two-bar call R1 R2 three times, R1 again, then R3 changes the ending
// (the sus4 resolving) and climbs back into the loop. [step, len, note, vel, how] how: p picked, h hammer-on, s slide
// in from a half step below, m dead-note mute (n)
const R1 = [[0, 3, 'e5', 0.92, 'p'], [3, 2, 'e5', 0.7, 'p'], [6, 3, 'c#5', 0.84, 's'], [9, 1, 6, 0.32, 'm'], [10, 2, 'a4', 0.72, 'p'],
  [12, 1, 'b4', 0.66, 'p'], [13, 3, 'c#5', 0.76, 'h']]
const R2 = [[0, 3, 'e5', 0.88, 'p'], [3, 2, 'e5', 0.68, 'p'], [6, 2, 'f#5', 0.82, 'p'], [8, 3, 'e5', 0.86, 'p'], [11, 3, 'b4', 0.74, 'p'],
  [14, 1, 7, 0.34, 'm']]
const R3 = [[0, 3, 'b4', 0.86, 'p'], [3, 2, 'b4', 0.66, 'p'], [6, 2, 'a4', 0.76, 'p'], [8, 4, 'g#4', 0.84, 's'], [12, 1, 'b4', 0.62, 'p'],
  [13, 3, 'c#5', 0.7, 'h']]
const RIFF = [R1, R2, R1, R2, R1, R2, R1, R3].flatMap((r, k) => r.map(([st, l, n, v, h]) => [k + 1, st, l, n, v, h]))
const riffBy = (how) => cell(RIFF.filter((e) => e[5] === how).map((e) => e.slice(0, 5)), 8)
const riffEnd = (how) => cell(how === 'p' ? [[1, 0, 24, 'e5', 0.85]] : [], 1)

// ---------------------------------------------------------------- rhythm guitar. Bars 1-12: palm-muted 8th
// downstrokes with a soft gallop 16th on the "a" of 1 and 3 (green guitar, staccato); 13-20: open strums
// D . D U . U D U, two takes panned apart
const MUTER = [[0, 0.9], [2, 0.58], [3, 0.36], [4, 0.8], [6, 0.6], [8, 0.86], [10, 0.58], [11, 0.36], [12, 0.8], [14, 0.62]]
const muteEv = LOOP8.flatMap((i) => MUTER.map(([st, v]) => [i, st, st === 2 || st === 10 ? 1 : 2, MUTE[chordAt(i, st)], v]))
const STRUM = [[0, 4, 0.9], [4, 2, 0.74], [6, 2, 0.56], [10, 2, 0.62], [12, 2, 0.82], [14, 1, 0.58], [15, 1, 0.36]]
const openEv = LOOP8.flatMap((i) => STRUM.map(([st, l, v]) => [i, st, l, OPEN[chordAt(i, st)], v]))
const strumDir = '[down ~ ~ ~ down ~ up ~ ~ ~ up ~ down ~ up down]'

// ---------------------------------------------------------------- piano (the lift): right hand, quarters, high
const PV = [0.82, 0.62, 0.74, 0.64]
const pnoEv = LOOP8.flatMap((i) => PV.map((v, k) => [i, 4 * k, 3, PNO[chordAt(i, 4 * k)], v]))

// ---------------------------------------------------------------- bass: finger bass, roots and octaves on a
// 3-3-2 figure that leaves the kick its 8 and 10; the change to E pushed a 16th early; one leading tone (G#)
// back into the loop. Kicks that also start a bass note: the downbeats only.
const BA = [[0, 3, 'a1', 1], [3, 2, 'a2', 0.7], [6, 2, 'a1', 0.8], [9, 1, 'a1', 0.42], [11, 2, 'a1', 0.76], [13, 1, 'a2', 0.55], [14, 2, 'a1', 0.7]]
const BDE = [[0, 2, 'd2', 1], [2, 1, 'd2', 0.42], [3, 2, 'd3', 0.7], [5, 2, 'd2', 0.6], [7, 4, 'e2', 0.92], [11, 2, 'e2', 0.76], [13, 1, 'e3', 0.55],
  [14, 2, 'e2', 0.7]]
const BF = [[0, 3, 'f#1', 1], [3, 2, 'f#2', 0.7], [6, 2, 'f#1', 0.8], [9, 1, 'f#1', 0.42], [11, 2, 'f#1', 0.76], [13, 1, 'f#2', 0.55], [14, 2, 'f#1', 0.7]]
const BE = [[0, 3, 'e1', 1], [3, 2, 'e2', 0.7], [6, 2, 'e1', 0.8], [11, 2, 'e1', 0.76], [13, 1, 'e2', 0.55], [14, 2, 'g#1', 0.74]]
const BASS = [BA, BDE, BA, BDE, BA, BDE, BF, BE].flatMap((r, k) => r.map(([st, l, n, v]) => [k + 1, st, l, n, v]))
const bassLoop = cell(BASS, 8)
const bassIn = cell([[1, 8, 1, 'e1', 0.7]], 1)                                 // bar 4: the pickup (then the slide below)
const bassEnd = cell([[1, 0, 20, 'a1', 1]], 1)

// ---------------------------------------------------------------- drums (acoustic kit + group claps): a 4-bar
// cycle, three bars of A (kick 0 8 10) and one of B (kick 0 6 8 14, a snare pickup); snare on 2 and 4 with ghosts;
// 8th hats leaning on the "and"s, a 16th pickup in bar B
const KA = hits([0, 8, 10], [1, 0.82, 0.8]), KB = hits([0, 6, 8, 14], [1, 0.72, 0.9, 0.76])
const SA = hits([4, 7, 12], [1, 0.22, 0.95]), SB = hits([2, 4, 12, 15], [0.2, 1, 0.94, 0.45])
const HV = [0.56, 0.74, 0.52, 0.72, 0.56, 0.74, 0.52, 0.76]
const HA = HV.map((v, k) => [1, 2 * k, 1, 'c3', v]), HB = [...HA, [1, 15, 1, 'c3', 0.4]]
const cyc4 = (A, B) => cell([...A, ...A.map((e) => [2, ...e.slice(1)]), ...A.map((e) => [3, ...e.slice(1)]), ...B.map((e) => [4, ...e.slice(1)])], 4)
const kickLoop = cyc4(KA, KB), snLoop = cyc4(SA, SB), hatLoop = cyc4(HA, HB)
const clapLoop = cell(hits([4, 12], [0.9, 0.86]), 1)
const tambLoop = cell(hits([2, 4, 6, 10, 12, 14], [0.55, 0.9, 0.55, 0.58, 0.86, 0.6]), 1)
// bar 4: in on beat 3
const kickIn = cell(hits([8, 12, 15], [0.85, 0.75, 0.7]), 1)
const snIn = cell(hits([10, 14], [0.62, 0.84]), 1)
const hatIn = cell(hits([8, 10, 12, 14], [0.5, 0.6, 0.55, 0.62]), 1)
// bar 12 (bar B of the cycle, its last beat a tom fill)
const kickFill = cell(hits([0, 6, 8], [1, 0.72, 0.9]), 1)
const snFill = cell(hits([2, 4], [0.2, 1]), 1)
const hatFill = cell(HA.filter((e) => e[1] < 12), 1)
const tomFill = cell([[1, 12, 1, 'c3', 0.82], [1, 13, 1, 'c3', 0.7], [1, 14, 1, 'c3', 0.86], [1, 15, 1, 'c3', 0.94]], 1)
const one = cell(hits([0], 1), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:             1-3   4    5-11   12    13-20   21
const kickPat = arrange([3, silence], [1, kickIn], [7, kickLoop], [1, kickFill], [8, kickLoop], [1, one])
const snPat = arrange([3, silence], [1, snIn], [7, snLoop], [1, snFill], [8, snLoop], [1, silence])
const clapPat = arrange([4, silence], [7, clapLoop], [1, cell(hits([4], 0.9), 1)], [8, clapLoop], [1, silence])
const hatPat = arrange([3, silence], [1, hatIn], [7, hatLoop], [1, hatFill], [8, hatLoop], [1, silence])
const tambPat = arrange([12, silence], [8, tambLoop], [1, one])
const crashPat = arrange([4, silence], [1, one], [15, silence], [1, one])
const tomPat = arrange([11, silence], [1, tomFill], [9, silence])
const bassPat = arrange([3, silence], [1, bassIn], [16, bassLoop], [1, bassEnd])
const riffPat = (how) => arrange([20, riffBy(how)], [1, riffEnd(how)])
const mutePat = arrange([12, cell(muteEv, 8)], [9, silence])
const openPat = arrange([12, silence], [8, cell(openEv, 8)], [1, cell([[1, 0, 24, OPEN.A, 0.9]], 1)])
const pnoPat = arrange([12, silence], [8, cell(pnoEv, 8)], [1, cell([[1, 0, 24, PNO.A + ' a4', 0.85]], 1)])

// ---------------------------------------------------------------- sounds
// kit: the acoustic kit (kick, snare, hats, toms, crash), group claps and tambourine. Snare and claps sit a
// few ms behind the kick, hats a hair ahead; nothing else is moved.
const jit = (p, m = 2) => p.late(perlin.range(0, ms(m)).fast(2).segment(16))
const PLATE = (p, amt) => p.room(amt).roomtype('plate').roomsize(0.9).roompre(0.015).roomhp(450)
const kick = kickPat.s('kit_kick').veltone(0.4).hpf(32).lshelf(80).lshelfdb(4).peak(450).peakdb(-3).lpf(7000).peak2(3200).peak2db(3).gain(1.0).orbit(1)
const key = kickPat.s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)
const snare = PLATE(jit(snPat).s('kit_snare').veltone(0.6).hpf(120).peak(400).peakdb(-3).peak2(900).peak2db(-3).gain(0.9).late(ms(4)).pan(0.48), 0.14).orbit(1)
const claps = PLATE(clapPat.s('realclaps').rr(2).hpf(380).gain(0.45).late(ms(9)).pan(0.53), 0.2).orbit(1)
const hats = jit(hatPat).s('kit_hat').veltone(0.5).hpf(3500).lpf(14000).gain(1.1).pan(0.62).early(ms(2)).orbit(1)
const tamb = jit(tambPat).s('tambourine').n(1).decay(0.2).sustain(0).veltone(0.5).hpf(2500).lpf(13000).gain(3.5).pan(0.3).late(ms(3)).orbit(1)
const crash = crashPat.s('kit_crash').hpf(400).gain(0.6).pan(0.38).orbit(1)
const toms = tomPat.s('kit_tom').n('[0 0 0 0 0 0 0 0 0 0 0 0 0 0 4 8]').veltone(0.4).gain(0.5)
  .pan('[0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.5 0.4 0.4 0.55 0.66]').orbit(1)

const bass = stack(
  bassPat.s('bass_finger').veltone(0.45).attack(0.003).release(0.05).lpf(1400).gain(0.88),
  bassPat.s('sine').attack(0.004).decay(0.25).sustain(0.75).release(0.05).lpf(130).gain(0.5),
).late(ms(3)).orbit(2)
const bassSlide = arrange([3, silence], [1, cell([[1, 9, 6, 'e2', 0.85]], 1)], [17, silence])   // bar 4: slid up an octave
  .s('bass_finger').bend(ramp(-12, 0, 'exp', 0.14)).attack(0.003).release(0.05).lpf(1400).gain(0.88).late(ms(3)).orbit(2)

// rhythm guitars. Muted: green guitar staccato through a low-pass that opens over the intro. Open strums: the
// archtop's single notes strummed, two takes panned apart (the second 11 ms late, 5 cents up, strummed the other way)
const mutedTake = (pan, late, det, g) => mutePat.add(note(det)).s('guitar_stac').strum(0.005).veltone(0.5).clip(0.9).release(0.04).hpf(140)
  .lpf(arrange([4, saw.rangex(600, 2600)], [17, '2600'])).gain(arrange([4, saw.range(0.72 * g, g)], [17, String(g)])).pan(pan).late(ms(late)).orbit(3)
const mutedL = mutedTake(0.2, 0, 0, 0.36), mutedR = mutedTake(0.8, 9, -0.05, 0.32)
const open = (pan, late, det, dir, g) => openPat.add(note(det)).s('guitar_jazz').strum(0.009).strumdir(dir).veltone(0.4)
  .clip(0.92).release(0.09).hpf(170).hshelf(3500).hshelfdb(5).gain(g).pan(pan).late(ms(late)).orbit(3)
const strumL = open(0.12, 0, 0, strumDir, 0.42)
const strumR = open(0.86, 11, 0.05, '[up ~ ~ ~ up ~ down ~ ~ ~ down ~ up ~ down up]', 0.38)

// the riff: archtop for picked and slid notes, green guitar for hammer-ons, dead strings for the mutes
const riffFx = (p) => PLATE(p.hpf(200).pan(0.42)
  .delay(arrange([20, '0.12'], [1, '0.35'])).delaytime(0.357).delayfeedback(0.3).delaylp(3500).delayhp(700), 0.12).orbit(4)
const riff = riffFx(stack(
  riffPat('p').s('guitar_jazz').veltone(0.4).release(0.1).vib(5.5).vibmod(0.1).vibdelay(0.3).vibrise(0.2).gain(1.9),
  riffPat('s').s('guitar_jazz').bend(ramp(-1, 0, 'exp', 0.06)).veltone(0.4).release(0.1).gain(1.8),
  riffPat('h').s('guitar_hammer').release(0.08).gain(1.4),
  riffPat('m').s('guitar_mute').release(0.02).gain(0.8),
))

const piano = PLATE(pnoPat.s('salamander').strum(0.007).veltone(0.5).attack(0.002).release(0.25).hpf(260).hshelf(3000).hshelfdb(4).gain(0.47).pan(0.6), 0.16).orbit(5)

$: kick
$: key
$: snare
$: claps
$: hats
$: tamb
$: crash
$: toms
$: bass
$: bassSlide
$: mutedL
$: mutedR
$: strumL
$: strumR
$: riff
$: piano

// ---------------------------------------------------------------- mix
mix(1, { comp: -15, ratio: 2.5, compattack: 0.012, comprelease: 0.12, knee: 6, compmix: 0.6, peak: 380, peakdb: -2.5, peakq: 1 })
mix(2, { comp: -18, ratio: 3, sidechain: 9, compattack: 0.003, comprelease: 0.09, knee: 4, monobass: 140 })
mix(3, { hpf: 150, peak: 320, peakdb: -3, peakq: 0.9, peak2: 1000, peak2db: -4, peak2q: 0.7, hshelf: 5000, hshelfdb: 2, width: 1.4 })
mix(4, { hpf: 180, peak: 350, peakdb: -2, peakq: 1, peak2: 1000, peak2db: -3, peak2q: 0.7, lpf: arrange([4, saw.rangex(4000, 14000)], [17, '20000']) })
mix(5, { hpf: 240, peak: 450, peakdb: -3, peakq: 1 })
mix(9, { gain: 0 })
master({ monobass: 120, lufs: -14 })
