---
'@vosjs/cli': patch
---

The bundled skills are the catalog at 0.45.1. `vos setup --skills-from-catalog` installs `product-video` again: the catalog CLI could not parse that skill's frontmatter at 0.45.0 and left it out, so the path that asks skills.sh landed every skill but the one that records. The copy `vos setup` makes by default was not affected.
