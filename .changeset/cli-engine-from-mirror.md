---
'@vosjs/cli': minor
---

A render on this machine loads the engine's dependencies (three and its addons, gsap, mediabunny, mp4box and the mixer) from vos.so's mirror at `assets.vos.so`, where they were loaded from esm.sh. `vos render`, `vos still`, `vos frames`, `vos preview`, `vos compare` and the encode after `vos record` all follow.

The files are the npm packages' own, and a render's picture and sound are unchanged. A machine that reaches only the hosts a person allowed, a cloud session for one, now needs vos.so's hosts and no other to render.

For a render the mirror is asked first, one HEAD a package, and the page goes to esm.sh whole when the mirror lacks a version this CLI pins or cannot be reached. A recording still asks the platform nothing from the CLI: its encode page tries the mirror and takes esm.sh by itself when that cannot be loaded. `VOS_ENGINE_MODULES=esm.sh` keeps esm.sh, and an https address names another mirror.
