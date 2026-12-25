# The measures

What the commands print, what each number means, the range human library tracks sit in, and where each number
misleads. Every row is advice with a number. None blocks a piece. You decide, and you write the reason down. Judge a
number against a range (section 5 and the genre pages), never against a single value: the numbers are necessary,
not sufficient, and a piece can meet every row and be "pretty naive".

## The commands

Run them from the engine repo root with `VOS_MUSIC_SOUNDS` set to the folder of sound files. A path is read from
the folder you type the command in; an absolute path always works.

```bash
export VOS_MUSIC_SOUNDS=/path/to/sounds

# render: writes the wav and <out.wav>.provenance.json beside it
npx vos-music render /abs/piece.js 45 /abs/piece.wav --set cc0
npx vos-music render /abs/piece.js 45 /abs/piece.wav --set cc0 --stems groups

# the gate: the render, clarity, the note checks, the arrangement measures
# (it renders the piece five times side by side, about 15 s; --genre names the group of human tracks the clarity
#  rows are set on: upbeat, chill, groove, cinematic, minimal; --no-render skips the audio rows)
npx vos-music check /abs/piece.js 45 --genre groove --set cc0

# some bars of the piece, as they stand in it, played four times: a section checked as the loop it should be
npx vos-music render /abs/piece.js /abs/bars.wav --bars 9..12 --times 4 --set cc0 --stems groups

# the note checks alone
npx vos-music notes-check /abs/piece.js 45
```

The exact layout of what `check` prints may change. Read what is printed. Do not write a parser around it.

### What the render tells you

- Integrated loudness and true peak, the gain the master applied, and how much the limiter worked.
- The licences of the sounds played, and the credits a credited sound requires.
- **Missing sounds**: a name with no file. A missing sound is silent in the wav and the command fails. Fix the
  name. It is never acceptable in a delivered piece.
- With `--set cc0` the render stops at a sound that is not CC0 or Unlicense (public domain) and names it. A piece for a CC0 release is always
  rendered this way. Replace the sound (see `sounds.md`), do not drop the flag.
- With `--stems groups` it also writes drums, bass and everything else as separate files (`parts`: one per `$:`,
  `orbits`: one per bus), for level and balance checks. The stems add up to the mix as it stood before the limiter.

The render does not fade the end. Whatever is sounding at the last second is cut.

### What the facts file tells you

A whole render writes `<out.wav>.facts.json`: the tempo, where the bars fall, the stretch that comes round, every
bar line at which a part comes in or goes out (with how many parts play from there), and how the piece ends. It is
read from the events, so it is exact. Read it each round against your plan: it is your own layer map. If the count
of parts never falls, every layer plays from the first bar to the last.

### Per-part levels

Solo each part once (mute the others with `_$:`), render a few bars, and read the loudness the render prints.
Targets from the passing pieces: the hook 3 to 6 dB over the chord layer; the chord layer 2 to 3 dB under the drums
("a pad as loud as the drums takes too much space"); a clap or snare nowhere near 20 dB under the kick. A filter or
`drive` change moves a part by several dB: level it again after one.

## 1. Loudness and peak

By default the master keeps the mix at the level it was made, trims it so the limiter never works more than 3 dB
(`maxgr`), and holds true peaks under -1 dBTP (`ceiling`). A loudness target is opt-in: `master({ lufs: -14 })`
brings the piece to that level. The worked examples that set one write `master({ monobass: 120, lufs: -14 })`.
`lufs` is met before the limiter, so a file that is limited lands under it; when a brief asks for an exact level, set
`loudness` instead, which is the level of the finished file. Add nothing else to the master unless a row tells you to.

- If the limiter works hard (several dB), the mix is too peaky or one part is far too loud. Fix the part.
- A quiet intro is allowed. Note it as a doubt if the first bars sit far under the rest.

## 2. Clarity

Five checks guard the listener's first preference without a listen. They were set on pieces the listener called
clear.

| check | range | what it catches |
|---|---|---|
| reverb return 50 to 300 ms after onsets | 20 dB or more under the onset | a wash. Much more than 30 dB under is dead: raise the sends |
| share of energy at 200 to 500 Hz | no higher than the human median of the genre (measured medians: upbeat 14.5 %, groove 14.9 %, chill 16.2 %, minimal 13.4 %, cinematic 9.6 %) | mud. Cut the buses that crowd it, by 2 to 6 dB near 250 to 400 Hz |
| drum crest | 15 dB or more | drums squashed by compression, saturation or a room |
| 4 to 16 kHz floor between events | under about -40 dB in genres without a noise bed | hiss, ringing hats, a reverb on noise |
| left to right correlation of the mids and highs | no more alike than the widest fifth of human tracks in the genre | a narrow mix: get width from pairs of parts panned apart, which keeps a mix clear, before chorus and reverb, which cost it |

Where they mislead:

- The drum crest limit was set on drums separated from a finished mix. Measured on the engine's own drum stem
  the same piece reads up to about 1 dB lower, so a miss by a decibel is not a finding.

- A matched band share can come from hiss as easily as from transients. That is why the floor is measured between
  events.
- A sustained piano and strings piece misses the floor and the crest by nature: the floor is the instruments
  themselves. Say so and keep the short hall.
- Drying everything until the checks pass is its own tell. Close, not dead.

## 3. The note checks

Pass or fail checks on the piece's exact events, about 28 rows for a typical piece (26 kinds of check; voice
leading prints one row per chord part): the hook and its variation, phrase starts and breaths, the climax, steps
and leaps, range, note lengths, voice leading, the bass line's approaches, pushed chord changes, how many elements
sound at once, repeats, and the ending. Each row prints its number and its target. Parts are recognised by their sound names, or by a comment `// part: <role>` above the part.

Useful flags when the roles are read wrongly: `--parts lead=brass,bass=bass` names the roles, `--chords "Am F C G"`
gives the chords, `--style ambient` relaxes the groove rows.

**These are advice, and weak advice.**

- Worked examples that passed the blind test fail 9 to 11 rows each. Passing them all made pieces less human.
- They reward variation everywhere. Human background music repeats.
- They cannot see some intended variation, such as a changed ending played by another part.
- Use them to find gross errors: a parallel octave between bass and lead, a voicing that jumps, a lead with no
  rests, nine elements at once. Never rewrite notes to turn a row green.

## 4. The arrangement measures

These are the measures that found the beginner structure. `check` prints yours and the target. Section 5 gives the
ranges human library tracks sit in, by group.

### Harmony

| measure | target | meaning |
|---|---|---|
| bars per chord | 1.5 or more | how long a chord lasts. A chord a bar reads as a beginner |
| chord changes per 8 bars | 5 or fewer | |
| distinct bar-chords | 4 to 5 or fewer | how many different chords the bars carry |
| bar-to-bar pitch-content correlation | 0.15 or more | whether something is held from bar to bar |
| chord roots in the piece | 2 to 4 | |

### Repetition

| measure | target | meaning |
|---|---|---|
| pitch-content correlation with the bar 8 bars back | 0.75 or more | a committed loop |
| drum bars equal to the bar 4 bars back, exact / varied | 0.4 or more / 0.2 or less | the kit repeats |
| harmonically new bars | 0.25 or less | bars unlike any before them |
| a part's bar equal to its previous bar | 0.3 or more | |
| per-bar conditionals in the code | about 0 | a part is a loop |

### Form

| measure | target | meaning |
|---|---|---|
| sections per minute | 4 or fewer | |
| toggles per part / re-entries per 8 bars | 2 or fewer / 1.5 or fewer | parts do not switch on and off |
| share of entries on the biggest entry bar | 0.4 or more | one big move, not many small ones |
| 4-bar block level range | 2 to 13 dB; 9 or more in upbeat genres (section 5 by group) | real contrast |
| fewest stems in a bar; bass-off share | 1 to 3 stems; the bass out somewhere in most cues | a thin place exists |

### Rhythm

| measure | target | meaning |
|---|---|---|
| composite 16th slots | 11 or more of 16 | across all parts, how many slots of the bar are used |
| drum energy on the beat | 0.5 or less | not square |
| bass slot entropy | 3.6 bits or more | the bass uses varied slots |
| lead and chord notes off the 8th grid | 0.35 or more | syncopation |
| kicks that start a bass note | 0.1 to 0.35 | the bass leaves the kick its slots |
| snare ghosts; off-beat snare share | 0.1 to 0.25; 0.10 to 0.32 | more than a backbeat |
| hat rhythm equal to 4 bars back; hat density variation | 0.75 or more; 0.3 or less | the hats are steady |
| co-variation across parts | 0.30 or less | the parts do not all change together |
| lead onsets that coincide with a chord onset | 0.35 or less | the lead moves between the chords |

### Melody and register

| measure | target | meaning |
|---|---|---|
| lead bar coverage | 0.4 or less | the lead rests |
| top-line pitch classes per 4 bars | 5.5 or fewer | a riff, not a wander |
| repeated-note share; leap share in the lead | 0.15 or more each | |
| ear candy | each device at most once | |
| pad span; span of the non-drum, non-bass layer | about 20; about 27 semitones | wide voicings |

### Where they mislead

- **One human track can sit outside the targets.** Human tracks with a chord a bar exist, and a piece with one was
  liked. When the genre and a target disagree, follow the genre, write it down, and name it as a doubt.
- **The genre can contradict a target.** A four-on-the-floor kit reads 0.6 to 0.7 on the beat. A disco octave
  bass starts on most kicks. A guitar-pop riff plays in every bar. Keep the genre.
- **Chord measures depend on voicing.** The same chord durations measured from 1.0 to 2.0 bars per chord as the
  voicings changed. Short turnarounds are not counted at all. Trust your written harmony when the events agree
  with it.
- **Matching every number makes a bad piece.** One piece matched a human track's numbers on a one-chord vamp and
  stayed naive. One reached its slot count and was heard as chaos.
- **A short piece has no 8-bar repeat.** Eleven bars with an intro and a tag cannot score on the 8-bar measures.
- **Timing offsets leak across bar lines.** Parts played 15 ms late with swing can put a pickup's root in the next
  bar's count.
- **A stereo measure rewards widening.** A part widened to pass a check can sound seasick. Widen by doubling a
  part as two takes, not by an effect.

## 5. The ranges human library tracks sit in, by group

Measured by this engine's analysis on 49 human-made CC0 library tracks (12 upbeat, 12 groove, 12 chill, 6
cinematic, 7 minimal), from their audio: drums, bass and the rest separated, the first two minutes read bar by bar.
Each cell is the middle 80 % of the group (the 10th to the 90th percentile), with the median in brackets. Use them
as targets with room in them: a number inside the range is human; a number outside it is a question for the notes,
not an order.

| measure | upbeat | groove | chill | cinematic | minimal |
|---|---|---|---|---|---|
| tempo, BPM | 101 to 140 (120) | 95 to 128 (113) | 91 to 143 (109) | 102 to 147 (136) | 87 to 127 (120) |
| 4-bar block level range, dB | 2.8 to 14.9 (5.0) | 0.3 to 9.0 (1.2) | 0.2 to 6.4 (1.1) | 2.0 to 28.9 (2.9) | 0.3 to 10.7 (1.2) |
| fewest stems in a bar, of 3 | 0 to 2 (1) | 0 to 3 (1.5) | 0 to 3 (2) | 0.5 to 2 (1.5) | 1 to 3 (2) |
| stems entering or leaving, per 8 bars | 0.9 to 3.2 (1.3) | 0.3 to 3.2 (1.8) | 0.7 to 3.0 (1.7) | 0.2 to 4.9 (1.3) | 0.2 to 4.6 (2.1) |
| bar the drums enter | 1 to 10 (4.5) | 1 to 4 (1) | 1 (1) | 1 to 10 (4) | 1 to 17 (1) |
| bar the bass enters | 1 to 9 (4.5) | 1 to 8 (2) | 1 to 4 (1) | 3 to 13 (8) | 1 to 6 (1) |
| composite 16th slots, of 16 | 9 to 15 (12) | 9 to 14 (11) | 7 to 16 (10) | 9.5 to 16 (14) | 8.4 to 16 (16) |
| drum energy on the beat | 0.35 to 0.82 (0.45) | 0.34 to 0.59 (0.43) | 0.42 to 0.77 (0.56) | 0.26 to 0.55 (0.47) | 0.35 to 0.67 (0.45) |
| bass notes that start with a kick | 0.01 to 0.40 (0.10) | 0.14 to 0.61 (0.35) | 0.06 to 0.46 (0.28) | 0.05 to 0.34 (0.12) | 0 to 0.31 (0.22) |
| snare hits off the backbeat | 0.05 to 0.25 (0.14) | 0.09 to 0.40 (0.25) | 0 to 0.44 (0.12) | 0.04 to 0.29 (0.11) | 0.12 to 0.50 (0.32) |
| hat 16th swing, ms | -1 to 8 (3) | 1 to 11 (7) | (too few read) | (too few read) | 1 to 38 (13) |
| co-variation across parts | -0.25 to 0.24 (0.06) | -0.02 to 0.47 (0.12) | 0.04 to 0.48 (0.27) | 0.09 to 0.54 (0.26) | -0.14 to 0.27 (0.09) |
| span of the music layer, semitones | 12 to 27 (19) | 14 to 33 (22) | 16 to 27 (21) | 20 to 38 (24) | 14 to 29 (21) |
| top-line pitch classes per 4 bars | 2.4 to 5.8 (4.6) | 3.8 to 8.3 (5.7) | 4.0 to 7.2 (5.1) | 4.1 to 5.4 (5.0) | 3.4 to 7.0 (5.3) |
| bass against drums, dB | -10 to +4 (-1) | -7 to +6 (+2) | -5 to +7 (+2) | -15 to -2 (-8) | -3 to +4 (-2) |
| the music against drums, dB | -11 to +2 (-2) | -12 to +2 (0) | -7 to +6 (-3) | -14 to -2 (-10) | -10 to 0 (-7) |
| endings: fade / ring / hard | 7 / 2 / 3 | 4 / 3 / 5 | 4 / 3 / 5 | 4 / 1 / 1 | 2 / 4 / 1 |

How to read them:

- **These are long tracks.** They run 2 to 4 minutes and were read over their first two minutes, so an intro of 8
  or 16 bars is common and long flat stretches pull the block range down. A cue of 30 to 60 s compresses the form:
  its entries come sooner and its moves have to land inside fewer bars. Keep the targets of section 4 for contrast
  (2 to 13 dB, 9 or more in upbeat genres) and read the medians as where human tracks sit, not as a goal.
- **Endings.** Across a wider count of 60 human library tracks, 29 fade, 15 ring out and 16 end hard; of the 9
  cinematic ones, 7 fade. A designed final hit is the least common human ending.
- **Levels against the drums** come from separated stems, which bleed into each other: a difference of 2 dB is not
  a finding, a step of 6 dB is.
- **Harmony** is not in this table: chords read from audio miss turnarounds and sevenths. Use section 4 (1.5 bars
  or more per chord, from a study of human tracks against our flagged pieces).
- **Density of pitched figures** is not in it either. Count it from your own events: passing synth pieces had 6.5 to
  8.2 pitched 16th slots a bar from one or two figures, the failed ones 10.4 to 10.8 from three (`rules.md` R2).

## 6. How to use a round of numbers

1. Read every row once.
2. Mark the rows far outside the human range of the genre (section 5, the genre page). Ignore rows that are a
   little out.
3. For each marked row, find the cause in the code: which part, which bars.
4. Change that. Do not touch what is in range.
5. Render and check again. A fix often moves another row: if a row that was in range left it, look at whether the
   fix was too large.
6. Write the round in the notes: the rows, the cause, the change.

At most two unexplained rows out of range at the end is normal. Human tracks miss a row or two themselves. Never
push a profile above the human range.
