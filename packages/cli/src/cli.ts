import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { parseArgs, numFlag, UsageError } from './args'
import { helpFlagsFor, helpLinesFor, unusedFlagsMessage } from './flagUse'
import {
  createReporter,
  EXIT_ERROR,
  EXIT_NO_BROWSER,
  EXIT_OK,
  EXIT_USAGE,
} from './output'
import {
  loadVosConfig,
  configDuration,
  directoryKind,
  loadProgramDirectory,
  readSourceText,
} from './loadConfig'
import { launchBrowser, BrowserUnavailableError } from './browser'
import {
  inspectStill,
  previewPages,
  reencodeStill,
  renderStill,
  renderVideo,
  stillWarnings,
} from './render'
import { runCheck } from './check'
import { outputSizeFor, RENDER_FALLBACK, STILL_FALLBACK } from './outputSize'
import { aspectLabel, programSize, type ProgramSize } from '@vosjs/core'
import { programAudio } from './programAudio'
import {
  ASSET_ROUTE,
  missingManifestFiles,
  programAssets,
  serveFile,
} from './programAssets'
import type { ProgramAssets } from './programAssets'
import {
  applyDataSets,
  parseTimes,
  renderOutput,
  setFlags,
  stillFormat,
  stillOutFor,
  timeoutFlag,
  videoFormat,
} from './outputs'
import {
  keyForDirectory,
  platformOrigin,
  resolveCredential,
} from './plugin/platform'
import { coreAudioUrl } from '@vosjs/render-core'
import { engineMirror } from './plugin/engineMirror'
import { prepareOutput, writeOutput } from './plugin/safeWrite'

const BOOLEAN_FLAGS = new Set(['json', 'help', 'version'])

const HELP_ENGINE = `vos — command line for the vos programmatic video engine (https://vos.so/engine)

Engine verbs (local, no account, no network beyond the render page's CDN deps)
  vos render <config.json|url|take> [out.mp4|out.webm|out.png] [--width] [--height] [--fps 30]
                               [--duration <s>] [--format webm|mp4] [--timeout <s>]
                               [--set data.<key>=<value>]... [--json]
             the output's name picks what is written: .mp4 or .webm a video, with a program
             document's sound mixed in; .png, .jpg or .webp an image, the frame at --time (0),
             for a program written to be one
             size: the program's own "size" (else 1920x1080; a still, 1280x720); one of
             --width/--height keeps the program's aspect, both set the frame
  vos still  <config.json|url> [out.webp|out.png|out.jpg] [--time 0 | --times 0,1.5,50%]
                               [--width] [--height] [--timeout <s>] [--set data.<key>=<value>]... [--json]
             one moment of a program as an image: .png is the frame's pixels exactly,
             .webp and .jpg are smaller and lossy; --timeout gives a slow frame longer than 120 s
  vos info   <config.json|url|take> [--json]
             a take: its steps per media in source seconds, and every segment, span,
             layer and sound in output seconds after trims and speed
  vos check  <config.json|url> [--json]
             migrate → schema → syntax → compile → determinism/dialect lints, all local
  vos preview <config.json|url> [--port 0]
  vos versions [--json]
`

const HELP_CONVENTIONS = `
Conventions
  Results go to stdout; logs go to stderr. --json switches stdout to NDJSON
  events ending with {"event":"done",…}. Exit codes: 0 ok, 1 error, 2 usage,
  3 no browser available, 4 the recorder met a sign-in instead of the page
  it was asked for (nothing was recorded; it needs a session, not a new
  script). vos <verb> --help prints that verb's flags.
`

/** An `audio` element in the config: something a render never mixes. */
function hasAudioElements(config: unknown): boolean {
  const elements = (config as { elements?: unknown }).elements
  return (
    Array.isArray(elements) &&
    elements.some(
      (e) =>
        !!e &&
        typeof e === 'object' &&
        (e as { type?: unknown }).type === 'audio',
    )
  )
}

function outName(source: string, ext: string): string {
  const base = basename(source).replace(/\.[a-z0-9]+$/i, '') || 'vos'
  return `${base}.${ext}`
}

/** Where a source's relative files are read against; null for a URL. */
function baseDirOf(source: string): string | null {
  if (/^https?:\/\//.test(source)) return null
  return existsSync(source) && statSync(source).isDirectory()
    ? source
    : dirname(source)
}

/** The program's declared files (`config.assets`), reachable for a page. */
function assetsFor(
  source: string,
  config: Record<string, unknown>,
  log: (line: string) => void,
): Promise<ProgramAssets | null> {
  return programAssets(config, {
    // A config loaded from a URL has no directory: it reads no local file.
    baseDir: baseDirOf(source),
    origin: platformOrigin({}),
    // Someone else's directory, or a config from a URL, reads as a visitor.
    key: keyForDirectory(baseDirOf(source), resolveCredential()),
    log: (line) => log(line),
  })
}

async function cmdRender(argv: string[]): Promise<number> {
  // Polymorphic render: a take DIRECTORY (its doc.json is a recording
  // document) renders through the plugin; a program directory (config.json,
  // composed with a program document when one sits beside it) and every
  // other source are engine config renders. A deterministic sniff, never a
  // flag — and the sniff reads the document, because a program directory
  // carries a doc.json too.
  const first = argv.find((a) => !a.startsWith('-'))
  if (first && directoryKind(first) === 'take') {
    return delegate(['render', ...argv])
  }
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source) throw new UsageError('vos render <config.json|url|take> [out]')
  if (flags.bitrate !== undefined)
    throw new UsageError('--bitrate is available for recording takes only')
  // An image's name writes an image: the frame `vos still` writes, at the
  // size a video of this program would have.
  const formatFlag =
    flags.format === undefined ? undefined : String(flags.format)
  if (renderOutput(formatFlag, positionals[1]) === 'image')
    return cmdStill(argv, RENDER_FALLBACK)
  const r = createReporter(flags.json === true)
  const format = videoFormat(formatFlag, positionals[1])

  const loaded = await loadVosConfig(source)
  for (const w of loaded.warnings) r.log(`note: ${w}`)
  void flags.set
  const config = applyDataSets(
    loaded.config as Record<string, unknown>,
    setFlags(argv),
  )
  const duration = numFlag(flags, 'duration', configDuration(config) ?? 5)
  const size = outputSizeFor(config, flags, RENDER_FALLBACK)
  if (size.note) r.log(`note: ${size.note}`)
  const { width, height } = size
  const fps = numFlag(flags, 'fps', 30)
  const timeoutMs = timeoutFlag(flags.timeout)
  const out = positionals[1] ?? outName(source, format)

  // The engine's dependencies come from vos.so's mirror where it holds them.
  const moduleMirror = await engineMirror()

  // A program document's sound rides its studio entry; mix it like a take's.
  const audio = await programAudio(config as Record<string, unknown>, {
    coreAudioUrl: coreAudioUrl(moduleMirror),
    baseDir:
      existsSync(source) && statSync(source).isDirectory()
        ? source
        : dirname(source),
    duration,
    origin: platformOrigin({}),
    key: keyForDirectory(baseDirOf(source), resolveCredential()),
    log: (line) => r.log(line),
  })
  if (audio) r.log(`mixing ${audio.clips} sound${audio.clips === 1 ? '' : 's'}`)
  if (hasAudioElements(config)) {
    r.log(
      'note: an audio ELEMENT is not mixed by a render; put the sound on the program document instead (doc.json audio: [{ key, start, in, out, duration, gain }])',
    )
  }

  const assets = await assetsFor(source, config, (line) => r.log(line))
  await prepareOutput(out)

  const browser = await launchBrowser()
  try {
    const result = await renderVideo(browser, {
      config,
      assets,
      moduleMirror,
      width,
      height,
      fps,
      duration,
      format,
      timeoutMs,
      audioProducerCode: audio?.producerCode,
      onPhase: (phase) => {
        r.log(`${phase}…`)
        r.event({ event: 'phase', phase })
      },
    })
    await writeOutput(out, result.bytes)
    const warnings = stillWarnings(
      { transparent: false, flat: false },
      result.pageErrors,
      result.engineNotes,
    )
    for (const w of warnings) r.log(`warn: ${w}`)
    r.done(
      {
        out,
        bytes: result.bytes.length,
        width,
        height,
        fps,
        duration,
        format,
        audio: audio?.clips ?? 0,
        ...(warnings.length ? { warnings } : {}),
      },
      `Wrote ${out} (${(result.bytes.length / 1024).toFixed(0)} KB, ${width}x${height}@${fps}, ${duration}s)`,
    )
    return EXIT_OK
  } finally {
    await browser.close()
  }
}

async function cmdStill(
  argv: string[],
  /** The frame when the program declares no size and no flag sets one. */
  fallback: ProgramSize = STILL_FALLBACK,
): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source)
    throw new UsageError(
      'vos still <config.json|url> [out.webp|out.png|out.jpg] [--time t | --times a,b,50%]',
    )
  const r = createReporter(flags.json === true)

  const loaded = await loadVosConfig(source)
  for (const w of loaded.warnings) r.log(`note: ${w}`)
  void flags.set
  const config = applyDataSets(
    loaded.config as Record<string, unknown>,
    setFlags(argv),
  )
  const size = outputSizeFor(config, flags, fallback)
  if (size.note) r.log(`note: ${size.note}`)
  const { width, height } = size
  const out = positionals[1] ?? outName(source, 'webp')
  const encoding = stillFormat(out)
  const timesRaw = flags.times === undefined ? undefined : String(flags.times)
  if (timesRaw !== undefined && flags.time !== undefined)
    throw new UsageError('--time and --times: pass one')
  const times =
    timesRaw !== undefined
      ? parseTimes(timesRaw, configDuration(config) ?? 5)
      : [numFlag(flags, 'time', 0)]
  const many = times.length > 1
  const timeoutMs = timeoutFlag(flags.timeout)
  // A .webp is the engine's own small capture. Every other name starts from
  // the canvas's pixels exactly, so a .png is lossless and a .jpg is encoded
  // once, never a second time over a WebP.
  const lossless = encoding !== 'webp'
  const assets = await assetsFor(source, config, (line) => r.log(line))
  const moduleMirror = await engineMirror()
  await prepareOutput(out)

  // One browser for every time: each still is its own capture page.
  const browser = await launchBrowser()
  try {
    const written: {
      out: string
      bytes: number
      time: number
      warnings?: string[]
    }[] = []
    for (const time of times) {
      const target = stillOutFor(out, time, many)
      const result = await renderStill(browser, {
        config,
        assets,
        moduleMirror,
        width,
        height,
        time,
        lossless,
        timeoutMs,
        onPhase: (phase) => {
          r.event({ event: 'phase', phase, time })
        },
      })
      // The capture is already what a .webp or a .png holds; a .jpg is
      // encoded from the PNG in the page, so the bytes always match the name.
      const bytes =
        encoding === 'jpeg'
          ? await reencodeStill(browser, result.bytes, 'jpeg', result.mimeType)
          : result.bytes
      await writeOutput(target, bytes)
      // A still is checked before anyone looks at it: a fully transparent
      // or flat frame is written, and said, never passed off as a picture.
      const warnings = stillWarnings(
        await inspectStill(browser, result.bytes, result.mimeType),
        result.pageErrors,
        result.engineNotes,
      )
      written.push({
        out: target,
        bytes: bytes.length,
        time,
        ...(warnings.length ? { warnings } : {}),
      })
      r.log(
        `Wrote ${target} (${(bytes.length / 1024).toFixed(0)} KB @ t=${Number(time.toFixed(2))}s)`,
      )
      for (const w of warnings)
        r.log(`warn: t=${Number(time.toFixed(2))}s ${w}`)
    }
    const first = written[0]
    r.done(
      many
        ? { stills: written, width, height, format: encoding }
        : { ...first, width, height, format: encoding },
      many
        ? `Wrote ${written.length} stills (${width}x${height})`
        : `Wrote ${first.out} (${(first.bytes / 1024).toFixed(0)} KB, ${width}x${height} @ t=${first.time}s)`,
    )
    return EXIT_OK
  } finally {
    await browser.close()
  }
}

async function cmdInfo(argv: string[]): Promise<number> {
  // A take DIRECTORY reads as the take's two clocks (its steps in source
  // seconds, its cut in output seconds), through the take pipeline; every
  // other source is a program config. The same sniff as render.
  const first = argv.find((a) => !a.startsWith('-'))
  if (first && directoryKind(first) === 'take') {
    return delegate(['info', ...argv])
  }
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source) throw new UsageError('vos info <config.json|url|take>')
  const r = createReporter(flags.json === true)

  const { config, warnings } = await loadVosConfig(source)
  const elements = Array.isArray(config.elements) ? config.elements.length : 0
  const data =
    typeof config.data === 'object' && config.data !== null
      ? Object.keys(config.data)
      : []
  const fns = ['setup', 'createContent', 'createTimeline', 'onFrame'].filter(
    (k) => typeof config[k] === 'string',
  )
  const declared = programSize(config)
  const info = {
    version: config.version,
    duration: configDuration(config) ?? null,
    size: declared ?? null,
    camera:
      (config.camera as Record<string, unknown> | undefined)?.preset ?? null,
    elements,
    dataKeys: data,
    functions: fns,
    warnings,
  }
  if (r.json) r.done(info, '')
  else {
    for (const w of warnings) r.log(`note: ${w}`)
    process.stdout.write(
      `version:   v${String(info.version)}\n` +
        `duration:  ${info.duration === null ? '(none)' : `${info.duration}s`}\n` +
        `size:      ${declared ? `${declared.width}x${declared.height} (${aspectLabel(declared)})` : '(none declared; render 1920x1080, still 1280x720)'}\n` +
        `camera:    ${String(info.camera ?? '(default)')}\n` +
        `elements:  ${elements}\n` +
        `data keys: ${data.length ? data.join(', ') : '(none)'}\n` +
        `functions: ${fns.join(', ')}\n`,
    )
  }
  return EXIT_OK
}

function packageVersion(name: string): string | null {
  const require = createRequire(import.meta.url)
  // Fast path — packages that export ./package.json (e.g. playwright).
  try {
    return (require(`${name}/package.json`) as { version: string }).version
  } catch {
    // Strict `exports` maps (the @vosjs packages) hide package.json — resolve
    // the entry module instead and walk up to the owning package.json.
  }
  let entry: string | null = null
  try {
    entry = fileURLToPath(import.meta.resolve(name))
  } catch {
    try {
      entry = require.resolve(name)
    } catch {
      return null
    }
  }
  let dir = dirname(entry)
  for (let i = 0; i < 6; i++) {
    try {
      const pkg = JSON.parse(
        readFileSync(join(dir, 'package.json'), 'utf8'),
      ) as {
        name?: string
        version?: string
      }
      if (pkg.name === name && pkg.version) return pkg.version
    } catch {
      // keep walking
    }
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
  return null
}

function ownVersion(): string {
  try {
    const own = JSON.parse(
      readFileSync(
        fileURLToPath(new URL('../package.json', import.meta.url)),
        'utf8',
      ),
    ) as { version: string }
    return own.version
  } catch {
    return '(unknown)'
  }
}

async function cmdVersions(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = createReporter(flags.json === true)
  const versions: Record<string, string> = {}
  versions['@vosjs/cli'] = ownVersion()
  for (const name of [
    '@vosjs/core',
    '@vosjs/elements',
    '@vosjs/tween',
    '@vosjs/editor',
    '@vosjs/timeline',
    '@vosjs/studio-core',
    '@vosjs/render-core',
    '@vosjs/shared',
    'mediabunny',
    'playwright',
  ]) {
    versions[name] = packageVersion(name) ?? '(not found)'
  }
  if (r.json) r.done({ versions }, '')
  else
    for (const [k, v] of Object.entries(versions))
      process.stdout.write(`${k} ${v}\n`)
  return EXIT_OK
}

async function cmdPreview(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source) throw new UsageError('vos preview <config.json|url> [--port 0]')
  const r = createReporter(false)
  const { config, warnings } = await loadVosConfig(source)
  for (const w of warnings) r.log(`note: ${w}`)
  const assets = await assetsFor(source, config, (line) => r.log(line))
  const { hostHtml, playerHtml } = previewPages(
    config,
    assets,
    await engineMirror(),
  )
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname
    // The program's declared files, served from disk under their route.
    if (path.startsWith(ASSET_ROUTE)) {
      const file = assets?.files[path]
      if (!file) {
        res.writeHead(404).end('no such declared file')
        return
      }
      const answer = serveFile(file, req.headers.range)
      res.writeHead(answer.status, answer.headers).end(answer.body)
      return
    }
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end(path === '/player' ? playerHtml : hostHtml)
  })
  const port = numFlag(flags, 'port', 0)
  // Loopback only: this server hands out the program's files.
  await new Promise<void>((resolve) =>
    server.listen(port, '127.0.0.1', resolve),
  )
  const addr = server.address()
  const url = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : port}/`
  process.stdout.write(`${url}\n`)
  r.log('Serving playback preview — Ctrl-C to stop.')
  await new Promise(() => {}) // keep alive until interrupted
  return EXIT_OK
}

async function cmdCheck(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const source = positionals[0]
  if (!source) throw new UsageError('vos check <config.json>')
  const r = createReporter(flags.json === true)

  // A directory is a take (refused here: its document is `vos validate`'s
  // job) or a program directory (config.json, composed with the program
  // document beside it so the ladder reads the layers' strings too).
  const kind = /^https?:\/\//.test(source) ? 'none' : directoryKind(source)
  if (kind === 'take') {
    throw new UsageError(
      `${source} is a take (its doc.json is a recording document). vos validate ${source} lints it; vos render ${source} renders it.`,
    )
  }
  let raw: string
  let parsed: unknown
  try {
    if (kind === 'program') {
      const notes: string[] = []
      parsed = await loadProgramDirectory(source, notes)
      for (const n of notes) r.log(`note: ${n}`)
      raw = ''
    } else {
      raw = await readSourceText(source)
      parsed = JSON.parse(raw)
    }
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e
    parsed = undefined
    if (!r.json) process.stdout.write(`error [json] ${(e as Error).message}\n`)
    r.done(
      {
        ok: false,
        errors: 1,
        warnings: 0,
        issues: [
          { level: 'error', source: 'json', message: (e as Error).message },
        ],
      },
      `${source}: 1 error`,
    )
    return EXIT_ERROR
  }

  const result = runCheck(parsed)
  // What only a check that knows where the config lives can say: a declared
  // file that is not there, and a hosted file named in code.
  if (result.config) {
    const baseDir = baseDirOf(source)
    const { hostedLiteralWarnings } = await import('./plugin/assetManifest')
    const extra = [
      ...(baseDir ? missingManifestFiles(result.config, baseDir) : []),
      ...hostedLiteralWarnings(result.config),
    ]
    for (const message of extra) {
      result.issues.push({ level: 'warn', source: 'assets', message })
      result.warnings++
    }
  }
  // A program directory's document (doc.json: its sound, its layers) is
  // linted as a push lints it, so what `vos push` would refuse is said here.
  if (kind === 'program' && result.config) {
    const { lintProgramDirectory } = await import('./plugin/program')
    const lint = await lintProgramDirectory(source)
    for (const message of lint?.problems ?? []) {
      result.issues.push({ level: 'error', source: 'doc', message })
      result.errors++
      result.ok = false
    }
    for (const message of lint?.warnings ?? []) {
      result.issues.push({ level: 'warn', source: 'doc', message })
      result.warnings++
    }
  }
  if (r.json) {
    r.done(
      {
        ok: result.ok,
        errors: result.errors,
        warnings: result.warnings,
        issues: result.issues,
      },
      '',
    )
  } else {
    for (const i of result.issues) {
      process.stdout.write(`${i.level} [${i.source}] ${i.message}\n`)
    }
    process.stdout.write(
      result.ok
        ? `${source}: ok (${result.warnings} warning${result.warnings === 1 ? '' : 's'})\n`
        : `${source}: ${result.errors} error${result.errors === 1 ? '' : 's'}, ${result.warnings} warning${result.warnings === 1 ? '' : 's'}\n`,
    )
  }
  return result.ok ? EXIT_OK : EXIT_ERROR
}

// ---------------------------------------------------------------------------
// Every verb this file does not own is a take-pipeline or vos.so verb from
// `./plugin` (what used to ship separately as @vosso/vos-plugin). It loads on
// demand, so the engine verbs never pay for the recorder's imports.
// ---------------------------------------------------------------------------

async function delegate(argv: string[]): Promise<number> {
  const { run } = await import('./plugin/run')
  return await run(argv)
}

async function printHelp(): Promise<void> {
  process.stdout.write(HELP_ENGINE)
  const { manifest } = await import('./plugin/manifest')
  process.stdout.write('\nTake pipeline + vos.so verbs\n')
  for (const v of manifest.verbs) {
    if (v.name === 'render') continue // polymorphic — already listed above
    process.stdout.write(`  vos ${v.name.padEnd(8)} ${v.summary}\n`)
  }
  process.stdout.write(HELP_CONVENTIONS)
}

const ENGINE_VERBS = new Set([
  'render',
  'still',
  'info',
  'versions',
  'preview',
  'check',
])

async function main(): Promise<number> {
  const [cmd, ...rest] = process.argv.slice(2)
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    await printHelp()
    return cmd ? EXIT_OK : EXIT_USAGE
  }
  if (cmd === '--version') return cmdVersions(['--json'])
  if (!ENGINE_VERBS.has(cmd)) return delegate([cmd, ...rest])
  // An engine verb asked for its flags: the engine's usage lines, plus the
  // take pipeline's where the verb is shared (render takes a config OR a take).
  if (rest.includes('--help') || rest.includes('-h')) {
    const engine = helpLinesFor(HELP_ENGINE, cmd)
    const { verbHelp } = await import('./plugin/run')
    const take = verbHelp(cmd)
    process.stdout.write(
      `${engine.join('\n')}\n${take.includes('no such verb') ? '' : take}`,
    )
    return EXIT_OK
  }
  switch (cmd) {
    case 'render':
      return cmdRender(rest)
    case 'still':
      return cmdStill(rest)
    case 'info':
      return cmdInfo(rest)
    case 'versions':
      return cmdVersions(rest)
    case 'preview':
      return cmdPreview(rest)
    case 'check':
      return cmdCheck(rest)
    default:
      throw new UsageError(`unknown command "${cmd}" — run vos help`)
  }
}

main()
  .then(async (code) => {
    // A run that succeeded while ignoring a flag it was given did not do
    // what was asked (flagUse.ts): say so, and do not exit 0.
    if (code === EXIT_OK) {
      const verb = process.argv[2] ?? ''
      const { HELP } = await import('./plugin/run')
      const documented = [
        ...helpFlagsFor(HELP_ENGINE, verb),
        ...helpFlagsFor(HELP, verb),
      ]
      const message = unusedFlagsMessage(verb, [...new Set(documented)])
      if (message) {
        process.stderr.write(`usage error: ${message}\n`)
        process.exit(EXIT_USAGE)
      }
    }
    process.exit(code)
  })
  .catch((e) => {
    if (e instanceof UsageError) {
      process.stderr.write(`usage error: ${e.message}\n`)
      process.exit(EXIT_USAGE)
    }
    if (e instanceof BrowserUnavailableError) {
      process.stderr.write(`${e.message}\n`)
      process.exit(EXIT_NO_BROWSER)
    }
    process.stderr.write(
      `error: ${e instanceof Error ? e.message : String(e)}\n`,
    )
    process.exit(EXIT_ERROR)
  })
