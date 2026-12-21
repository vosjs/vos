---
'@vosjs/render-core': patch
'@vosjs/cli': patch
---

A take of a page that stops answering always ends. With some Chromium builds the browser never answered the request to stop the camera while the page was blocked, and the recorder waited on it for good. That request is now held to a time limit like every other call into the page.
