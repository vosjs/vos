# A film of words

A launch film, an explainer, a title card, a what's-new clip: a few claims
in the product's own words and colours, its mark, perhaps one number or one
drawn shape. Most product films are this, and it is the kind an agent gets
wrong by making slides. Read this page before you write one.
Two whole films written this way sit beside it, 12 seconds each; both
build, check and render as they stand:

- `film-of-words.mjs`: a name and its claims. Centred; the mark travels to
  a corner, the claims and a counted number pass, the mark comes home.
- `film-of-words-bar.mjs`: a before and an after. Left-aligned; one bar is
  the old figure, shrinks to the new one, and ends as the ground of the
  closing card.

They are two shapes, not two templates. Yours comes from the product.

## Choose the shape from the product

What carries the film across its cuts is decided by what the product has
to say, before any code:

| The product has | What carries the film |
| --- | --- |
| A name and two or three claims | Its mark: to a corner, and home for the close (`film-of-words.mjs`) |
| A before and an after, or one figure | One shape that IS the figure, changes, and ends as the ground (`film-of-words-bar.mjs`) |
| A list of things it does | Lines that stay: each arrives under the last, and the earlier ones step back |
| One sentence with a part that varies | The sentence stays and one word is swapped |
| Steps in an order | A marker that moves along them |

Say which you chose and why when you show the film. An example's skeleton
laid over a product it does not fit is the commonest failure here: three
films made from one example are one film.

## The files

```
film/program.mjs    real functions and the config, `export default`
film/config.json    built from it, never edited by hand
film/logo.svg       every file the film uses, copied in beside it
```

```bash
npx vos build film/program.mjs --out film/config.json   # real functions → the config
npx vos check film/config.json                          # schema, syntax, compile, lints
npx vos still film/config.json film/frame.png --times 5%,25%,50%,75%,95%
npx vos render film/config.json film/film.mp4
npx vos check-video film/film.mp4                       # the rendered file, read back
```

`vos build` turns each function into the string the config stores, and
refuses one that reads a name from outside itself: a function sees `ctx`,
its arguments and what it declares, nothing at the module's top. Config
values (an element list built with a helper, a shared font stack) may use
module-scope names freely, since they are plain data by the time they are
written.

## Everything a person might change is data

`config.data` holds every word, colour and timing. Nothing a person would
want to change is typed inside a function or an element.

- An element reads data by binding: `content`, `font.family` and
  `font.color` take `{ "$data": "<key>" }`. The key is a TOP-LEVEL key of
  `data` (no dotted path), so each bound word is its own key.
- A function reads `ctx.data` (`ctx.data.t.rise`). Timings can sit together
  under one key; the functions read them, and no element binds to them.
- A knob (`config.params`) goes over the few keys a person reaches for
  first: the words, the accent, the one number. Three to eight is plenty;
  the rest stays data that you, or `--set data.<key>=<value>` on a still or
  a render, can change. Try each knob once that way and look at the frame:
  a knob that changes nothing is worse than none.
- A file is declared, never typed: `assets: { logo: { ref: './logo.svg',
  kind: 'image' } }`, read as `"$assets.logo"` in an element or
  `ctx.assets.logo` in a function. A knob of kind `asset` over that name
  lets a person swap the file.

## The frame

- `size: { width: 1920, height: 1080 }` is the canvas the film is designed
  for (any shape: `1080x1920`, `1080x1080`). `camera: { preset:
  'fullscreen' }` suits a film made only of elements.
- Place an element by fraction and anchor: `position: { x: '50%', y:
  '40%' }, anchor: 'center'`. Numbers there are render pixels and do not
  scale, so keep to percentages.
- `font.size` and `letterSpacing` are design pixels of a 1080-high frame.
- **Type is read on a phone.** At that 1080: a claim is 72 or more, a line
  that supports it 44 or more, and nothing is under 32. A claim too long
  for one line at 72 loses words or takes a second line; it never gets
  smaller type. Open a frame at a third of its size: what cannot be read
  there is too small.
- Sizes are of the frame's HEIGHT, so type set for 16:9 is about twice too
  wide at 9:16. Another shape is another layout: set the sizes again and
  look.
- A line reads from the left when its `anchor` is `center-left` and every
  line shares one `x`. One word of a line takes the accent when `content`
  is runs: `[{ text: { $data: 'claim' } }, { text: { $data: 'claimKey' },
  color: { $data: 'accent' } }]`.
- In a function, `ctx.elements.get(id).props` is what you animate: `x` and
  `y` are RENDER pixels from the frame's centre with y down, `opacity`,
  `scale`, `rotation`. Multiply design numbers by
  `ctx.resolution.height / 1080` once, and the film holds at every size.
- A text element with `split: { type: 'chars' }` has `segments[i]`, one a
  letter, each animated from its own laid-out place (`s.y + dy`), while
  its `props` move or fade the whole word.
- A drawn shape (a bar, a rule, a ground) is a mesh made in
  `createContent` and coloured from `ctx.data`; only a text element binds
  a colour. Under the fullscreen camera the frame is 2 units wide and 2
  tall with y UP, whatever its shape, so a design pixel is `1 / halfW`
  across and `1 / 540` down (`film-of-words-bar.mjs` has the arithmetic).
  Elements draw over the scene: words on a shape need no `zIndex`.
  `ctx.data` cannot be written to.

## Fonts

Declare every face the film uses, one entry a weight:

```js
fonts: [{ family: 'Inter', weight: 700, url: 'https://assets.vos.so/fonts/inter/700.woff2' }]
```

The hosted catalog is listed at `https://vos.so/api/fonts` (family, slug,
weights, the address of each file); use the product's own face when it is
there, and the nearest one when it is not, and say which you used. **A
wrong address is silent**: `vos check` passes and the frame is drawn in a
fallback face. Look at the letterforms in your first frame.

## What makes it a film and not slides

1. **One claim a scene, in the product's own words.** Three or four scenes
   in 10 to 20 seconds. Take the sentences from the product's pages; say
   the name at the open and the close, not in every scene. A figure the
   pages do not state is an example: tell the person it is one.
2. **Something is on screen in the first frame**, and the last frame holds
   the name and the line for a second and a half or more. A film that opens
   on an empty ground loses its cover and its first second.
3. **Carry one thing across every cut.** Never fade everything out to an
   empty frame and fade the next scene in. The mark travels to a corner and
   stays; the first claim steps back and the second arrives under it; the
   number becomes the last point of the line. Start the arrival before the
   exit ends (a quarter of a second of overlap), so no frame is empty.
   Two lines that share a PLACE are the exception: the first has left
   before the second arrives, and what is carried holds the frame between.
4. **One thing moves at a time, and it moves a short way.** Type rises 20
   to 40 design pixels over about 0.6 s on `power3.out`; it leaves faster
   than it came. A travel (the mark to its corner) eases in and out.
   Nothing bounces unless the product does.
5. **Hold a line long enough to read twice**, then move on. A scene that
   holds a finished frame for three seconds reads as stuck.
6. **Any frame can be asked for alone.** The film is a function of its
   clock: no `Math.random()` without a fixed seed, no `Date.now()`, no
   state carried between frames. A counter or a drawn line is derived from
   the time in one tween's `onUpdate` over the whole duration (the example
   does this), and a per-frame write to an element's `content` is guarded
   (`if (p.content !== next) p.content = next`), since every write redraws
   the text.
7. **The product's colours, plainly.** Its ground, its ink, one accent.
   Bloom, fog and glass belong to a different kind of film.

## Look before anyone else does

Make frames at a time inside EACH scene and at the middle of each cut, not
only at fixed fractions: `--times 0.1,1.5,2.75,3.4,…`. Open every one at
full size. In each: can the words be read, is anything cut off or on top of
something else, is the frame near-empty (a cut with nothing carried), is
the face the one you declared. A `single flat colour` warning means nothing
drew at that time. Fix, build, and look again before a person sees it.
