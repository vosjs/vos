# Rules from blind-test verdicts, each with its evidence

Each rule below came from something a blind listener heard. They are limits and defaults, not a list of things to
add: a model told what good music contains puts all of it everywhere, and the piece that did so was the least human
of its round. Read this page before you write the plan (`method.md` 3.2).

The listener heard each piece unlabelled beside human-made tracks of the same request and answered "would you use
it?" (1 to 5) and "is it AI-made?", or later "how human-produced does it sound?" (1 to 5, the human track always
5) and "which would you put in the video?".

## Composition

**R1. Keep a hook where the genre wants one** (funk, pop, house, garage, disco). It repeats exactly and changes only
its ending at a seam. An underscore or an ambient bed may have none.
*Evidence:* a synth-funk piece lost its hook when it was re-composed and fell from 4 to 2. Every passing groove
piece has one: a tech house stab riff, a tech house riff with ghost notes, disco-funk brass and clav hooks.

**R2. One or two rhythmic ideas carry a piece; a third only from played instruments.** Do not stack three busy
pitched figures (a riff, a separate keys comp and a busy bass) on synths. A band of recorded players (guitar, bass,
keys) can carry three. Count the pitched 16th slots a bar in the fullest section: the union over riff, comp, bass
and pad.
*Evidence:*

| fullest section | figures | union of pitched 16th slots a bar | verdict |
|---|---|---|---|
| chill house, first try | 3 (riff 5.6, keys 3.4, bass 6.8 onsets a bar) | 10.4 | "it sucks" |
| chill house, second try | 3 (pluck riff 7.2, keys 3.0, bass 5.0) | 10.8 | "clearly AI ... terrible" |
| tropical house | 1 (the piano doubles the marimba's rhythm; the bass one note per 1.5 bars) | 6.5 | picked over a human track |
| tech house | 2 (a stab and a bleep, the bass) | 8.2 | passed |
| tech house | 2 (riff accents, the bass) | 7.2 | 5 of 5 |
| disco-funk, feel-good pop | 3, on recorded players (brass stab, guitars, finger bass) | | passed |

**R3. Do not over-fill the groove.** A few parts, each a simple repeating figure, with holes left for each other. No
busy off-beat chops on every beat, no call and response every bar, no swing added to every part to reach a number.
*Evidence:* a synth-funk piece reached a target count of 16th slots that way: "chaotic, messy, not a smooth music".
What was heard as chaos was answers passed between several parts, and events added to every bar. Sounds that take
turns in one seat are another thing: one voice at a time, in fixed bars of a 16-bar block, over drums and a pad
that do not change. A minimal drum and bass drop written that way was kept over the same drop with one bass line
throughout (`genres/garage-and-dnb.md`; three versions of one piece heard unlabelled at one loudness, not beside
human tracks).

**R4. Harmony holds.** 1.5 to 2 bars or more per chord, 3 or 4 chords in a cue, often a vamp of one or two. Hold
the pad across a chord's bars instead of striking it again every bar. Wide rootless voicings over a root bass, one
tone held on top.
*Evidence:* flagged pieces held a chord 1.00 bar on average, human tracks 1.72. A lo-fi and a neo-soul piece kept a
chord-a-bar clock (1.08 and 1.1 bars per chord) and were the two band-palette pieces marked AI in their round. A
tech house piece held its pad across bars in its last round on purpose. A vamp needs a strong riff and a real
build: a UK garage piece on a one-chord vamp matched its numbers and was "pretty naive".

**R5. The lead rests; library music repeats.** Human leads play in under half the bars. Human library tracks repeat
a 2- to 4-bar phrase almost exactly for 8 to 16 bars and change by adding or removing whole layers. Too much
variation is its own tell.
*Evidence:* flagged pieces had a lead in 63 % of bars (human 28 %) and 27 to 83 per-bar conditionals in the code;
a piece that varied every bar was the least human of its round.

**R6. No fixed genre form template.** The form comes from the use of the video, written as your own plan in bars
(`method.md` 3.2). The genre pages give ranges and several shapes; vary them. Do not hold every part from the
first bar to the last: rest whole layers for bars at a time.
*Evidence:* a chill house piece followed a house template bar for bar (intro 1-4, loop 5-12, move 13-16, loop and
a saved layer 17-23, a hit): "it sucks"; pad, keys and riff were on for 21 of its 22 bars. A tropical house piece
with a thin start, drums at bar 5, bass at bar 9 and a 2-bar drop was picked over a human track.

**R7. Seams sized to the seam, a different device each.** Mark 8-bar seams (a fill, a crash on the downbeat, a
short gap before the biggest move), each device once; 2 to 4 ear-candy moments in a cue. Nothing at a 4-bar seam.
*Evidence:* flagged pieces put a crash on the section downbeat in 13 of 16 takes and a reverse cymbal into a
section in 15 of 16.

**R8. Rhythm: the whole kit swings, the bass leaves the kick its slots, the snare is more than a backbeat.**
*Evidence:* "it's the rhythm that makes the music sound AI": every part on one 2-bar cell (co-variation across parts
0.46, human 0.18), only the hats swung (swung human tracks swing the kit: hats 33, snare 38, kick 23 ms), the bass
on 84 % of kicks (human 10 to 35 %), no off-beat snare and no ghosts. A tech house piece rated 5 put one swing (odd
16ths 27 to 33 ms late) on every part but the kick.

## Ending

**R9. Endings are natural.** A fade of the music that keeps playing, a soft resolution, or a phrase end that rings
out. A big designed final hit (an impact, a sub drop, a stop, a dub echo) only when the cue calls for one: a trailer,
a reveal on the payoff. Then one plain hit.
*Evidence:*
- The listener, unprompted, twice in one round: "the ending part of ai-made usually very deliberate, not as natural
  as human-made" (a hopeful cinematic piece, rated 5, that lost the pick); "I almost think C is human made until I
  hear the ending part" (a tech house piece whose final hit had a sub drop and a dub echo of the riff).
- Every brief, and this skill, once asked for a designed ending ("a last hit that rings, or a hard stop"), and
  producers wrote one even where the genre fades. Of 60 human library tracks measured, 29 fade, 15 ring out and 16
  end hard; of the 9 cinematic ones, 7 fade.
- In the blind tests the human clip was cut at the piece's length and faded over its last 2 s, so the human side
  always ended in a fade of continuing music.
- The exception that passed: a hybrid trailer for a product reveal ended on a trailer impact, a big drum and a
  short tutti, and was taken for the human track.
Code for each ending: `engine-controls.md` section 3, "Endings".

## Sound

**R10. Clarity over realism.** Close and dry enough to be crisp, never dead; realism from performance and
arrangement, never from rooms, saturation or noise.
*Evidence:* "it's more clear"; a version with rooms and glue on everything was "like recorded in a live house";
"A I would more like to put in the video cause it's clear". Drying everything to zero is also a tell.

**R11. Genre-idiomatic, crisp sources.** Electronic genres use the drum machines (`.bank("RolandTR909")`,
`RolandTR808`, `LinnDrum`, `vos909`, `vos808`, `vos80s`, `vosclean`); the acoustic `kit_*` sounds only in acoustic
genres. No General-MIDI pads or choirs, no sung voices, no noise beds (`vinyl_crackle`, `tape_hiss`, `room_tone`),
no shaker or maraca rattle in house.
*Evidence:* "the issue is on pad + choir" (`gm_pad_warm` and `gm_choir_aahs` under a deep house piece); "the human
voice is a little bit fake"; an acoustic hat "not common in electro"; "don't like the Maraca sound".

**R12. Synth parts are designed patches.** Two or three oscillators at unequal detune, a modelled filter with key
and velocity tracking, movement inside the note, a modelled chorus (`patches.md`). The default house, tech house,
tropical and chill bed is the jpsaw + OTA + Juno-chorus pad (`patches.md` 3.1). The chillwave Juno pad (a saw
with a sub oscillator on one side, a pulse with PWM on the other) sat in a piece marked AI and is not a default
(`patches.md` 4).
*Evidence:* designed patches gained one point on four of four pieces with the notes unchanged. The jpsaw bed was the
pad of the tropical house piece picked over a human track and of two tech house pieces that passed or scored 5.
Both failed chill house pieces used the chillwave pad, because an earlier version of this skill called the jpsaw
bed "used sparingly ... not heard" and pointed to the chillwave pad as "a warmer pad".

**R13. No `pluck:*` model on a hook** unless you render a recorded or designed alternative beside it and give a
reason. *Evidence:* a chill house hook on `pluck:nylon`, kept although its producer noted it had "no listener
verdict": "the synths part sounds too ai". Designed alternative: `patches.md` 3.5 (a VA pluck); recorded: guitars;
modelled and passed: `modal:marimba`.

**R14. Sampled players carry a piece where the genre allows; play them idiomatically.** Guitar with
`guitar_hammer`, `guitar_chuck`, `guitar_mute`, strums, two takes 11 ms and 5 cents apart; bass with slides, ghosts
and varied lengths; keys with `strum` and pedal.
*Evidence:* "the guitar does not sound like a guitar" (a single keyboard-like line); a nu-disco piece passed on a
chicken-scratch guitar with dead strokes in two takes.

**R15. Performance on every part.** Per-instrument micro-timing (snare or clap a few to 25 ms late in laid-back
genres, hats slightly ahead or swung, the melody a hair ahead), 3 or 4 velocity levels, ghost notes, `veltone`,
round robins (`rr`).
*Evidence:* "like a new English speaker saying words one by one", for pieces with none of it; the version with it
was more human on every piece.

**R16. CC0 only for a CC0 release.** No `rhodes` (`gm_epiano1`), `salamander`, `choir_aah`, `choir_ooh`, `vox_ooh`,
`vox_chop_f`, `vox_phrase`, `vox_breathy`. `--set cc0` stops at them.
*Evidence:* licence (a CC BY sound needs its credit wherever the piece is heard). The musical cost: feel-good pop
fell from 5 (recorded guitars and `salamander`) to 3 with CC0 sounds alone ("a little naive and flimsy"): there is
no CC0 jangly electric guitar.

## Process

**R17. Loop first, then at least three real rounds.** The loop round finds levels and gaps (a loop round once found
the clap 22 dB and the hats 33 dB under the kick). Each round after it is a full render, the check, a reading of the
facts file against the plan, and what a top producer would change.

**R18. Every written doubt leads to an action.** Render the alternative beside the doubted part, measure, record
the choice. *Evidence:* a chill house producer listed six doubts, including the exact parts the listener later
named, and acted on none. A tech house producer acted on all seven of theirs ("did the move land?": measured 2.6
dB between blocks, held the bass back to bar 9, 7.1 dB) and the piece was rated 5.

**R19. The numbers are necessary, not sufficient; never spend a round only on check rows; where numbers and taste
disagree, choose taste and say so.** Judge each number against the genre's range, not a single value.
*Evidence:* a UK garage piece met its numbers and was "naive"; a generation that passed the gate at 91 % was
unusable; three "rounds" that fixed rows in two and a half minutes belonged to a piece heard as "it sucks", and the
gate passes that piece with no fails.

**R20. Do not rewrite what works.** Revising, fix only the measured gaps. *Evidence:* two pieces near their target
got worse when everything was rewritten.

## Notation traps that changed what was heard

Full list in `notation.md`. The ones that reached the listener:

- **Swing first, shift after** (`.swingBy(...).late(...)`), or the wrong notes swing.
- **Drum and one-shot cells at `'c2'`**: a note on an unpitched sample transposes from C2, so `'c3'` plays an octave
  up and half as long. Several worked examples wrote `'c3'`, and the listener heard those drums that way. Decide on
  purpose and say which.
- **`arrange()` loops**: end every part's form in silence, or the first section restarts under the ending.
- **The render does not fade**; **a missing sound is silent**; **`.gain()` sets, it does not multiply**.
