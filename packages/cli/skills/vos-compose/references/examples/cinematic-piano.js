// Cinematic piano and strings: an emotional piano and strings build for a brand story. Cinematic, 82 BPM, F major,
// 16 bars of 2.927 s + the final hit on bar 17 (46.8 s), ringing to 50 s. Notes: cinematic-piano.md.
// Form (bars from 1): A 1-4 piano alone (celli from 3) | A' 5-8 strings in, minor iv | B 9-12 motif sequenced up,
//   pulse and drums build, Csus4 -> C | C 13-16 theme in octaves, full, bVI-bVII | hit 17 (F)
setcpm(82 / 4)
const NB = 18
const ms = (x) => x * 82 / 240000              // milliseconds -> cycles
const perBar = (f) => '<' + Array.from({ length: NB }, (_, i) => '[' + f(i + 1) + ']').join(' ') + '>'
const steps = (m) => Array.from({ length: 16 }, (_, i) => (m[i] === undefined ? '~' : m[i])).join(' ')
const lane = (f) => velocity(perBar((b) => steps(f(b) || {})))
const sec = (b, a, a2, bb, c, end) => (b <= 4 ? a : b <= 8 ? a2 : b <= 12 ? bb : b <= 16 ? c : end)

// ---------- harmony: one loop, F(add9) C/E Dm7 + a 4th bar that changes every time (the bass walks F E D):
// A Bb(add9) | A' the minor iv Bbm6 | B Csus4 -> C on beat 4 | C bVI -> bVII (Db, Eb) -> F
const CH = ['', 'F', 'CE', 'Dm', 'Bb', 'F', 'CE', 'Dm', 'Bbm', 'F', 'CE', 'Dm', 'Csus', 'F', 'CE', 'Dm', 'Db', 'Fend']
// piano left hand: 4 notes, low to high (bass, fifth, colour, third)
const LH = { F: 'f2 c3 g3 a3', CE: 'e2 c3 g3 c4', Dm: 'd2 a2 f3 c4', Bb: 'bb1 f2 c3 d3', Bbm: 'bb1 f2 db3 g3', Gm: 'g1 d2 bb2 f3',
  FA: 'a1 f2 c3 a3', Csus: 'c2 g2 f3 g3', C: 'c2 g2 e3 g3', Db: 'db2 ab2 eb3 f3', Eb: 'eb2 bb2 f3 g3', Fend: 'f1 f2 c3 a3' }
// inner strings (violas): F3 held through most changes, one voice moving
const INNER = { F: 'f3 a3 c4', CE: 'e3 g3 c4', Dm: 'f3 a3 c4', Bb: 'f3 bb3 d4', Bbm: 'f3 bb3 db4', Gm: 'f3 bb3 d4', FA: 'f3 a3 c4',
  Csus: 'f3 g3 c4', C: 'e3 g3 c4', Db: 'f3 ab3 db4', Eb: 'g3 bb3 eb4', Fend: 'f3 a3 c4' }
// low strings (celli + basses): root and fifth
const LOW = { F: 'f2 c3', CE: 'e2 c3', Dm: 'd2 a2', Bb: 'bb1 f2', Bbm: 'bb1 f2', Gm: 'g2 d3', FA: 'a2 f3', Csus: 'c2 g2', C: 'c2 g2',
  Db: 'db2 ab2', Eb: 'eb2 bb2', Fend: 'f1 f2 c3' }
const nth = (s, i) => s.split(' ')[i]

// ---------- piano left hand. A: rolling quarters (bass, fifth, colour, third), pedalled; A' and later: 8ths
// (bass, fifth, colour, third, colour, fifth ...), louder on 1 and 3; C: the bass doubled an octave down
const lhEv = []
for (let b = 1; b <= 17; b++) {
  const c = CH[b]
  if (b === 17) { lhEv.push([b, 0, 16, LH.Fend, 0.7]); continue }
  // bars with two chords: 12 = Csus4 then C on beat 4; 16 = Db then Eb on beat 3
  const at = (st) => (b === 12 ? (st >= 12 ? 'C' : 'Csus') : b === 16 ? (st >= 8 ? 'Eb' : 'Db') : c)
  if (b <= 4) {
    ;[[0, 0, 0.5], [4, 1, 0.36], [8, 2, 0.42], [12, 3, 0.38]].forEach(([st, i, v]) => lhEv.push([b, st, 16 - st, nth(LH[at(st)], i), v]))
    continue
  }
  const ord = [0, 1, 2, 3, 2, 1, 3, 2], vel = [0.55, 0.34, 0.42, 0.4, 0.48, 0.33, 0.44, 0.36]
  ord.forEach((i, k) => {
    if ((b === 12 && k === 7) || (b === 8 && k >= 6)) return          // breaths before B and before the climax (edit points)
    lhEv.push([b, k * 2, k === 0 ? 8 : 4, nth(LH[at(k * 2)], i), vel[k] * (b >= 9 ? 1.12 : 1)])
  })
  if (b >= 13) lhEv.push([b, 0, 8, nth(LH[at(0)], 0).replace(/\d$/, (d) => String(+d - 1)), 0.5])   // low octave
}
const lh = line(lhEv, { bars: NB })

// ---------- melody (piano right hand; violins double it in C, octave below on second violins)
// one motif (a three-note pickup landing on a long note), its answer falls; restated with a new ending each
// time, sequenced up in B, an octave up in C, and the bVI-bVII turn climbs to the top note once, at the hit
const MEL = [
  [1, 8, 2, 'f4', 0.5], [1, 10, 2, 'g4', 0.55], [1, 12, 8, 'a4', 0.72],
  [2, 4, 4, 'g4', 0.55], [2, 8, 8, 'e4', 0.6],
  [3, 8, 2, 'd4', 0.5], [3, 10, 2, 'f4', 0.55], [3, 12, 6, 'a4', 0.72], [4, 2, 6, 'c5', 0.7], [4, 8, 8, 'a4', 0.58],
  [5, 8, 2, 'f4', 0.52], [5, 10, 2, 'g4', 0.56], [5, 12, 8, 'a4', 0.74],
  [6, 4, 4, 'g4', 0.56], [6, 8, 4, 'e4', 0.55], [6, 12, 4, 'g4', 0.58],
  [7, 8, 2, 'd4', 0.52], [7, 10, 2, 'f4', 0.56], [7, 12, 6, 'a4', 0.74], [8, 2, 6, 'c5', 0.72], [8, 8, 4, 'db5', 0.74], [8, 12, 4, 'c5', 0.6],
  [9, 8, 2, 'a4', 0.6], [9, 10, 2, 'bb4', 0.62], [9, 12, 8, 'c5', 0.78],
  [10, 4, 4, 'd5', 0.64], [10, 8, 8, 'c5', 0.66],
  [11, 8, 2, 'd5', 0.66], [11, 10, 2, 'e5', 0.68], [11, 12, 8, 'f5', 0.82],
  [12, 4, 4, 'g5', 0.78], [12, 8, 4, 'f5', 0.72], [12, 12, 2, 'e5', 0.7],
  [13, 8, 2, 'f5', 0.72], [13, 10, 2, 'g5', 0.74], [13, 12, 8, 'a5', 0.86],
  [14, 4, 4, 'g5', 0.74], [14, 8, 8, 'e5', 0.76],
  [15, 8, 2, 'd5', 0.72], [15, 10, 2, 'f5', 0.74], [15, 12, 4, 'a5', 0.86],
  [16, 0, 8, 'ab5', 0.86], [16, 8, 8, 'bb5', 0.9],
  [17, 0, 16, 'c6', 0.95],
]
const mel = line(MEL, { bars: NB })

// piano: one instrument, two hands; the left hand a hair behind the melody, chords never all at once
const pianoRoom = (p) => p.drift(1).room(0.18).roomtype('hall').roomsize(2.2).roompre(0.022).roomhp(300).roomlp(8000).orbit(1)
const pianoMel = pianoRoom(mel.s('grand_pedal').clip(1.4).release(1).rcurve(3).veltone(0.5).gain(0.82).pan(0.66))
const pianoLH = pianoRoom(lh.late(ms(12)).s('grand_pedal').strum(0.014).clip(1.5).release(0.85).rcurve(3).veltone(0.55).gain(0.62).pan(0.32))

// ---------- strings (sampled section), tuned 6 cents down to the piano. Every held note swells (gain lane
// inside the note, as a bow and the mod wheel would), the section grows phrase by phrase
const str = (p) => p.add(note(-0.06)).s('strings_ensemble').release(1.1).rcurve(3)
  .room(0.24).roomtype('hall').roomsize(2.4).roompre(0.03).roomhp(350).roomlp(7000).orbit(2)
// held events, one per chord (bars 12 and 16 split at their change)
const chordSeq = (from) => {
  const seq = []
  for (let b = from; b <= 17; b++) {
    if (b === 12) seq.push([b, 0, 12, 'Csus'], [b, 12, 4, 'C'])
    else if (b === 16) seq.push([b, 0, 8, 'Db'], [b, 8, 8, 'Eb'])
    else seq.push([b, 0, 16, CH[b]])
  }
  return seq
}
const heldEv = (map, from, v) => line(chordSeq(from).map(([b, st, l, c]) => [b, st, l, map[c], v]), { bars: NB })
// one line per voice; a voice that keeps its note is not re-bowed (tied, up to 2 bars: the samples last ~6.5 s)
const heldVoices = (map, from) => {
  const seq = chordSeq(from), nv = Math.max(...Object.values(map).map((x) => x.split(' ').length))
  return stack(...Array.from({ length: nv }, (_, i) => {
    const ev = []
    for (const [b, st, l, c] of seq) {
      const n = nth(map[c], i)
      if (n === undefined) continue
      const prev = ev[ev.length - 1]
      if (prev && prev[3] === n && (prev[0] - 1) * 16 + prev[1] + prev[2] === (b - 1) * 16 + st && prev[2] + l <= 32) prev[2] += l
      else ev.push([b, st, l, n, 1])
    }
    return line(ev, { bars: NB })
  }))
}
// celli and basses from bar 3, pianissimo, then growing
const low = str(heldVoices(LOW, 3)).clip(1.06).hpf(45).lpf(3500)
  .velocity(perBar((b) => (b === 17 ? '0.9' : sec(b, 0.3, 0.42, 0.6, 0.64, 0.7) + ''))).gain(ramp(1.7, 2, 's')).pan(0.7)
// violas: inner voices from A'
const inner = str(heldVoices(INNER, 5)).clip(1.06).hpf(150).lpf(4000)
  .velocity(perBar((b) => String(sec(b, 0, 0.34, 0.52, 0.56, 0.62)))).gain(ramp(1.7, 2, 's')).pan(0.6)
// violins: the theme in octaves in C (first violins on the piano's line, seconds an octave below), legato
const vln = str(line(MEL.filter((e) => e[0] >= 13).map(([b, st, l, n, v]) => [b, st, l + 1, n, v]), { bars: NB })).attack(0.08)
  .hpf(250).lpf(6500)
const violins = stack(vln.gain(2.4).pan(0.25), vln.add(note(-12)).gain(1.8).pan(0.4))
// high violins held back for the end: a sustained F5-C6 octave that swells through bar 16 into the hit
const high = str(line([[16, 0, 16, 'f5 c6', 1], [17, 0, 16, 'f5 c6', 1]], { bars: NB })).hpf(500).lpf(7000)
  .gain(ramp(0.3, 1.2, 's')).pan(0.32)

// ---------- percussion. A: none. A': one soft drum on the strings' entry. B: concert drums on 1 and 3,
// then 3+3+2, a timpani roll into C. C: big drums 3+3+2, stick accents, a snare roll into the hit.
const drumMap = (b) => {
  if (b === 5) return { 0: 0.35 }
  if (b === 9 || b === 10) return { 0: 0.5, 8: 0.36 }
  if (b === 11) return { 0: 0.58, 6: 0.4, 8: 0.5, 14: 0.42 }
  if (b === 12) return { 0: 0.62, 6: 0.45, 8: 0.55, 10: 0.5, 12: 0.6 }
  if (b >= 13 && b <= 16) return b === 16 ? { 0: 0.95, 6: 0.7, 8: 0.85 } : { 0: 0.95, 6: 0.72, 12: 0.8 }
  if (b === 17) return { 0: 1 }
  return null
}
const drums = lane(drumMap).late(ms(5)).s('taiko_ens').n(perBar((b) => (b >= 13 ? '<0 1 2>' : '<3 4 5>'))).hpf(40)
  .gain(perBar((b) => (b <= 12 ? '1.3' : '1.25'))).pan(0.5).room(0.16).roomtype('hall').roomsize(1.8).roompre(0.02).roomhp(400).orbit(4)
// stick accents on the off 8ths in C (rim hits of the ensemble), quiet and to the side
const sticks = lane((b) => (b >= 13 && b <= 15 ? { 3: 0.45, 10: 0.5, 14: 0.4 } : null)).s('taiko_ens').n('<6 7>')
  .hpf(300).gain(0.5).pan(0.68).room(0.12).roomtype('hall').roomsize(1.8).orbit(4)
// timpani roll (alternating takes) crescendo across the last two beats of bar 12 and of bar 16
const rollMap = (b) => (b === 12 || b === 16 ? Object.fromEntries([8, 9, 10, 11, 12, 13].map((st, k) => [st, (0.35 + k * 0.12).toFixed(2)])) : null)
const timp = lane(rollMap).s('timpani').n('[4 8]*8').gain(1.4).pan(0.4).room(0.16).roomtype('hall').roomsize(1.8).orbit(4)
// orchestral snare roll in bar 16 (beats 3-4), crescendo, ends a 16th before the hit
const snareRoll = lane((b) => (b === 16 ? Object.fromEntries([8, 9, 10, 11, 12, 13, 14].map((st, k) => [st, (0.25 + k * 0.11).toFixed(2)])) : null))
  .s('kit_snare').hpf(200).gain(0.4).pan(0.55).room(0.14).roomtype('hall').roomsize(1.8).orbit(4)
// low boom under the drums at the climax downbeat and the hit
const boom = lane((b) => (b === 13 || b === 17 ? { 0: 1 } : null)).s('sine').note('f1').penv(12).pdecay(0.12)
  .attack(0.003).decay(1.6).sustain(0).gain(0.55).orbit(4)
const crash = lane((b) => (b === 13 || b === 17 ? { 0: 0.75 } : null)).s('kit_crash').late(ms(9)).hpf(300).gain(0.32).pan(0.62)
  .room(0.15).roomtype('hall').roomsize(2).orbit(5)
// reversed crash ending on the climax downbeat
const revCrash = lane((b) => (b === 12 ? { 0: 0.7 } : null)).s('kit_crash').swell(2.4).swellat(12).hpf(600).gain(0.3).pan(0.4).orbit(5)

// heartbeat kick (tuned sine to F with a pitch drop, plus a soft knock) from A': 1; B: 1 and 3; C: 3+3+2
const kickMap = (b) => (b >= 5 && b <= 8 ? { 0: 0.6, ...(b === 8 ? { 14: 0.4 } : {}) } : b >= 9 && b <= 11 ? { 0: 0.8, 8: 0.62, 14: 0.42 } : b === 12 ? { 0: 0.82, 8: 0.66, 12: 0.7 }
  : b >= 13 && b <= 16 ? { 0: 0.92, 6: 0.55, 8: 0.78, ...(b === 16 ? {} : { 14: 0.5 }) } : null)
const kickL = lane(kickMap)
const kick = stack(
  kickL.s('sine').note('f1').penv(24).pdecay(0.045).attack(0.002).decay(0.42).sustain(0).gain(0.9),
  kickL.s('bd').bank('vosclean').hpf(350).gain(0.18),
).orbit(6)
// ticking hats: 8ths in B, 16ths in C, accented in 3s against the bar (acoustic hat, soft, to the right)
const TICK8 = { 0: 0.5, 2: 0.3, 4: 0.42, 6: 0.32, 8: 0.48, 10: 0.3, 12: 0.42, 14: 0.34 }
const TICK16 = { 0: 0.5, 1: 0.2, 2: 0.3, 3: 0.42, 4: 0.22, 5: 0.3, 6: 0.45, 7: 0.22, 8: 0.48, 9: 0.2, 10: 0.32, 11: 0.42, 12: 0.24, 13: 0.3, 14: 0.45, 15: 0.26 }
const TICK4 = { 0: 0.4, 4: 0.3, 8: 0.38, 12: 0.3, 14: 0.22 }
const ticks = lane((b) => (b >= 6 && b <= 8 ? TICK4 : b >= 9 && b <= 12 ? TICK8 : b >= 13 && b <= 16 ? TICK16 : null)).s('kit_hat').hpf(5500).lpf(13000)
  .gain(perBar((b) => (b <= 8 ? '0.3' : b <= 12 ? '0.42' : '0.45'))).pan(0.68).late(ms(4)).room(0.08).roomtype('hall').roomsize(1.5).orbit(4)
// half-time snare on beat 3 in C (the roll takes bar 16)
const snare = lane((b) => (b >= 13 && b <= 15 ? { 8: 0.8 } : null)).s('kit_snare').hpf(160).gain(0.42).pan(0.48).late(ms(6))
  .room(0.16).roomtype('hall').roomsize(1.8).roompre(0.015).roomhp(400).orbit(4)
// sub: the roots under the strings in B and C, swelling with them
const SUB = { F: 'f1', CE: 'e1', Dm: 'd1', Csus: 'c2', C: 'c2', Db: 'db2', Eb: 'eb2', Fend: 'f1' }
const subRoot = (b, st) => SUB[b === 12 ? (st >= 12 ? 'C' : 'Csus') : b === 16 ? (st >= 8 ? 'Eb' : 'Db') : CH[b]]
const subEv = []
for (let b = 9; b <= 17; b++) for (const st of Object.keys(kickMap(b) || (b === 17 ? { 0: 1 } : {}))) subEv.push([b, +st, 8, subRoot(b, +st), (kickMap(b) || { 0: 1 })[st]])
const sub = line(subEv, { bars: NB }).s('sine').attack(0.01).decay(0.9).sustain(0.2).release(0.4).gain(0.42).orbit(6)

// ---------- section levels
mix(1, { gain: perBar((b) => String(sec(b, 0.9, 0.95, 1, 1.05, 1.05))), peak: 380, peakdb: -3, peakq: 0.9 })
mix(2, { peak: 330, peakdb: -2.5, peakq: 0.9, width: 1.25 })

$: pianoMel
$: pianoLH
$: low
$: inner
$: violins
$: high
$: drums
$: sticks
$: timp
$: snareRoll
$: boom
$: kick
$: ticks
$: snare
$: sub
$: crash
$: revCrash
