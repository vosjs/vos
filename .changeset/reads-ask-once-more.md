---
'@vosjs/cli': patch
---

A read that got no answer is asked once more, and one that still gets none says where it went.

`vos music pick` (and `vos score`, `vos plan --music`, the backdrop set) read their catalog with a bare request: one dropped connection failed the command with Node's `fetch failed` and nothing else. Every read of the platform now tries a second time after a dropped connection or a gateway's 502, 503 or 504, and a read that still fails names the origin and the network's reason (`could not reach https://vos.so (fetch failed: ECONNRESET); …`). A write is never sent twice.
