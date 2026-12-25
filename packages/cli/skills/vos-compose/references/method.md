# The method

How a piece is made, why each step exists, and what the blind tests said. Read all of it once before the first
piece. `SKILL.md` holds the short form.

## 1. The target

A piece of instrumental background music that a person would put under a video, and that a listener hears as made
by an experienced human producer.

The stakes, in the order they are judged: the piece is played unlabelled beside human-made tracks of the same
request and must be heard as one of them; it must be usable as library music, so it sits under a video and can
be cut; and its production must be clear. You are the producer, not an assistant to one: the choices are yours,
and so are the reasons.

One listener judged every result this method rests on. The same five preferences came back in every round:

1. **Clarity over realism.** Offered a version that sounded more real and one that sounded clearer, the listener
   took the clear one for a video every time. Realism has to come from performance and arrangement, never from
   room sound, saturation or noise. Clear does not mean dull or dark.
2. **Genre idiom over generic realism.** An acoustic kit in an electronic genre is wrong even when it sounds more
   natural.
3. **Expensive harmony: layered, moving, wide.** One sound holding every chord note at a constant tone was heard
   as cheap, and once as a church organ. The harmony the listener liked was a blend of sources that moves inside
   each note and sits under the drums.
4. **Fluent production.** Pieces without fills, micro-timing, accents and moving filters were heard as "a new
   speaker saying words one by one".
5. **Composition and rhythm of an experienced producer.** With the sounds fixed, the remaining tell was structure:
   "very naive, like beginners just learned and made this music".

### The listener's words, and what they measured as

| the listener said | what it turned out to be |
|---|---|
| "clear", "punchy", "good sound quality" | less energy at 250 to 500 Hz, more at 1 to 2 kHz and 4 to 8 kHz, drums 1 to 2 dB forward, crisp transients, little reverb return, no noise between events |
| "not clear", "like recorded in a live house" | a room or hall on everything, saturation and glue on every bus, noise beds, an acoustic kit |
| "stifling" | over-darkened: the fix for harshness went too far |
| "cheap" harmony | a static synth layer, one source, too bright, too narrow, parts voiced too high |
| "takes too much space" | a pad as loud as the drums. A human harmony layer sits 2 to 3 dB under them |
| "like church organ" | fixed harmonics at a constant level, one sound on every chord note |
| "a little sharp, like retro electronic music" | vibrato on a pad, and two equal detuned saws per voice |
| "the guitar does not sound like a guitar" | a single-line part with no slides, mutes or hammer-ons: played like a keyboard |
| "the voice is a little bit fake" | sung samples used as lines and chops |
| "naive, like beginners" | a chord per bar, no committed loop, many short sections, a lead in every bar, the same transition at every seam, a square rhythm |
| "it is the rhythm that makes it sound AI" | every part on the same rhythm cell, swing on the hats alone, the bass on every kick |
| "chaotic, messy, not smooth" | too many independent rhythmic events: off-beat chops, call and response in every bar, swing on every part |
| "the synths part sounds too ai" | a hook on a `pluck` string model, a pad that had been marked before, on a template form |
| "clearly AI made ... terrible" | a schematic house form followed bar for bar, three busy pitched figures stacked from the first bar to the last |
| "the ending part of ai-made usually very deliberate, not as natural as human-made" | designed final hits and stops where human tracks fade, resolve softly or end on a phrase |
| "I almost think C is human made until I hear the ending part" | a final hit with a sub drop and a dub echo, after 46 s that passed |
| "a little naive and flimsy" | guitar pop without a real electric guitar (no CC0 one exists) |
| "I really like c this time. I would really use it in my videos" (picked over a human track) | a thin start, drums at bar 5, bass at bar 9, one riff as a rhythm part, no lead |

## 2. Why the method is plan-led and loop-first

Four ways of working failed before this one, and each failed in a way worth knowing.

- **Writing from a list of rules.** Told what good music contains (hook variation, approach notes, pushed changes,
  fills, ear candy), the producer put all of it in every bar. The piece that passed the most note checks was
  heard as the least human. Human tracks use each device rarely and repeat almost everything else.
- **Writing in sections from a schematic plan** (intro, A, A', break, A'', final chord). The bars looked human
  and the structure was a beginner's: a new colourful chord every bar, parts toggling every few bars, little real
  contrast. Half of those pieces passed.
- **Following a genre form template.** A chill house piece followed a house template bar for bar (intro 1-4, loop
  5-12, move 13-16, loop and a saved layer 17-23, a hit), with pad, keys and riff on for 21 of 22 bars and three
  busy figures stacked: "it sucks"; blind, "clearly AI made ... terrible". A template is one piece's form, and
  every piece written from it is the same piece.
- **Bending a piece to numbers.** One piece matched a human track's statistics on a one-chord vamp and stayed
  naive. Another reached a count of 16th slots with busy chops, lost its hook, and fell from 4 to 2.

What worked: a structure written down bar by bar before any code, shaped the way human tracks of the genre are
arranged (a thin start, whole layers entering and leaving at seams, one or two real moves, harmony that holds, a
lead that rests, a natural ending); new notes written inside it; the piece built from one finished loop; and the
render measured each round against the ranges human tracks sit in. Pieces written this way passed 5 times in 8,
against 4 in 8 for the same sounds without it, and the mean "would you use it" rose from 4.13 to 4.88 of 5. In the
CC0-only round they averaged 4.4 of 5 for "how human", and a trailer was taken for the human track.

Without a human track in front of you, the plan carries what you would have taken from one: the form, where each layer plays, the
harmony clock, each lane's grid, the ending. The genre pages give the ranges human tracks sit in and several
typical shapes. They are not templates: choose and vary from the use of the video.

## 3. The steps

### 3.1 Read or write the brief

See `brief.md`. A brief fixes the genre, the mood words, the use, the length in seconds, and a tempo range.
Everything else is yours to decide. If you were given one line, write the brief yourself and show it before
composing. Say in the brief whether the genre has passed before (the genre page, "What the blind tests said"):
a genre that never passed is an experiment, and the notes should say so.

### 3.2 Write the plan

In your notes, before any code, with bar numbers. This is the step that made pieces pass; do not shorten it.

1. **The form, from the use.** How long the piece is, in whole bars. Where the video needs its lift: the payoff
   of a reveal, a cut, the moment the product appears; with no cue, about half to two thirds of the way in. How
   the piece opens (something sounds in the first beat; the genre is clear within two bars). Each section in bars,
   and at each seam which whole layers enter and which leave. Which layers rest, and where: a human track rests
   whole layers for bars at a time, and the fewest layers in any bar is usually one to three. The one or two big
   moves and their size in dB between 4-bar blocks (the genre page gives the range: about 2 to 13 dB, 9 or more
   in upbeat genres). This form becomes the first line of the piece under its tempo, in your own names:
   `sections('groove 4 | band 8 | move 4 | vamp 7 | hit 1', { block: 8, phrase: 4 })`. It is a label and changes
   no note (`engine-controls.md`, "The sections of a piece"). A short bed reads well in blocks of 8 bars and
   phrases of 4; a dance track in 16 and 4, which is what the line means with no second argument. When a
   section moves in the plan, move it in this line too.
2. **The harmony clock.** How long each chord holds and how the loop repeats: 1.5 to 2 bars or more per chord,
   3 or 4 chords, often a vamp of one or two. Then the chords, in a key chosen on purpose.
3. **Each lane's 16th grid and feel.** Write the slots of the kick, the snare or clap, the hats, the bass and the
   riff or comp as 16-slot rows (`x . . . x . . .`), where each changes, and what the last bar of a phrase does.
   The swing: one amount on every part that plays the even 16ths, or none. Where the bass leaves the kick its
   slots (about one kick in five starts a bass note in human tracks). Where the snare plays off the backbeat.
4. **The density.** Count the rhythmic ideas: one or two carry a piece; a third only from played instruments.
   Count the pitched 16th slots a bar in the fullest section (the union over riff, comp, bass and pad): passing
   synth pieces had 6.5 to 8.2.
5. **The ending.** A fade of the music that keeps playing, a soft resolution, or a phrase end that rings out
   (`engine-controls.md`, "Endings"). A big designed final hit only when the cue calls for one.
6. **The way into each section.** For every seam, write what tells the listener it is coming: a part heard only
   in the bar or two before it (a riser, a reversed note, a pickup), a hit on its downbeat alone (a crash), a
   part that rests before it (the kick leaves beat 4, the hats out for a bar), or a fill. Use a different one at
   each seam where you can. A seam with none of these is a cut, and a cut can be right: choose it. The two plans
   below do this in words ("bar 8 a clap fill and the kick leaves beat 4", "a gap at the end of 14"). The
   "ways into a block" check reads the four from the notes. Read on three worked examples (`disco-funk`,
   `feelgood-pop`, `hopeful-build`, each with its header's form written as sections), it found one at 7 of their
   8 seams, and the eighth is a cut. No listener has compared a piece with its seams marked against the same
   piece without, so as a rule this is unheard: it describes pieces that passed, it did not make them pass.
7. **Against the genre page.** Lay the plan beside the page's ranges and shapes, and write where it differs and
   why. If it matches one shape bar for bar, change it to fit your use: that is a template.

What a plan looks like (two pieces that a blind listener rated 5 of 5 for "how human"):

> Minimal tech house, 48 s, 124 BPM, 24 bars. Bars 1-4: the riff with its ghost notes, the pad, a quiet sub, a
> rim on 2. Bars 5-8: kick, galloping swung 16th hats and the clap arrive; the bass stays sub-only; bar 8 a clap
> fill and the kick leaves beat 4. Bars 9-16, the move: the bass arrives whole, the hats switch to off-beat open
> hats, the riff thins to its accents, the pad's filter closes and opens across the 8 bars. Bars 17-22: the
> galloping hats return over the off-beats, the pad open, a low tom joins. Bar 23: hats and tom out for a bar.
> Harmony 2 + 4 + 2 bars (Bbm | Ab | Ebm); the riff keeps one pitch set under all three. One swing (odd 16ths
> about 27 ms late) on every part but the kick. (Its ending, a hit with a sub drop and a riff echo, was the one
> thing the listener caught: plan a fade or a phrase end instead.)

> Hybrid trailer for a product reveal, 50 s, 115.2 BPM, 24 bars. Bars 1-2: a pulse alone over a low string
> drone, its filter opening. Bars 3-6: big drums on a dotted figure, ticks, the sub pedal; the piano plays the
> hook's first two notes, soft. Bars 7-14: ticks and pulse out; the whole hook and the string chords over the
> pedal; a gap at the end of 14. Bars 15-22, the move: the bass leaves the pedal for the roots, the pulse back
> and open, drums in 16ths, horns, violins from 19. Bars 23-24: the reveal lands on one impact and a short tutti,
> then its ring. Harmony one 8-bar loop, two bars a chord, every change half a bar early.

### 3.3 Write in this order

1. Drums and bass: the groove.
2. A riff written as a rhythm part: few pitch classes, repeated notes allowed, mostly the same slots; double stops
   and an octave answer are fine.
3. The harmony bed that follows the bass: held across each chord's bars, rootless and wide.
4. A hook where the genre wants one (funk, pop, house, garage, disco), and a lead only for the bars the plan gives
   it.

No melody, riff, chord progression or arrangement may be recognisably taken from any existing song. Choose your
own key and chords on purpose: left alone, a model writes the same progressions in the same keys every time.

### 3.4 Loop first

Write one finished loop of 4 or 8 bars with all its parts: the fullest section of the plan. A `MODE` switch at the
top of the file (`'loop'` or `'cue'`) keeps the loop and the piece in one file. Render it played four times with
`--stems groups` and check it as a loop:

```bash
npx vos-music render /abs/piece.js 32 /abs/loop.wav --set cc0 --stems groups
npx vos-music check /abs/piece.js 32 --genre groove --set cc0
```

It should already use most of the 16th slots across its parts, leave the kick its slots, and hold the density the
plan set. Solo each part once (mute the others with `_$:`) and read its loudness: the hook 3 to 6 dB over the chord
layer, the chord layer 2 to 3 dB under the drums, a clap or snare nowhere near 20 dB under the kick (a loop round
once found the clap 22 dB and the hats 33 dB under it). The form rows will say a loop has no form: that is what a
loop is. A loop that is not right will not be rescued by an arrangement. This is the loop round, and it is a real
round, though it does not count as one of the three below.

Then build the piece from literal copies of that loop:

- Place whole parts with `arrange()` or a per-bar mask (`.mask("<0 0 1 1>")`). End every part's form in silence.
- No conditionals on the bar number inside a part. A part is a loop. The arrangement decides where it plays.
- Change things at 8-bar seams, mostly by whole parts entering or leaving.
- Ear candy: 2 to 4 moments in the whole piece, a different device each, each used once.

### 3.5 The ending is part of the form

Write the ending you planned into the piece: the render does not fade. A fade of the music still playing, on the
master fader over the last 2 to 4 bars; a soft resolution, the band thinning while the last phrase lands and
rings; or a phrase end. A big designed hit only when the cue calls for it, and then one plain hit: a sub drop, a dub
echo and a riff echo stacked on the last hit were heard as the deliberate ending of a piece that had passed as
human for 46 s. Of 60 human library tracks measured, 29 fade, 15 ring out and 16 end hard. Code:
`engine-controls.md` section 3, "Endings".

### 3.6 Render, check, read, revise

Every round is the same commands, on the whole piece:

```bash
npx vos-music render /abs/piece.js 48 /abs/piece.wav --set cc0 --stems groups
npx vos-music check /abs/piece.js 48 --genre groove --set cc0
npx vos-music render /abs/piece.js /abs/bars.wav --bars 9..12 --times 4 --set cc0 --stems groups
```

The last renders bars 9 to 12 as they stand in the piece, four times over: use it to check that a section is still
the loop you committed to. What rings past the last bar is cut at each repeat.

**Do at least three full rounds after the loop round.** A round is a full render, the check, a reading of the
facts file against the plan, and changes for what they showed. Three is the floor. In each round:

1. Read `<out.wav>.facts.json` against your plan first: the bar lines where parts enter and leave, how many parts
   play in each section, how the piece ends. Where does the plan rest a layer that the piece holds on? Where
   should it step and does not?
2. Read every row of the check. Judge each number against the genre page's range, not a single value. Pick the
   rows far outside the range.
3. Ask what a top producer of the genre would change. The check rows come along with those changes. **Never spend
   a round only fixing check rows**: three "rounds" that fixed rows in two and a half minutes were part of a piece
   heard as "it sucks".
4. Change the piece for those things. Do not touch what is in range.
5. Write the round into your notes: what was far, the cause in the code, the change, the measures table (yours
   per round, the genre's range).

See `measures.md` for what each row means and where it misleads.

The question to ask of every round: **does every layer play from the first bar to the last?** If every part plays
in every bar, the piece has no arrangement, whatever the mix level does. Take whole parts out where the plan rests
them, and bring them back at a seam.

Check what was rendered, not what you wrote:

- A missing sound is a bug. The render names it.
- Solo each part once and read its loudness. A part 30 dB under the rest is not in the piece.
- Render any sound that is new to you alone, at two pitches, before relying on it.
- Read the drum cells' pitch: a drum cell at `'c3'` plays an octave up and half as long (`notation.md`, traps).

**You cannot listen.** Every number here is a stand-in for an ear you do not have, and some will disagree with
what a producer would do. Where a number and taste disagree, choose what a top producer of the genre would do,
and write three things in the notes: the number, the choice, the reason. A four-on-the-floor kick reads as too
much energy on the beat, and stays. A pad kept 1.5 dB down for clarity can cost a row, and stays. What you may
never do is bend the piece to a number you believe is wrong for the music, or report a number as something heard.

**Every written doubt leads to an action.** If you doubt a sound or a part ("is the riff timbre sleek enough?",
"the pluck model has no listener verdict", "did the move land?"), render the alternative beside it, measure both,
and record what you chose and why. A producer once wrote six doubts, including the exact parts the listener later
named, and acted on none. Another acted on all seven of theirs, and the piece was rated 5. A doubt with no action is
not allowed in the notes.

Stop when three full rounds are done, the check has at most two rows outside their range for which you have no
reason, no layer is held on where the plan rests it without a reason, and nothing is left that a top producer
would change.

### 3.7 Deliver

Three things: the piece (`.js`, with a header comment: tempo, key, bars, the form with bar numbers, the harmony,
the ear candy, the buses), the render (`.wav`, with the provenance file the render writes beside it), and notes.
The notes are part of the work, not a report on it. They hold:

- the brief, and whether the genre has passed before
- the plan: the form from the use with bar numbers, the harmony clock, each lane's grid and feel, the density, the
  ending, and where it differs from the genre page's shapes and why
- tempo, key, bar count, the palette and its licences
- one table of measures per round: yours, the genre's range
- every number you left outside its range, with the reason
- every place where a number and taste disagreed, and what you chose
- every doubt, and the render that answered it
- **what you are least sure about**, and the line "Nothing here was listened to."

Write the doubts plainly. In the tests, a producer's doubts were often an accurate prediction of what the listener
then heard. A producer's confidence predicted nothing.

### 3.8 Pieces that passed, and why

The worked examples in `examples/` hold the pieces and their notes. Some that a blind listener took for
human-made or rated 5 of 5:

- **A hybrid trailer** (`examples/trailer-hybrid.md`), taken for the human track and picked over it: a pulse that
  rests for 8 of 24 bars, one big move, harmony two bars a chord, and a single impact for the reveal the cue was
  written for.
- **Minimal tech house** (`examples/tech-house.md`): a loop round that found the levels, the bass held back to bar 9
  so the move lands (the 4-bar block range went from 2.6 to 7.1 dB), one swing for the whole groove, a riff of one
  pitch set as a rhythm part, the jpsaw bed held across its chords. Its ending is the one to avoid.
- **A disco-funk groove** (`examples/disco-funk-rich.md`, rated 5: "more rich"): sampled players, an octave bass,
  one stab a bar before a 16th comp enters, a move of 2 + 2 bars.
- **A cinematic build** (`examples/hopeful-cinematic.md`): keys alone for 4 bars, drums and bass in together at
  one seam, the tonic saved for the end.

What they share: a plan written with bar numbers before any code; one loop finished first; whole parts entering
and leaving at seams; harmony that holds; and notes that say where a number was refused and why.

## 4. Guardrails

Each of these is a way the method itself failed.

- **Keep a hook where the genre wants one**: funk, pop, house, garage, disco. A cue in the genre without a lead
  does not mean the genre has none. A piece the listener liked lost its hook this way and fell from 4 to 2.
- **Do not over-fill the groove.** Fill the 16th slots with a few parts that each play a simple, repeating figure.
  Reaching a slot count with chops, call and response in every bar and swing on every part was heard as chaos.
- **The numbers are necessary, not sufficient.** A one-chord vamp can match a human track's statistics and be naive. A
  vamp needs a strong riff and a real build. No number supplies taste.
- **Do not rewrite what works.** When you revise an existing piece, fix its measured gaps and leave the rest.
  Twice a full rewrite of a piece that was near its target made it worse.
- **Do not compose to the numbers.** Write music, then measure, then fix what is far out.
- **Rules are limits, not a list of things to add.** Told what good music contains, a model puts all of it
  everywhere. `rules.md` says what to hold back as often as what to do.
- **When a number and this method disagree, follow the method and say so in the notes.** When a number and the
  genre disagree (a four-on-the-floor kick reads as too much energy on the beat), follow the genre and say so.

## 5. What made pieces sound human

- **Performance, per instrument.** Micro-timing: snare or clap a few to 25 ms late in laid-back genres, hats
  slightly ahead, the melody a hair ahead of the accompaniment. Accent maps with 3 or 4 velocity levels. Ghost
  notes. Soft hits darker and shorter (`veltone`). Round robin on repeated hits (`rr`).
- **Idiomatic playing.** Guitar with slides, hammer-ons, mutes and strums. Bass with slides, ghost notes and
  varied lengths. Keys with rolled chords (`strum`) and pedal. Synths with drift and a filter envelope that moves
  inside the note.
- **Seams marked, sized to the seam.** At an 8-bar seam: a fill into the new section, a crash or an impact on its
  downbeat, a short gap before the biggest move. A different device at each seam. Nothing at a 4-bar seam.
- **Continuous movement.** A filter, a send or a width that moves across a whole section.
- **Harmony that holds.** 1.5 to 2 bars or more per chord, 3 or 4 chords in a piece, often a vamp of 1 or 2.
  Wide pad stacks over a root bass. A common tone held on top through the changes.
- **A hook that repeats exactly** and changes its ending at a seam, nowhere else.
- **A lead that rests.** Human leads play in under half the bars.
- **Designed synth patches.** See `patches.md`. Engine defaults alone gained nothing in a blind test.

## 6. What made pieces sound AI-made

- **Sources heard as fake.** General-MIDI style pads and choirs. Sung voices as lines or chops. A guitar line
  played like a keyboard. Static synth tones: constant harmonics, constant vibrato, equal detuned pairs. See
  `sounds.md` for the names.
- **Murk.** A hall, plate or room on everything. Saturation and glue on every bus. Noise beds (vinyl, hiss, room
  tone). An acoustic kit in an electronic genre. Shaker rattles.
- **Over-correction.** Drying everything to zero space. Rewriting notes to pass the note checks. Varying every
  bar. Background music repeats: a 2 to 4 bar phrase almost exactly for 8 to 16 bars, changed by adding or
  removing layers. Too much variation is its own tell.
- **Beginner structure.** The measured differences between flagged pieces and human tracks:

| tell | flagged pieces | human tracks |
|---|---|---|
| a new chord every bar | 1.0 bars per chord, 7.5 changes per 8 bars, 6 roots | 1.7 bars per chord, 4.1 changes, 2 to 4 roots |
| nothing held between bars | bar-to-bar pitch-content correlation 0.04 | 0.60 |
| no committed loop | correlation with the bar 8 bars back 0.31; dozens of per-bar conditionals in the code | 0.85; none |
| schematic form | about 7 sections a minute; 4.2 toggles per part; 4-bar level range 3.1 dB | 3.6; 1.6; 8.4 dB |
| a lead always on, wandering | in 63 % of bars; 9.5 pitches; 4 % repeated notes | 28 %; 4; 26 % |
| the same transition at every seam | a crash on nearly every section downbeat, a reversed cymbal into nearly every section | one-off events |
| compact voicings, a wandering bass | pad span 10 semitones; bass range 17 | 22; 6 |
| a square rhythm | 10 of 16 slots used; 0.58 of drum energy on the beat | 11 to 15; 0.44 |
| swing on the hats alone | hats 20 ms, kick 0, bass and lead straight | a swung track swings the whole kit |
| the bass on the kick | 0.34 of kicks start a bass note, up to 0.84 | 0.19 |
| a backbeat-only snare | off-beat snare share 0.07, no ghosts | 0.22 |
| every part on one cell | co-variation across parts 0.46 | 0.18 |

## 7. Rules of evidence

You cannot listen. Hold to these, in the notes and in anything you report.

1. **Every judgement you make is a measurement.** Write "the return sits 24 dB under the onsets", not "the reverb
   sounds clean". Nothing sounds better until a blind listener says so.
2. **The numbers are necessary and not sufficient.** They find defects and distance from the human range. They
   cannot tell naive from good: pieces that passed every check were unusable, and a passing piece fails several
   note checks.
3. **Change one thing per test.** If you want to know whether a patch, a mix move or a rhythm helped, change that
   and hold everything else: every note, every other sound, each part's level within 1 dB measured solo, and its
   place in the stereo field. A test that changed notes, drums and rooms at once came out worse and nobody could
   say why. Where you can, include a control: two identical versions should be rated the same.
4. **A blind test needs a fair opponent.** The human tracks a piece will be heard beside are never studied,
   measured or imitated for it. In the tests the human clip was cut at the piece's length and faded over its last
   2 s, so the human side always ended in a fade of continuing music.
5. **A verdict has two halves.** "Would you use it" and "is it AI-made" are separate questions and came apart
   often: several pieces were rated 5 for use and still marked.
6. **Ask what gave a piece away.** A mark is the measure. The reason is the lesson. Without a reason, every
   explanation is a hypothesis: write it as one.
7. **Check the tool before blaming the music.** A missing sound, a stale render, a part an octave low: look at the
   events and the rendered file before changing notes.
8. **A measure is a reading too.** A chord row is a fitted chord and misses short turnarounds, a part played
   late can count in the next bar, a role is guessed from a sound's name. Know your own parts, and trust what
   several rows agree on.
9. **Where a number and taste disagree, a top producer's choice wins, in writing.** The number, the choice and
   the reason go in the notes. Silence about a refused number is the failure, not the refusal.

## 8. Failure modes of a model as producer

Know your own defaults.

- Reporting a measurement as if it were heard.
- The same progression shapes and keys every time, and ambient by default. Choose the key and the chords on
  purpose, per piece.
- Applying every good device everywhere.
- Gaming a measure: widening a part to pass a stereo check, filling slots to reach a count, rewriting notes until
  the note checks pass.
- Rewriting what works when asked to improve it.
- The same crash and reversed cymbal at every seam.
- Trusting a sound's name. A name is not proof of the instrument: render it alone.
- Every part on from bar 1. Asked for a full piece, a model fills every bar with every layer. Human tracks rest
  whole layers for bars at a time.
- A designed ending: a final hit with a sub drop, a riser and an echo, where human tracks fade or let a phrase
  ring.
- Following a template, a prompt's example or a worked example's form bar for bar.
- Doubts written down and left alone. Every doubt gets a render beside it.
- Stopping after one clean check. The first render that passes the gate is the first round, not the last.

## 9. Open questions

Not everything is known. These were unresolved when this was written:

- Quiet, mid-tempo pieces on electric piano, jazz guitar and finger bass (lo-fi, neo-soul) were flagged more than
  any other palette, twice with a chord-a-bar loop. One such piece with a chord a bar passed on other sounds. The
  cause may be the clock, the sounds or the comping.
- A calm electronic piece with weak contrast and drums on the beat was flagged. Contrast is the leading suspect.
- A one-chord vamp that matched its numbers stayed naive. What makes a vamp work is a riff and a build, and no
  measure here reads either.
