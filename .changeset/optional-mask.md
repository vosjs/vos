---
'@vosjs/cli': minor
'@vosjs/render-core': patch
'@vosjs/studio-core': patch
---

A mask for something that may not appear is marked `"optional": true`, and a list selector with replacement words is no longer blurred. A mask whose selector reached nothing fails `--strict`, which is right for what is always on the page and wrong for a toast or a banner that a given take may never raise: a rehearsal cuts the pauses, and the take failed for a thing that was never there to hide. An optional mask hides its element the moment it shows, does not fail `--strict` or a rehearsal when it never showed, and is still named in the take's last lines and by `vos validate`, as information; `meta.masks[]` carries `optional`. The refusal for a plain mask now names the flag.

Fixed beside it: the blur's style rule was the mask's selector with the mark appended, so a list (`.account, .owner` with `as: "text"`) blurred every element of all but its last branch, the replacement words included. The rule is keyed on the mark alone. The real value was hidden either way.
