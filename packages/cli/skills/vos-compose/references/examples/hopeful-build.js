// Hopeful build: a hopeful cinematic build for a non-profit story. Piano, strings, light percussion.
// 86 BPM, Eb major, 16 bars of 2.791 s + an ending bar (44.65 s) that rings to 50 s.
// A block map with two moves and a bass that steps out between them; chords of 1, 1 and 2 bars in a 4-bar loop;
// the piano alone at the end. Notes: hopeful-build.md. Drum cells are written at 'c3' (an octave up and half as
// long: a note on an unpitched sample transposes from C2), as the listener heard them. Every part is a 1-, 2- or 4-bar
// cell placed by arrange() blocks; nothing inside a part looks at the bar number.
//
//   bars  1-4   piano alone: the figure and its hook
//         5-8   the big move: drums, bass and celli arrive
//         9-12  the bass steps out; violins take the hook over the piano
//        13-16  the second move: a new groove, the bass back, the hook
//               in two octaves; the loop turns to vi instead of I
//        17     the piano alone resolves the hook on I
// Harmony: IV V I I (Ab | Bb | Eb Eb); bars 13-16 Ab | Bb | Cm | Cm-Bb, then Eb.
// Ear candy, one device each: a reversed piano chord into 5 | one beat of no drums and bass before 9 |
// a cymbal swell and crash into 13 | the landing: one soft kick and a low Eb under the hook's last bar, piano on top.
setcpm(86 / 4)
const ms = (x) => x * 86 / 240000                          // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })               // a loop written as [bar, step, len, notes, vel]
const hits = (bar, slots, vel, note = 'c3') => slots.map((s, i) => [bar, s, 1, note, Array.isArray(vel) ? vel[i] : vel])

// ---------------------------------------------------------------- harmony
const LOOP = ['Ab', 'Bb', 'Eb', 'Eb']                       // bars 1-12
const TURN = ['Ab', 'Bb', 'Cm', 'Cm']                       // bars 13-16 (bar 16 moves to Bb on beat 3)
// piano right hand: three soft chord tones under the hook; left hand: root + fifth, the octave on 10
const INNER = { Ab: ['eb4', 'ab4', 'bb4'], Bb: ['d4', 'f4', 'bb4'], Eb: ['eb4', 'g4', 'bb4'], Cm: ['eb4', 'g4', 'c5'] }
const LH = { Ab: ['ab2 eb3', 'ab3'], Bb: ['bb2 f3', 'bb3'], Eb: ['eb2 bb2', 'eb3'], Cm: ['c3 g3', 'c4'] }
// the hook: three accents grouped 3+3+2 (16ths 0, 6, 12) on top of the 8th-note figure; bar 4 answers without it
const HOOK = [['c5', 'eb5', 'f5'], ['f5', 'bb5', 'g5'], ['g5', 'f5', 'eb5'], null]

// ---------------------------------------------------------------- piano: a rhythm part with the hook on top
const figBar = (b, c, h) => {
  const [a, m, t] = INNER[c]
  if (!h) return [[b, 0, 4, 'eb5', 0.48], [b, 2, 2, 'bb4', 0.3], [b, 4, 2, 'g4', 0.34], [b, 6, 2, 'eb4', 0.28],
    [b, 8, 2, 'bb4', 0.34], [b, 10, 2, 'g4', 0.3], [b, 12, 2, 'eb5', 0.4], [b, 14, 2, 'bb4', 0.46]]
  return [[b, 0, 4, h[0], 0.66], [b, 2, 2, a, 0.32], [b, 4, 1, m, 0.38], [b, 5, 1, a, 0.27], [b, 6, 4, h[1], 0.6],
    [b, 8, 2, t, 0.36], [b, 10, 1, m, 0.32], [b, 11, 1, a, 0.3], [b, 12, 4, h[2], 0.62], [b, 14, 2, t, 0.34]]
}
const lhBar = (b, c, oct = true) => [[b, 0, 14, LH[c][0], 0.56], ...(oct ? [[b, 10, 6, LH[c][1], 0.3]] : [])]
const rhLoop = cell(LOOP.flatMap((c, i) => figBar(i + 1, c, HOOK[i])), 4)
const lhLoop = cell(LOOP.flatMap((c, i) => lhBar(i + 1, c, i < 3)), 4)
// the turn: bars 1-3 as the loop over Ab Bb Cm; bar 4 holds Cm, moves to Bb on beat 3, the top Eb5 -> D5
const turnBar4 = [[4, 0, 4, 'eb5', 0.56], [4, 2, 2, 'g4', 0.3], [4, 4, 2, 'c5', 0.34], [4, 6, 2, 'g4', 0.3],
  [4, 8, 4, 'd5', 0.54], [4, 10, 2, 'f4', 0.3], [4, 12, 2, 'bb4', 0.4], [4, 14, 2, 'f4', 0.32]]
const rhTurn = cell([...TURN.slice(0, 3).flatMap((c, i) => figBar(i + 1, c, HOOK[i])), ...turnBar4], 4)
const lhTurn = cell([...TURN.slice(0, 3).flatMap((c, i) => lhBar(i + 1, c)), [4, 0, 8, LH.Cm[0], 0.56], [4, 8, 8, LH.Bb[0], 0.5]], 4)
// the ending: the hook's last bar (G5 F5 Eb5) over Eb, alone
const rhEnd = cell([[1, 0, 1, 'eb4 g4 bb4', 0.4], [1, 0, 6, 'g5', 0.6], [1, 6, 6, 'f5', 0.5], [1, 12, 8, 'eb5', 0.56]], 1)
const lhEnd = cell([[1, 0, 16, 'eb2 bb2', 0.55]], 1)
// a reversed Ab chord into bar 5 (rendered, reversed, ending on the downbeat)
const swellCell = cell([[1, 0, 8, 'ab3 c4 eb4 g4', 0.7]], 1)

// ---------------------------------------------------------------- strings
// celli: two voices, a fifth opening to a third on I
const CELLI = { Ab: 'ab2 eb3', Bb: 'bb2 f3', Eb: 'eb3 g3', Cm: 'c3 g3' }
const celliLoop = cell([[1, 0, 16, CELLI.Ab, 0.6], [2, 0, 16, CELLI.Bb, 0.6], [3, 0, 32, CELLI.Eb, 0.6]], 4)
const celliTurn = cell([[1, 0, 16, CELLI.Ab, 0.66], [2, 0, 16, CELLI.Bb, 0.66], [3, 0, 24, CELLI.Cm, 0.66], [4, 8, 8, CELLI.Bb, 0.62]], 4)
const celliEnd = cell([[1, 0, 12, 'eb3 bb3', 0.5]], 1)
// violins: the hook, legato (repeated notes tied); the turn ends on a suspension Eb5 -> D5 over Bb
const HOOKLINE = [[1, 0, 6, 'c5', 0.6], [1, 6, 6, 'eb5', 0.62], [1, 12, 10, 'f5', 0.66], [2, 6, 6, 'bb5', 0.72],
  [2, 12, 10, 'g5', 0.66], [3, 6, 6, 'f5', 0.6]]
const vlnLoop = cell([...HOOKLINE, [3, 12, 12, 'eb5', 0.62]], 4)          // a two-beat breath before the hook again
const vlnTurn = cell([...HOOKLINE, [3, 12, 12, 'eb5', 0.64], [4, 8, 8, 'd5', 0.6]], 4)

// ---------------------------------------------------------------- bass (the root on 1 and the
// 8th after, again on the "a" of 3; bar 4 walks down into the loop)
const BR = { Ab: 'ab1', Bb: 'bb1', Eb: 'eb2', Cm: 'c2' }
const bassBar = (b, c) => [[b, 0, 2, BR[c], 0.78], [b, 2, 8, BR[c], 0.6], [b, 11, 5, BR[c], 0.55]]
const bassBar2 = (b, c) => [[b, 0, 2, BR[c], 0.78], [b, 2, 5, BR[c], 0.6], [b, 7, 3, BR[c], 0.5], [b, 11, 5, BR[c], 0.55]]
const bassLoop = cell([...bassBar(1, 'Ab'), ...bassBar2(2, 'Bb'), ...bassBar(3, 'Eb'),
  [4, 0, 2, 'eb2', 0.78], [4, 2, 8, 'eb2', 0.6], [4, 12, 2, 'c2', 0.5], [4, 14, 2, 'bb1', 0.55]], 4)
const bassTurn = cell([...bassBar(1, 'Ab'), ...bassBar2(2, 'Bb'), ...bassBar(3, 'Cm'),
  [4, 0, 2, 'c2', 0.78], [4, 2, 6, 'c2', 0.6], [4, 8, 6, 'bb1', 0.66], [4, 14, 2, 'bb1', 0.5]], 4)
const bassEnd = cell([[1, 0, 8, 'eb1', 0.45]], 1)

// ---------------------------------------------------------------- light percussion
// groove A (bars 5-12): kick 0 3 8 (| 0 3 8 11), floor tom on 14 (| 10 14), hats 8ths + 9
const kickBars = [hits(1, [0, 3, 8], [0.7, 0.4, 0.62]), hits(2, [0, 3, 8, 11], [0.7, 0.4, 0.6, 0.35])]
const tomBars = [hits(1, [14], [0.5]), hits(2, [10, 14], [0.35, 0.55])]
const HAT_A = { 0: 0.5, 2: 0.3, 4: 0.44, 6: 0.3, 8: 0.5, 9: 0.2, 10: 0.34, 12: 0.44, 14: 0.3 }
const hatBars = [1, 2].map((b) => Object.entries(HAT_A).map(([s, v]) => [b, +s, 1, 'c3', v]))
const kickA = cell(kickBars.flat(), 2), tomA = cell(tomBars.flat(), 2), hatA = cell(hatBars.flat(), 2)
// bar 8: the same 2-bar cell with the last beat of its second bar empty (one beat without drums and bass)
const cut = (ev) => ev.filter(([, s]) => s < 12)
const kickAcut = cell([...kickBars[0], ...cut(kickBars[1])], 2)
const tomAcut = cell([...tomBars[0], ...cut(tomBars[1])], 2)
const hatAcut = cell([...hatBars[0], ...cut(hatBars[1])], 2)
// groove B (bars 13-16): kick 0 3 7 14 | 0 3 7 11 and a snare on 4 and 12 under the same hats and toms
const kickB = cell([...hits(1, [0, 3, 7, 14], [0.75, 0.45, 0.55, 0.5]), ...hits(2, [0, 3, 7, 11], [0.72, 0.45, 0.55, 0.42])], 2)
const snareB = cell([...hits(1, [4, 12], [0.5, 0.55]), ...hits(2, [4, 12], [0.5, 0.58])], 2)
const crashCell = cell(hits(1, [0], [0.6]), 1)
// the landing on bar 17: one soft kick under the last chord, with the bass's low Eb
const landCell = cell(hits(1, [0], [0.42]), 1)
// a real suspended-cymbal crescendo (riser:0, 3.8 s, peak at 3.55 s) started so its peak lands on bar 13
const swishCell = cell([[1, 11.4, 1, 'c3', 1]], 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:                 1-4    5-8     9-12    13-16   17   (18-19 silent: arrange would restart at bar 1)
const SW = (p) => p.swingBy(0.1, 8)                         // one light 16th swing (~17 ms) on every grooving part
// a ride on the drums and bass: bars 5-8 softer, 9-12 a little up, 13-16 full (velocity: soft hits also darker)
const ride = (p) => p.mul(velocity(arrange([4, '1'], [4, '0.76'], [4, '0.86'], [4, '1'], [3, '1'])))
const rhPat = SW(arrange([12, rhLoop], [4, rhTurn], [1, rhEnd], [2, silence]))
const lhPat = SW(arrange([12, lhLoop], [4, lhTurn], [1, lhEnd], [2, silence]))
const swellPat = arrange([4, silence], [1, swellCell], [12, silence], [2, silence])
const celliPat = arrange([4, silence], [8, celliLoop], [4, celliTurn], [1, celliEnd], [2, silence])
const vlnPat = arrange([8, silence], [4, vlnLoop], [4, vlnTurn], [1, silence], [2, silence])
const vlaPat = arrange([12, silence], [4, vlnTurn], [1, silence], [2, silence])
const lift = (p) => p.mul(velocity(arrange([12, '1'], [4, '1.18'], [3, '1'])))   // the strings lean into the second move
const bassPat = ride(SW(arrange([4, silence], [3, bassLoop], [1, cell(cut(bassBar(1, 'Eb')), 1)], [4, silence], [4, bassTurn], [1, bassEnd], [2, silence])))
const kickPat = ride(SW(arrange([4, silence], [2, kickA], [2, kickAcut], [4, kickA], [4, kickB], [1, landCell], [2, silence])))
const tomPat = ride(SW(arrange([4, silence], [2, tomA], [2, tomAcut], [8, tomA], [1, silence], [2, silence])))
const hatPat = ride(SW(arrange([4, silence], [2, hatA], [2, hatAcut], [8, hatA], [1, silence], [2, silence])))
const snarePat = SW(arrange([12, silence], [4, snareB], [1, silence], [2, silence]))
const crashPat = arrange([12, silence], [1, crashCell], [4, silence], [2, silence])
const risePat = arrange([10, silence], [1, swishCell], [6, silence], [2, silence])

// ---------------------------------------------------------------- sounds
// the piano grows over the intro (velocity 0.85 -> 1) and opens (low-pass on its bus, see mix)
const growV = (p) => p.mul(velocity(arrange([1, '0.8'], [1, '0.86'], [1, '0.92'], [1, '0.97'], [13, '1'])))
const pianoRoom = (p) => p.room(0.16).roomtype('hall').roomsize(2.2).roompre(0.02).roomhp(320).roomlp(8000).orbit(1)
const human = (p) => p.mul(velocity(perlin.range(0.93, 1.05).fast(3)))   // a player's small, slow dynamics
const pianoRH = pianoRoom(human(growV(rhPat)).s('grand_pedal').clip(1.5).release(0.8).veltone(0.5).gain(0.72).pan(0.58))
const pianoLH = pianoRoom(human(growV(lhPat)).late(ms(8)).s('grand_pedal').clip(1.4).release(0.9).veltone(0.55).gain(0.78).pan(0.4))
const revPiano = swellPat.s('grand_pedal').strum(0.02).room(0.6).roomtype('hall').roomsize(3).roomhp(300)
  .swell(1.6).swellat(4).gain(0.25).pan(0.5).orbit(5)

const str = (p) => p.add(note(-0.05)).s('strings_ensemble').attack(0.25).release(1.0).rcurve(3)
  .room(0.22).roomtype('hall').roomsize(2.4).roompre(0.028).roomhp(380).roomlp(7000).orbit(2)
const celli = str(lift(celliPat)).hpf(60).lpf(2800).gain(2.3).pan(0.64)
const violins = str(lift(vlnPat)).attack(0.16).hpf(300).lpf(7000).gain(5.2).pan(0.36)
const violas = str(lift(vlaPat).add(note(-12))).attack(0.18).hpf(200).lpf(5000).gain(4.5).pan(0.56)

const bass = stack(
  bassPat.s('sine').attack(0.01).decay(0.35).sustain(0.45).release(0.18).gain(1.1),
  bassPat.s('triangle').ftype('ladder').lpf(300).attack(0.01).decay(0.25).sustain(0.35).release(0.15).gain(0.58),
).late(ms(3)).orbit(6)

const kick = kickPat.s('kit_kick').lpf(3200).gain(1.3).orbit(4)
const tom = tomPat.s('kit_tom').n('<8 9>').lpf(5000).gain(0.85).pan(0.42)
  .room(0.12).roomtype('hall').roomsize(1.6).roomhp(400).orbit(4)
const hats = hatPat.s('kit_hat').late(ms(4)).hpf(6000).gain(1.1).pan(0.66).orbit(4)
const snare = snarePat.s('kit_snare').late(ms(6)).hpf(150).lpf(9000).gain(0.95).pan(0.48)
  .room(0.14).roomtype('hall').roomsize(1.6).roompre(0.015).roomhp(400).orbit(4)
const crash = crashPat.s('kit_crash').hpf(400).gain(0.95).pan(0.6).orbit(4)
const rise = risePat.s('riser').n(0).hpf(500).gain(0.45).pan(0.45).orbit(5)

$: pianoRH
$: pianoLH
$: revPiano
$: celli
$: violins
$: violas
$: bass
$: kick
$: tom
$: hats
$: snare
$: crash
$: rise

// ---------------------------------------------------------------- mix
// the piano opens over the intro and again on each move (continuous movement); strings brighten at 13
mix(1, { peak: 380, peakdb: -4, peakq: 0.9, lpf: arrange([4, saw.rangex(3000, 6000).slow(4)], [8, '9000'], [5, '14000']) })
mix(2, { peak: 330, peakdb: -3, peakq: 0.9, peak2: 3000, peak2db: -3, peak2q: 1, width: 1.15, lpf: arrange([12, '5000'], [5, '9000']) })
mix(4, { comp: -20, ratio: 2.5, compattack: 0.01, comprelease: 0.15, knee: 6, compmix: 0.5 })
