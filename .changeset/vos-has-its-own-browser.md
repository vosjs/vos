---
'@vosjs/cli': minor
---

vos renders and records in Playwright's own Chromium (`npx playwright install chromium`), and in the system Chrome only where that is not installed. On a Mac, a second Chrome started by vos could take the links you open from other apps, and a headless one shows none of them. `vos doctor` names the browser in use, and says how to install the other when it is your own Chrome. `VOS_BROWSER_PATH` still names any browser, and a saved sign-in still opens in the system Chrome, the only one that can read it.
