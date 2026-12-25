// Nu-disco: a nu-disco / disco house groove for a fashion brand launch. 118 BPM, F major,
// 24 bars of 2.034 s (button on bar 24 at 46.8 s, ring to 50 s). Notes: nu-disco.md.
// form: 1-4 intro (groove under a closed low-pass that opens) | 5-12 A (hook) | 13-16 B (kick out,
//       strings, hook head sequenced, build) | 17-23 A' (hook + strings, IV-iii-ii-V lift) | 24 button
setcpm(118 / 4)
const NB = 26                                   // 24 bars of music + 2 silent bars, so nothing loops in the render
const SW = 0.08                                 // 54 % 16th swing on hats, guitar, conga, bass ghosts; kick and clap straight
const ms = (x) => x * 118 / 240000              // milliseconds -> cycles
const sec = (b) => (b <= 4 ? 'in' : b <= 12 ? 'A' : b <= 16 ? 'B' : b <= 23 ? 'A2' : b === 24 ? 'end' : 'off')
const groove = (b) => sec(b) === 'in' || sec(b) === 'A' || sec(b) === 'A2'
// a per-bar lane: f(bar, section) returns 16 steps (null = rest) -> "<[...] [...] ...>"
const lane = (f) => '<' + Array.from({ length: NB }, (_, i) => {
  const a = f(i + 1, sec(i + 1)) || []
  return '[' + Array.from({ length: 16 }, (_, k) => (a[k] === null || a[k] === undefined ? '~' : String(a[k]))).join(' ') + ']'
}).join(' ') + '>'
const at = (o) => { const a = Array(16).fill(null); for (const k in o) a[+k] = o[k]; return a }

// ---------- harmony: ii9 - V9sus - Imaj9 - vi9 in F, pushes on about half the changes, approach chords
// (Ab9 into Gm9, B9 into Bbmaj9), a bVI (Dbmaj9) in B, and IV-iii-ii-V into the button
const CH = []
const add = (bar, step, c) => CH.push([(bar - 1) * 16 + step, c])
const loopA = (b, p1, p2, p3, turn) => {
  add(b, 0, 'Gm9'); add(b + 1, -p1, 'C9sus4'); add(b + 2, -p2, 'Fmaj9'); add(b + 3, -p3, 'Dm9')
  if (turn) add(b + 3, turn[0], turn[1])
}
loopA(1, 2, 0, 2)
loopA(5, 2, 0, 2, [6, 'Ab9'])
loopA(9, 1, 2, 0, [12, 'B9'])
add(13, 0, 'Bbmaj9'); add(14, -2, 'Am7'); add(15, 0, 'Dbmaj9'); add(16, -2, 'C9sus4'); add(16, 8, 'C7b9')
loopA(17, 2, 0, 2, [6, 'Ab9'])
add(21, 0, 'Bbmaj9'); add(22, -2, 'Am7'); add(23, 0, 'Gm9'); add(23, 6, 'C9'); add(24, 0, 'Fmaj9')
CH.sort((a, b) => a[0] - b[0])
const END = 23 * 16 + 14                        // the button chord rings to here (bar 24, 16th 14)
const chordIx = (g) => { let k = 0; for (let i = 0; i < CH.length; i++) if (CH[i][0] <= g) k = i; return k }
const names = CH.map((c) => c[1])
// voice-led voicings: pad (4 voices, rootless), guitar (3 voices, higher)
const PADV = lead(names, { voices: 4, rootless: true, range: 'f3:d5', format: 'notes' })
const GTRV = lead(names, { voices: 3, rootless: true, range: 'c4:f5', format: 'notes' })
const ROOT = { Gm9: 'g1', C9sus4: 'c2', Fmaj9: 'f1', Dm9: 'd2', Ab9: 'ab1', B9: 'b1', Bbmaj9: 'bb1', Am7: 'a1',
  Dbmaj9: 'db2', C7b9: 'c2', C9: 'c2' }
const up = (n) => n.replace(/\d/, (d) => String(+d + 1))
const pc = (n) => ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 })[n[0]] + (n[1] === 'b' ? -1 : n[1] === '#' ? 1 : 0)
const midi = (n) => 12 * (+n.slice(-1) + 1) + pc(n)

// ---------- pad: a string-machine bed from saws (two unequal copies, -3 / +8 cents, one quieter, drift, chorus, a filter
// that closes after each chord and breathes over 16 bars). Held chord to chord; a gap on bar 16 beat 4.
const padEv = CH.map(([g, c], i) => {
  const e = i + 1 < CH.length ? CH[i + 1][0] : END
  const stop = g === (15 * 16 + 8) ? 15 * 16 + 12 : e          // C7b9 on bar 16 stops at beat 4 (the gap)
  return [1, g, stop - g, PADV[i], 0.8]
})
const padLevel = lane((b, s) => Array(16).fill(s === 'in' ? 1 : s === 'A' ? 0.62 : s === 'B' ? 1 : s === 'A2' ? 0.75 : 0.9))
const padV = (det, pan, g, dr) => line(padEv, { bars: NB }).add(note(det)).s("sawtooth")
  .attack(0.09).decay(0.9).sustain(0.7).release(0.6)
  .lpf(sine.range(1300, 2100).slow(16).cont()).lpenv(0.9).lpdecay(0.5).hpf(230)
  .drift(5).driftrate(dr).chorus(0.45).chorusrate(0.4).pan(pan).gain(padLevel).postgain(0.27 * g)
  .room(0.6).roomsize(1.2).roomhp(450).roompre(0.02).orbit(3)
// part: pad
$: padV(-0.03, 0.1, 1, 0.21)
// part: pad
$: padV(0.08, 0.9, 0.85, 0.33)

// ---------- strings (sampled section): top two pad voices in B and in A', an octave-up top voice for the last
// lift (bars 21-24, saved for the end)
const strEv = (lo, hi, oct) => CH.map(([g, c], i) => {
  const b = Math.floor(g / 16) + 1
  if (!(b >= 13 && b <= 24) || (g >= 15 * 16 + 12 && g < 16 * 16)) return null
  const e = i + 1 < CH.length ? CH[i + 1][0] : END + 2
  const stop = g === (15 * 16 + 8) ? 15 * 16 + 12 : e
  const ns = PADV[i].split(' ').slice(lo, hi).map((n) => (oct ? up(n) : n)).join(' ')
  return [1, g, stop - g, ns, 0.8]
}).filter((x) => x && (!oct || x[1] >= 20 * 16 - 2))
// part: strings
$: line(strEv(2, 4, false), { bars: NB }).s("strings_ensemble").attack(0.05).release(0.5).hpf(300).lpf(6500)
  .gain(lane((b, s) => Array(16).fill(s === 'B' ? 2.2 : 1.8))).pan(0.4).room(0.7).roomsize(1.6).roomhp(450).roompre(0.025).orbit(7)
// part: strings
$: line(strEv(3, 4, true), { bars: NB }).s("strings_ensemble").attack(0.05).release(0.6).hpf(500).lpf(7000)
  .gain(1.2).pan(0.62).late(ms(8)).room(0.7).roomsize(1.6).roomhp(450).roompre(0.025).orbit(7)

// ---------- bass: disco octaves (root on the beat, octave on the off-beat, a ghost before the next beat),
// pushes tied over the bar line, an approach run into about half the downbeat changes, half time in B
const bassEv = []
const B_ = (b, s, len, n, v) => bassEv.push([b, s, len, n, v])
const nextChange = (g0, g1) => CH.find(([g]) => g > g0 && g < g1)
for (let b = 1; b <= 24; b++) {
  const s = sec(b), g0 = (b - 1) * 16
  const rootAt = (k) => ROOT[names[chordIx(g0 + k)]]
  if (s === 'end') { B_(b, 0, 14, 'f1', 1); break }
  if (s === 'B') {
    if (b < 16) {
      B_(b, 0, 6, rootAt(0), 1); B_(b, 7, 1, up(rootAt(7)), 0.55); B_(b, 8, 5, rootAt(8), 0.85)
      const ch = nextChange(g0 + 8, g0 + 16)
      if (ch) B_(b, 14, 4, ROOT[ch[1]], 0.9); else B_(b, 13, 1, up(rootAt(13)), 0.5)
    } else { B_(b, 2, 1, 'c3', 0.8); B_(b, 4, 2, 'c2', 0.9); B_(b, 6, 1, 'c3', 0.75); B_(b, 8, 2, 'c2', 0.95); B_(b, 10, 1, 'c3', 0.8) }
    continue
  }
  const pushedIn = CH.some(([g]) => g === g0 - 2)             // this bar's chord arrived on the previous 16th 14
  const ch = nextChange(g0, g0 + 16)                           // a change inside this bar
  const pushOut = CH.find(([g]) => g === g0 + 14)
  const nextDown = CH.find(([g]) => g === g0 + 16)
  const turn = ch && ch[0] - g0 !== 14 ? ch[0] - g0 : null      // an approach chord mid-bar (Ab9, B9, C9)
  const T = [[0, 'L', 2, 1], [2, 'H', 1, 0.8], [3, 'G', 1, 0.32], [4, 'L', 2, 0.9], [6, 'H', 1, 0.76], [7, 'G', 1, 0.3],
    [8, 'L', 2, 0.95], [10, 'H', 1, 0.82], [11, 'G', 1, 0.32], [12, 'L', 2, 0.9], [14, 'H', 1, 0.76], [15, 'G', 1, 0.3]]
  for (const [k, kind, len, v] of T) {
    if (k === 0 && pushedIn) continue                          // tied over from the push
    if (pushOut && k >= 14) continue
    if (b === 4 && k >= 12) continue                           // intro drop-out, beat 4
    const r = rootAt(k)
    if (kind === 'L') B_(b, k, len, r, v)
    else if (kind === 'H') B_(b, k, len, up(r), v)
    else B_(b, k, len, (b + k) % 3 === 0 ? r : up(r), v)       // ghost: mostly the octave, sometimes the root
  }
  if (pushOut) B_(b, 14, 4, ROOT[pushOut[1]], 0.95)
  // approach into a downbeat change on every second such bar: a run (two chromatic steps) or the 5th
  if (nextDown && !turn && b % 2 === 0 && b !== 4) {
    const t = midi(ROOT[nextDown[1]]), from = midi(rootAt(12))
    const dir = t > from ? -1 : 1
    const kind = (b / 2) % 2
    const a1 = kind ? t + dir * 2 : t + 7, a2 = t + dir
    bassEv.splice(bassEv.findIndex((e) => e[0] === b && e[1] === 14), 2)
    B_(b, 14, 1, a1, 0.7); B_(b, 15, 1, a2, 0.8)
  }
}
const bassLine = line(bassEv, { bars: NB })
// part: bass
$: bassLine.s("sawtooth").attack(0.003).decay(0.16).sustain(0.55).release(0.05).clip(0.92)
  .lpf(420).lpenv(2.2).lpdecay(0.11).lpq(2).veltone(0.6).gain(0.4).swingBy(SW, 8).orbit(2)
// part: bass
$: bassLine.s("sine").attack(0.003).decay(0.2).sustain(0.8).release(0.05).clip(0.9).lpf(180).gain(0.42).swingBy(SW, 8).orbit(2)

// ---------- guitar: 16th "chicken scratch": muted strokes, chords on the syncopations, strummed down/up,
// short and dry, right of centre. Out in B, back for A'.
const GX = [at({ 2: 0.85, 6: 0.8, 10: 0.85, 14: 0.72 }), at({ 2: 0.85, 6: 0.8, 7: 0.45, 10: 0.85, 13: 0.55, 14: 0.8 })]
const GM = at({ 0: 0.5, 4: 0.42, 8: 0.5, 11: 0.32, 12: 0.45 })
const gtrEv = []
for (let b = 1; b <= 24; b++) {
  const s = sec(b)
  if (s === 'B' || s === 'off') continue
  if (s === 'end') { gtrEv.push([b, 0, 12, GTRV[chordIx((b - 1) * 16)], 0.85]); continue }
  const x = GX[b % 4 === 0 ? 1 : 0]
  for (let k = 0; k < 16; k++) {
    if (b === 4 && k >= 12) continue
    const g = (b - 1) * 16 + k
    if (x[k]) gtrEv.push([b, k, 1, GTRV[chordIx(g)], x[k]])
  }
}
// two takes of the part, panned apart (the second a few ms late, a few cents off, strummed the other way)
const gtr = (pan, late, det, dir, g) => line(gtrEv, { bars: NB }).add(note(det)).s("guitar_jazz").strum(0.006).strumdir(dir)
  .clip(0.85).release(0.04).veltone(0.4).hpf(330).peak(3000).peakdb(3).hshelf(6000).hshelfdb(2).gain(g).pan(pan).late(ms(late))
  .swingBy(SW, 8).room(0.18).roomsize(0.8).roomhp(500).orbit(5)
// part: guitar
$: gtr(0.18, 0, 0, "[down up]*8", 0.9)
// part: guitar
$: gtr(0.84, 11, 0.05, "[up down]*8", 0.8)
// part: chucks
$: velocity(lane((b, s) => (groove(b) && b > 2 ? GM.map((v, k) => (GX[b % 4 === 0 ? 1 : 0][k] || ((b === 4 || b === 12) && k >= 12) ? null : v)) : null)))
  .s("guitar_chuck").n("<0 3 1 4 2 5>*8").veltone(0.3).hpf(400).gain(0.9).pan("[0.2 0.82]*8")
  .swingBy(SW, 8).orbit(5)

// ---------- lead: a filtered saw hook (F-G-A head), stated twice in A with a new ending, head sequenced in B,
// A' climbs to C6 once (bar 22) and resolves Bb5 -> A5 on the button. Throws on the phrase-final notes.
const phrase = (b, end) => [
  [b, 2, 1, 'f5', 0.72], [b, 3, 1, 'g5', 0.8], [b, 4, 3, 'a5', 1], [b, 7, 1, 'g5', 0.68], [b, 8, 2, 'f5', 0.85], [b, 10, 4, 'd5', 0.9],
  [b + 1, 2, 1, 'f5', 0.7], [b + 1, 3, 1, 'g5', 0.76], [b + 1, 4, 2, 'f5', 0.85], [b + 1, 6, 2, 'd5', 0.74], [b + 1, 8, 5, 'c5', 0.9],
  [b + 2, 2, 1, 'f5', 0.72], [b + 2, 3, 1, 'g5', 0.8], [b + 2, 4, 3, 'a5', 1], [b + 2, 7, 1, 'g5', 0.68], [b + 2, 8, 2, 'f5', 0.85], [b + 2, 10, 5, 'e5', 0.9],
  ...(end === 1
    ? [[b + 3, 2, 1, 'f5', 0.7], [b + 3, 3, 1, 'e5', 0.72], [b + 3, 4, 3, 'd5', 0.88]]
    : [[b + 3, 2, 1, 'f5', 0.7], [b + 3, 3, 1, 'e5', 0.72], [b + 3, 4, 2, 'f5', 0.82], [b + 3, 6, 5, 'a5', 0.95]]),
]
const leadEv = [
  ...phrase(5, 1), ...phrase(9, 2),
  [13, 2, 1, 'f5', 0.7], [13, 3, 1, 'g5', 0.76], [13, 4, 6, 'a5', 0.92],
  [14, 2, 1, 'e5', 0.7], [14, 3, 1, 'f5', 0.76], [14, 4, 6, 'g5', 0.9],
  [15, 2, 1, 'eb5', 0.7], [15, 3, 1, 'f5', 0.76], [15, 4, 6, 'ab5', 0.92],
  ...phrase(17, 1),
  [21, 2, 1, 'f5', 0.72], [21, 3, 1, 'g5', 0.8], [21, 4, 3, 'a5', 1], [21, 7, 1, 'bb5', 0.75], [21, 8, 2, 'a5', 0.85], [21, 10, 4, 'f5', 0.9],
  [22, 2, 1, 'e5', 0.72], [22, 3, 1, 'g5', 0.82], [22, 4, 8, 'c6', 1],
  [23, 2, 1, 'bb5', 0.74], [23, 3, 1, 'a5', 0.74], [23, 4, 2, 'g5', 0.85], [23, 6, 2, 'e5', 0.8], [23, 8, 2, 'f5', 0.8], [23, 10, 2, 'g5', 0.85], [23, 12, 4, 'bb5', 0.88],
  [24, 0, 12, 'a5', 0.95],
]
// phrase-final notes get a dotted-8th delay throw; the rest stays nearly dry
const isThrow = (e) => e[2] >= 6 || (e[0] === 8 && e[1] === 4) || (e[0] === 12 && e[1] === 6)
const leadSyn = (p, dly) => stack(
  p.s("sawtooth").lpf(1900).lpenv(1.3).lpdecay(0.22).lpsustain(0.45).lpq(1.5).gain(0.5),
  p.s("pulse").add(note(0.07)).lpf(1600).lpenv(1).lpdecay(0.25).gain(0.24).pan(0.38),
  p.s("triangle").add(note(12)).gain(0.075).pan(0.62),
).attack(0.006).decay(0.3).sustain(0.75).release(0.12).clip(1.02).glide(0.035)
  .vib(5.6).vibmod(0.13).vibdelay(0.22).vibrise(0.2).drift(4).veltone(0.35)
  .delay(dly).delaytime(0.381).delayfeedback(0.32).delaylp(3200).delayhp(500).pingpong(1)
  .room(0.22).roomsize(1).roomhp(500).roompre(0.02).orbit(6)
// part: lead
$: leadSyn(line(leadEv.filter((e) => !isThrow(e)), { bars: NB }), 0.03)
// part: lead
$: leadSyn(line(leadEv.filter(isThrow), { bars: NB }), 0.22)

// ---------- drums: 909. Kick straight four-on-the-floor; two clap layers a few ms apart (the
// first slightly early); closed 16ths with an accent map, open hats on the off-beats choked by the closed;
// conga on the shuffle positions; fills and drop-outs on the phrase boundaries
const kick = lane((b, s) => {
  if (s === 'end') return at({ 0: 1 })
  if (s === 'B') return b === 16 ? at({ 0: 0.9, 4: 0.92, 8: 0.95 }) : null
  if (b === 4 || b === 12) return at({ 0: 1, 4: 0.9, 8: 0.96 })
  if (s === 'off') return null
  return at({ 0: 1, 4: 0.9, 8: 0.97, 12: 0.9 })
})
// part: kick
$: velocity(kick).s("bd").bank("RolandTR909").gain(0.95).orbit(1)
// sidechain: silent copies of the kick dip the bass (about -4.5 dB) and the pad (-2.8)
const duckTrig = (o, d) => velocity(kick).s("bd").bank("RolandTR909").gain(0).duck(o).duckdepth(d).duckonset(0.006).duckattack(0.12).orbit(9)
$: duckTrig(2, 0.15)
$: duckTrig(3, 0.08)

const clap = lane((b, s) => {
  if (s === 'end' || s === 'off') return null
  if (s === 'B') return b >= 15 ? at({ 4: 0.85, 12: 0.9 }) : null
  if (b <= 2) return null
  if (b === 8) return at({ 4: 0.9, 12: 0.95, 15: 0.5 })
  return at({ 4: 0.9, 12: 0.95 })
})
// part: clap
$: velocity(clap).s("cp").bank("RolandTR909").early(ms(4)).gain(0.5).hpf(250).room(0.35).roomsize(0.8).roomhp(500).roompre(0.01).orbit(4)
// part: clap
$: velocity(clap).s("cp").bank("LinnDrum").late(ms(5)).gain(0.22).hpf(1200).pan(0.56).orbit(4)
// part: snare
$: velocity(clap).s("sd").bank("RolandTR909").gain(0.18).hpf(300).orbit(4)
// snare fills: 16th crescendo on bar 4 beat 4, a 1-bar roll building in bar 16 (8ths then 16ths, stops on beat 4),
// beat 4 of bar 20
const fill = lane((b) => b === 4 ? at({ 12: 0.3, 13: 0.42, 14: 0.55, 15: 0.72 })
  : b === 16 ? at({ 0: 0.3, 2: 0.34, 4: 0.4, 6: 0.45, 8: 0.5, 9: 0.55, 10: 0.6, 11: 0.66 })
    : b === 20 ? at({ 12: 0.45, 13: 0.4, 14: 0.6, 15: 0.75 }) : null)
// part: fills
$: velocity(fill).s("sd").bank("RolandTR909").gain(0.42).hpf(220).pan(0.47).orbit(4)
// toms on bar 8 beat 4 (high-mid-low)
const toms = lane((b) => (b === 8 ? at({ 12: 0.8, 13: 0.7, 14: 0.85 }) : null))
// part: toms
$: velocity(toms).s("<ht mt lt>*16").bank("RolandTR909").gain(0.42).pan("[0.62 0.5 0.38]*4").orbit(4)

const HA = [0.5, 0.3, null, 0.38, 0.55, 0.28, null, 0.4, 0.52, 0.3, null, 0.36, 0.56, 0.3, null, 0.44]
const HB = [0.48, 0.32, null, 0.35, 0.56, 0.26, null, 0.42, 0.5, 0.34, null, 0.38, 0.54, 0.28, null, 0.48]
const hats = lane((b, s) => {
  if (s === 'end') return at({ 0: 0.4 })
  if (s === 'off' || (s === 'in' && b <= 2)) return null
  if (s === 'B') return b === 16 ? at({ 0: 0.3, 2: 0.32, 4: 0.36, 6: 0.38, 8: 0.42, 9: 0.3, 10: 0.46, 11: 0.34 }) : null
  const h = b % 2 ? HA : HB
  return (b === 4 || b === 12) ? h.map((v, k) => (k >= 12 ? null : v)) : h
})
// part: hats
$: velocity(hats).s("hh").bank("RolandTR909").cut(1).gain(0.36).hpf(7000).pan("[0.36 0.64]*8").swingBy(SW, 8).orbit(4)
const ohats = lane((b, s) => {
  if (s === 'end' || s === 'off') return null
  if (s === 'B') return b < 16 ? at({ 2: 0.45, 6: 0.38, 10: 0.45, 14: 0.38 }) : null
  const o = at({ 2: 0.78, 6: 0.68, 10: 0.8, 14: 0.66 })
  if (b === 4 || b === 12) o[14] = null
  return o
})
// part: ohats
$: velocity(ohats).s("oh").bank("RolandTR909").cut(1).decay(0.2).gain(0.3).hpf(6000).pan("<0.58 0.42>").swingBy(SW, 8).orbit(4)
// conga (the 80s kit's perc lane) in A and A', two tones by speed, left
const conga = lane((b, s) => (s === 'A' || s === 'A2') && b !== 12 ? (b % 2 ? at({ 3: 0.5, 6: 0.7, 11: 0.45, 13: 0.62 }) : at({ 3: 0.5, 6: 0.7, 9: 0.4, 11: 0.5, 14: 0.66 })) : null)
// part: conga
$: velocity(conga).s("perc").bank("LinnDrum").speed("[1 1 1 0.84 1 1 0.84 1 1 1 1 0.84 1 1 0.84 1]").gain(0.3).hpf(250).pan(0.28).swingBy(SW, 8).orbit(4)

// crashes on the section downbeats; a reversed crash and a reversed pad chord swell into A' (bar 17)
const crash = lane((b) => (b === 5 ? at({ 0: 0.8 }) : b === 9 ? at({ 0: 0.55 }) : b === 17 ? at({ 0: 1 }) : b === 24 ? at({ 0: 0.85 }) : null))
// part: crash
$: velocity(crash).s("cr").bank("RolandTR909").gain(0.28).hpf(4000).pan(0.6).orbit(4)
// part: swell
$: s("cr").bank("RolandTR909").struct(lane((b) => (b === 16 ? at({ 0: 1 }) : null))).gain(0.3).hpf(3000).swell(1.6).swellat(16).room(0.4).roomsize(1.5).orbit(8)
// part: swell
$: note("[d4,f4,a4,bb4]").struct(lane((b) => (b === 16 ? at({ 0: 1 }) : null))).s("sawtooth").lpf(2200).gain(0.12).chorus(0.4)
  .room(0.8).roomsize(2).dry(0.3).swell(1.4).swellat(16).orbit(8)

// ---------- buses: the intro opens a low-pass on the music over 4 bars; pad and guitar are high-passed upward
// through the build (bar 16); bass mono
const intro = arrange([4, saw.rangex(320, 9000).slow(4)], [22, pure(20000)])
const build = arrange([15, pure(20)], [1, saw.rangex(20, 700)], [10, pure(20)])
mix(2, { lpf: intro })
mix(3, { lpf: intro, hpf: build })
mix(5, { lpf: intro, hpf: build })
master({ monobass: 120 })
