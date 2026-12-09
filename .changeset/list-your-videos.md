---
'@vosjs/cli': minor
---

`vos list` (also `vos ls`) prints the videos on your vos.so account.

One line a video, newest edit first: the id every other verb takes, the title, who sees it (`private`, `by link`, `public`), the project it is filed in and the day of its last edit, with the tool that pushed the head when an agent did. So the shelf can be read before anything on it is changed, without a browser.

- It reads fifty and says how many more there are; `--all` reads every page (up to 2000), `--limit <n>` a number of your own.
- `--folder <slug|id>` is one project, `--folder none` the videos filed nowhere.
- `--q <words>` matches a title, or the first characters of an id.
- `--visibility private|unlisted|public|shared` is who sees it; `shared` is by link and public together.
- `--sort updated|newest|title`.
- `--json` answers `{ videos, count, total }`, each video with its id, title, visibility, project (slug and id), dates, the head's author and its watch and studio addresses.

It reads the account the key belongs to and nothing else. What is in Trash stays `vos trash`.
