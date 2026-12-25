# The brief

A brief is the request a piece answers. It is small on purpose: it fixes what the video needs and leaves the music
to the producer. If you are handed one line ("something upbeat for a product launch, 40 seconds"), write the brief
from it, show it, and compose from the brief.

## Format

```json
{
  "id": "disco-funk-fashion-reel",
  "title": "Disco-funk groove for a fashion reel",
  "duration": 48,
  "bpmRange": [110, 122],
  "genre": "disco / funk groove",
  "mood": ["groovy", "classy", "fun"],
  "cues": {},
  "set": "cc0"
}
```

| field | what it holds |
|---|---|
| `id` | a short slug. The piece, the render and the notes are named after it |
| `title` | one line: the genre and what the video is |
| `duration` | the length of the render in seconds. The music ends inside it |
| `bpmRange` | the lowest and highest tempo allowed. Pick one tempo inside it |
| `genre` | the genre in plain words. Two words joined by a slash are fine |
| `mood` | two to four mood words |
| `cues` | named moments in seconds that the video needs marked, such as a scene change or a reveal: `{ "payoff": 31, "cut": 12.5 }`. Start a section on each. Usually empty |
| `set` | `cc0` when the piece is for a CC0 release, so it may play CC0 (and Unlicense) sounds alone. Leave it out, or write `cc-by`, when credited sounds are allowed |

A brief written from a film has more in it. `vos music make <take>` (the vos CLI) reads the film and writes
`BRIEF.md` and `brief.json` beside where the piece will go. `brief.json` holds the fields above, with `duration`
the film's length and `cues` the film's payoff and cuts, and three more: `film` (the length, payoff, cuts and
whether a voice plays), `tempo` (the tempo already fitted to the payoff, with the bar and beat every cue falls
on) and `bars` (the whole bars that fit, the bar the payoff opens, the last bar line with room to ring). When you
are handed one, the tempo is decided: write the `setcpm` line as `BRIEF.md` prints it, put the biggest entry of
the arrangement on the payoff bar, end on the bar line it names, and run the commands at its foot. A film with a
voice wants the middle left to the voice: no lead line while it speaks.

A brief for a blind test adds the test's name and the human tracks the piece will be heard beside. Those tracks are
then off limits: never studied, measured or imitated.

## Turning a brief into a plan

Do this on paper, in the notes, before writing code.

1. **Tempo and bars.** Pick the tempo. One bar lasts `240 / bpm` seconds. Choose a whole number of bars that fits
   `duration` with the ending inside it: a fade over the last 2 to 4 bars that reaches silence by the end, or a
   last phrase that lands with 2 to 3.5 s left to ring. Nothing fades the end for you. Examples: 48 s at 120 BPM
   is 24 bars, a fade over bars 21 to 24 or a last phrase landing on bar 23 at 44 s. 45 s at 96 BPM is about 18
   bars, a last chord on bar 18 at 42.5 s.
2. **Cues.** If the brief has cues, the tempo is not yours to pick by taste: a piece keeps one tempo and starts
   at zero, so the tempo decides where every bar line falls. Ask for the tempos that put the cues on bar lines,
   with `!` after the one that matters most:

   ```bash
   npx vos-music tempo 31:payoff!,12.5:cut --bpm 110-122
   ```

   Take the first tempo unless the brief gives a reason not to, and write it as it is printed
   (`setcpm(123.87 / 4)`): a tempo rounded to a whole number moves a line 30 s in by a tenth of a second. The
   answer says which bar each cue opens. Place a seam of the arrangement on each: the biggest entry on the main
   cue's bar line, since that is the moment the video opens up. After a render, `<out.wav>.facts.json` lists the
   bar lines where parts come in and go out, in seconds; check the cue's second is one of them.
3. **Mood to means.** Translate each mood word into something you can write: a register, a kit, a harmonic
   rhythm, a level of contrast. "Classy" is clean playing and restraint, not a string pad. "Minimal" is few
   parts, not quiet ones.
4. **The plan.** Write the form from the use, in bars: where the video needs its lift, which layers enter and
   leave at each seam and what leads into it, the harmony clock, each lane's grid, the ending (`method.md` 3.2).
   The form's sections and their bars become the piece's `sections()` line. The genre page gives the ranges and
   several shapes; none of them is a template.
5. **Key and chords.** Choose a key on purpose. Do not default to the one you used last time. Choose chord
   qualities after the durations are fixed.
6. **Each part's job.** One line per part: its role, its sound, its register, its rhythm slots.

## What every brief asks, said or not

- **The stakes.** The piece is heard unlabelled beside human-made tracks. It must pass as the work of an
  experienced producer, be usable as library music, and be clearly produced.
- **A plan written before any code.** The form from the use with bar numbers, the harmony clock, each lane's grid
  and feel, the ending, checked against the genre page's ranges.
- **A loop round, then at least three full rounds.** Each with a render, the check, a reading of the facts file
  against the plan, and the changes a top producer would make. Never a round that only fixes check rows.
- **A natural ending.** A fade of the music still playing, a soft resolution or a phrase end. A big designed hit
  only when a cue calls for it.
- **Honesty about listening.** You cannot listen. Where a number and taste disagree, choose as a top producer
  would and write down the number, the choice and the reason.
- **Notes as part of the work**, ending with what you are least sure about.

## What a brief does not say

- It does not name a song, an artist or a track to imitate. If a request does, take the genre and mood from it
  and nothing else.
- It does not ask for a voice. This engine has no sung sound that passed a blind test.
- It does not fix the key, the chords or the form.

## The first second matters

Background music is often cut at 0 s. Something should sound in the first beat, and a listener should know the
genre within two bars. A long thin intro is a cost: note it as a doubt if the plan has one.
