# Feel-good indie pop (`feelgood-pop.js`)

Brief: feel-good indie pop with guitars and claps for a brand launch. 40 s.
Verdict: passed as human-made, use 5 of 5.
Sounds: CC0 except the piano in the lift, `salamander`, which needs a credit. For a CC0 release write `grand`.

## The plan

126 BPM, A major, 21 bars. The form: guitars alone for 4 bars (a longer solo intro would take a third of a 40 s
cue); the drums entering in the middle of bar 4 with a pickup; the band from bar 5; a lift at bar 13, brighter
above 1 kHz, with open strummed guitars, piano and tambourine; one ringing final chord. The chord clock: a whole
bar, then two half bars, three times, then two different bars. A 2-bar drum cycle with pickups in its second bar, a
driving bass, a riff on few notes in every bar.

## Rounds, and what each fixed

| round | measured | change |
|---|---|---|
| 1 | 0.77 of kicks started a bass note; bass syncopation 0.18; 4 per-bar conditionals in the code | the bass rewritten from 8ths on every kick to a 3+3+2 root and octave figure that leaves the kick two slots; the drums from a 2-bar to a 4-bar cycle (A A A B); per-bar loops replaced by table lookups |
| 2 to 4 | mids nearly mono (0.80); brightness static | the muted guitars double-tracked left and right; a brighter lift; the riff bus low-pass opening over the intro. The 4-bar level range rose from 4.0 to 6.8 dB because the intro became a real intro |
| 5 | the riff, which is the hook, sat 1 dB under the strums | riff +3 dB, piano -4 dB, bass ghosts on one slot |

## Numbers left outside their target, on purpose

- The riff plays in every bar (lead coverage 1.0 against 0.4). A riff that is a rhythm part may play in every
  bar, and a guitar pop cue without its hook stops being one.
- Drum energy on the beat 0.56. A backbeat kit with claps on 2 and 4 is the style. Weight was moved to the hats'
  off-beats instead.
- Riff notes off the 8th grid 0.19 against 0.35. The hook's syncopation is its dotted figure.
- Chord changes: the half-bar changes read faster than the target. They are short passing chords inside a
  clock that holds, and they stayed.

## Doubts stated at delivery

- Co-variation across parts rose in the last round and could not be tied to one change.
- An archtop guitar strummed may sound polite, not jangly. A high shelf compensates.
- The tambourine sample is very quiet raw and needs a large gain. Its level in the lift is a guess.

## What teaches

- "Bass on every kick" is the commonest beginner tell, and one rewrite fixes it.
- A balance check per part found the hook under the accompaniment. Check the hook's level against the comp.
- Double-track a guitar as two takes: second take 11 ms late, 5 cents off, strummed the other way.
