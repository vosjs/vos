// Neo-soul: a groove for a coffee-shop brand film. 90 BPM, Eb major (the loop never sits on Eb),
// 17 bars of 2.667 s + one final hit on bar 18 (45.33 s) ringing to 48 s. A 2-chord vamp (a chord a bar, the
// 4th bar a bass walk), drums alone for 3 bars, the band at 4, the hook at 8. Bars counted from 1. Every part is a 1-, 2- or
// 4-bar cell placed by arrange() blocks; nothing inside a part looks at the bar number.
//
//   bars  1-3   drums alone; the band's pickup on the "and" of 4 of bar 3
//         4-7   + finger bass and Rhodes: the vamp Abmaj9 | Gm9 | Abmaj9 | Gm9-walk
//               a snare drag into bar 8
//         8-15  + the guitar hook (a 4-bar call and answer, twice)
//               the hook's last note thrown into an echo (bar 15)
//         16-17 hook out; kit and bass stop on beat 4 of bar 17
//         18    one hit on Abmaj9, the Rhodes rings
// Buses: 1 drums | 2 bass | 3 Rhodes | 4 guitar | 5 hats
setcpm(90 / 4)
const ms = (x) => x * 90 / 240000                        // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })            // a loop written as [bar, step, len, notes, vel]
const hits = (b, slots, vel, note = 'c3') => slots.map((s, i) => [b, s, 1, note, Array.isArray(vel) ? vel[i] : vel])
const SW = 0.08                                          // one 16th swing for every part: off-16ths ~27 ms late

// ---------------------------------------------------------------- harmony: a chord a bar
// two chords a step apart, a bar each (IV-iii feel), the 4th bar a bass walk back to the first:
// Abmaj9 | Gm9 | Abmaj9 | Gm9 (walk G F D Bb A -> Ab). The Rhodes keeps G on top through both chords (the
// held top note of the genre); under it 3-7-9-5 of Abmaj9 slide to 3-7-9-5 of Gm9
const RH = { Ab: 'c3 g3 bb3 eb4 g4', Gm: 'bb2 f3 a3 d4 g4', AbEnd: 'ab2 c3 g3 bb3 eb4 g4' }
// comp: the chord held from 1 (or pushed to the "and" of 4 before it), a softer restrike on the "and" of 3 with the
// kick, a soft ghost on the "a" of 4 when the next chord is not pushed. Gm9 is pushed in bar 1, Abmaj9 is not.
const rhEv = [
  [1, 0, 7, RH.Ab, 0.8], [1, 10, 3, RH.Ab, 0.55], [1, 14, 8, RH.Gm, 0.78],
  [2, 10, 3, RH.Gm, 0.55], [2, 15, 1, RH.Gm, 0.35],
  [3, 0, 7, RH.Ab, 0.8], [3, 10, 3, RH.Ab, 0.55], [3, 14, 8, RH.Gm, 0.78],
  [4, 10, 4, RH.Gm, 0.6]]
const rhLoop = cell(rhEv, 4)
const rhPick = cell([[1, 14, 2, RH.Ab, 0.6]], 1)                 // bar 3: the band's anticipation of bar 4
const rhEnd = cell([[1, 0, 16, RH.AbEnd, 0.8]], 1)

// ---------------------------------------------------------------- bass: finger bass, around the kick
// a dotted bass rhythm (1, the "a" of 1, the "and" of 2 held): root, 5th, octave held,
// a ghost on the "and" of 3, the 3rd on its "a", a half-step approach into each change; bar 4 walks down G F D Bb A into Ab
const AB = [[0, 3, 'ab1', 1], [3, 3, 'eb2', 0.7], [6, 4, 'ab2', 0.85], [10, 1, 'ab1', 0.32], [11, 3, 'c2', 0.72], [14, 2, 'f#1', 0.74]]
const GB = [[0, 3, 'g1', 1], [3, 3, 'd2', 0.7], [6, 4, 'g2', 0.85], [10, 1, 'g1', 0.32], [11, 3, 'bb1', 0.72], [14, 2, 'a1', 0.74]]
const WALK = [[0, 3, 'g2', 0.95], [3, 3, 'f2', 0.75], [6, 4, 'd2', 0.8], [10, 3, 'bb1', 0.75], [13, 3, 'a1', 0.8]]
const at = (b, ev) => ev.map(([s, l, n, v]) => [b, s, l, n, v])
const bassLoop = cell([...at(1, AB), ...at(2, GB), ...at(3, AB), ...at(4, WALK)], 4)
const bassStop = cell([...at(1, AB), ...at(2, GB.filter((e) => e[0] < 12))], 2)   // bars 16-17: the band stops on beat 4
const bassPick = cell([[1, 15, 1, 'g1', 0.7]], 1)                // into Ab from a half step below
const bassEnd = cell([[1, 0, 12, 'ab1', 1]], 1)

// ---------------------------------------------------------------- guitar hook (bars 8-15): a 4-bar call and answer, twice
// archtop, played: a pick, a hammer-on a step up, a goal note slid into from a half step below; the first answer
// falls to the 3rd of Gm9 with a repeated note, the second climbs to the 11th and settles back on the held G.
// [bar, step, len, note, vel, how] how: p pick, h hammer, s slide
const HOOK = [
  [1, 10, 1, 'eb5', 0.62, 'p'], [1, 11, 1, 'f5', 0.6, 'h'], [1, 12, 4, 'g5', 0.82, 's'],
  [2, 2, 1, 'f5', 0.66, 'p'], [2, 3, 2, 'd5', 0.7, 'p'], [2, 6, 1, 'bb4', 0.6, 'p'], [2, 7, 4, 'bb4', 0.74, 'p'],
  [3, 10, 1, 'eb5', 0.64, 'p'], [3, 11, 1, 'f5', 0.62, 'h'], [3, 12, 4, 'g5', 0.84, 's'],
  [4, 2, 1, 'bb5', 0.7, 'p'], [4, 3, 3, 'c6', 0.8, 's'], [4, 6, 2, 'bb5', 0.66, 'p'], [4, 8, 6, 'g5', 0.74, 'p']]
const hookBy = (how) => cell(HOOK.filter((e) => e[5] === how).map(([b, s, l, n, v]) => [b, s, l, n, v]), 4)

// ---------------------------------------------------------------- drums: a 2-bar kit loop
// kick 0 3 10 | 0 7 10 (the "a" of 2 in the second bar); snare on 2 and 4, laid back; ghost snares on the "a"s, never two
// in a row; 8th hats with a 4-level accent and soft 16th ghosts; an open hat on the "and" of 4 closing into bar 1
const kickLoop = cell([...hits(1, [0, 3, 10], [1, 0.62, 0.88]), ...hits(2, [0, 7, 10], [1, 0.7, 0.85])], 2)
const snLoop = cell([...hits(1, [4, 12], [0.95, 1]), ...hits(2, [4, 12], [0.92, 1])], 2)
const ghLoop = cell([...hits(1, [7, 15], [0.26, 0.22]), ...hits(2, [9, 13], [0.24, 0.28])], 2)
const HA = [0.85, 0, 0.5, 0.2, 0.75, 0, 0.55, 0.22, 0.8, 0, 0.5, 0, 0.75, 0, 0.6, 0.2]
const HB = [0.85, 0, 0.5, 0, 0.75, 0.2, 0.55, 0, 0.8, 0, 0.5, 0.24, 0.75, 0, 0, 0]
const hhLoop = cell([...HA.map((v, s) => [1, s, 1, 'c3', v]), ...HB.map((v, s) => [2, s, 1, 'c3', v])].filter((e) => e[4] > 0), 2)
const ohLoop = cell(hits(2, [14], 0.6), 2)
const kickStop = cell(hits(1, [0, 3, 10], [1, 0.62, 0.88]), 1)       // bar 17: kit and bass stop on beat 4
const snStop = cell(hits(1, [4], 0.95), 1)
const ghStop = cell(hits(1, [7], 0.26), 1)
const hhStop = cell(HA.slice(0, 12).map((v, s) => [1, s, 1, 'c3', v]).filter((e) => e[4] > 0), 1)
const dragBar = cell(hits(1, [13, 14, 15], [0.3, 0.42, 0.6]), 1)        // bar 7: a snare drag into the hook
const one = cell(hits(1, [0], 1), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:           1-3        4-7 / 8-15 (12 = 3 loops)    16-17   18
const kickPat = arrange([16, kickLoop], [1, kickStop], [1, one])
const snPat   = arrange([16, snLoop], [1, snStop], [1, silence])
const ghPat   = arrange([16, ghLoop], [1, ghStop], [1, silence])
const hhPat   = arrange([16, hhLoop], [1, hhStop], [1, one])
const ohPat   = arrange([16, ohLoop], [2, silence])
const dragPat = arrange([6, silence], [1, dragBar], [11, silence])
const rhPat   = arrange([2, silence], [1, rhPick], [12, rhLoop], [2, rhLoop], [1, rhEnd])
const bassPat = arrange([2, silence], [1, bassPick], [12, bassLoop], [2, bassStop], [1, bassEnd])
const hookPat = (how) => arrange([7, silence], [8, hookBy(how)], [3, silence])
const throwLane = arrange([14, '0.12'], [1, '[0.12 0.12 0.12 0.12 0.12 0.12 0.12 0.12 0.5 0.12 0.12 0.12 0.12 0.12 0.12 0.12]'], [3, '0.12'])

// ---------------------------------------------------------------- sounds
// drums: the acoustic kit, dry and close; kick a touch ahead of the grid only on the downbeat, snare 18 ms late,
// ghosts darker (velocity to tone); the whole kit on one swing
const drums = stack(
  kickPat.s('kit_kick').veltone(0.4).decay(0.3).hpf(35).lpf(6000).gain(1.1),
  snPat.s('kit_snare').veltone(0.5).decay(0.22).hpf(150).peak(230).peakdb(-4).peakq(1.4).gain(0.9).pan(0.48).late(ms(18)),
  ghPat.s('kit_snare').veltone(0.8).decay(0.1).hpf(200).gain(0.6).pan(0.46).late(ms(10)),
  dragPat.s('kit_snare').veltone(0.8).decay(0.1).hpf(200).gain(0.6).pan(0.46).late(ms(12)),
).swingBy(SW, 8).orbit(1)
const hats = stack(
  hhPat.s('kit_hat').veltone(0.5).decay(0.07).hpf(3800).lpf(13000).gain(0.5).pan(0.5).cut(1),
  ohPat.s('kit_ohat').veltone(0.4).decay(0.3).hpf(3000).gain(0.3).pan(0.5).cut(1),
).swingBy(SW, 8).orbit(5)

// bass: finger bass + a sine sub under it (the sample's fundamental is weak), 6 ms behind the kick
const bass = stack(
  bassPat.s('bass_finger').pattack(0.07).attack(0.003).release(0.06).clip(0.88).lpf(480).veltone(0.4).gain(1.0),
  bassPat.s('sine').attack(0.005).decay(0.3).sustain(0.3).release(0.06).clip(0.88).lpf(180).gain(0.3),
).swingBy(SW, 8).late(ms(6)).orbit(2)

// Rhodes: rolled a few ms, velocity to tone; a quiet copy 4 cents up on the other side; bus auto-pan (the stereo
// tremolo of a suitcase Rhodes)
const keys = (p) => p.s('rhodes').attack(0.004).release(0.4).strum(0.012).strumdir('<up up down up>').veltone(0.5)
  .hpf(140).swingBy(SW, 8).late(ms(9))
const rhodes = stack(
  keys(rhPat).gain(0.16).pan(0.24),
  keys(rhPat).add(note(0.04)).late(ms(6)).gain(0.11).pan(0.8),
).room(0.14).roomtype('plate').roomsize(1).roompre(0.015).roomhp(400).orbit(3)

// guitar: archtop on the pickup, clean; picked notes, hammer-ons without a pick attack, slides from a half step below
const gtrFx = (p) => p.hpf(220).lpf(3800).chorus(0.2).chorusrate(0.4)
  .delay(throwLane).delaytime(0.5).delayfeedback(0.34).delaylp(2600).delayhp(600)
  .room(0.18).roomtype('plate').roomsize(1.2).roompre(0.02).roomhp(500).swingBy(SW, 8).late(ms(5)).orbit(4)
const gtrHook = stack(
  hookPat('p').s('guitar_jazz').veltone(0.4).release(0.14).vib(5).vibmod(0.12).vibdelay(0.3).vibrise(0.3).gain(1.4),
  hookPat('h').s('guitar_hammer').release(0.1).gain(1.0),
  hookPat('s').s('guitar_jazz').bend(ramp(-1, 0, 'exp', 0.07)).release(0.16).vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).gain(1.4),
)
// a second take (double-tracked: 5 cents up, 11 ms late, quieter) on the other side
const guitar = stack(gtrFx(gtrHook).pan(0.7), gtrFx(gtrHook.add(note(0.05))).late(ms(11)).pan(0.22).postgain(0.75))

$: drums
$: hats
$: bass
$: rhodes
$: guitar

// ---------------------------------------------------------------- mix
mix(1, { comp: -22, ratio: 3, compattack: 0.008, comprelease: 0.1, knee: 6, compmix: 0.8, peak: 320, peakdb: -4, peakq: 0.9, peak2: 850, peak2db: -3, peak2q: 1,
  sat: 0.2, sattype: 'tape', satsub: 100, width: 0.8, gain: 1.6 })   // the kit glued and lightly saturated, as in the genre
mix(2, { monobass: 140, peak: 260, peakdb: -3, peakq: 1.2 })
mix(3, { width: 1.5, autopan: 1.2, autopandepth: 0.35, hpf: 160, peak: 300, peakdb: -4, peakq: 0.8, peak2: 900, peak2db: -3, peak2q: 0.9 })
mix(4, { peak: 1100, peakdb: -3.5, peakq: 0.7, peak2: 3000, peak2db: -3, peak2q: 1, gain: 0.85 })
mix(5, { width: 0.45, gain: 1.6, sat: 0.2, sattype: 'tape' })   // hats: the kit's overhead stereo narrowed
master({ monobass: 120, lufs: -14, maxgr: 5 })   // the limiter may shave the kit's peaks a little more (PLR)
