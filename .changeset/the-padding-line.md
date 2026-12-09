---
'@vosjs/studio-core': minor
'@vosjs/cli': patch
---

A zoom shows no more of the ground than the frame's padding, a new take opens with more room round its card, and a shadow can be thrown to a side.

- **The padding line.** Under the stage camera a zoom aimed near an edge of the recording used to pull the ground in, up to a tenth of the frame on each side whatever the take's padding was. The focus is now held so that no side shows more ground than the frame's padding there (and never more than that tenth; none where the card bleeds), so the target stands off-centre instead and the frame under zoom never shows a wider margin than it does at rest. The rule is one function, `restGround(layout)`, read by `focusBounds`: the lowering, a followed drag, the digest's framing and a host's aiming all take it. `CardLayout` carries the padding it was fitted inside (`pad`); a layout built without one falls back to the card's own margins. A span placed on screen (`zoom[].screen`) is still the author's composition and is not held to the line, and the magnifier (`frame.camera` absent) is unchanged.
- **A new take opens with 90 px of padding** (`NEW_TAKE_PADDING`), where it opened with 48: the card stands at 83% of the frame's height. A take that stores its padding keeps it.
- **`frame.shadowSide`** (-1 to 1, absent = straight down): the share of each shadow layer's drop that is also thrown sideways, to the right when positive. At 1 the shadow falls at 45 degrees. It is the frame's light, so it is frame-wide: a media's own card does not carry it, and a layer's card is thrown the same way as the take's. A floating take's windows cast with it too. `vos validate` checks the range and the schema describes it.

A stored take keeps the zoom track it was lowered with until it is saved again.
