---
'@vosjs/studio-core': minor
'@vosjs/render-core': minor
'@vosjs/cli': minor
---

The browser bar's address follows the page. A take that went from one address to another used to show the first one for its whole length; now the pill names the page the footage is at, moment by moment.

- **The recorder keeps where the page was.** `source.meta.pages` holds every address the page reached and the second it got there: the origin and path, never a query or a hash, so a change of either is no new page. A route change inside one document counts; an iframe's does not.
- **The bar reads it.** While `frame.browserBar.url` is still the address the take opened with, the pill follows the page. It is anchored to the footage, so a cut or a speed change moves it with the picture. It holds for the take's own card, for each joined media, and for a layer that shows a recording in a card.
- **`frame.browserBar.host`** names another host in place of the recorded one and keeps the path following, for a take of a local or staging app shown at the product's address: `--set frame.browserBar.host=app.acme.com` reads `app.acme.com/settings`, then `app.acme.com/settings/billing`. It stands in for the app's own origin only, so a page on another site keeps its name.
- **A typed address still wins.** A `url` that is anything but the seed is what the pill says for the whole take, as before, and `showUrl: false` draws none. `vos validate` says when a `host` sits beside a typed `url`, where it does nothing.
- A take recorded before this is read from its steps, each of which says where the page stood when it ended, so its bar turns at the end of the step that navigated.

`@vosjs/studio-core` exports `barPages`, `pageVisits`, `barHost` and the `PageVisit` type; `pageDisplayUrl` takes an optional host.
