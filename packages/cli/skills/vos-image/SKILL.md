---
name: vos-image
description: Draw an image as code. The image is a vos program whose one frame is the work (a poster, an illustration, a print, a cover, a wallpaper, a shader painting), painted with Canvas 2D or a fragment shader, written to a PNG with `vos render`, and made good by rendering it, looking at it and revising. No image model is involved, so the image is deterministic, editable by a number and can become a loop from the same file. Covers which styles code can hold and which it cannot, the two ways to paint, the look-and-revise loop, and what gives a code-made image away. Use when asked to make, draw or generate an image, illustration, poster, artwork, cover or wallpaper with code or with vos, to make generative or procedural art, or to turn such an image into a loop.
license: MIT
---

# Draw an image as code

A vos program does not have to move. One written to be looked at as a
single frame is an image: `vos render image/config.json poster.png`
writes it, the same file renders at any size, a number changes it, and
giving one thing in it a reason to move makes it a loop.

No image model draws it. You write the program that paints it, and what
makes it good is the loop this skill is about: render, look, name what is
wrong, fix, render again.

Needs `@vosjs/cli` (`npm i -D @vosjs/cli`) and a Chromium (`npx vos doctor`
says whether one is there). `vos render --help` lists `out.png` on a CLI
that writes images; update one that does not.

## Say what code cannot draw, before you start

Code repeats a rule well and observes badly. A style whose marks ARE a rule
(a printing plate, a cut sheet, a brush stamped along a path, a field of
ink) can be written. A subject that has to be observed cannot.

| Within reach | Not within reach |
| --- | --- |
| Prints: risograph, lithograph poster, linocut, woodblock, screen print | A photograph of a real scene or a real product |
| Cut paper, layered card with shadows between the sheets, collage of flat shapes | A realistic face, hands, or a body in a pose |
| Stained glass, mosaic, enamel, pixel art | A named person, character or brand's own look |
| Ink wash, marbling, watercolour bloom, smoke, liquid (a shader) | Realistic fur, skin, hair, foliage up close |
| Plates of radial and lattice forms: shells, diatoms, snowflakes, plants as diagrams | Anything judged by "does it look exactly like the real one" |
| Picture-book scenes with simple characters built from a few shapes | |
| Pattern, geometric abstraction, maps, diagrams as art | |
| Simple objects under simulated light: vessels, fruit, blocks on a table | |

When the ask is on the right, say so in one sentence and offer the nearest
thing on the left (the same subject as a linocut, a poster, a paper cut).
A stylised animal reads well; an anatomical one does not. Never hand over a
weak imitation of a photograph without saying it is one.

## Decide the image before any code

Write five lines first, and keep them at the top of the program:

1. **The subject**, one, and where it sits: off the centre, with room on
   the side it faces or moves toward.
2. **The medium**, exactly: "two-colour risograph on cream stock", never
   "retro". The medium decides every mark that follows.
3. **Three values**: what is lightest, what is darkest, what is between. An
   image that reads as a thumbnail in grey reads at any size.
4. **The palette**: two to five colours, named as data. A print has as many
   colours as it has inks, plus the paper.
5. **One detail that tells a story**: the letter in the pocket, the cat in
   the window. It is what a person remembers.

## Two ways to paint

**Canvas 2D, for anything drawn or printed** (most images). Paint on an
ordinary 2D canvas inside `createContent` and hand it to the frame as a
texture. `references/print.program.mjs` is a whole working image to start
from: a two-ink print with a plate per ink, specks knocked out of the ink,
misregistration, paper tooth, and its inks and seed as knobs.

**A fragment shader, for anything that is a field** (ink in water, marble,
light, cloud, a raymarched object). One shader paints the whole frame.
`references/ink.program.mjs` is the working start: four samples a pixel,
paper grain, and the same file as a loop.

Both are written as real functions in `program.mjs` and built into the
config the engine runs:

```bash
cp <this skill>/references/print.program.mjs image/program.mjs
vos build image/program.mjs          # → image/config.json
vos check image/config.json          # schema, syntax, compile, determinism lints
vos render image/config.json v1.png  # the frame at time 0, the pixels exactly
```

Rules both examples keep, each one a trap when broken:

- **Everything the painting needs is INSIDE the function.** A function
  travels to the page as a string, without the module around it, so a
  helper or a constant declared at the top of the file does not exist when
  it runs. `vos build` refuses the read and names the line.
- **Seed your own randomness.** `Math.random()` makes a different image
  each render, and `vos check` fails the program for it. Carry a small seeded generator (the
  examples have one) and take the seed from `ctx.data`.
- **Compose in design units and scale to the frame.** Decide the sheet
  once (1200 x 1500), read the frame from
  `ctx.resolution.drawingBufferWidth`, and scale the 2D context by their
  ratio. Then `--width 2400` renders a sharper image, never an enlarged
  one. What is measured in device pixels stays in device pixels: a
  `filter: blur(…px)`, a `getImageData` loop, an offset passed to
  `drawImage` after the transform is reset. Multiply those by the scale.
- **Declare the shape.** `size: { width, height }` in the program is the
  image's format. `duration: 1` and an empty timeline are enough for an
  image that does not move.
- **Pass painted colours through untouched.** A 2D canvas already holds
  display colours: `texture.colorSpace = THREE.NoColorSpace` on a plain
  `ShaderMaterial` that samples it, as the example does. A colour handed to
  a shader as a uniform goes through `convertLinearToSRGB()` for the same
  reason. Skip either and the whole image comes out lighter or darker
  than you painted it.

## Build it the way the medium is made

A convincing image is layered in the order the real thing is made, and
each layer gets what the real process does to it:

- **Print**: paper first, then one plate per ink, each plate a sheet of its
  own. Ink is not solid (specks, a mottle at two scales), plates overprint
  (`multiply`), no plate lands exactly on another, and the sheet has wear:
  a fold, foxing, a trim that is not square.
- **Cut paper**: one sheet per depth, back to front. Each sheet casts a
  soft shadow on the one behind it, has a pale cut edge, and carries its
  own paper fibre. Light comes from one place.
- **Paint**: a stroke is a stamp repeated along a path with jitter in
  size, angle and load, running dry toward its end. Lay washes before
  detail, darks last, and leave paper showing.
- **Glass and mosaic**: draw the lines first (the lead, the grout), find
  the pieces between them, then give every piece its own colour shift and
  texture.
- **Light on objects**: simulate it. A shader that traces many paths per
  pixel earns its contact shadows and bounce; one that fakes them with
  gradients reads as plastic. Such a frame is slow: give it
  `--timeout 600`.

Texture at three scales (the sheet, the mark, the grain) is what stops a
flat fill from reading as a fill.

## The loop: render, look, name, fix

One render is a first draft and looks like one. Plan on six to ten rounds.

1. Render to a numbered file (`v1.png`, `v2.png`, …) and keep them all.
2. **Look at the whole image, small.** Does it read in one glance? Is
   the subject the first thing seen? Do the three values hold?
3. **Look at it at full size, in pieces.** Render at twice the size or
   crop four regions, and read edges, textures and the places where two
   shapes meet.
4. **Write down the three worst things**, as a person who has never seen
   the code would say them: "the trees are all the same tree", "the bear's
   arm does not reach the umbrella", "it looks like a vector drawing".
5. Fix those three and nothing else, then render again.

Stop when a round changes only finish. If round three has the same worst
thing as round one, the approach is wrong, not the parameters: change how
that part is drawn.

Looking is the step that gets skipped and the only one that matters. An
image you did not open is not checked, whatever the program says.

## What gives a code-made image away

Nearly every tell is the same one: evenness. Go down this list on every
round after the third.

| It looks made by code when | Make it |
| --- | --- |
| A repeated thing (a leaf, a brick, a wave) is the same thing each time | Each one from its own seed: size, lean, a missing part |
| Things are spaced evenly | Clumps and gaps; one much larger, one nearly hidden |
| A curve is a perfect arc or ellipse | A path through a few wobbling points; a hand does not draw circles |
| Left and right are mirror copies | One side redrawn, or shifted and trimmed |
| Every texture is the same noise at the same size | A different texture per material, at more than one scale |
| Light is even across the sheet | A direction: one edge warmer, a corner falling off |
| Everything is new | Wear where hands and time would put it, and only there |
| Edges are all equally sharp | Some bled, some lost against a neighbour, a few crisp |
| A texture lies flat over a form | The texture follows the form: along the stroke, around the pot |
| The frame is filled edge to edge | Empty space with a shape of its own |

## Knobs, sizes and the loop

- **Knobs.** Put the palette, the seed and one mood in `data` with a
  `params` entry each, and read them from `ctx.data` where the image is
  painted. The person retunes the image without the code, and
  `vos render … --set data.seed=31 --set data.ink=#2d4a3e` tries a variant
  from the command line. The vos-authoring skill has the knob reference.
- **Sizes.** The program's `size` is the default. One of `--width` or
  `--height` keeps the shape and renders larger. `.png` is lossless; name
  the file `.jpg` or `.webp` for a small one. For print, work in pixels:
  paper size times dots per inch (A3 at 300 dpi is 3508 x 4961, A4 is
  2480 x 3508), give the program that shape, and say the size in the
  handoff. The PNG carries no dpi of its own.
- **Making it move.** Give one thing a reason to move (mist, a light, the
  ink) and nothing else, drive it from the timeline, and bring it back to
  where it started so the loop has no seam. `vos render … loop.mp4` writes
  the video from the same file. A shader does this for the price of one
  uniform, and the ink example already is one. A Canvas 2D painting is a
  still: when part of it has to move, write that part as a shader.

## Hand it over

The deliverable is the PNG at the size asked for and the program beside it
(`program.mjs`, `config.json`), with one line on how to render it again and
which knobs change it. Say what you would still fix: the person will see
it anyway.

Put it on vos.so only when asked, and as a loop: a hosted program is
played, so an image that does not move is a one-second video there. The
vos-authoring skill has the push.
