// Minimal ambient electronica: a pulse for a tech explainer. 112 BPM, D major (the loop never sits on D),
// 20 bars of 2.143 s + one final hit on bar 21 (42.86 s) ringing to 45 s. Loop first: a chord loop of IV V vi
// V-iii with the 4th chord split, at 2 bars a chord; one big move (bass and riff in at bar 5) and one exit (riff out
// at 17); see ambient-electronica.md. Bars counted from 1. Every part is a 1-, 2- or 4-bar cell placed by arrange() blocks.
//
//   bars  1-4   drums + piano chord hits + pad; the pad's filter opens
//         5-16  + sub bass and the vibraphone riff (big move)
//               reverse piano swell into bar 5; ticks join at bar 13 (the 8-bar seam)
//         17-20 riff out: drums, bass, chord hits, pad
//               delay throw on the riff's last note (bar 16)
//         21    one hit on the loop's first chord, tails ring
// Buses: 1 drums | 2 bass | 3 pad | 4 piano | 5 vibes | 6 fx | 9 silent sidechain key
setcpm(112 / 4)
const ms = (x) => x * 112 / 240000                       // milliseconds -> cycles
const cell = (ev, bars) => line(ev, { bars })            // a loop written as [bar, step, len, notes, vel]
const hits = (b, slots, vel, note = 'c3') => slots.map((s, i) => [b, s, 1, note, Array.isArray(vel) ? vel[i] : vel])

// ---------------------------------------------------------------- harmony: 2 bars a chord
// a literal loop of IV V vi V-iii, the 4th chord splitting at beat 3, every chord held 2 bars (a "minimal" brief: human minimal tracks change chord 0.1-0.6
// times a bar), so the loop is 8 bars. Main order (from the move at bar 5): Bm | Bm | A | A-F#m | G | G | A | A;
// the intro plays its second half (G G A A) so the move lands on Bm.
// pad: wide stacks with A4 on top in every chord (a held common tone), roots left to the bass
const PAD = { G: 'd3 g3 b3 f#4 a4', A: 'e3 b3 c#4 e4 a4', Bm: 'f#3 b3 d4 e4 a4', Fm: 'e3 a3 c#4 f#4 a4' }
// piano chord hits: close, mid register (a hit on 1, plus one on 3 later in the loop)
const HIT = { G: 'g3 b3 f#4 a4', A: 'c#4 e4 a4 b4', Bm: 'b3 d4 f#4 a4', Fm: 'c#4 e4 a4' }
// one 2-bar chord: pad held; piano on 1, a soft restrike on bar 2's 1 and a hit on its 3 (split: the 2nd chord there)
const padPair = (b, c, c2) => c2 ? [[b, 0, 24, PAD[c], 1], [b + 1, 8, 8, PAD[c2], 1]] : [[b, 0, 32, PAD[c], 1]]
const hitPair = (b, c, c2, v = 1) => [[b, 0, 5, HIT[c], 0.8 * v], [b + 1, 0, 4, HIT[c], 0.52 * v], [b + 1, 8, 5, HIT[c2 || c], 0.64 * v]]
const MAIN = [['Bm'], ['A', 'Fm'], ['G'], ['A']], INTRO = [['G'], ['A']]
const pairs = (seq, f) => seq.flatMap(([c, c2], k) => f(2 * k + 1, c, c2))
const padMain = cell(pairs(MAIN, padPair), 8), padIntro = cell(pairs(INTRO, padPair), 4)
const hitMain = cell(pairs(MAIN, hitPair), 8), hitIntro = cell(pairs(INTRO, hitPair), 4)
const padEnd = cell([[1, 0, 12, PAD.Bm, 0.9]], 1), hitEnd = cell([[1, 0, 10, HIT.Bm + ' b2', 0.85]], 1)

// ---------------------------------------------------------------- riff: a rhythm part on the vibraphone
// a 2-bar figure from E A F# C#
// (E5 sits on all four chords), dotted start, a different tail per bar, a pickup into the next figure
const RA = [[0, 2, 'e5', 0.85], [3, 2, 'e5', 0.62], [6, 3, 'e5', 0.74], [10, 2, 'a5', 0.7], [13, 2, 'f#5', 0.6]]
const RB = [[0, 2, 'e5', 0.82], [3, 2, 'e5', 0.6], [6, 4, 'c#5', 0.76], [11, 1, 'e5', 0.52], [14, 2, 'a5', 0.66]]
const riffEv = [...RA.map((e) => [1, ...e]), ...RB.map((e) => [2, ...e])]
const riffLoop = cell(riffEv, 2)
const riffEnd = cell([[1, 0, 8, 'f#5', 0.8]], 1)

// ---------------------------------------------------------------- bass: held roots, a few moves
// (an octave pop in the loop's first bar, the split, an octave pickup into the loop's restart; roots only)
const bassMain = cell([[1, 0, 7, 'b1', 1], [1, 7, 2, 'b2', 0.7], [1, 9, 23, 'b1', 0.85],
  [3, 0, 24, 'a1', 1], [4, 8, 8, 'f#1', 0.95],
  [5, 0, 32, 'g1', 1],
  [7, 0, 30, 'a1', 1], [8, 14, 2, 'a2', 0.7]], 8)
const bassEnd = cell([[1, 0, 10, 'b1', 1]], 1)

// ---------------------------------------------------------------- drums: a 2-bar kit loop, straight
// kick 0 8 14 | 0 10; snap on 2 and 4; 8th hats, the off-beats accented; from bar 13 a soft tick on two off-16ths
const kickLoop = cell([...hits(1, [0, 8, 14], [1, 0.9, 0.78]), ...hits(2, [0, 10], [1, 0.84])], 2)
const snapLoop = cell([...hits(1, [4, 12], [0.9, 0.95]), ...hits(2, [4, 12], [0.88, 0.95])], 2)
const HHV = [0.5, 0, 0.75, 0, 0.44, 0, 0.7, 0, 0.5, 0, 0.75, 0, 0.44, 0, 0.68, 0]   // the off-beats lead
const hhLoop = cell(HHV.map((v, s) => [1, s, 1, 'c3', v]).filter((e) => e[4] > 0), 1)
const tickLoop = cell([...hits(1, [7, 11], [0.5, 0.38]), ...hits(2, [3, 7, 15], [0.42, 0.5, 0.36])], 2)
const one = cell(hits(1, [0], 1), 1)

// ---------------------------------------------------------------- the form: one block map per part
// bars:           1-4             5-12 / 13-20         21
const padPat  = arrange([4, padIntro], [16, padMain], [1, padEnd])
const hitPat  = arrange([4, hitIntro], [16, hitMain], [1, hitEnd])
const riffPat = arrange([4, silence], [10, riffLoop], [7, silence])
const throwPat = arrange([14, silence], [2, riffLoop], [5, silence])
const bassPat = arrange([4, silence], [16, bassMain], [1, bassEnd])
const kickPat = arrange([20, kickLoop], [1, one])
const snapPat = arrange([20, snapLoop], [1, silence])
const hhPat   = arrange([20, hhLoop], [1, silence])
const tickPat = arrange([12, silence], [4, tickLoop], [5, silence])
const endPat  = arrange([20, silence], [1, riffEnd])

// ---------------------------------------------------------------- sounds
// kick: clean machine kick + a short sine body tuned to A, soft click on top
const kick = stack(
  kickPat.s('bd').bank('vosclean').speed(0.92).gain(0.34).lpf(5000),
  kickPat.s('sine').note('a1').clip(0.28).attack(0.002).decay(0.14).sustain(0.7).release(0.08).penv(16).pdecay(0.025).gain(0.5),
).orbit(1)
const key = kickPat.s('sine').note('c6').attack(0.001).decay(0.08).sustain(0).release(0.01).orbit(9)
// snap: a recorded finger snap + the machine clap a few ms ahead, short plate
const snap = stack(
  snapPat.s('body_perc').n(4).hpf(800).gain(2.0).late(ms(4)).pan(0.54),
  snapPat.mul(velocity(0.7)).s('cp').bank('vosclean').hpf(900).gain(0.32).early(ms(2)).pan(0.47),
).room(0.14).roomtype('plate').roomsize(0.8).roompre(0.012).roomhp(700).orbit(1)
const hats = hhPat.s('hh').bank('RolandTR909').veltone(0.5).cut(1).hpf(7000).gain(0.4)
  .pan('[0.45 0.5 0.22 0.5 0.55 0.5 0.76 0.5 0.45 0.5 0.26 0.5 0.55 0.5 0.8 0.5]')
  .room(0.08).roomtype('room').roomsize(0.6).roomhp(3000).orbit(1)
const ticks = tickPat.s('rim').bank('vosclean').veltone(0.5).hpf(1200).gain(0.2).pan(0.66).orbit(1)

// bass: sine sub + a dark ladder saw for small speakers, mono legato, ducked lightly by the kick
const bass = stack(
  bassPat.s('sine').oscphase(0).attack(0.006).decay(0.4).sustain(0.8).release(0.15).legato(1).mono(2).glide(0.03).gain(0.42),
  bassPat.s('sawtooth').oscphase(0).attack(0.004).decay(0.25).sustain(0.35).release(0.12)
    .ftype('ladder').lpf(700).res(0.12).lpenv(1.6).lpdecay(0.12).lpkey(0.5).legato(1).mono(3).glide(0.03).gain(0.34),
).late(ms(3)).orbit(2)

// pad: Juno-style (DCO saw + sub square, slow PWM pulse) through the OTA filter, Juno chorus I; the filter opens over
// bars 1-4 (ear candy 1), then breathes slowly
const junoPad = (p, pan, g) => p.attack(0.6).decay(1.5).sustain(0.8).release(1.2)
  .ftype('ota').lpf(sine.rangex(1000, 1600).slow(8).cont()).res(0.12).lpkey(0.4).hpf(160)
  .chorus(1).chorustype('juno1').pan(pan).gain(0.8).postgain(g)
  .room(0.3).roomtype('hall').roomsize(1.6).roompre(0.025).roomhp(400).orbit(3)
const pad = stack(
  junoPad(padPat.s('sawtooth'), 0.25, 0.14),
  junoPad(padPat.s('pulse').pw(0.4).pwm(0.22).pwmrate(0.31), 0.75, 0.12),
)

// piano: felt grand, pedal up (short, dry notes), rolled a few ms; a quiet plate
const piano = hitPat.s('felt_piano_up').strum(0.008).veltone(0.4).attack(0.003).release(0.4)
  .hpf(180).gain(0.42).pan(0.46).room(0.16).roomtype('plate').roomsize(1).roompre(0.018).roomhp(450).orbit(4)
// reverse swell of bar 5's first chord (its own plate tail reversed, ending on bar 5's downbeat): ear candy 2
const swell = arrange([4, silence], [1, cell([[1, 0, 8, HIT.Bm + ' b2', 0.8]], 1)], [16, silence])
  .s('felt_piano').room(0.9).roomtype('plate').roomsize(2).roomhp(400).dry(0.2).swell(1.8).gain(0.5).pan(0.5).orbit(6)

// vibraphone riff: recorded bars, hard mallets, motor off; two takes slightly apart for width
const vibes = (p) => p.s('vibraphone').attack(0.002).release(0.5).hpf(300).gain(0.23)
  .room(0.14).roomtype('plate').roomsize(1).roompre(0.015).roomhp(500).orbit(5)
const vib = stack(vibes(riffPat).pan(0.3), vibes(riffPat).add(note(0.04)).late(ms(7)).pan(0.74).postgain(0.6))
// bar 16: the figure again, its last note thrown into a dotted-8th echo (ear candy 3)
const vibThrow = vibes(throwPat).pan(0.4).delay(arrange([15, '0'], [1, '[0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.45 0.45]'], [5, '0']))
  .delaytime(0.402).delayfeedback(0.5).delaylp(2800).delayhp(600).pingpong(1)
// bar 21: one held E over the final chord, with a long echo (ear candy 4)
const vibEnd = vibes(endPat).pan(0.5).delay(0.35).delaytime(0.402).delayfeedback(0.45).delaylp(2500).delayhp(600).pingpong(1)

$: kick
$: key
$: snap
$: hats
$: ticks
$: bass
$: pad
$: piano
$: swell
$: vib
$: vibThrow
$: vibEnd

// ---------------------------------------------------------------- mix
mix(1, { comp: -18, ratio: 2, compattack: 0.012, comprelease: 0.12, knee: 6, compmix: 0.6, gain: 1.15 })
mix(2, { comp: -24, ratio: 3, sidechain: 9, compattack: 0.003, comprelease: 0.12, knee: 4, monobass: 150 })
mix(3, { comp: -30, ratio: 4, sidechain: 9, compattack: 0.004, comprelease: 0.16, knee: 4, hpf: 180, peak: 900, peakdb: -4, peakq: 0.8, width: 1.6,
  lpf: arrange([4, saw.rangex(450, 6000).slow(4)], [17, '20000']), lpslope: 24 })   // the pad opens over bars 1-4
mix(4, { hpf: 160, peak: 350, peakdb: -3, peakq: 1, hshelf: 2500, hshelfdb: 5 })
mix(5, { hpf: 280, width: 1.3, peak: 800, peakdb: -3, peakq: 0.8, hshelf: 2800, hshelfdb: 5 })
mix(9, { gain: 0 })
master({ monobass: 120, lufs: -14, maxgr: 5 })   // the limiter may shave the kick and clap peaks a little more (PLR)
