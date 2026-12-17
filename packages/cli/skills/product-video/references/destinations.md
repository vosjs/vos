# Destination packaging

What to produce, at what size, for each place a product video lands.
Reuse the take when the subject fits. Recompose or recapture if it does not.

**Producing a release's full set of cuts?** Use the `launch-kit` skill
from this repo: it drives the whole per-channel loop against the
machine-readable spec sheet (`schema/channel-specs.json` in `@vosjs/cli`)
and verifies every cut in a manifest. The tables below are the quick
reference for one-off cuts.

## Landing-page embed (your site's hero or feature section)

- Name the placement, actual CSS width and aspect on desktop and phone.
  Work backwards from the visible change. Stage realistic content, capture
  enough source pixels for the tightest crop, and keep the cause and result
  readable. Compare with a larger in-app view before adding more zoom.
- For a silent loop, make the change apparent on the first play. Keep a
  walkthrough and a recording session on separate links, each starting at
  zero. A continuation timestamp only belongs to the very same timeline.
- For files you host, use `vos render` for each candidate and `vos frames`
  for a separate poster. Measure actual bytes, dimensions, cadence, time
  to first frame and edge detail on the intended connection. Smaller
  dimensions alone do not guarantee a smaller transfer.
- For a vos.so link, verify the anonymous poster and served rendition after
  an authorized push. Compare its sharpest text and fastest movement with
  the master. Keep a working fallback while the new file is unavailable.
- Load the poster first. Start inline video muted once enough of it is
  visible to follow the action. Check reduced motion, hover versus touch,
  pause and return, and keyboard access. Verify the real crop, three
  loops, and every destination. Report untested placements explicitly.

## GitHub README

- A README loop must be an MP4 **≤10MB** (GitHub's inline-player cap).
  Two-pass target bitrate from duration, H.264 for compatibility:
  ```bash
  # bitrate ≈ (10MB × 8) / duration_s, minus ~128k audio if any
  ffmpeg -i in.webm -c:v libx264 -b:v <target>k -pass 1 -an -f mp4 /dev/null
  ffmpeg -i in.webm -c:v libx264 -b:v <target>k -pass 2 -movflags +faststart out.mp4
  ```

## Store and directory listings

The Chrome Web Store promo video and the Product Hunt video both take a
YouTube URL only: upload the main demo (16:9, 1920×1080, 60 to 120 s) to
YouTube and paste its link.

## Social cuts

| Channel | Asset | Size | Notes |
|---|---|---|---|
| X | feed video | 1920×1080 (16:9) or 1:1 | ≤140s, H.264 — upload natively, never a link card |
| LinkedIn | feed video | 1080×1920, the vertical cut | native upload; mute-legible |
| Vertical (Shorts/Reels/TikTok) | video | 1080×1920 (9:16) | keep the subject inside the ~900×1160 center safe zone — platform chrome covers the rest |

## Performance rules (every channel)

- **Hook in 3 seconds** — the first frame and first beat carry the click.
- **Mute-legible** — most feeds autoplay silent; the story must read without
  audio (zooms and text do the narration).
- **Native uploads** beat link embeds on every platform's algorithm.
- Platform specs drift — re-verify sizes quarterly against the channel's
  current docs.
