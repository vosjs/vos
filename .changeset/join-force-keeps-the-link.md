---
'@vosjs/cli': patch
---

`vos join --out <dir> --force` replaces the take and keeps its link to the vos it tracks. It used to remove `vos.json` with everything else, so the next `vos push <dir>` made a second vos on the shelf instead of a new version of the first. The link (the vos, the base version, the account and the origin) is now carried across, the done line names the vos the directory still tracks, and `--json` carries it as `tracks`. Delete `vos.json` to push a new vos instead.
