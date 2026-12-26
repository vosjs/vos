/**
 * Frames → CFR WebM, as the CLI runs it: the page is render-core's
 * (`buildEncodePage`, shared with the fleet); this serves the take
 * directory to it and takes the bytes back through the take server's
 * `/save`, so the recording lands beside the frames it was made from. The
 * page is served FROM the take server, so its fetches are same-origin and
 * relative.
 *
 * The frames are the take until the recording exists: they are written
 * before the encode and released only after it (`dropScreencastFrames`),
 * so an encode that fails costs nothing. `vos encode <take>` runs this step
 * again over a take that has its frames and no recording.
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs'
import { join } from 'node:path'
import { esmShModules, mirroredModules } from '@vosjs/core/addons'
import { buildEncodePage } from '@vosjs/render-core/record'
import { mirrorChoice } from './engineMirror'
import { startTakeServer, waitForPageDone } from './server'
import { RECORDING_NAME, takePaths } from './take'
import type { Browser } from 'playwright'

/**
 * The encode page. It loads mediabunny from `mirror` when one is named and
 * from esm.sh when that cannot be loaded, finding out by itself: a
 * recording reads nothing from the platform, so the mirror is never asked
 * from here first, as a render's is (`engineMirror`).
 */
export function encodePageHtml(mirror: string | null): string {
  const esmSh = esmShModules().mediabunny
  return buildEncodePage({
    framesIndexUrl: '/frames.json',
    metaUrl: '/meta.json',
    framesBaseUrl: '/frames/',
    save: { method: 'POST', url: `/save?name=${RECORDING_NAME}` },
    mediabunnyUrl: mirror ? mirroredModules(mirror).mediabunny : esmSh,
    ...(mirror ? { mediabunnyFallbackUrl: esmSh } : {}),
  })
}

/** The least an encode is given, whatever the take's length. */
export const ENCODE_MIN_MS = 600_000
/**
 * How long an encode may take: six times the take's own length, and never
 * under ten minutes. The encode walks every output frame, so its time grows
 * with the take; a fixed ten minutes was a ceiling a long take (one that
 * waits inside itself for a build or an agent) could meet while encoding
 * well, and a timed-out encode is a take with no recording.
 */
export function encodeTimeoutMs(durationMs: unknown): number {
  const ms = typeof durationMs === 'number' && durationMs > 0 ? durationMs : 0
  return Math.max(ENCODE_MIN_MS, Math.round(ms * 6))
}

/** What a take directory holds of its footage, read from the disk. */
export interface EncodeState {
  /** Screencast frames listed in `frames.json` (0 when there is no index). */
  frames: number
  /** The recording's size in bytes (0 when there is none, or an empty one). */
  recordingBytes: number
  /** The take's length as its meta says, or null when meta is unreadable. */
  durationMs: number | null
}

export function encodeState(takeDir: string): EncodeState {
  const p = takePaths(takeDir)
  let frames = 0
  try {
    const index = JSON.parse(readFileSync(p.framesIndex, 'utf8')) as unknown
    if (
      Array.isArray(index) &&
      existsSync(p.framesDir) &&
      readdirSync(p.framesDir).length > 0
    )
      frames = index.length
  } catch {
    // no index, or one that does not parse: no frames to encode
  }
  let durationMs: number | null = null
  try {
    const meta = JSON.parse(readFileSync(p.meta, 'utf8')) as {
      durationMs?: unknown
    }
    if (typeof meta.durationMs === 'number') durationMs = meta.durationMs
  } catch {
    // unreadable meta: the encode page will say so itself
  }
  const recordingBytes = existsSync(p.recording)
    ? statSync(p.recording).size
    : 0
  return { frames, recordingBytes, durationMs }
}

/**
 * Why `vos encode` will not run on this directory, in words, or null when
 * it will. `force` re-encodes over a recording the take already holds.
 */
export function encodeRefusal(
  take: string,
  state: EncodeState,
  force: boolean,
): string | null {
  if (state.durationMs === null)
    return `${take} has no readable meta.json, so it is not a recorded take`
  if (state.frames === 0)
    return state.recordingBytes > 0
      ? `${take} already has its recording and no screencast frames (they are released once the recording is written; vos record --keep-frames keeps them), so there is nothing to encode`
      : `${take} has no screencast frames (frames/ and frames.json) and no recording: there is nothing to encode. Record it again`
  if (state.recordingBytes > 0 && !force)
    return `${take} already has a recording; pass --force to encode its frames over it`
  return null
}

/**
 * What a verb says of a take with no recording. When the take still holds
 * its frames the recording is one command away, and that is the answer;
 * otherwise the verb's own advice stands.
 */
export function noRecordingLine(take: string, otherwise: string): string {
  return encodeState(take).frames > 0
    ? `${take} has no recording yet, but it holds the frames of one: vos encode ${take} writes it`
    : otherwise
}

/**
 * What a failed encode says: the reason, and that nothing was lost. The
 * frames, the cursor track, the meta and the script were all written before
 * the encode began.
 */
export function encodeFailedLine(take: string, reason: string): string {
  return `${reason}\n  Nothing recorded was lost: ${take} holds the take's frames, cursor track, meta and script. Finish it with: vos encode ${take}; then vos plan ${take}`
}

/**
 * What an encode that died mid-save left behind: the take server writes a
 * recording to `.recording.webm.<id>.part` and renames it once whole, so a
 * process killed in between leaves that file, hundreds of MB of nothing.
 * Returns how many were removed.
 */
export function dropStaleParts(takeDir: string): number {
  let dropped = 0
  for (const name of existsSync(takeDir) ? readdirSync(takeDir) : []) {
    if (!/^\.recording\.webm\.[0-9a-f]{12}\.part$/.test(name)) continue
    rmSync(join(takeDir, name), { force: true })
    dropped++
  }
  return dropped
}

export async function encodeRecording(
  browser: Browser,
  takeDir: string,
  onProgress: (fraction: number) => void,
): Promise<{ bytes: number }> {
  dropStaleParts(takeDir)
  const server = await startTakeServer(takeDir, {
    '/encode.html': encodePageHtml(
      mirrorChoice(process.env.VOS_ENGINE_MODULES).base,
    ),
  })
  const page = await browser.newPage()
  try {
    await page.goto(`${server.base}/encode.html`)
    const done = await waitForPageDone(
      page,
      'encode',
      onProgress,
      encodeTimeoutMs(encodeState(takeDir).durationMs),
    )
    return { bytes: Number(done.bytes ?? 0) }
  } finally {
    await page.close()
    server.close()
  }
}
