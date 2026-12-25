# Sounds: what a piece can play, under which licence, and how to make each sound right

Every name on this page was read from the engine's sound manifests. The levels and pitches quoted as "measured"
were read from renders on this engine. Designed synth patches are on [patches.md](patches.md).

## 1. How a sound is named

- `s("...")` names the source of a part: a synth oscillator (`sine`, `sawtooth`, `square`, `triangle`, `pulse`,
  `supersaw`, `jpsaw`), a noise (`white`, `pink`, `brown`, `crackle`), a model (`modal:marimba`, `pluck:steel`) or a
  sampled sound from the tables below. A part that sets `note` and no `s` plays `triangle`.
- A name the engine does not hold is silent. The render lists it under "missing sounds" and exits with an error.
- A pitched sampled sound takes `note`; the engine plays the nearest recorded note, retuned. A sound that is a
  list of hits takes `n` to pick one (it wraps).
- A sampled sound plays to the end of its file unless the part sets `clip` or `release`. Set one of them on
  every part whose notes should stop with the event.

### Drum machines

Write the lane in `s` and the machine in `bank`. The lanes are `bd sd hh oh cp rim lt mt ht cr rd cb sh perc`.
Every machine name maps onto one of four synthesized kits. Every lane of a kit has 4 velocity layers and 4 takes.

| write | kit | what to know |
|---|---|---|
| `.bank("RolandTR909")` | TR-909 style | kick body on F2 (87 Hz); toms A#2, D3, F3; `s("perc")` is a short blip |
| `.bank("RolandTR808")` | TR-808 style | kick settles on G1 (49 Hz); toms E2, B2, E3; `s("cb")` is the cowbell, `s("perc")` a clave, `s("sh")` maracas |
| `.bank("LinnDrum")` | 80s sample-machine style | tight kick on C#2 (69 Hz), light below 60 Hz; snare and clap carry a short gated room; `s("perc")` is a conga on A4 |
| `.bank("vosclean")` | modern clean kit | punchy kick on G#1 (52 Hz); the snare has a clap layer; `s("perc")` is a finger snap |

Other machine names land on the same kits: early analog machines (`.bank("RolandTR606")`, `.bank("KorgMinipops")`)
play the 808-style kit; 80s sample machines (`.bank("OberheimDMX")`, `.bank("RolandTR707")`, `.bank("EmuSP12")`,
`.bank("LinnLM1")`) play the 80s kit.

- **Velocity picks the layer.** Below 0.25, 0.5 and 0.75 are the three softer layers; the rest is the hard one. The
  layer changes the tone. The level still follows `gain` times `velocity`.
- **Takes rotate without being asked.** `n` sets the starting take. `rr(2)` picks takes at random and never the same
  one twice in a row. `rr(0)` turns the rotation off.
- **Trap: a misspelt bank is not an error.** Any bank name the engine does not know plays the clean kit.
  `.bank("RolandTR-909")` renders, with the wrong drums.
- **Trap: three bank names reach older kits.** `.bank("acoustic")`, `.bank("studio")` and `.bank("AkaiMPC60")` play
  one recording per lane with no velocity layers. For acoustic drums use the kit sounds below.

```js
setcpm(120 / 4)
$: s("bd*4").bank("RolandTR909").gain(0.5).orbit(1)
$: s("~ cp ~ cp").bank("RolandTR909").velocity("~ 0.9 ~ 1").gain(0.28).orbit(1)
$: s("hh*16").bank("RolandTR909").velocity("[0.75 0.25 0.5 0.3]*4").cut(1).hpf(7000).gain(0.2).orbit(1)
$: s("~ ~ ~ ~ ~ ~ ~ oh").bank("RolandTR909").velocity(0.6).cut(1).decay(0.2).gain(0.17).orbit(1)
```

### The acoustic kit

These are sound names of their own, with no `bank`: `kit_kick`, `kit_snare`, `kit_rim` (cross-stick), `kit_hat`,
`kit_ohat`, `kit_pedal` (hi-hat foot), `kit_crash`, `kit_tom`, `ride`, `ride_bell`, and the brushes `kit_brush`,
`kit_brush_hat`, `ride_brush`, `kit_brush_stir` (circular sweeps, 4 lengths).

- Each has 4 velocity layers and 3 takes. Velocity picks the layer, as on the machines.
- An explicit `n` on a kit sound names the file itself and overrides the velocity layer. Leave `n` out.
- The hand percussion of section 2 (`conga`, `bongo_hi`, `agogo`, `cowbell`, `claves`, `woodblock`, `triangle`,
  `cajon`, `guiro`) works the same way: velocity picks the layer, the takes rotate, and an `n` picks the file. On
  `guiro`, `triangle` and `cajon` an `n` picks the stroke; add `.rr(1)` and its takes rotate too.
- `kit_tom` is the exception: `n` 0 to 3 is the high tom, 4 to 7 the mid tom, 8 to 11 the floor tom. With no `n` it
  plays the high tom.
- **A second snare and hi-hat for ghost notes.** `snare_vd` is a snare with 9 velocity layers x 3 takes: the
  softest is a ghost note about 34 dB under the hardest, so a ghost written at `velocity(0.15)` sounds like a ghost
  note and not like a quiet backbeat. Its strokes: `snare_vd_rim` (cross-stick), `snare_vd_rimshot`,
  `snare_vd_flam` (the grace stroke is in the file, the main stroke 20 to 40 ms in), `snare_vd_buzz` (a pressed
  stroke), `snare_vd_drag` (two grace strokes, the main stroke 62 ms in: start it with `.early()` by that much). The
  hi-hat opens in four steps, each its own sound with 4 layers x 3 takes: `hat_vd` (closed), `hat_vd_half`,
  `hat_vd_34` (three-quarter open) and `hat_vd_open`. Give them one `cut` group so an open hat is choked by the next
  closed one.

```js
setcpm(92 / 4)
$: s("kit_kick ~ ~ kit_kick ~ ~ kit_kick ~").velocity("1 ~ ~ 0.6 ~ ~ 0.85 ~").gain(0.9).orbit(1)
$: s("~ kit_snare ~ kit_snare").velocity("~ 0.9 ~ 1").gain(0.7).orbit(1)
$: s("kit_hat*8").velocity("[0.7 0.35]*4").veltone(0.5).decay(0.07).hpf(3800).cut(1).gain(0.5).orbit(1)
$: s("~ ~ kit_tom kit_tom").n("0 0 0 8").velocity(0.8).gain(0.5).orbit(1)
```

## 2. The CC0 sampled sounds

Names in brackets are aliases that play the same sound.

| family | name | what it is, range, use |
|---|---|---|
| keys | `grand` (`piano`, `gm_piano`) | concert grand, A#1 to C7. One velocity layer unless the part sets `.vlayers(1)` (then 3, picked by velocity); else use `veltone` for soft notes |
| | `grand_pedal` | the same grand with the sustain pedal down. For every pedalled part. `.vlayers(1)` as on `grand` |
| | `felt_piano`, `felt_piano_up` | quiet worn grand, soft pedal, mechanical noise kept, A1 to C#7. Pedal down, and pedal up (shorter, drier) |
| | `piano_pedal` | pedal noises: `n` 0 to 2 down, 3 to 6 up |
| | `organ_drawbar` (`gm_drawbar_organ`) | drawbar organ, C2 to C7. Measured: a strong partial one octave under the written note |
| | `organ_perc` (`gm_percussive_organ`) | organ with a percussion click, C2 to C7. Comping stabs |
| | `organ_rock` | drawbar organ with its rotary speaker running fast, recorded in (about 6 Hz, left and right), C2 to C7, held notes loop. For a rotary that changes speed use `organ_drawbar` with `rotary` (engine-controls section 14) |
| | `gm_clavinet` | FM clavinet patch, C3 to C7 |
| | `epiano_fm` | FM electric piano (a TX81Z patch in the DX tine-piano style), C1 to C7, 3 velocity layers, mono. Bright bell attack at high velocity, round at low: the tropical and 80s-pop keys. Not the default chord keys: carrying the chords of a drum and bass piece it was heard as cheap, alone and in the mix ([patches.md](patches.md) section 1). For electric-piano chords use the designed keys of patches.md 3.9 |
| bass | `bass_finger` (`gm_electric_bass_finger`) | fingered electric bass, E1 to C4, sounds at written pitch. `.vlayers(1)`: 3 layers x 2 takes; `.vlayers(2)`: the whole recording, 4 layers x 4 takes |
| | `bass_finger_stac`, `bass_stac`, `bass_ghost` | the same bass's staccato notes (E1 to C4, 3 takes); a second, darker bass's staccato notes (E1 to G3, 3 takes) and its ghost notes (dead, fret-hand muted; 2 layers x 3 takes, at their recorded level under `bass_stac`). The funk bass line: sustained or staccato notes with ghosts between them |
| | `bass_scrape` | 4 pick scrapes along the wound strings by `n`. A fill into a section |
| | `bass_upright` (`gm_acoustic_bass`, `gm_contrabass`) | upright bass, plucked, F#1 to A3. `.vlayers(1)`: 3 layers x 2 takes |
| guitar | `guitar_clean` (`gm_electric_guitar_clean`) | clean electric, direct, E2 to C6. `.vlayers(1)`: 3 layers x 2 takes |
| | `guitar_jazz`, `guitar_jazz_soft` | archtop on the pickup, E2 to C6; the soft one is the thumb layer |
| | `guitar_hammer` | hammer-ons, no pick attack, E2 to E5. Place one after a picked note |
| | `guitar_stac` | picked and damped, E2 to E5 |
| | `guitar_mute` | dead single strings: `n` = 2 x string + take (12 files) |
| | `guitar_chuck` | muted strums across all strings: `n` = 3 x kind + take (4 kinds) |
| | `guitar_scratch` | muted 16th-note scratch strokes on a ninth-chord grip: even `n` down strokes, odd `n` up, 4 takes each, so `n("0 1 2 3 4 5 6 7")` alternates through them. The funk rhythm guitar, unpitched |
| | `guitar_mute_strat` | fret-hand-muted single notes on a clean single-coil guitar, G3 to A4, one take per semitone. The muted single-note riff |
| | `guitar_noise` | body taps `n` 0 to 7, finger-off-string noises 8 to 13 |
| | `ukulele` | soprano ukulele, re-entrant GCEA, single plucked notes, C4 to D6, 2 takes that rotate. Chords with `strum` (about 0.012 s) and `strumdir`; let notes ring with `clip(1)` |
| | `guitar_strum_9`, `guitar_strum_m7`, `guitar_strum_m9`, `guitar_strum_maj7` | whole chord down-strums; `note` is the root, A2 to A3. Played short they are muted chops |
| strings | `strings_ensemble` (`gm_string_ensemble_1`, `gm_string_ensemble_2`) | section, celli low and violins high, G2 to D6, own vibrato. A note lasts about 6.5 s |
| | `strings_sus` | sections sustained with vibrato, celli to B3 and violins from C4, C2 to D6. Velocity picks soft or loud (the loud layer is the one `strings_ensemble` lacks); held notes loop |
| | `violins_sus`, `violas_sus`, `celli_sus` | one section each, sustained, 2 layers: violins G3 to D6, violas C3 to D6, celli C2 to F5 |
| | `strings_spic`, `violins_spic`, `violas_spic`, `celli_spic`, `basses_spic` | spiccato (short bounced bows), 2 layers x 2 takes. The combined sound runs E1 to D6 (solo contrabass under C2, celli to B3, violins from C4); violins G3 to D6, violas C3 to D6, celli C2 to F5, basses E1 to B3. The ostinato sound |
| | `strings_pizz`, `violins_pizz`, `violas_pizz`, `celli_pizz`, `basses_pizz` | pizzicato, 2 layers x 2 takes, the same ranges |
| | `strings_trem`, `violins_trem`, `violas_trem`, `celli_trem`, `basses_trem` | bowed tremolo, 2 layers, held notes loop, the same ranges. Tension under a build |
| | `harp_concert` (`gm_orchestral_harp`) | concert harp, D2 to D6. Very quiet: about 14 dB under the grand at equal `gain` |
| mallets | `marimba` | F2 to C7, 3 velocity layers. Wide stereo recording, see section 5 |
| | `steelpan` | tenor steel pan in C, C4 to B5, 3 velocity layers x 2 takes, rings about 2 s. The Unlicense (public domain, in the cc0 set). The calypso and tropical lead: an octave doubling or a roll (fast repeated 32nds at falling velocity) on long notes |
| | `kalimba` | thumb piano, G#2 to C#7, one layer; rings 1 to 4 s. Each tine retuned to the semitone. The tropical hook sound, best C4 to C6 |
| | `vibraphone`, `gm_vibraphone` | F3 to E6. Hard mallets with 2 layers, and a soft-mallet set |
| | `xylophone` | G4 to C8, 2 layers |
| | `glockenspiel`, `glock_bright` (`gm_glockenspiel`) | G5 to C8. Use for a few accents, an octave down if it pierces |
| winds | `flute`, `flute_nv`, `flute_stac` | C4 to C7. Sustained with vibrato, sustained without (2 layers), tongued short notes (A4 up) |
| | `sax_alto` (`gm_alto_sax`) | sustained alto, C#3 to G#5. Without `vlayers` it plays the same 12 recordings as before; `.vlayers(1)` plays the whole recording: every semitone, piano and forte layers x 2 takes |
| | `sax_bari_stac`, `sax_bari_sub`, `sax_bari_growl` | baritone sax: staccato C#2 to G#4 (2 layers x 2 takes); subtone (breathy, soft, sustained) D#2 to E3; growled notes G#2 to B3 (the growl's pitch wavers by nature). The bottom of a horn section, and the honk under a riff |
| | `sax_tenor`, `sax_tenor_stac`, `sax_tenor_vib` | tenor sax, G#2 to E6: sustained without vibrato (2 layers, held notes loop), staccato (2 layers), sustained with vibrato (A#2 to D6, held notes loop) |
| | `recorder_alto`, `recorder_alto_vib`, `recorder_alto_stac` | alto recorder, F4 to E6: sustained, sustained with vibrato (held notes loop), staccato (F#4 up). Breathy and pure: the pan-flute line of tropical house |
| | `ocarina`, `ocarina_stac` | ocarina, A4 to B6, held notes loop; staccato on a small ocarina, A5 to C7 |
| brass | `gm_french_horn`, `gm_muted_trumpet` | sustained horn C2 to F5; harmon-muted trumpet A#3 to A5 |
| | `horn_stac` | staccato horn, A1 to F5, 3 layers x 2 takes |
| | `trumpet`, `trumpet_stac` | sustained straight trumpet, F3 to C6, 2 layers, held notes loop; staccato F3 to C6, 3 layers x 2 takes |
| | `trombone`, `trombone_short`, `trombone_buzz` | tenor trombone sustained, A#1 to F4, 3 layers, held notes loop; short notes F2 to F4, 3 layers x 4 takes; buzzed (growled) notes F2 to C4, 2 layers |
| | `tuba`, `tuba_stac` | tuba sustained, F1 to D4, 3 layers, held notes loop; staccato A#1 to D4, 2 layers x 4 takes |
| | `brass_fall` | a trombone note dropping away, G2 to B3, 2 takes. The end of a phrase |
| | `brass_fall_section`, `brass_fall_pop` | a section fall: trombone with a trumpet an octave up falling together, G2 to B3; three recorded pop horn section falls by `n` (0 a unison on A, 1 an E major chord, 2 an F# minor 7 chord). Any held note can fall with `fall` (engine-controls section 14) |
| | `brass_stab` | staccato trombone and trumpet stacked, roots A#2 to F4 |
| | `braam` | one low brass hit on C2, 5.7 s, pitched with `note` |
| percussion | `timpani` | 24 hits by `n`: 4 drums x 3 velocities x 2 takes |
| | `timpani_roll` | 10 rolls of 11 to 15 s by `n`: 5 drums, `n` = 2 x drum + 0 soft or 1 loud. Cut it with `clip` and `release`, swell it with a `gain` ramp |
| | `cymbal_roll` | `n` 0 to 5 suspended cymbal rolls (2 cymbals, soft to loud, 10 to 14 s), 6 to 12 crescendos of 1.5 to 7.5 s that peak at their end, 13 to 16 bowed cymbal |
| | `bassdrum_cresc` | concert bass drum rolls swelling into a hit: `n` 0 short, 1 longer |
| | `taiko_ens`, `gm_taiko_drum` | ensemble hits (`n` 0 to 2 big, 3 to 5 medium, 6 to 7 rim, 8 to 10 big, 11 to 13 medium, 14 and 15 high); a concert bass drum |
| | `gong`, `tambourine`, `realclaps` | gongs (`n` 0 to 6, then 7 to 14 one gong from pp to fff, 15 a roll); tambourine `n` 0 to 6 hits, rolls and shakes, 7 to 16 ten more shakes (close, drier); 4 group claps |
| | `shaker`, `cabasa` | shaker: even `n` down stroke, odd up. Cabasa: velocity picks 1 of 2 layers |
| | `conga`, `conga_mute`, `tumba` | conga open tone (3 velocity layers x 4 takes), muted slap (2 x 4), tumba, the low conga (4 x 4). Close and dry |
| | `bongo_hi`, `bongo_lo` | bongos, high and low drum, 3 layers x 4 takes |
| | `agogo`, `agogo_lo`, `cowbell`, `claves`, `woodblock` | agogo high bell (3 x 4) and low bell (2 x 4), cowbell (3 x 4), claves (3 x 4), woodblock (3 layers x 3 takes) |
| | `guiro`, `triangle`, `shaker_small`, `cajon` | guiro `n` 0 to 3 a fast scrape, 4 to 7 a slower one; triangle `n` 0 to 7 open (2 layers x 4), 8 to 15 muted; small shaker `n` 0 to 3 high strokes, 4 to 7 low (even `n` down, odd up), 8 to 11 double strokes, 12 and 13 slaps, 14 and 15 rolls; cajon, 3 strokes x 3 layers x 2 takes (`n` 0 to 5 the high slap, 6 to 11 and 12 to 17 two bass tones) |
| | `body_perc` | pairs by `n`: hand clap 0, finger clap 2, snap 4, pinky snap 6, chest 8, belly 10, heel 12, stomp 14, cheek 16, head 18 |
| transitions | `impact` | `n` 0 boom, 1 metal, 2 trailer hit, 3 sub drop; 4 to 11 layered orchestral hits with a hall tail (boom, crash, anvil, gong, punch, slam, low hit, downer); 12 to 29 synthesized booms, hits, a sub drop and explosions (per-file credits in `sounds/LICENSES.md`, all CC0) |
| | `riser` | `n` 0 to 2 cymbal swells (4 s, 7.5 s, a roll), 3 and 4 noise risers (4 s, 8 s), 5 both layered |
| | `reverse_cymbal`, `whoosh` | 4 reversed cymbals of 2.5 to 5 s, each ending on its attack; 5 whooshes |
| breaks, bits | `amencutup`, `breaks165` | a 4-bar break at 136 BPM in 32 slices; a 1-bar break at 165 BPM |
| | `break_funk`, `break_funk_cut` | four 2-bar funk breaks on a real kit at 100 BPM (4.8 s), by `n`: 0 straight 16ths with ghost notes, 1 swung 16ths, 2 a snare fill with a flam into the downbeat, 3 laid back with a cross-stick. `break_funk_cut` holds the 16th slices of 0 (`n` 0 to 31) and 1 (32 to 63), each from 4 ms before its 16th. Change the tempo with `stretch` or `speed` |
| | `click`, `bleep`, `glitch`, `glitch2`, `noise2`, `speakspell` | short electronic one-shots by `n` |
| textures | `vinyl`, `vinyl_crackle`, `tape_hiss`, `room_tone` | noise beds. Heard as murk, see section 4 |
| voices, pads | `vox_aah`, `vox_chop` | one male voice on "ah", D2 to A#3: sustained, and 0.3 s stabs |
| | `vox_cc0`, `vox_cc0_f`, `vox_cc0_m`, `vox_cc0_breath` | 53 dry vocal one-shots by `n`: female sung ad-libs ("ah", "yeah", "hey", "woo", n 0 to 24), male shouts and tags ("hey", "let's go", "here comes the drop", n 25 to 45), breaths and vocal hits (n 46 to 52); `vox_cc0_f`, `vox_cc0_m` and `vox_cc0_breath` hold each group from n 0. Pitch and length per file: `sounds/LICENSES.md` |
| | `vox_house` and its banks | 110 dry house vocals by `n` (per-file key, pitch and length in `sounds/LICENSES.md`). Sung phrases and chops in a stated key and tempo: `vox_house_e` (E major, 128 BPM, 20), `vox_house_fsm` (F# minor, 122, 18), `vox_house_abm` (Ab minor, 124, 16), `vox_house_fm` (F minor, 124, 12), `vox_house_em` (E minor, 125, 10), `vox_house_cm` (C minor, 126, 8); `vox_house_es` 14 Spanish tags; `vox_house_perc` 12 vocal percussion hits. Each bank starts at `n` 0. For example, the A4 “yeah” is `vox_house` 35 or `vox_house_fsm` 15. Index 35 in the latter wraps to 17 (“uh-huh”). Check the filename in the render provenance before tuning a vocal. Move a phrase into the piece's key with `formantshift` |
| | `vox_funk` | 43 dry shouts and grunts by `n`: "ho", "oww", "hit it", "check it", "uh", "come on", "alright", "hey", "huh" and more (each file in `sounds/LICENSES.md`, "Funk shouts"). One at the top of a section or on a break, not every bar |
| | `gm_choir_aahs`, `gm_synth_choir`, `gm_pad_warm` | a synthetic choir, a synth voice, a two-saw pad. Heard as fake, see section 4 |
| rooms | `ir_karlskirche`, `ir_notredame`, `ir_standrews` | recorded church impulse responses for `roomtype("ir")` with `roomir`: a large baroque church (tail about 6 s), a stereo church (about 3.5 s), a cathedral (about 1.5 s). Not played as notes |

## 3. Licences: what cannot be in a CC0 release

Every sound above is CC0, except `steelpan`, which is under the Unlicense: a public-domain dedication that, like
CC0, asks for no credit, so the cc0 set holds it and a CC0 release may play it. Eight names need a credit (Creative Commons Attribution) wherever the audio is heard, so a
piece that plays one of them cannot be released as CC0.

| name | what it is | write this in a CC0 piece |
|---|---|---|
| `rhodes` (also reached as `gm_epiano1`) | sampled electric piano | `felt_piano`, `vibraphone`, or the designed electric piano on [patches.md](patches.md) (3.9) |
| `salamander` | a brighter concert grand | `grand`, or `grand_pedal` for pedalled parts |
| `choir_aah`, `choir_ooh` | ensemble vowels | nothing sustained and sung: see section 4 |
| `vox_ooh`, `vox_chop_f`, `vox_phrase`, `vox_breathy` | solo sung tones, onsets, phrases | the same |

No other name in the manifests carries a credit.

A piece for the CC0 library is always rendered with `--set cc0`:

```bash
export VOS_MUSIC_SOUNDS=/path/to/the/sound/files
npx vos-music render /abs/piece.js 45 /abs/piece.wav --set cc0
```

Held to that set, the render stops before making any audio when the piece names another sound, and says which:

```text
the cc0 sound set does not hold this sound: rhodes (plays keys.rhodes): CC BY 4.0. Use other sounds, render
with the cc-by set and credit them, or render without a sound set.
```

`--set cc-by` allows the eight credited names and prints one credit line for each one heard. With no `--set` the
render plays whatever the piece names. Every render writes a provenance file beside the audio, named after it
(piece.wav.provenance.json). The part of it that decides a release:

```json
{
  "sounds": { "set": "cc0", "version": "82d4990f34a0" },
  "licenses": ["CC0 1.0"],
  "credits": [],
  "packs": []
}
```

Keep that file with the audio. A release is CC0 when the licences list holds nothing but CC0 and the Unlicense
(or is empty: synthesis alone) and the credits and packs lists are empty. Each played file is listed with its own
licence, so a steel pan file says "Unlicense".

## 4. What the blind tests said about sources

- **Sampled players passed as human-made**: piano, strings, guitar with its articulations, finger bass, the acoustic
  kit. Almost every piece that passed was carried by them.
- **General-MIDI style pads and choirs were heard as fake**: `gm_pad_warm`, `gm_choir_aahs`, `gm_synth_choir`. None
  may carry a sustained part. One piece passed with a choir sound as a short chopped hook, so a chop is a risk, not
  a ban.
- **The sung voices were heard as fake** ("the human voice is a little bit fake"), as lines and as chops. Write no
  sustained voices at all.
- **Noise beds were heard as murk**: `vinyl_crackle`, `tape_hiss`, `room_tone`, with rooms on everything and
  saturation on every bus ("like recorded in a live house"). The listener picks the clear version.
- **Plain single-oscillator synths were heard as AI-made.** Designed patches gained a point: [patches.md](patches.md).
- **A synth built by hand to imitate an acoustic instrument was flagged.** Use the recording, or the `modal` models, whose decay and
  brightness change with pitch and velocity (`modal:marimba` passed as a riff; the `pluck` models have no
  verdict, and one on a hook was heard as AI-made).
- **An acoustic kit in an electronic genre was part of the murk.** Electronic genres use the drum machines.

## 5. Lessons per sound

**Level every sound alone.** At equal `gain` the sampled sounds differ by close to 30 dB. One note of one second
on C4 at `gain(0.5)`, measured:

| sound | loudness | sound | loudness |
|---|---|---|---|
| `organ_perc`, `organ_drawbar`, `flute` (C5), `sax_alto` | -14 to -17 LUFS | `grand`, `felt_piano`, `vibraphone` | -30 to -31 |
| `xylophone` (G4), `glockenspiel` (G5) | -18 to -19, peaks over full scale | `guitar_jazz`, `guitar_clean`, `strings_ensemble` | -35 to -37 |
| `sawtooth` for comparison, `marimba` | -25 to -27 | `harp_concert` | -44 |

So strings and guitars sit 10 dB under a plain oscillator and 20 dB under the winds and organs: they need a
`gain` near 1 to 2 where a synth pad sits near 0.25. Render each part alone, read its loudness, then mix. A
glockenspiel 30 dB too quiet to hear was found this way.

- **Guitar.** A line played like a keyboard was heard as fake. Use the articulations: `guitar_hammer` after a picked
  note, `guitar_chuck` and `guitar_mute` between chords, `strum` with `strumdir` alternating, a slide as a `bend`.
  Double-track it as two takes: the second panned to the other side, about 11 ms late and 5 cents off.
- **Strings.** Tie a voice that keeps its note across a chord change: bowing every bar again made a swell per bar
  that read as pumping. Tune the section about 6 cents flat of the piano. Leave a short filtered hall on them: dry
  section strings sound like samples.
- **A tropical house palette.** Four-on-the-floor `kit_kick` (or a machine kick) with a clap on 2 and 4; a hand
  percussion layer that moves in 16ths: `shaker_small` (even `n` on the beat, odd off it), `conga` and `bongo_hi`
  answering each other with velocity accents, `tambourine` `n` 7 to 16 on the offbeats, a `woodblock` or `claves`
  figure every bar or two. The hook on `steelpan`, `kalimba`, `marimba` or `recorder_alto` (the pan-flute sound), often doubled an
  octave up. Chords on `grand` or `epiano_fm` with `.vlayers(1)`, pumped by the kick with a held duck
  (`duckhold(0.2).duckcurve("log")`, engine-controls section 4). `ukulele` or `guitar_clean` for an offbeat riff. A
  `vox_house` chop moved into key with `formantshift`, its throws on `delaysync("8d")`. Keep it dry and bright: a
  short room, the reverb on the hook and the vocal only.
- **An electro-funk palette.** A swung 16th groove (`groove("mpc16:58")` on the drum, bass and guitar parts,
  engine-controls section 14) on a real kit: `kit_kick`, the `snare_vd` backbeat with ghost notes at velocity 0.1
  to 0.25 around it and a `snare_vd_flam` or a `break_funk_cut` fill at the turnaround, `hat_vd` 16ths opening to
  `hat_vd_half` or `hat_vd_open` on an upbeat, all in one `cut` group. A finger bass (`bass_finger` with
  `.vlayers(2)`, `bass_stac`) with `bass_ghost` notes between the accents. A `guitar_scratch` 16th part with an
  `autowah` on it, or `guitar_mute_strat` single notes. Horn stabs on `trumpet_stac` and `sax_bari_stac` that end a
  phrase with `brass_fall_section` or a `fall`; a `sax_alto` hook with `.vlayers(1)`, a `scoop` into its long
  notes and a `fall` off the last. `organ_drawbar` comping through `rotary`, the speed switched at a section.
  Synth chords played through `vocoder` with a voice part as the modulator. One `vox_funk` shout at the top of a
  section. Keep it dry and in the pocket: the swing and the ghost notes make the groove, not the reverb.
- **A trailer orchestra.** Build it in layers that each own a register and a rhythm:
  - the engine is a spiccato ostinato: `strings_spic` (or `celli_spic` with `basses_spic` an octave under) in 16ths,
    accents on velocity (the top layer is a harder bow), `clip(1)` so every note keeps its full length;
  - the tune goes to horns: `gm_french_horn` sustained with `.section(3)` to `.section(4)`, stabs on `horn_stac`;
  - the weight is `trombone` and `tuba` on roots and fifths, a section of 2 or 3 trombones, the tuba alone;
    `trombone_short` and `tuba_stac` for the hits, `brass_fall` to end a phrase;
  - tension is `strings_trem` high and quiet, `strings_pizz` low on the off-beats;
  - the build is a `timpani_roll` swelling (a `gain` ramp over 2 bars) with a `cymbal_roll` crescendo of the same
    length (`n` 6 to 12: pick the one whose length matches), and the arrival an `impact` with `taiko_ens` and a
    short tutti: low brass, strings and a held tuba note under the ring.
  Put every part in one recorded hall (`roomtype("ir")`, the same `roomir` for all), more `room` on brass than on
  the spiccato. Levels measured at `gain(0.5)`, one note of 1 s: `horn_stac`, `strings_spic` and `trombone_short`
  -27 to -31 LUFS, `strings_pizz`, `tuba_stac` and `brass_fall` about -35, the sustained sounds -34 to -43 (their
  attack is slow, so a held note grows louder past the first second); a `timpani_roll` or `cymbal_roll` over 6 s
  -16 to -19, so start the rolls near `gain(0.3)` and the sustains near 1. The new strings carry a loud layer:
  `strings_sus` at full velocity is the forte `strings_ensemble` cannot play.
- **Acoustic hats ring.** Give `kit_hat` a `decay` of 0.05 to 0.07 and `kit_ohat` 0.16 to 0.3, and put both in one
  `cut` group so the closed hat chokes the open one.
- **Drum machines.** Write 3 or 4 velocity levels so the layers change. Add `veltone` (0.4 to 0.6) so soft hits are
  also darker and shorter. A clap is better as two layers a few ms apart. Under a light kick, add a short sine
  tuned to the key.
- **Dark keys make mud.** The credited electric piano has almost nothing above 2 kHz, so its energy lands at 250 to
  500 Hz. High-pass such a part near 260 Hz, or layer a quiet `grand_pedal` on it for attack.
- **Mono recordings** (`grand`, `guitar_jazz`, the electric piano) need a second, quieter take a few cents and a
  few ms apart on the other side. That is width without a bigger room.
- **Wide recordings.** Measured: the left and right of `marimba` are out of phase from C5 up (correlation -0.6 to
  -0.7), so it thins when summed to mono. For a marimba line that must hold up in mono use `modal:marimba`.
- **The modal models get hot in their low notes.** Measured at `gain(0.5)`: `modal:vibraphone` peaks at -2 dBTP on
  C4, +6 on A3 and +16 on F3; `modal:xylophone` +8 on G4; `modal:marimba` +7 on C2. Keep the vibraphone model at C4
  and above, the marimba model at C3 and above, start near `gain(0.15)`, and render the part alone.
- **`organ_drawbar` carries a partial an octave under the written note** (measured on C4). High-pass it, or check
  it against the bass before it doubles one.
- **Sampled breakbeats are harsh on top**: low-pass `amencutup` and `breaks165` near 3200 Hz.
- **A tonal part needs a tonal sound.** Never write a melody on one-shots of fixed pitch: they play their own note.

```js
setcpm(112 / 4)
const comp = note("[d3,a3,c4,f4] ~ ~ [d3,a3,c4,f4] ~ [c3,g3,b3,e4] ~ ~").velocity("0.85 ~ ~ 0.6 ~ 0.8 ~ ~")
const gtr = (p) => p.s("guitar_jazz").strum(0.006).clip(0.85).release(0.04).veltone(0.4).hpf(330).orbit(5)
$: gtr(comp).strumdir("[down up]*4").gain(0.9).pan(0.18)
$: gtr(comp.add(note(0.05))).strumdir("[up down]*4").late(0.011 * 112 / 240).gain(0.8).pan(0.84)
$: s("~ guitar_chuck ~ ~ guitar_chuck ~ ~ guitar_chuck").n("<0 3 1 4>").hpf(400).gain(0.9).pan(0.2).orbit(5)
```

A trailer orchestra in one hall: spiccato engine, a horn section on the tune, low brass, a roll into the hit.

```js
setcpm(120 / 4)
const hall = (p, send) => p.room(send).roomtype("ir").roomir("notredame").roompre(0.02).roomhp(180)
const ost = note("<[d2 d2 d3 d2 a2 d2 d3 d2]*2 [bb1 bb1 bb2 bb1 f2 bb1 bb2 bb1]*2>").velocity("[1 0.4 0.7 0.4 0.9 0.4 0.7 0.4]*2")
$: hall(ost.s("strings_spic").clip(1).release(0.15).gain(1.1), 0.25).orbit(1)
$: hall(note("<d4 f4 e4 c4>").s("gm_french_horn").section(4).secspread(9).sectime(18).attack(0.08).release(0.6).gain(0.9), 0.35).orbit(2)
$: hall(note("<[d3,f3,a3] [d3,f3,bb3]>").s("trombone").section(3).release(0.7).gain(0.75), 0.3).orbit(3)
$: hall(note("<d2 bb1>").s("tuba").release(0.7).gain(0.9), 0.25).orbit(3)
$: arrange([3, silence], [1, hall(s("timpani_roll").n(5).clip(1).gain(ramp(0.05, 0.8, 'exp')), 0.3)]).orbit(5)
$: arrange([4, silence], [1, hall(stack(s("impact").n(9), s("taiko_ens").n(8)).gain(0.9), 0.45)]).orbit(6)
```

## 6. Mix defaults that worked

Mix is the last tenth. A generic polish chain on a weak source changed nothing the listener could hear.

| what | setting |
|---|---|
| rooms | one or two short ones for the whole piece: `roomsize` 0.8 to 1.2, `roompre` 0.01 to 0.03, `roomhp` 300 to 500, `roomlp` 6000 to 8000 |
| sends | `room` 0.3 to 0.6 on pads, 0.15 to 0.25 on snare, clap and guitar, about 0.2 on a lead, none on kick and bass |
| delay | a throw on the last note of a phrase, never a constant send |
| drum bus | light glue, 2 to 3 dB: `comp` -18, `ratio` 2, `compattack` 0.012, `comprelease` 0.12, `knee` 6 |
| low mids | on each bus that crowds 200 to 500 Hz (keys, guitar, pad): `peak` 300 to 400, `peakdb` -3 to -5, `peakq` about 0.9 |
| bus high-pass | `hpf` 160 to 300 on pad, keys and guitar buses |
| low end | `monobass` 120 on the master, 140 to 150 on the bass bus |
| width | `width` 1.2 to 1.7 on pad and keys buses. No saturation unless one part needs it |
| sidechain | a dip, never a cut. Dance genres: 4 to 10 dB, back within 100 to 150 ms. Other genres: 3 dB or none |
| master | no `lufs`: the render keeps the mix's level, holds limiting to 3 dB (`maxgr`) and peaks to -1 dBTP (`ceiling`) |

The sidechain is a silent copy of the kick with `duck` naming the bus to dip. `duckdepth` sets the depth:
0.08 is about -3 dB, 0.15 about -4 dB, 0.25 is -6 dB, 0.36 is -8 dB, 0.45 about -10 dB. `duckonset` is the fall time,
`duckattack` the time to come back. A depth of 1 cuts to silence: never go that far.

Targets to check in a render: the reverb return 50 to 300 ms after a hit sits about 20 to 26 dB under the hit
(37 dB under read as dead); drum crest 15 dB or more; the 4 to 16 kHz floor between events under -40 dB in a genre
with no noise. Too dry is a failure as well as too wet.

```js
setcpm(120 / 4)
const kick = s("bd*4").bank("RolandTR909")
const hall = (p, send) => p.room(send).roomsize(1).roompre(0.02).roomhp(450).roomlp(7000)
$: kick.gain(0.5).orbit(1)
$: hall(s("~ cp ~ cp").bank("RolandTR909").gain(0.26), 0.2).orbit(1)
$: s("hh*8").bank("RolandTR909").velocity("[0.5 0.75]*4").cut(1).hpf(7000).gain(0.2).orbit(1)
$: note("a1 ~ a1 a2 ~ a1 ~ g1").s("bass_finger").clip(0.9).release(0.06).lpf(700).gain(0.6).orbit(2)
$: hall(note("<[c4,e4,g4,b4] [a3,c4,e4,g4]>").s("grand_pedal").strum(0.012).clip(1).release(0.5).gain(0.4), 0.35).orbit(3)
$: kick.gain(0).duck(2).duckdepth(0.15).duckonset(0.006).duckattack(0.12).orbit(9)
mix(1, { comp: -18, ratio: 2, compattack: 0.012, comprelease: 0.12, knee: 6 })
mix(2, { monobass: 150 })
mix(3, { hpf: 180, peak: 340, peakdb: -4, peakq: 0.9, width: 1.3 })
master({ monobass: 120 })
```

## 7. Limits

No measurement on this page can hear. The levels and targets catch defects; they do not say a sound is good. Each
verdict above came from a listener, and each sound was judged inside a whole piece.
