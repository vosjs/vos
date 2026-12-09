---
'@vosjs/cli': minor
'@vosjs/render-core': patch
---

A long take's encode no longer kills the command, and a take whose encode failed is finished, not recorded again.

- The encode page handed its recording to the take server as raw bytes in one request. A browser driven over the debugging protocol reports such a body to its driver whole, and past about 95 MiB the driver died with `ERR_STRING_TOO_LONG` (larger still, it hung), with the recording never written: about 100 seconds of busy footage was enough. The recording is now sent as a Blob, which is not reported, and a parallel render's chunks go the same way.
- The take server writes what it is sent to a file beside its place and renames it once whole, so a large recording never sits in the CLI's memory and an upload cut short leaves the recording a take already has.
- An encode is given six times the take's length, and never under ten minutes; a fixed ten minutes could cut off a long take that was encoding well.
- New: `vos encode <take>` makes `recording.webm` from the frames a take still holds (`--force` over an existing recording, `--keep-frames`). A recording's frames, cursor track, meta and script are on disk before the encode begins, so a failed encode costs no footage; `record` now says so and names the command, and `open`, `digest` and `push` point at it when they meet a take with frames and no recording.
