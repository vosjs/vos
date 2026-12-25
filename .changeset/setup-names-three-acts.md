---
'@vosjs/cli': patch
---

The rules block `vos setup` writes into AGENTS.md now names the three things an agent makes with vos, and the way into each: a recording of the real product (the product-video skill), a film written as code (vos-authoring or vos-create, with `vos check`, `vos still` and `vos preview` before a push), and a track composed as code (`vos music make`, `render` and `check`). It was headed "Product videos" and named the recording alone, so a later session in the same project was never told it could write a film or a track. An existing block is replaced the next time `vos setup` runs. The package description says the same three.
