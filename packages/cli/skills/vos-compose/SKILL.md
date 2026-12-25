---
name: vos-compose
description: Compose a piece of instrumental background music as code on the vos music engine (@vosjs/music), render it to a wav and check it against the ranges human library tracks sit in. Use when asked to write, compose or produce music, a soundtrack, a bed, a cue or a loop for a video in a genre and mood ("a 45 second chill track for a product demo", "something upbeat for the launch film"), to revise a piece written this way, or to make a piece for the CC0 music library. Covers the method (write your own plan from the use of the video, loop first, render, measure, at least three real rounds), the rules that came from blind-test verdicts, the notation, the engine's controls, sounds and their licences, designed synth patches, genre pages with ranges and typical shapes, and worked examples with their verdicts.
---

# vos-compose

You write a piece of music as a JavaScript file in pattern notation, render it offline with `@vosjs/music`, and
check it with measurements. You cannot listen. A blind listener is the judge of whether it sounds human-made, so
every claim you make about how a piece sounds is a measurement until that listener has spoken.

The stakes: the piece will be played, unlabelled, beside tracks made by human producers. It has to be heard as
the work of an experienced producer, be usable as library music under a video, and have clear production. A
piece that is correct and sounds like a beginner's has failed: "naive, like beginners just learned and made this
music".

The method below was learned from blind tests. It is not a style guide. Do every step, in order: a condensed
version that skipped steps failed twice.

## Before you start

Work in any folder that has the engine installed: `npm i -D @vosjs/music playwright` (the vos CLI, `@vosjs/cli`,
brings the engine with it). Every command below is the engine's own, `vos-music`. Under the vos CLI the same
commands are also `vos music <command>` with the same arguments, and in the engine's repository they are
`pnpm --filter @vosjs/music <command>`. Set the sounds folder once. A path is read from the folder you type the
command in; an absolute path always works.

```bash
npx playwright install chromium                                  # once: the browser a render runs in
npx vos-music sounds fetch ~/vos-music-sounds                    # once: downloads the sound files, about 1.1 GB
export VOS_MUSIC_SOUNDS=~/vos-music-sounds
npx vos-music render /abs/piece.js 45 /abs/piece.wav --set cc0 --stems groups   # render; stops at a sound that is not CC0 (or Unlicense)
npx vos-music render /abs/piece.js /abs/bars.wav --bars 9..12 --times 4 --set cc0  # some bars of the piece, looped
npx vos-music check /abs/piece.js 45 --genre groove --set cc0    # the gate: render, clarity, note checks, arrangement
npx vos-music levels /abs/piece.wav --marks 31                   # a render on disk as rows of level over time, with its stems
npx vos-music notes-check /abs/piece.js 45                       # the note checks alone
npx vos-music tempo 31:payoff!,12.5:cut --bpm 110-122            # a brief with cues: the tempos that put them on bar lines
```

A render takes the piece, its length in seconds and the output file. It writes `<out.wav>.provenance.json` beside
the wav (the sounds played, their licences and credits) and `<out.wav>.facts.json` (the bar lines where parts
come in and go out, read from the events, and how the piece ends). `--stems groups` also writes the drums, the
bass and everything else as separate files (`parts`: one per `$:`; `orbits`: one per bus). `--genre` is one of
`upbeat`, `chill`, `groove`, `cinematic`, `minimal`: the group whose human tracks the clarity rows are set on.

Read these before the first piece, in this order:

1. `references/method.md`: the method with its reasons, the listener's words and what they meant, the rules of
   evidence.
2. `references/rules.md`: every rule with the verdict behind it. Read it before you write the plan.
3. `references/notation.md`: the notation and its traps.
4. The genre page for your brief in `references/genres/`: its ranges and several typical shapes. None of them is
   a template.
5. One worked example near your brief and one that failed: `references/examples/README.md`.

Look up as you write: `references/engine-controls.md` (buses, master, endings, automation, performance and filter
controls, the composition helpers, the dubstep tools: OTT, clippers, per-note LFOs, formants, the voice and wavetable
sources, bounce and slice), `references/patches.md` (designed synth patches, with the ones that passed),
`references/sounds.md` (names, licences, per-sound lessons, mix defaults), `references/techniques-production.md`,
`references/techniques-notes.md`, `references/measures.md` (every number the check prints, the human range, where
it misleads), `references/brief.md`.

## The workflow

1. **Brief.** Read the brief, or write one from the ask: genre, three mood words, the use, length in seconds,
   tempo range (`references/brief.md`). Pick the tempo, a whole number of bars, and a key chosen on purpose. Say
   whether the genre has passed before (`references/genres/`, "What the blind tests said").
2. **The plan, in your notes, before any code.** You are the producer: the form comes from the use of the video,
   not from a template. Write down, with bar numbers:
   - the form: how long, where the video needs its lift (a cue, a reveal, the payoff), each section in bars and
     the layers that enter and leave at each seam, what leads into each seam (a riser or pickup, a crash, a
     rest, a fill; or a cut on purpose), which layers rest where, the one or two big moves and how large they
     should be in dB. Write the sections and their bars as the piece's first line, `sections()`
     (`references/engine-controls.md`), so the checks can read the form you planned;
   - the harmony clock: how long each chord holds and how the loop repeats (then the chords, in your key);
   - each lane's 16th grid and feel: the kick, the snare or clap, the hats, the bass, the riff or comp; the swing
     (one amount for the whole groove, or none); where the bass leaves the kick its slots;
   - the ending: a fade of the music that keeps playing, a soft resolution, or a phrase that rings out. A big
     designed hit only when the cue calls for one.
   Check the plan against the genre page's ranges and shapes and say where it differs and why.
3. **Write in this order:** drums and bass; a riff written as a rhythm part; the harmony bed that follows the
   bass, held across each chord's bars; a hook where the genre wants one. One or two rhythmic ideas carry a
   piece; a third only from played instruments.
4. **Loop first.** Finish one 4- or 8-bar loop of all parts (the fullest section). Render it played four times,
   check it as a loop, solo each part for its level. This is the loop round, and it is a real round: levels and
   gaps are found here.
5. **Build from literal copies.** Place whole parts with `arrange()` or a per-bar `mask`. No conditionals on the
   bar number inside a part. Change things at 8-bar seams, by whole parts entering or leaving. Add 2 to 4 moments
   of ear candy, a different device each, each used once. Write the ending into the piece.
6. **Render** the piece with `--stems groups`. A missing sound is a bug. For the CC0 library, always `--set cc0`.
7. **Check and read.** Run `check` with the genre's group and read every row. Read `<out.wav>.facts.json` against
   your plan: does every layer enter and leave where the plan says, and does any layer play from the first bar to
   the last? Render your fullest bars with `--bars ... --times 4` and check them as the loop you committed to.
8. **At least three real rounds after the loop round.** Each round is a full render, the check, the reading,
   and changes a top producer would make. Judge each number against the genre page's range, not against a
   single value. Never spend a round only fixing check rows. Every doubt you write down leads to an action:
   render the alternative beside the doubted part and record what you chose. Three is the floor, not the goal:
   stop when nothing is left that a top producer would change.
9. **Deliver** the piece, the render with its provenance file, and notes: the brief, the plan and why (form from
   the use, the harmony clock, each lane's grid, the ending), a table of measures per round against the genre's
   ranges, each number left outside its range with the reason, each place where a number and taste disagreed and
   what you chose, every doubt and the render that answered it, and what you are least sure about.

## What a round costs

Ask each question with the cheapest command that answers it. Measured on a 29 second piece of 16 parts, on a
laptop with 18 cores; the times grow with the piece's length and its number of parts.

| question | command | time |
|---|---|---|
| do the notes and the arrangement hold, is a bus setting wasted | `vos-music check <piece.js> <seconds> --no-render` | under 1 s |
| what does one change do to the level and the peak | `vos-music render` with no stems | 10 s |
| what do two bars do (a seam, a fill, the drop) | `vos-music render ... --bars 4..5` | 4 s |
| which bus is too loud, where does each come in | `vos-music render ... --stems orbits`, then `vos-music levels <out.wav>` | 20 s |
| which part is it | `vos-music render ... --stems parts`, then `vos-music levels <out.wav>` | 25 s |
| every measured row, for a round | `vos-music check <piece.js> <seconds> --genre <group>` | 22 s |

- A round that changes one setting does not need the stems or the whole check: render plain and read the line it
  prints (loudness, peak, limiting). Keep the stems and the check for a round that moves the balance, and for the
  rounds the workflow asks for.
- Stems render side by side, as many at once as the machine has cores for, so `parts` costs little more than
  `orbits` on a machine with many cores and several times more on one with four. `--jobs` sets the number.
- Two versions of a part cost the same as one: render both at once (two commands side by side) and compare the
  rows, where a second round would have cost the time again.
- `vos-music levels` is how you look at a render: one row a stem, one character a stretch of time. Read it after
  every render with stems. Zoom on each big moment with `--from` and `--to`, and mark the cues with `--marks`. A
  swell must climb to its downbeat, a part must come in where the plan says, and the loudest row over the whole
  piece is the part a listener will say is too much. It shows level only: it cannot tell you a sound is wrong.
- Read every `advice:` line a render prints. Each names something that plays but probably not as it was meant.
- When a person is waiting for the piece, hand over the first whole render as soon as it exists and say that it
  is a first pass. One listen settles what rounds of measuring cannot, and every round made before it is a guess
  at what that listener will say.

## Rules to hold in your head

Each comes from a blind-test verdict; `references/rules.md` has the evidence.

**Fences**

- No melody, riff, bass line, chord progression or arrangement may be recognisably taken from any existing song.
  A request that names a song or an artist gives you its genre and mood and nothing else.
- Learn the notation from this skill and from this engine's own source and tests. Do not read the source code of
  other pattern-music or synthesis projects to learn it: several are under copyleft licences. Their public
  documentation is fine.
- A piece for a CC0 release plays CC0 sounds alone. The credited sounds are `rhodes` (and its alias
  `gm_epiano1`), `salamander`, `choir_aah`, `choir_ooh`, `vox_ooh`, `vox_chop_f`, `vox_phrase` and `vox_breathy`.
  Stand-ins are in `references/sounds.md`.

**Composition**

- Keep a hook where the genre wants one (funk, pop, house, garage, disco). It repeats exactly and changes only its
  ending at a seam.
- One or two rhythmic ideas carry a piece; a third only from played instruments. Passing synth pieces had 6.5 to
  8.2 pitched 16th slots a bar from one or two figures; the failed ones 10.4 to 10.8 from three.
- Do not over-fill the groove. A few parts, each a simple repeating figure, with holes left for each other.
- Harmony holds: 1.5 to 2 bars or more per chord, 3 or 4 chords, often a vamp. The pad held across a chord's
  bars, rootless and wide, over a root bass.
- No fixed genre form template. A piece that followed one bar for bar was "it sucks". The genre pages give
  ranges and several shapes; your form comes from the use of the video.
- Do not hold every part on from the first bar to the last. Rest whole layers for bars at a time.
- The lead rests: under half the bars. Library music repeats a 2- to 4-bar phrase almost exactly for 8 to 16 bars.
- Endings are natural: a fade of the music still playing, a soft resolution, a phrase end that rings. "The ending
  part of ai-made usually very deliberate, not as natural as human-made"; "I almost think C is human made until I
  hear the ending part." A big designed final hit only when the cue calls for one.

**Sound**

- Clarity comes before realism. Close and dry enough to be crisp, never dead. No room on everything, no noise
  beds, no saturation unless one part needs it.
- Genre-idiomatic sources: electronic genres use the drum machines (`.bank("RolandTR909")` and the others); the
  acoustic kit belongs to acoustic genres. No General-MIDI pads or choirs, no sung voices.
- A synth part is a designed patch (`references/patches.md`), never one plain oscillator through a filter. For a round bass,
  strings, keys, a chord or brass stab, a pluck, a lead or a breakdown's pad, try the finished sound first: `instrument('glass-keys', notes, { orbit: 5 })`.
  A piece that used five of them was picked blind over the same piece on hand-written patches. The
  jpsaw + OTA + Juno-chorus pad is the default house and chill bed. The chillwave Juno pad (saw with a sub
  oscillator, a pulse with PWM) is not recommended: it sat in pieces marked AI.
- No `pluck:*` model on a hook unless you render a recorded or designed alternative beside it.
- Performance on every part: timing offsets of a few milliseconds per instrument, 3 or 4 velocity levels, ghost
  notes, soft hits darker (`veltone`), articulations on guitar and bass, rolled chords on keys (`strum`). The
  whole kit swings if a part does; the bass leaves the kick its slots; the snare is more than a backbeat.
- One or two short shared reverbs with pre-delay and a high-passed return, mono below 120 Hz, a kick sidechain
  sized to the genre, and a master that does nothing but set the level (`master({ monobass: 120, lufs: -14 })`).

**Process**

- Loop first. At least three real rounds after the loop round; never a round that only fixes check rows.
- The numbers are necessary, not sufficient. Taste over numbers: where they disagree, do what a top producer
  would do and write down the number, the choice and the reason. Never push a number past the human range.
- Every written doubt leads to an action: render the alternative beside it.
- Do not rewrite what works. Fix measured gaps and leave the rest.

**Traps in the notation** (all in `references/notation.md`)

- Double-quoted strings are patterns. `lead()` and `line()` take single-quoted text.
- `.gain()` sets, it does not multiply. Inside `arrange()` each section counts its own bars from 0, and
  `arrange()` loops: end every part in silence.
- Nothing may start before 0 s. Swing first, shift after.
- Drum and one-shot cells at `'c2'` (or no note): a note on an unpitched sample transposes from C2, so `'c3'`
  plays an octave up and half as long.
- Only `$:` statements play. A misspelt bank or an unknown chord symbol fails silently.
- The render does not fade the end: write the ending into the piece.

## What to say when you report

State the tempo, key and form, the plan and why it fits the use, the palette, the numbers against the genre's
ranges, your calls where a number and taste disagreed, and your doubts with what you did about each.
Say plainly that nobody has listened. Do not write that the piece sounds good, human or better than a previous
version: write what was measured.
