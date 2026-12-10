/**
 * `vos record --app <name>`: a take of a desktop app's window.
 *
 * PERFORMED (no script): a person, or an agent's computer use, works the
 * app; `@vosjs/driver` records the window with no system pointer in the
 * pixels and the pointer's path beside it, in the window's own points. The
 * recording runs until Ctrl-C (or a signal), `--seconds`, or the cap.
 *
 * SCRIPTED (`--actions actions.json`, or a script that names an `app`): the
 * same script a page's take runs, in the desktop selector dialect. The
 * driver brings the app forward and presses, types and scrolls through
 * accessibility while it records; the step loop is render-core's
 * (`runDesktopSteps`), and its step spans go into `meta.steps` as a page
 * take's do. The take ends with its last step.
 *
 * Either way the take directory is what a page take's is (`recording.mp4`,
 * `cursor.json`, `meta.json`), planned the same way, so the planner zooms on
 * what was pressed and typed in. `vos record --windows` lists what can be
 * recorded; `vos look --app` lists what a script can name.
 *
 * macOS only, and it needs Screen Recording granted to the app this was run
 * from (the terminal, the editor, the agent's host): macOS records the grant
 * against that app, not against this CLI. With Accessibility granted too, a
 * press carries the bounds of what was pressed, so its zoom fits the control;
 * a scripted take needs it.
 *
 * This file owns the verb; the helper, its protocol and its permissions are
 * `@vosjs/driver`'s.
 */
import {
  foreignModuleProblem,
  grantReach,
  scriptedDesktopProblem,
} from './scriptReach'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  DesktopPlayError,
  desktopPlay,
  desktopProblems,
  runDesktopSteps,
  validateActions,
} from '@vosjs/render-core/record'
import { UsageError, hasFlag, numFlag, parseArgs, strFlag } from './args'
import {
  desktopSetup,
  desktopStageProblem,
  desktopTeardown,
  driverMasks,
  driverSelectorProblem,
} from './desktopStage'
import { EXIT_ERROR, EXIT_OK, EXIT_USAGE, createReporter } from './output'
import { planTake } from './plan'
import {
  isStage,
  isStageTarget,
  listed,
  stageRefusal,
  stageTarget,
  STAGE_NEEDS_DRIVER,
  FLOAT_NEEDS_DRIVER,
  narrowedToProcesses,
} from './recordStage'
import type { StageTarget } from './recordStage'
import {
  MULTI_FLAGS,
  loadActions,
  maxDuration,
  backdropNote,
  planBackdrop,
  takeBackdrop,
  takeConfirm,
} from './run'
import { teardownLine } from './setup'
import { prepareReRecord, readJson, takePaths, writeJson } from './take'
import type {
  ActionsFile,
  DesktopPlay,
  DesktopRunResult,
  SkippedStep,
  TeardownReport,
} from '@vosjs/render-core/record'
import type { StepSpan } from '@vosjs/studio-core'
import type { CursorEvent, RecordingMeta } from '@vosjs/studio-core'
import type { DriverWindow, RecordRequest, StoppedEvent } from '@vosjs/driver'

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'windows',
  'strict',
  'dry-run',
  'stage',
  'float',
  // A script or module in someone else's directory runs on this word.
  'trust-script',
])

const USAGE =
  'vos record --app <name|bundle id> [--out take] [--seconds <n>] [--max-duration <s>] [--background <name|url|none>] [--json]\n' +
  '       vos record --app <name> --app <name> … [--desk menubar,dock,wallpaper]   a stage: only those apps’ windows, on one display\n' +
  '       vos record --app <name> --stage …   that one app’s every window\n' +
  '       vos record --app <name> --app <name> --float …   a stage with nothing behind its windows: they stand on the backdrop\n' +
  '       vos record --app <name|bundle id> --actions actions.json [--out take] [--strict] [--confirm <id>]... …   scripted\n' +
  '       vos record --app <name|bundle id> --play play.mjs [--out take] …   played by a program\n' +
  '       vos record --window <id> …   one window by its id\n' +
  '       vos record --pid <n> …       a process’s window: two instances of one app share a name\n' +
  '       vos record --windows         list the windows that can be recorded'

/** The part of `@vosjs/driver` the desktop verbs use; a test hands in its own. */
export type DesktopDriver = Pick<
  typeof import('@vosjs/driver'),
  'check' | 'windows' | 'record' | 'tree' | 'still'
> & {
  /**
   * Why a selector is not one, or null (`@vosjs/driver` 0.4.0 and later).
   * A driver that has it also covers a script's masks.
   */
  selectorProblem?: (selector: string) => string | null
}

/** True when the arguments ask for a desktop take and not a page's. */
export function isDesktopRecord(argv: string[]): boolean {
  return argv.some(
    (a) =>
      a === '--app' ||
      a === '--window' ||
      a === '--windows' ||
      a === '--pid' ||
      a === '--play' ||
      a === '--stage' ||
      a === '--float' ||
      a === '--desk' ||
      a.startsWith('--desk=') ||
      a.startsWith('--play=') ||
      a.startsWith('--app=') ||
      a.startsWith('--pid=') ||
      a.startsWith('--window='),
  )
}

/**
 * Which window a desktop verb is about: `--window <id>`, `--pid <n>` (a
 * process's window, the one way to tell two instances of an app apart) or
 * `--app <name>`, in that order. Null when none is given.
 */
export function desktopTarget(
  flags: Record<string, string | true>,
  fallbackApp?: string,
): { window: number } | { pid: number } | { app: string } | null {
  for (const key of ['window', 'pid'] as const) {
    if (!hasFlag(flags, key)) continue
    const n = numFlag(flags, key, NaN)
    if (!Number.isInteger(n) || n <= 0)
      throw new UsageError(
        key === 'window'
          ? '--window expects a window id from vos record --windows'
          : '--pid expects a process id (vos record --windows lists each window’s)',
      )
    return key === 'window' ? { window: n } : { pid: n }
  }
  const app = strFlag(flags, 'app') ?? fallbackApp
  return app ? { app } : null
}

/** A target in words, for a line a person reads. */
export function targetWords(
  t: { window: number } | { pid: number } | { app: string },
): string {
  return 'app' in t
    ? t.app
    : 'pid' in t
      ? `process ${t.pid}`
      : `window ${t.window}`
}

/**
 * True when the script a `vos record` names is a desktop one: it has an
 * `app`, or `apps` (a stage). A file that cannot be read says no; the page path reports it.
 */
export async function scriptNamesApp(
  file: string | undefined,
): Promise<boolean> {
  return (await scriptApps(file)) !== null
}

/** The app or apps a script names, or null when it names none (a page's script). */
export async function scriptApps(
  file: string | undefined,
): Promise<{ app?: string; apps?: string[] } | null> {
  if (!file) return null
  try {
    const raw = await readJson<{ app?: unknown; apps?: unknown }>(resolve(file))
    const apps = Array.isArray(raw?.apps)
      ? raw.apps.filter((a): a is string => typeof a === 'string')
      : []
    if (apps.length > 0) return { apps }
    if (typeof raw?.app === 'string' && raw.app.trim().length > 0)
      return { app: raw.app }
    return null
  } catch {
    return null
  }
}

/** What a play's file exports: the program, and the take it is recorded as. */
export interface PlayModule {
  /** The program: handed the take as a program can work it, and the window's size in points. */
  run: (
    play: DesktopPlay,
    info: { window: { w: number; h: number } },
  ) => Promise<unknown>
  /**
   * The take, in a desktop script's own words: `app`, `viewport`, `mask`,
   * `setup`, `teardown`. It has no steps; the program is the steps.
   */
  take: ActionsFile
}

/**
 * Loads a play: a module whose default export is the program and whose
 * `take` export (optional) says what a desktop script's head says. The
 * program is the person's own code and runs with their permissions, as a
 * test they wrote would.
 */
export async function loadPlay(file: string): Promise<PlayModule> {
  if (!existsSync(file)) throw new UsageError(`--play ${file}: no such file`)
  let mod: Record<string, unknown>
  try {
    mod = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as Record<
      string,
      unknown
    >
  } catch (error) {
    throw new UsageError(
      `--play ${file} could not be loaded: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  if (typeof mod.default !== 'function')
    throw new UsageError(
      `--play ${file}: its default export is the program, an async function (play, info) => …`,
    )
  const head =
    mod.take && typeof mod.take === 'object'
      ? (mod.take as Record<string, unknown>)
      : {}
  if ('steps' in head || 'url' in head)
    throw new UsageError(
      `--play ${file}: its take names an app, a viewport, a mask, a setup and a teardown. Steps are the program's, and a url is a page's`,
    )
  // Read as a script with one placeholder step, so what a desktop script
  // refuses is refused here in the same words.
  const take = { ...head, steps: [{ do: 'wait', ms: 1 }] }
  const errors = validateActions(take)
  if (errors.length)
    throw new UsageError(
      `--play ${file}: its take is not well formed:\n  ${errors.join('\n  ')}`,
    )
  return { run: mod.default as PlayModule['run'], take: take as ActionsFile }
}

export async function loadDriver(): Promise<DesktopDriver> {
  try {
    return await import('@vosjs/driver')
  } catch {
    throw new Error(
      'Recording a desktop app needs @vosjs/driver, which is not installed here. Install again without --omit=optional.',
    )
  }
}

/** A failure of the driver, in its own words: every one says what to do. */
export function driverFailure(error: unknown): Error {
  const e = error as { code?: string; message?: string }
  if (e.code === 'no-window')
    return new Error(
      'No window on screen matches. vos record --windows lists the windows that can be recorded.',
    )
  return new Error(e.message ?? String(error))
}

export const ACCESSIBILITY_FOR_SCRIPT =
  'Accessibility is not granted to the app this was run from (the terminal, the editor or the agent host). A script finds and presses the app’s controls through it. Switch it on in System Settings, Privacy & Security, Accessibility, then start that app again.'

/** A skipped step in words: its reason, else the selector that named nothing. */
function skippedLine(s: SkippedStep): string {
  return `#${s.step}${s.id ? ` ${s.id}` : ''} ${s.do}${s.reason ? `: ${s.reason}` : ` ${s.selector}`}`
}

/** What `--strict` fails a scripted desktop take on, in words, or null. */
function strictReason(run: DesktopRunResult): string | null {
  const parts: string[] = []
  if (run.skipped.length) parts.push(`${run.skipped.length} skipped step(s)`)
  if (run.disabled.length)
    parts.push(`${run.disabled.length} click(s) on a disabled control`)
  if (run.capped) parts.push('stopped at --max-duration')
  return parts.length ? parts.join(' + ') : null
}

export const SCREEN_RECORDING =
  'Screen Recording is not granted to the app this was run from (the terminal, the editor or the agent host). Switch it on in System Settings, Privacy & Security, Screen & System Audio Recording, then quit that app and open it again: macOS applies the grant when the app next starts, so one that is still running stays refused. An agent running inside that app ends with it; run this again in the new session.'

function windowLine(w: DriverWindow): string {
  const size = `${Math.round(w.frame.w)}×${Math.round(w.frame.h)}`
  return `${String(w.id).padStart(7)}  ${w.app || '(no name)'}  ${size}  pid ${w.pid}${w.titled ? '' : '  (untitled: an alert or a panel)'}`
}

export async function cmdRecordApp(
  argv: string[],
  deps: { driver?: DesktopDriver } = {},
): Promise<number> {
  // --app may be given more than once: more than one is a stage (recordStage.ts).
  const { positionals, flags, multi } = parseArgs(
    argv,
    BOOLEAN_FLAGS,
    new Set([...MULTI_FLAGS, 'app', 'desk', 'pid']),
  )
  const r = createReporter(flags.json === true)
  const appFlag = multi.app?.length === 1 ? multi.app[0] : undefined
  // --pid too: one names a process as it always did, more than one is a stage of them.
  if (multi.pid?.length === 1) flags.pid = multi.pid[0]!

  // The script, read and refused before anything on the machine is touched.
  const actionsPath = strFlag(flags, 'actions') ?? positionals[0]
  if (isStage(flags, multi) && hasFlag(flags, 'play'))
    throw new UsageError(
      'a stage is performed or scripted with --actions: it takes no program yet. Play the one app that answers back as its own take (--app with --play) and vos join the takes',
    )
  let actions: ActionsFile | undefined
  let confirm: string[] = []
  const playPath = strFlag(flags, 'play')
  let play: PlayModule | undefined
  if (playPath && flags.windows !== true) {
    if (actionsPath)
      throw new UsageError(
        '--play and --actions are two ways to drive a take: a program, or a list of steps. Give one',
      )
    if (flags['dry-run'] === true)
      throw new UsageError(
        'a play has no rehearsal: a dry run would press the app’s real controls',
      )
    if (hasFlag(flags, 'seconds'))
      throw new UsageError(
        '--seconds is a performed take’s length; a played take ends when its program returns (--max-duration caps it)',
      )
    // The module runs in Node as soon as it is loaded: someone else's is
    // refused before that, not after.
    const foreignModule = foreignModuleProblem(
      playPath,
      flags['trust-script'] === true,
    )
    if (foreignModule) throw new UsageError(foreignModule)
    play = await loadPlay(resolve(playPath))
    actions = play.take
    // A program's take reads the shell by the same grant a script does.
    grantReach(actions, flags, multi, playPath)
    const selectorProblem = await driverSelectorProblem(deps.driver)
    const problems = desktopProblems(actions, { selectorProblem })
    if (problems.length)
      throw new UsageError(
        `not a take a desktop play can be recorded as:\n  ${problems.join('\n  ')}`,
      )
    const stage = desktopStageProblem(actions, selectorProblem !== undefined)
    if (stage) throw new UsageError(stage)
  } else if (actionsPath && flags.windows !== true) {
    actions = await loadActions(resolve(actionsPath), { desktop: true })
    // The person names the app; the script only has to agree (scriptReach.ts).
    const unnamed = scriptedDesktopProblem(
      actions,
      {
        apps: multi.app ?? [],
        byWindow: hasFlag(flags, 'window') || (multi.pid?.length ?? 0) > 0,
      },
      actionsPath,
    )
    if (unnamed) throw new UsageError(unnamed)
    grantReach(actions, flags, multi, actionsPath)
    const selectorProblem = await driverSelectorProblem(deps.driver)
    const problems = desktopProblems(actions, { selectorProblem })
    if (problems.length)
      throw new UsageError(
        `not a script a desktop take can run:\n  ${problems.join('\n  ')}`,
      )
    const stage = desktopStageProblem(actions, selectorProblem !== undefined)
    if (stage) throw new UsageError(stage)
    if (flags['dry-run'] === true)
      throw new UsageError(
        'a desktop script has no rehearsal: a dry run would press the app’s real controls. vos look --app lists what the script can name',
      )
    if (hasFlag(flags, 'seconds'))
      throw new UsageError(
        '--seconds is a performed take’s length; a scripted take ends with its last step (--max-duration caps it)',
      )
    confirm = takeConfirm(multi, actions, { dryRun: false, r })
  }
  const driver = deps.driver ?? (await loadDriver())

  let granted: Awaited<ReturnType<DesktopDriver['check']>>
  try {
    granted = await driver.check()
  } catch (error) {
    throw driverFailure(error)
  }
  if (!granted.screenRecording) throw new Error(SCREEN_RECORDING)

  if (flags.windows === true) {
    const windows = await driver.windows().catch((error) => {
      throw driverFailure(error)
    })
    r.done(
      { windows },
      windows.length
        ? `${windows.map(windowLine).join('\n')}\n\nRecord one: vos record --app "<name>" --out take. Two windows of one app? --pid <n> names the process, --window <id> the window`
        : 'No window that can be recorded is on screen.',
    )
    return EXIT_OK
  }

  // A stage: several apps (or one app's every window) on one display, by the
  // flags or by a script that names `apps`. It is a desktop take in every
  // other way, so everything below records it.
  const staged = isStage(flags, multi, actions)
  if (staged && play)
    throw new UsageError(
      'a stage is performed or scripted with --actions: it takes no program yet',
    )
  const app = staged ? undefined : (appFlag ?? actions?.app)
  if (actions && !granted.accessibility)
    throw new Error(ACCESSIBILITY_FOR_SCRIPT)
  const target = staged
    ? narrowedToProcesses(
        stageTarget(flags, multi, actions),
        multi.pid?.length
          ? await driver.windows().catch((error) => {
              throw driverFailure(error)
            })
          : [],
      )
    : desktopTarget(flags, app)
  if (!target) throw new UsageError(USAGE)
  const stage = isStageTarget(target) ? target : undefined
  const seconds = hasFlag(flags, 'seconds')
    ? numFlag(flags, 'seconds', NaN)
    : undefined
  if (seconds !== undefined && !(seconds > 0))
    throw new UsageError('--seconds expects a length above 0')

  const outDir = resolve(strFlag(flags, 'out') ?? 'take')
  const backdrop = await takeBackdrop(flags, r, outDir)
  const cap = await maxDuration(flags, r)

  if (existsSync(join(outDir, 'meta.json'))) {
    const { prevDoc, kept } = await prepareReRecord(outDir)
    r.log(
      `note: recording again into ${outDir}; kept ${kept.length ? kept.join(', ') : 'nothing'}` +
        (prevDoc
          ? `; apply the previous cut with: vos plan ${outDir} --reuse`
          : ''),
    )
  }
  // The helper writes the take's three files itself. No screencast frames are
  // kept for a desktop take, so no place is made for them.
  await mkdir(outDir, { recursive: true })
  const paths = takePaths(outDir)

  const notes: string[] = []
  if (!granted.accessibility) {
    notes.push(
      'Accessibility is not granted to the app this was run from, so a press carries no bounds of what was pressed and its zoom cannot fit the control. Switch it on in System Settings, Privacy & Security, Accessibility, for zooms that fit.',
    )
    r.log(`note: ${notes[0]}`)
  }
  if (stage?.desk?.includes('menubar')) {
    notes.push(
      'the menu bar is in the picture, and with it whatever else it shows: other apps’ items and the clock. The mark the system adds while a screen is recorded is covered where it can be found (that takes Accessibility)',
    )
    r.log(`note: ${notes.at(-1)}`)
  }

  // The app where the take starts: the script's own setup, off camera.
  if (actions?.setup?.length) {
    r.event({ event: 'phase', phase: 'setup' })
    try {
      await desktopSetup(driver, target, actions, r.log)
    } catch (error) {
      throw error instanceof UsageError ? error : driverFailure(error)
    }
  }

  const masks = driverMasks(actions)
  const request: RecordRequest & {
    mask?: { selector: string; app?: string }[]
  } = {
    ...target,
    out: outDir,
    maxSeconds: seconds !== undefined ? Math.min(seconds, cap) : cap,
    pointer: true,
    frames: granted.accessibility,
    ...(masks ? { mask: masks } : {}),
    ...(actions
      ? {
          drive: true,
          ...(actions.viewport
            ? {
                size: {
                  w: actions.viewport.width,
                  h: actions.viewport.height,
                },
              }
            : {}),
        }
      : {}),
  }
  r.event({ event: 'phase', phase: 'record' })
  const take = driver.record(request)

  // Ctrl-C ends the take; it does not end this process before the file is whole.
  let interrupted = false
  const end = () => {
    interrupted = true
    void take.stop().catch(() => {})
  }
  process.on('SIGINT', end)
  process.on('SIGTERM', end)
  let stopped: StoppedEvent
  let run: DesktopRunResult | undefined
  let played: { steps: StepSpan[]; failed?: string } | undefined
  let teardown: TeardownReport | undefined
  /** A stage's apps as the helper found them, by name. */
  let stageApps: string[] = stage?.apps ?? []
  try {
    const ready = await take.ready
    // A helper that does not know a stage would record one window, or the wrong thing.
    if (stage) {
      const said = ready as { filter?: string; apps?: { name: string }[] }
      if (said.filter !== 'stage') {
        await take.stop().catch(() => {})
        await rm(outDir, { recursive: true, force: true })
        throw new Error(STAGE_NEEDS_DRIVER)
      }
      if (said.apps?.length) stageApps = said.apps.map((a) => a.name)
      // One that does not know a floating stage paints a ground and says nothing of a matte.
      if (stage.float && !(ready as { matte?: unknown }).matte) {
        await take.stop().catch(() => {})
        await rm(outDir, { recursive: true, force: true })
        throw new Error(FLOAT_NEEDS_DRIVER)
      }
    }
    // A helper that was not told of the masks would record what they name.
    if (masks && !Array.isArray((ready as { masks?: number[] }).masks)) {
      await take.stop().catch(() => {})
      await rm(outDir, { recursive: true, force: true })
      throw new Error(
        'the helper that recorded this take does not cover masks, so the take was deleted. Install @vosjs/driver 0.4.0 or later.',
      )
    }
    r.event({
      event: 'recording',
      ...(stage
        ? { apps: stageApps }
        : { app: ready.app, window: ready.window }),
      width: ready.captureWidth,
      height: ready.captureHeight,
    })
    r.log(
      `recording ${
        stage
          ? `a stage of ${listed(stageApps)}: only their windows are in the picture`
          : ready.app || 'the window'
      } (${ready.captureWidth}×${ready.captureHeight})${
        play
          ? ', played by a program. Leave the machine alone until it ends'
          : actions
            ? `, ${actions.steps.length} step${actions.steps.length === 1 ? '' : 's'}. Leave the machine alone until it ends`
            : seconds !== undefined
              ? ` for ${seconds}s`
              : `. Use the app${stage ? 's' : ''}; Ctrl-C ends the take`
      }…`,
    )
    if (play && actions) {
      // The program is the steps. What it throws ends the take where it
      // was, as a scripted step that misses does; the steps it named up to
      // there are the take's.
      const session = desktopPlay(take, r.log)
      let failed: string | undefined
      try {
        await play.run(session.play, {
          window: { w: ready.frame.w, h: ready.frame.h },
        })
      } catch (error) {
        if (!interrupted)
          failed =
            (error instanceof DesktopPlayError && error.step
              ? `in step "${error.step}": `
              : '') +
            (error instanceof Error ? error.message : String(error)).replace(
              /\.+$/,
              '',
            )
      }
      played = { ...session.result(), ...(failed ? { failed } : {}) }
      stopped = await take.stop()
      if (actions.teardown?.length) {
        r.event({ event: 'phase', phase: 'teardown' })
        teardown = await desktopTeardown(driver, target, actions, r.log)
      }
    } else if (actions) {
      try {
        run = await runDesktopSteps(take, actions, r.log, {
          maxDurationSeconds: cap,
          confirm,
          onEvent: r.event,
        })
      } catch (error) {
        // Interrupted: the take is ending and takes no more commands.
        if (!interrupted) throw error
      }
      stopped = await take.stop()
      // What the take left in the app, undone off camera: after a take that
      // stopped early too, which is when a leftover is most likely.
      if (actions.teardown?.length) {
        r.event({ event: 'phase', phase: 'teardown' })
        teardown = await desktopTeardown(driver, target, actions, r.log)
      }
    } else {
      stopped = await take.done
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === STAGE_NEEDS_DRIVER ||
        error.message === FLOAT_NEEDS_DRIVER)
    )
      throw error
    throw (stage && stageRefusal(error)) || driverFailure(error)
  } finally {
    process.off('SIGINT', end)
    process.off('SIGTERM', end)
  }

  if (!existsSync(paths.meta))
    throw new Error(`the recording ended without a take in ${outDir}`)
  const events = existsSync(paths.cursor)
    ? (JSON.parse(await readFile(paths.cursor, 'utf8')) as CursorEvent[])
    : []
  const clicks = events.filter((e) => e.type === 'down').length
  const typing = events.filter((e) => e.type === 'key').length

  // A scripted take keeps its script and its step spans, as a page's does:
  // the planner groups presses by step, a pin finds its step, and recording
  // again matches the new steps to the old.
  // A desktop cover is one flat colour whatever the script called it; the
  // take records the word the script used (`blur` when it used none).
  const maskKind = (m: { as?: string } | undefined): 'blur' | 'fill' =>
    m?.as === 'fill' ? 'fill' : 'blur'
  const maskMeta = (matched: { matched: number }[] | undefined) =>
    masks
      ? {
          masks: masks.map((m, i) => ({
            selector: m.selector,
            as: maskKind(actions?.mask?.[i]),
            hits: matched?.[i]?.matched ?? 0,
            ...(actions?.mask?.[i]?.optional
              ? { optional: true as const }
              : {}),
          })),
        }
      : {}
  if (played) {
    // A played take keeps the steps its program named, marks and all: the
    // planner, a pin and the music's ranking read them off the take.
    const meta = await readJson<RecordingMeta>(paths.meta)
    await writeJson(
      paths.meta,
      {
        ...meta,
        steps: played.steps,
        play: basename(playPath ?? ''),
        ...maskMeta((stopped as { masks?: { matched: number }[] }).masks),
      },
      true,
    )
  } else if (actions) {
    if (run) {
      const meta = await readJson<RecordingMeta>(paths.meta)
      await writeJson(
        paths.meta,
        {
          ...meta,
          steps: run.steps,
          // The helper's own report, in the shape a page take's masks have.
          ...(masks
            ? {
                masks: masks.map((m, i) => ({
                  selector: m.selector,
                  as: maskKind(actions?.mask?.[i]),
                  hits:
                    (stopped as { masks?: { matched: number }[] }).masks?.[i]
                      ?.matched ?? 0,
                  ...(actions?.mask?.[i]?.optional
                    ? { optional: true as const }
                    : {}),
                })),
              }
            : {}),
        },
        true,
      )
    }
    await writeJson(
      paths.actions,
      { ...actions, ...(app ? { app } : {}) },
      true,
    )
  }

  const plan = await planTake(outDir, planBackdrop(backdrop))
  const said = notes.length
  if (stopped.reason === 'cap' && seconds === undefined)
    notes.push('stopped at --max-duration')
  if (stopped.resized)
    notes.push(
      'the window changed size during the take, so the picture is scaled to fit from there on',
    )
  const held = stopped.heldFrames
  if (held > 0)
    notes.push(
      `${stage ? 'a window that was not named was over the stage' : "another app's window was over this one"} for a moment: ${held} frame${held === 1 ? ' was' : 's were'} held back so it is not in the take`,
    )
  if (actions && !run && !played)
    notes.push('the take was interrupted before the script finished')
  const covered = (stopped as { masks?: { matched: number }[] }).masks ?? []
  masks?.forEach((m, i) => {
    if (covered[i]?.matched) return
    notes.push(
      actions?.mask?.[i]?.optional
        ? `the optional mask ${m.selector} matched nothing during the take: what it is for did not appear`
        : `the mask ${m.selector} matched nothing during the take, so whatever it was for may be showing`,
    )
  })
  for (const n of notes.slice(said)) r.log(`note: ${n}`)

  const strict = flags.strict === true && run ? strictReason(run) : null
  const scriptFields = run
    ? {
        steps: run.steps.length,
        skipped: run.skipped,
        disabled: run.disabled,
        confirmed: run.confirmed,
        pace: run.pace,
        capped: run.capped,
        ...(masks ? { masks: covered } : {}),
        ...(teardown ? { teardown } : {}),
        ...(run.stopped ? { ok: false, stopped: run.stopped } : {}),
        ...(strict ? { strictFailed: true } : {}),
      }
    : {}
  const scriptLines = run
    ? [
        ...(run.skipped.length
          ? [`SKIPPED: ${run.skipped.map(skippedLine).join('; ')}`]
          : []),
        ...(run.disabled.length
          ? [
              `DISABLED when clicked: ${run.disabled.map((d) => `#${d.step}${d.id ? ` ${d.id}` : ''} ${d.selector}`).join(', ')} (it was reached and not pressed; an expect with enabled: true before it waits for the control)`,
            ]
          : []),
        ...(run.confirmed.length
          ? [`pressed, as --confirm said: ${run.confirmed.join(', ')}`]
          : []),
        ...(run.stopped ? [`STOPPED: ${run.stopped.reason}`] : []),
        ...(masks
          ? [
              `covered before encoding: ${masks.map((m, i) => `${m.selector} (${covered[i]?.matched ?? 0})`).join(', ')}`,
            ]
          : []),
        ...(teardown ? [teardownLine(teardown)] : []),
      ]
        .map((l) => `\n  ${l}`)
        .join('')
    : ''

  const playFields = played
    ? {
        steps: played.steps.length,
        played: played.steps.map((s) => s.id),
        ...(masks ? { masks: covered } : {}),
        ...(teardown ? { teardown } : {}),
        ...(played.failed
          ? { ok: false, stopped: { reason: played.failed } }
          : {}),
      }
    : {}
  const playLines = played
    ? [
        ...(masks
          ? [
              `covered before encoding: ${masks.map((m, i) => `${m.selector} (${covered[i]?.matched ?? 0})`).join(', ')}`,
            ]
          : []),
        ...(teardown ? [teardownLine(teardown)] : []),
      ]
        .map((l) => `\n  ${l}`)
        .join('')
    : ''
  const length = (stopped.durationMs / 1000).toFixed(1)
  const cursorLine = events.length
    ? `${events.length} cursor events (${clicks} click${clicks === 1 ? '' : 's'}, ${typing} typing ping${typing === 1 ? '' : 's'}); ${plan.zoomAuto} zoom${plan.zoomAuto === 1 ? '' : 's'} planned`
    : `no pointer came over the ${stage ? 'stage' : 'window'}, so nothing was planned`
  // A stage's windows proper: an alert or a tip is its window's, not one more.
  const stageWindows = stage
    ? new Set(
        ((await readJson<RecordingMeta>(paths.meta)).windows ?? []).flatMap(
          (s) => s.windows.filter((w) => !w.panel).map((w) => w.id),
        ),
      ).size
    : 0
  r.done(
    {
      out: outDir,
      recording: 'recording.mp4',
      durationMs: stopped.durationMs,
      frames: stopped.frames,
      bytes: stopped.bytes,
      reason: stopped.reason,
      cursor: { events: events.length, clicks, typing },
      zooms: plan.zoomAuto,
      backdrop: plan.backdrop ?? null,
      ...(plan.backdropSaid ? { backdropSaid: plan.backdropSaid } : {}),
      notes,
      ...(stage
        ? {
            stage: {
              apps: stageApps,
              desk: stage.desk ?? [],
              ...(stage.float ? { float: true } : {}),
              windows: stageWindows,
            },
          }
        : {}),
      ...scriptFields,
      ...playFields,
    },
    played?.failed
      ? `FAILED: the play stopped${played.failed.startsWith('in step') ? ' ' : ': '}${played.failed}. The take holds what was recorded up to there; it is not one to cut.${playLines}`
      : run?.stopped
        ? `FAILED: the take stopped at step #${run.stopped.step}: ${run.stopped.reason}${scriptLines}`
        : strict
          ? `STRICT: take recorded but incomplete: ${strict}; fix the script and record again.${scriptLines}`
          : `Recorded ${stage ? `a stage of ${listed(stageApps)}` : targetWords(target as Exclude<typeof target, StageTarget>)} → ${outDir}/recording.mp4 (${length}s, ${stopped.frames} frames${run ? `, ${run.steps.length} steps` : played ? `, ${played.steps.length} named step${played.steps.length === 1 ? '' : 's'}` : ''})\n  ${cursorLine}${backdropNote(plan)}${scriptLines}${playLines}\n  Next: vos digest ${outDir} — look before you cut; edit doc.json; vos open ${outDir} or vos push ${outDir}`,
  )
  return run?.stopped || played?.failed
    ? EXIT_ERROR
    : strict
      ? EXIT_USAGE
      : EXIT_OK
}
