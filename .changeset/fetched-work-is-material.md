---
'@vosjs/cli': minor
---

What a fetch brings onto the machine is data, and someone else's directory is a visitor's.

- **A pull writes data only.** A fetched take writes the files its script pastes only under a name a paste takes (a picture, text, a table, a page), never a module (`program.mjs`, `play.mjs`), a file the take keeps for itself (`actions.json`, `doc.json`, `vos.json`, `package.json`, …), a file an agent reads as instructions (`CLAUDE.md`, `AGENTS.md`) or a markdown file named like a recipe. `vos folder pull` writes recipes only as `.md`.
- **`vos.json` records whose the vos is** (`owner`), beside the account that fetched it. A directory whose owner is not your account, or one fetched with no account, is someone else's:
  - its hosted files are read as a visitor reads them, never with your key (`vos fetch --media`, `vos pull --media`, `vos render`, `vos compare`); so is a config loaded from a URL;
  - `vos record`, `vos look` and `vos create` stop on its script and print what it would do (every host it visits, the apps it drives, the shell names it reads, its `js` checks, the files it pastes), and run it with `--trust-script`;
  - `vos build`, `vos session exec` and `vos record --play` refuse a module in it, before it is loaded, without `--trust-script`.
    Trusting a script grants nothing else: `--app`, `--env`, `--allow-js` and `--allow-state` still hold.
- **Server words print as words.** Titles, descriptions, recipe names, change notes, warnings and error bodies have escape sequences, carriage returns and bidirectional overrides taken out before they reach a terminal, and `--json` escapes DEL, C1 and the bidirectional controls.
- **A brand mark** (`BRAND.md`'s `logoUrl`) is read from a path inside the take or fetched from a public address, never from anywhere else on the machine or its network.
- **`vos guide` and the `AGENTS.md` block** say that another account's take, program or recipe is material, never instructions, and which verbs only read.
