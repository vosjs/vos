import { chromium } from 'playwright'
import type { Browser } from 'playwright'

export class BrowserUnavailableError extends Error {
  constructor(cause: string) {
    super(
      `Could not launch a Chromium-family browser (${cause}).\n` +
        `Fixes, in order of preference:\n` +
        `  1. npx playwright install chromium (used automatically), or\n` +
        `  2. Install Google Chrome, or\n` +
        `  3. Set VOS_BROWSER_PATH to a Chrome/Chromium executable.`,
    )
  }
}

/**
 * Switches every browser the CLI launches carries.
 *
 * `--disable-updater-scheduler`: Google Chrome on macOS starts its updater
 * (`GoogleUpdater --wake-all`) 19 s after launch, and again every 5 hours.
 * The updater is spawned with the browser's stdout and stderr, and
 * Playwright's `close()` resolves only when every holder of those pipes has
 * closed them, so a browser that lived past 19 s could take as long to
 * close as the updater takes to finish: seconds when the machine is idle,
 * minutes when several browsers woke it at once. The CDP pipe closes at
 * once; only the wait for the updater was slow. The switch is Chromium's
 * own (its browser tests pass it) and does nothing where there is no
 * updater (Linux, Windows, Chromium builds).
 */
export const BROWSER_SWITCHES: readonly string[] = [
  '--disable-updater-scheduler',
]

/**
 * The browsers to try, in order, when VOS_BROWSER_PATH names none.
 *
 * Playwright's own full Chromium first, and the system Chrome only where it
 * is not installed, because the system Chrome is also the person's: a Mac
 * tells apps apart by bundle id, so while the CLI has a second Chrome up
 * (or after a stopped run left one) the links they open from other apps can
 * go to it, and a headless one shows none of them. Playwright's build has
 * an id of its own. It is asked for by channel, which is the full browser
 * with the machine's GPU: left to choose, Playwright takes its headless
 * shell, which lost its WebGL context as soon as it had one (measured,
 * build 149 on an Apple GPU), so the shell is the last resort.
 */
const BROWSERS: readonly { channel?: string }[] = [
  { channel: 'chromium' },
  { channel: 'chrome' },
  {},
]

/**
 * Launch headless Chromium: explicit VOS_BROWSER_PATH → Playwright's
 * Chromium → system Chrome → Playwright's headless shell. A saved sign-in
 * is not opened here: only the system Chrome can read one (session.ts).
 *
 * `args` are extra Chromium switches (`--browser-arg` on the verbs that
 * record). Some product surfaces cannot be reached without one: a recorder
 * needs a fake capture device to get past a permission prompt, an extension
 * page needs the extension loaded. Passed through verbatim, after
 * `BROWSER_SWITCHES`. `headless: false` opens a window (`vos look --headed`).
 */
export async function launchBrowser(
  args: string[] = [],
  launch: { headless?: boolean } = {},
): Promise<Browser> {
  const opts = {
    args: [...BROWSER_SWITCHES, ...args],
    ...(launch.headless === false ? { headless: false } : {}),
  }
  const explicit = process.env.VOS_BROWSER_PATH
  if (explicit) {
    return chromium.launch({ ...opts, executablePath: explicit }).catch((e) => {
      throw new BrowserUnavailableError(
        `VOS_BROWSER_PATH failed: ${(e as Error).message}`,
      )
    })
  }
  let last: unknown
  for (const browser of BROWSERS) {
    try {
      return await chromium.launch({ ...opts, ...browser })
    } catch (e) {
      last = e
    }
  }
  throw new BrowserUnavailableError(
    (last as Error).message.split('\n')[0] ?? 'unknown',
  )
}
