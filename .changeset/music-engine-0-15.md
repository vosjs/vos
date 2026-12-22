---
'@vosjs/cli': minor
---

`vos music` runs on `@vosjs/music` 0.15, so several buses can share one reverb and one echo: `mix(1, { send: { 9: 0.3 } })` feeds bus 1 to bus 9, and `mix(9, { room: 1 })` or `mix(8, { delay: 1 })` makes that bus the return. A piece that sends nothing renders as before.
