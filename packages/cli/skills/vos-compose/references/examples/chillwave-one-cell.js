// Chillwave, every part on one cell (flagged; see chillwave.md): a chillwave / dream-pop instrumental for a sunset lifestyle reel. 92 BPM, D major,
// 17 bars of 2.609 s (button on bar 17 at 41.7 s, ring to 45 s). Notes: chillwave.md.
// form: 1-2 intro (pad + chorused guitar arpeggio; bass and hats join in bar 2) | 3-10 A (beat, lead
//       2+2-bar phrases, the answer changes its ending) | 11-12 B (kick out, bIII colour, tom fill) |
//       13-16 A' (lead higher, glock doubling) | 17 button
setcpm(92 / 4)
const NB = 19                                    // 17 bars of music + 2 silent bars: nothing loops in the render
const SW = 0.12                                  // 56 % 16th swing on hats, guitar ghosts, bass ghosts
const ms = (x) => x * 92 / 240000
const sec = (b) => (b <= 2 ? 'in' : b <= 10 ? 'A' : b <= 12 ? 'B' : b <= 16 ? 'A2' : b === 17 ? 'end' : 'off')
const lane = (f) => '<' + Array.from({ length: NB }, (_, i) => {
  const a = f(i + 1, sec(i + 1)) || []
  return '[' + Array.from({ length: 16 }, (_, k) => (a[k] === null || a[k] === undefined ? '~' : String(a[k]))).join(' ') + ']'
}).join(' ') + '>'
const at = (o) => { const a = Array(16).fill(null); for (const k in o) a[+k] = o[k]; return a }

// ---------- harmony: Imaj9 - bVIImaj9 - vi9 - IV -> iv6 (the minor iv is the nostalgic turn), one chord a bar;
// B borrows a bIII (Fmaj9) before A7sus4; a few changes pushed an 8th
const CH = []
const add = (bar, step, c) => CH.push([(bar - 1) * 16 + step, c])
const loop = (b, pBm, pGm, last) => {
  add(b, 0, 'Dmaj9'); add(b + 1, 0, 'Cmaj9'); add(b + 2, -pBm, 'Bm9'); add(b + 3, 0, 'Gmaj9'); add(b + 3, 8 - pGm, last || 'Gm6')
}
add(1, 0, 'Bm9'); add(2, 0, 'Gmaj9'); add(2, 8, 'Gm6')        // intro: the second half of the loop, into D at bar 3
loop(3, 0, 0)
loop(7, 2, 2)
add(11, 0, 'Gmaj9'); add(12, 0, 'Fmaj9'); add(12, 8, 'A7sus4')
loop(13, 2, 2)
add(17, 0, 'Dmaj9')
CH.sort((a, b) => a[0] - b[0])
const END = 16 * 16 + 14
const chordIx = (g) => { let k = 0; for (let i = 0; i < CH.length; i++) if (CH[i][0] <= g) k = i; return k }
const names = CH.map((c) => c[1])
const PADV = lead(names, { voices: 4, rootless: true, range: 'g3:d5', format: 'notes' })
const GTRV = lead(names, { voices: 4, range: 'g3:d5', format: 'notes' })
const ROOT = { Dmaj9: 'd2', Cmaj9: 'c2', Bm9: 'b1', Gmaj9: 'g1', Gm6: 'g1', Fmaj9: 'f1', A7sus4: 'a1' }
const up = (n) => n.replace(/\d/, (d) => String(+d + 1))
const pc = (n) => ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 })[n[0]] + (n[1] === 'b' ? -1 : n[1] === '#' ? 1 : 0)
const midi = (n) => 12 * (+n.slice(-1) + 1) + pc(n)

// ---------- pad (a designed patch): a Juno-60 patch, one DCO per voice. Layer 1: the DCO saw with a little square sub
// (one octave down, through a lower HPF: it replaces the old triangle "body" layer); layer 2: the DCO pulse, its width swept slowly
// (PWM, 0.37 Hz). Both go through the same IR3109-style OTA 24 dB low-pass (cutoff, filter swell and section
// changes as before; small resonance; key-tracked, so the top voice is as bright as the bottom one) and one
// ADSR, then the Juno BBD chorus I per voice. The DCO is stable: no added drift beyond the engine's default
// analog tolerance. Louder and more open in B; ducked a little by the kick
const padEv = CH.map(([g, c], i) => [1, g, (i + 1 < CH.length ? CH[i + 1][0] : END) - g, PADV[i], 0.8])
const padLevel = lane((b, s) => Array(16).fill(s === 'in' ? 1.5 : s === 'A' ? 0.75 : s === 'B' ? 1 : s === 'A2' ? 0.8 : 0.85))
const padCut = lane((b, s) => Array(16).fill(s === 'B' ? 2200 : s === 'in' ? 1500 : 1300))
const junoPad = (p, pan, g) => p.attack(0.25).decay(1.2).sustain(0.75).release(1.0)
  .ftype('ota').lpf(padCut).res(0.2).lpenv(0.7).lpattack(0.5).lpdecay(1.2).lpsustain(0.4).lpkey(0.5).hpf(120)
  .chorus(1).chorustype('juno1').pan(pan).gain(padLevel).postgain(g)
  .room(0.34).roomsize(2.2).roomhp(400).roompre(0.025).orbit(3)
const padLine = line(padEv, { bars: NB })
// part: pad
$: junoPad(padLine.s("sawtooth").subosc(0.9), 0.25, 0.21)
// part: pad
$: junoPad(padLine.s("pulse").pw(0.4).pwm(0.25).pwmrate(0.37), 0.75, 0.17)

// ---------- guitar: clean archtop arpeggio in 8ths with a little chorus and a dotted-8th echo, notes ringing
// into each other; the 2nd note of some pairs is a hammer-on (no pick attack), a slide into the bar-1 note
// dotted (3+3+2) placement, so the echo answers in the gaps
const ARP = [[0, 0], [3, 2], [6, 3], [8, 1], [11, 2], [14, 3]]
const ARP2 = [[0, 0], [3, 2], [6, 3], [8, 1], [10, 3], [11, 2], [14, 0]]
const ACC = [0.9, 0.6, 0.75, 0.82, 0.55, 0.7, 0.5]
const pick = [], hammer = [], slide = []
for (let b = 1; b <= 17; b++) {
  const s = sec(b)
  if (s === 'off') continue
  if (s === 'end') { pick.push([b, 0, 16, GTRV[chordIx((b - 1) * 16)], 0.8]); continue }
  if (b === 11) continue                                     // B: the guitar rests a bar, the pad opens
  const pat = b % 4 === 0 ? ARP2 : ARP
  pat.forEach(([k, i], j) => {
    const g = (b - 1) * 16 + k
    const v = GTRV[chordIx(g)].split(' ')
    const ev = [b, k, 2, v[Math.min(i, v.length - 1)], ACC[j]]
    if (((k === 10 || k === 11) && pat === ARP2) || (k === 6 && b % 2 === 1)) hammer.push(ev)
    else if (k === 0 && b % 4 === 1 && b > 1) slide.push(ev)
    else pick.push(ev)
  })
}
const gtrFx = (p) => p.attack(0.002).release(0.3).hpf(300).lpf(2700).chorus(0.6).chorusrate(0.7).chorusdepth(2.5)
  .delay(0.16).delaytime(0.489).delayfeedback(0.28).delaylp(2200).delayhp(500).pingpong(1).room(0.15).roomsize(1.6).roomhp(450)
  .swingBy(SW, 8).orbit(5)
// a second, quieter take of the same part on the other side (a few ms late, a few cents off): width without a bigger room
const gLevel = lane((b, s) => Array(16).fill(s === 'in' ? 0.8 : b <= 6 ? 0.56 : s === 'A' ? 0.7 : s === 'B' ? 0.66 : 0.74))
const dbl = (p) => p.add(note(0.05)).late(ms(9)).pan(0.84).postgain(0.82)
// part: guitar
$: gtrFx(line(pick, { bars: NB }).s("guitar_jazz").veltone(0.4).gain(gLevel).postgain(1.4).pan(0.22))
// part: guitar
$: gtrFx(line(slide, { bars: NB }).s("guitar_jazz").bend(ramp(-2, 0, 'exp', 0.09)).gain(gLevel).postgain(1.4).pan(0.22))
// part: guitar
$: gtrFx(line(hammer, { bars: NB }).s("guitar_hammer").gain(gLevel).postgain(2.7).pan(0.22))
// part: guitar
$: dbl(gtrFx(line(pick.concat(slide), { bars: NB }).s("guitar_jazz").veltone(0.4).gain(gLevel)))

// ---------- bass: round synth (square + sine), roots with a syncopated answer, a slide into some downbeats,
// an approach note into half the changes; held notes in B
const bassEv = []
const B_ = (b, k, len, n, v) => bassEv.push([b, k, len, n, v])
B_(1, 8, 8, 'b1', 0.7)                                       // the bass enters on beat 3 of the intro
for (let b = 2; b <= 17; b++) {
  const s = sec(b), g0 = (b - 1) * 16
  const r = (k) => ROOT[names[chordIx(g0 + k)]]
  if (s === 'end') { B_(b, 0, 14, 'd2', 1); break }
  if (b === 2) { B_(b, 0, 7, r(0), 0.75); B_(b, 8, 6, r(8), 0.8); B_(b, 14, 2, 'c#2', 0.6); continue }
  if (s === 'B') { B_(b, 0, 7, r(0), 0.9); B_(b, 8, 6, r(8), 0.85); B_(b, 14, 2, b === 12 ? 'c#2' : r(14), 0.6); continue }
  const pushed = CH.find(([g]) => g === g0 + 14)
  const nextDown = CH.find(([g]) => g === g0 + 16)
  B_(b, 0, 5, r(0), 1); B_(b, 6, 2, up(r(6)), 0.6); B_(b, 8, 3, r(8), 0.85); B_(b, 11, 1, r(11), 0.4)
  if (pushed) B_(b, 14, 2, ROOT[pushed[1]], 0.9)
  else if (nextDown && b % 2 === 0) {
    const t = midi(ROOT[nextDown[1]]), from = midi(r(12))
    B_(b, 12, 2, r(12), 0.7); B_(b, 14, 2, from > t ? t + 2 : t - 1, 0.7)   // a scale step from above or a half step from below
  }
  else B_(b, 12, 4, r(12), 0.75)
}
const bassLine = line(bassEv, { bars: NB })
// part: bass
// designed patch: an SH-101 / Juno-style mono bass. The square goes through a Moog-type ladder (a little resonance and
// drive, half key tracking, the same short filter envelope); both layers restart their phase on every note
// (each note hits the same way) and play mono, a new note retriggering from the current level
$: bassLine.s("square").oscphase(0).mono(1).attack(0.005).decay(0.3).sustain(0.6).release(0.08).clip(0.95)
  .ftype('ladder').lpf(950).res(0.22).drive(0.15).lpenv(1.2).lpdecay(0.15).lpkey(0.5).veltone(0.5).gain(0.2).orbit(2)
// part: bass
$: bassLine.s("sine").oscphase(0).mono(1).attack(0.005).decay(0.3).sustain(0.85).release(0.08).clip(0.95).gain(0.30).orbit(2)

// ---------- lead: soft synth (filtered square + triangle, chorus, a little glide and late vibrato), the
// motif E-F#-E, varied in one dimension (E-G-E) on the 2nd bar; A' lifts the ceiling to B5 once
const phrase = (b, end) => [
  [b, 4, 2, 'e5', 0.75], [b, 6, 2, 'f#5', 0.85], [b, 8, 4, 'e5', 0.9], [b, 12, 4, 'c#5', 0.8],
  [b + 1, 2, 2, 'b4', 0.6], [b + 1, 4, 2, 'e5', 0.75], [b + 1, 6, 2, 'g5', 0.85], [b + 1, 8, 6, 'e5', 0.9],
  [b + 2, 2, 2, 'd5', 0.7], [b + 2, 4, 2, 'd5', 0.72], [b + 2, 6, 2, 'f#5', 0.85], [b + 2, 8, 3, 'e5', 0.85], [b + 2, 11, 1, 'd5', 0.6], [b + 2, 12, 4, 'c#5', 0.8],
  ...(end === 1
    ? [[b + 3, 4, 2, 'b4', 0.7], [b + 3, 6, 2, 'd5', 0.8], [b + 3, 8, 8, 'e5', 0.9]]
    : [[b + 3, 4, 2, 'b4', 0.7], [b + 3, 6, 2, 'a4', 0.75], [b + 3, 8, 4, 'bb4', 0.85], [b + 3, 12, 4, 'a4', 0.8]]),
]
const leadEv = [
  ...phrase(3, 1), ...phrase(7, 2),
  [13, 4, 2, 'e5', 0.78], [13, 6, 2, 'f#5', 0.85], [13, 8, 4, 'a5', 0.95], [13, 12, 4, 'f#5', 0.8],
  [14, 2, 2, 'd5', 0.62], [14, 4, 2, 'e5', 0.78], [14, 6, 2, 'g5', 0.88], [14, 8, 6, 'b5', 1],
  [15, 2, 2, 'a5', 0.75], [15, 4, 2, 'f#5', 0.78], [15, 6, 2, 'f#5', 0.82], [15, 8, 3, 'e5', 0.85], [15, 11, 1, 'd5', 0.6], [15, 12, 4, 'c#5', 0.8],
  [16, 4, 2, 'b4', 0.7], [16, 6, 2, 'd5', 0.78], [16, 8, 4, 'bb4', 0.85], [16, 12, 4, 'c#5', 0.8],
  [17, 0, 12, 'd5', 0.85],
]
const isThrow = (e) => e[2] >= 6
// designed patch: a soft Juno/Prophet-style lead. A narrow pulse with slow PWM through a ladder low-pass (key-tracked,
// a touch of resonance, the same filter envelope), a triangle for the round body, the quiet octave sine; analog
// VCO drift on the pulse and triangle (the warble) instead of the generic drift, and the Juno chorus II
const leadSyn = (p, dly) => stack(
  p.s("pulse").pw(0.36).pwm(0.12).pwmrate(0.6).vcodrift(1.5).ftype('ladder').lpf(2200).res(0.15).lpenv(0.8).lpdecay(0.3).lpsustain(0.5).lpkey(0.5).gain(0.17),
  p.s("triangle").vcodrift(1.5).gain(0.33),
  p.s("sine").add(note(12)).gain(0.05),
).attack(0.02).decay(0.4).sustain(0.8).release(0.25).clip(1.02).glide(0.05)
  .vib(5).vibmod(0.14).vibdelay(0.3).vibrise(0.3).chorus(0.6).chorustype('juno2')
  .delay(dly).delaytime(0.489).delayfeedback(0.35).delaylp(2400).delayhp(500).pingpong(1)
  .room(0.18).roomsize(2).roomhp(500).roompre(0.03).orbit(6)
// part: lead
$: leadSyn(line(leadEv.filter((e) => !isThrow(e)), { bars: NB }), 0.06)
// part: lead
$: leadSyn(line(leadEv.filter(isThrow), { bars: NB }), 0.25)
// glock: the head of each lead bar an octave up in A' only (saved for the end), quiet, echoing
// part: glock
$: line(leadEv.filter((e) => e[0] >= 13 && e[0] <= 16 && e[1] <= 8), { bars: NB }).s("glock_bright")
  .gain(1.5).hpf(800).pan(0.68).delay(0.25).delaytime(0.489).delayfeedback(0.3).delaylp(4000).room(0.3).roomsize(2).orbit(7)

// ---------- drums: 80s machine (LinnDrum). Kick on 1 and 3 with a ghost on the "a" of 2 every other bar;
// snare (with a short gated room) and a clap a few ms behind it, laid back ~10 ms; swung 8th hats with 16th
// ghosts; open hat on the last 8th of every 2nd bar; a tom fill into A'
const kick = lane((b, s) => {
  if (s === 'end') return at({ 0: 1 })
  if (s === 'in' || s === 'off') return null
  if (s === 'B') return b === 12 ? at({ 0: 0.85 }) : null
  return b % 2 ? at({ 0: 1, 8: 0.9 }) : at({ 0: 1, 7: 0.5, 8: 0.88, 14: 0.45 })
})
// part: kick
$: velocity(kick).s("bd").bank("LinnDrum").gain(1).lpf(9000).orbit(1)
const duckTrig = (o, d) => velocity(kick).s("bd").bank("LinnDrum").gain(0).duck(o).duckdepth(d).duckonset(0.012).duckattack(0.22).orbit(9)
$: duckTrig(3, 0.45)
$: duckTrig(2, 0.15)
$: duckTrig(5, 0.15)
const snare = lane((b, s) => {
  if (s === 'end' || s === 'off' || s === 'in') return null
  if (s === 'B') return b === 11 ? at({ 12: 0.7 }) : at({ 4: 0.7 })
  return b === 10 ? at({ 4: 0.95, 12: 1, 15: 0.35 }) : b === 6 ? at({ 4: 0.95, 12: 1, 13: 0.25, 14: 0.32 }) : at({ 4: 0.95, 12: 1 })
})
// part: snare
$: velocity(snare).s("sd").bank("LinnDrum").late(ms(10)).gain(0.68).hpf(150).room(0.4).roomsize(1.2).roomgate(0.16).roomhp(400).orbit(4)
// part: snare
$: velocity(snare).s("cp").bank("LinnDrum").late(ms(14)).gain(0.22).hpf(900).pan(0.54).orbit(4)
const HP = [0.7, null, 0.32, 0.22, 0.6, null, 0.34, null, 0.68, null, 0.3, 0.2, 0.58, null, 0.36, null]
const hats = lane((b, s) => {
  if (s === 'off' || b === 1) return null
  if (s === 'end') return at({ 0: 0.4 })
  if (b === 2) return at({ 8: 0.35, 10: 0.25, 12: 0.45, 14: 0.3 })
  if (s === 'B') return at({ 0: 0.45, 4: 0.4, 8: 0.45, 12: 0.4, 14: 0.25 })
  const h = HP.slice()
  if (b % 2 === 0) h[14] = null
  return h
})
// part: hats
$: velocity(hats).s("hh").bank("LinnDrum").cut(1).gain(0.38).hpf(6500).lpf(12000).pan("[0.25 0.75]*8").swingBy(SW, 8).orbit(4)
const ohat = lane((b, s) => ((s === 'A' || s === 'A2') && b % 2 === 0 ? at({ 14: 0.6 }) : null))
// part: hats
$: velocity(ohat).s("oh").bank("LinnDrum").cut(1).decay(0.3).gain(0.26).hpf(6000).pan(0.62).swingBy(SW, 8).orbit(4)
// toms: a 16th-triplet-feel fill on bar 12 beats 3-4 (high to low) into A'
const toms = lane((b) => (b === 12 ? at({ 10: 0.6, 11: 0.7, 12: 0.75, 13: 0.8, 14: 0.85, 15: 0.9 }) : null))
// part: toms
$: velocity(toms).s("[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ht ht mt mt lt lt]").bank("LinnDrum").gain(0.4).pan("[~ ~ ~ ~ ~ ~ ~ ~ ~ ~ 0.65 0.6 0.5 0.45 0.38 0.32]").orbit(4)
// crash at A' and the button; reversed crash and a reversed pad chord into bar 3 and bar 13
// part: crash
$: velocity(lane((b) => (b === 13 ? at({ 0: 0.75 }) : b === 17 ? at({ 0: 0.7 }) : null))).s("cr").bank("LinnDrum").gain(0.22).hpf(5000).pan(0.4).orbit(4)
// part: swell
$: s("cr").bank("LinnDrum").struct(lane((b) => (b === 12 ? at({ 0: 1 }) : null))).gain(0.25).hpf(3000).swell(2).swellat(12).room(0.5).roomsize(2).orbit(8)
// part: swell
$: note("[f#4,a4,c#5,e5]").struct(lane((b) => (b === 2 ? at({ 0: 1 }) : null))).s("sawtooth").subosc(0.5).ftype('ota').lpf(2000).res(0.2).lpkey(0.5).gain(0.072).chorus(1).chorustype('juno1')
  .room(0.9).roomsize(2.5).dry(0.3).swell(2.2).swellat(2).orbit(8)

// ---------- master: slow tape wow (a few cents) for the nostalgic drift; bass mono
master({ wow: 6, wowrate: 0.45, flutter: 1.5, monobass: 120 })
