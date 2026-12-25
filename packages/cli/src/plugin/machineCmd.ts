/**
 * `vos setup`, `vos doctor`, `vos guide`, `vos whoami`, `vos logout` (AN1):
 * the verbs that ready the machine and say what is on it. The facts come
 * from `machine.ts`; this file is the part that spawns, copies and prints.
 *
 * `vos setup` shows its plan before it acts (`--plan`), ends by naming
 * every path it changed, and takes its own work back out (`--remove`).
 *
 * Output: NDJSON when `--json` is given OR stdout is not a TTY (an agent
 * reads these verbs far more often than a person does), always ending in a
 * `done` event that carries `next_step`. No verb here ever prints a
 * credential; `whoami` answers a key's NAME and the account's handle.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { UsageError, parseArgs, strFlag } from './args'
import { agentGuide, composeGuide, filmGuide, hostGuide } from './guide'
import { filePendingStore, forgetPendingLogins } from './loginPending'
import {
  BROWSER_INSTALL,
  ENGINE_SKILLS,
  SETUP_UNDO,
  agentsFromFlag,
  applyRulesBlock,
  bundledSkillsDir,
  bundledSkillsVersion,
  detectAgents,
  doctorReport,
  fallbackSkillsHome,
  installedSkills,
  keptBehindLink,
  planRemoval,
  planSetup,
  probeBrowser,
  removalLines,
  rulesAction,
  rulesFileFor,
  setupPlanLines,
  setupReceipt,
  skillsDirFor,
  skillsDirLink,
  skillsTarget,
} from './machine'
import type {
  AgentHome,
  BrowserProbe,
  DoctorFacts,
  RemovalFs,
  RemovalItem,
  SetupWrites,
} from './machine'
import { EXIT_ERROR, EXIT_NO_BROWSER, EXIT_OK, createReporter } from './output'
import {
  CREDENTIALS_PATH,
  accountLabel,
  apiError,
  apiJson,
  lastCredential,
  platformOrigin,
  resolveCredential,
} from './platform'
import {
  ACCOUNT_ENV,
  DEFAULT_STORE,
  activate,
  findStored,
  isActive,
  listStored,
  readActive,
  removeAll,
  removeStored,
  switchTarget,
} from './accounts'
import type { Store, StoredCredential } from './accounts'
import type { Reporter } from './output'

const BOOLEAN_FLAGS = new Set([
  'json',
  'help',
  'global',
  'no-skills',
  'skills-from-catalog',
  'no-rules',
  'no-browser',
  'plan',
  'remove',
])
/** `vos logout --all` forgets every stored credential. */
const LOGOUT_FLAGS = new Set([...BOOLEAN_FLAGS, 'all'])

/** The skills catalog's repository, for the opt-in install through skills.sh. */
export const SKILLS_SOURCE = 'vosjs/skills'
/**
 * The catalog CLI (`npx skills`) the opt-in runs, pinned: `npx skills` with
 * no version runs whatever its owner published last, with this machine's
 * permissions. Moved on purpose, with the bundled skills (`pnpm sync-skills`).
 */
export const SKILLS_CLI_VERSION = '1.7.2'
/** The catalog at ONE tag, the one the bundled copy was synced from. */
export function skillsCatalogAt(version: string): string {
  return `https://github.com/${SKILLS_SOURCE}/tree/v${version}`
}

/** The catalog CLI's arguments for one tag (the catalog itself when the build names none). */
function catalogArgs(version: string | null, global: boolean): string[] {
  return [
    `skills@${SKILLS_CLI_VERSION}`,
    'add',
    version ? skillsCatalogAt(version) : SKILLS_SOURCE,
    '-y',
    ...(global ? ['-g'] : []),
  ]
}

/** The disk, as the plans read it. Nothing here writes. */
const DISK: RemovalFs = {
  exists: existsSync,
  read: (path) => {
    try {
      return readFileSync(path, 'utf8')
    } catch {
      return null
    }
  },
  list: (path) => {
    try {
      return readdirSync(path)
    } catch {
      return []
    }
  },
  isLink: (path) => {
    try {
      return lstatSync(path).isSymbolicLink()
    } catch {
      return false
    }
  },
  isDir: (path) => {
    try {
      return lstatSync(path).isDirectory()
    } catch {
      return false
    }
  },
  realpath: (path) => {
    try {
      return realpathSync(path)
    } catch {
      return path
    }
  },
}

/**
 * What a skill directory holds, as one hash: every file's path and bytes,
 * and a link's target as text (never what it points at). Null when nothing
 * is there. Taken before and after a copy, it says whether the copy changed
 * anything, which is what the receipt reports.
 */
function treeDigest(path: string): string | null {
  const hash = createHash('sha256')
  const walk = (at: string, rel: string, top: boolean): void => {
    // The entry itself may be a link into another skills directory (the
    // layout skills.sh writes): a copy lands behind it, so it is read there.
    const stat = top ? statSync(at) : lstatSync(at)
    if (stat.isSymbolicLink()) {
      hash.update(`link ${rel} ${readlinkSync(at)}\n`)
    } else if (stat.isDirectory()) {
      hash.update(`dir ${rel}\n`)
      for (const name of readdirSync(at).sort())
        walk(join(at, name), `${rel}/${name}`, false)
    } else {
      hash.update(`file ${rel} ${stat.size}\n`)
      hash.update(readFileSync(at))
    }
  }
  try {
    walk(path, '', true)
    return hash.digest('hex')
  } catch {
    return null
  }
}

function reporterFor(flags: Record<string, string | true>): Reporter {
  return createReporter(flags.json === true || process.stdout.isTTY !== true)
}

function npx(): string {
  return process.platform === 'win32' ? 'npx.cmd' : 'npx'
}

/** Playwright's bundled Chromium, when it has been installed. */
function bundledChromium(): string | null {
  try {
    const p = chromium.executablePath()
    return p && existsSync(p) ? p : null
  } catch {
    return null
  }
}

function probe(): BrowserProbe {
  return probeBrowser({
    platform: process.platform,
    env: process.env,
    exists: existsSync,
    bundled: bundledChromium,
  })
}

function ffmpegVersion(): string | null {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
  if (res.status !== 0 || !res.stdout) return null
  const m = /ffmpeg version (\S+)/.exec(res.stdout)
  return m ? m[1] : 'present'
}

async function devServerFact(url: string): Promise<DoctorFacts['devServer']> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(2000),
      redirect: 'manual',
    })
    return { url, ok: res.status < 500, status: res.status }
  } catch (e) {
    return {
      url,
      ok: false,
      status: null,
      error: e instanceof Error ? e.message.split('\n')[0] : String(e),
    }
  }
}

/** The vos skills, by name: what the bundled catalog carries. */
function catalogNames(): string[] | null {
  const bundled = bundledSkillsDir(import.meta.url.replace('file://', ''))
  return bundled ? installedSkills(bundled) : null
}

/**
 * Every home's installed VOS skills, project and (under --global) home. A
 * home directory holds every skill a person ever installed; doctor answers
 * for ours, so the list is filtered to the catalog's names when the
 * bundled copy is there to say what they are.
 */
function skillsFacts(homes: AgentHome[]): DoctorFacts['skills'] {
  const ours = catalogNames()
  return homes.map((h) => ({
    agent: h.agent,
    scope: h.scope,
    names: installedSkills(skillsDirFor(h)).filter(
      (n) => !ours || ours.includes(n),
    ),
  }))
}

async function doctorFacts(opts: {
  homes: AgentHome[]
  url?: string
}): Promise<DoctorFacts> {
  return {
    node: process.versions.node,
    browser: probe(),
    ffmpeg: ffmpegVersion(),
    skills: skillsFacts(opts.homes),
    credential: safeResolve() !== null,
    accounts: storedAccounts(platformOrigin()),
    ...(opts.url ? { devServer: await devServerFact(opts.url) } : {}),
    desktop: await desktopFact(),
  }
}

/** What `vos record --app` can do here: the helper's own answer, or why not. */
async function desktopFact(): Promise<NonNullable<DoctorFacts['desktop']>> {
  try {
    const { check } = await import('@vosjs/driver')
    const c = await check()
    return {
      available: true,
      version: c.version,
      screenRecording: c.screenRecording,
      accessibility: c.accessibility,
    }
  } catch (error) {
    // The driver's errors say why in a sentence (not macOS, macOS too old,
    // the helper not installed).
    const message = (error as { message?: string }).message
    return {
      available: false,
      reason: (message ?? 'the helper is not installed').replace(/\.$/, ''),
    }
  }
}

/** The ladder, with a misnamed VOS_ACCOUNT read as "nothing resolves" here. */
function safeResolve(): string | null {
  try {
    return resolveCredential()
  } catch {
    return null
  }
}

/** The stored accounts for an origin, by name, for doctor and whoami. */
function storedAccounts(
  origin: string,
  store: Store = DEFAULT_STORE,
): { label: string; active: boolean }[] {
  return listStored(store, origin).map((c) => ({
    label: accountLabel(c.account),
    active: isActive(c, store),
  }))
}

/**
 * `vos setup`: the skills into the agents' directories (the copy this
 * package ships, or skills.sh under --skills-from-catalog), a browser found
 * or installed, one idempotent block in the rules file, then a receipt of
 * every path it changed and doctor. `--plan` prints all of that as what it
 * WOULD do and touches nothing; `--remove` takes it back out.
 */
/**
 * Why `vos setup` will not write here, or null when it will: the directory
 * is the person's home, or the top of the disk. Both paths are read through
 * their links, so a home reached by another name is still the home.
 */
export function notAProject(root: string, home: string): string | null {
  const real = (path: string) => {
    try {
      return realpathSync(path)
    } catch {
      return path
    }
  }
  const here = real(root)
  const which =
    here === real(home)
      ? 'your home directory'
      : dirname(here) === here
        ? 'the top of the disk'
        : null
  if (!which) return null
  return `this is ${which}, not a project: vos setup writes skills and an AGENTS.md block into the folder it runs in. Run it in the product's folder, or make one for the work first (mkdir vos-video && cd vos-video). To put the skills in your home on purpose, run vos setup --global`
}

export async function cmdSetup(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = reporterFor(flags)
  const root = process.cwd()
  const global = flags.global === true
  // Every flag is read up front: the flag tracker records READS, and a
  // --no-browser consulted only when no browser exists would count as
  // ignored on the machine that has one. A plan and an undo never look at
  // --url, and are not wrong for being given it.
  const url = strFlag(flags, 'url')
  const noSkills = flags['no-skills'] === true
  const fromCatalog = flags['skills-from-catalog'] === true
  const noRules = flags['no-rules'] === true
  const noBrowser = flags['no-browser'] === true
  const planOnly = flags.plan === true
  const remove = flags.remove === true

  // A home directory is not a project. An agent started there (no folder
  // opened, a session begun from the home screen) would be handed skills, a
  // rules file and a package in the person's home. --global is the way to
  // ask for the home on purpose, and an undo is never refused.
  if (!remove && !global) {
    const where = notAProject(root, homedir())
    if (where) throw new UsageError(where)
  }

  // 1. Which agents.
  const wanted = strFlag(flags, 'agent')
  let homes: AgentHome[]
  if (wanted) {
    const v = agentsFromFlag(wanted, root)
    if ('error' in v) throw new UsageError(v.error)
    homes = v.homes
  } else {
    homes = detectAgents(root, { home: homedir(), global })
  }
  const bundled = bundledSkillsDir(import.meta.url.replace('file://', ''))

  if (remove) {
    return removeSetup(r, {
      root,
      // The homes a run of setup with these flags wrote into: the ones
      // named, or the ones detected plus `.agents`, where setup puts the
      // skills when it detects no agent at all.
      homes: wanted ? homes : [...homes, fallbackSkillsHome(root)],
      skills: !noSkills,
      rules: !noRules,
      bundled,
      planOnly,
    })
  }

  const version = bundled ? bundledSkillsVersion(bundled) : null
  if (!noSkills && !fromCatalog && !bundled)
    throw new Error(
      'this build carries no bundled skills; run with --skills-from-catalog',
    )
  const catalog = catalogArgs(version, global)

  if (planOnly) {
    const plan = planSetup(
      {
        root,
        home: homedir(),
        homes,
        global,
        skills: noSkills ? 'skipped' : fromCatalog ? 'skills.sh' : 'bundled',
        bundledDir: bundled,
        catalogCommand: `npx ${catalog.join(' ')}`,
        browser: probe(),
        installBrowser: !noBrowser,
        rules: !noRules,
      },
      DISK,
    )
    r.done(
      {
        plan,
        changed: [],
        next_step: `Run: npx vos setup (it writes what this plan lists; ${SETUP_UNDO} takes it back out)`,
      },
      setupPlanLines(plan, root).join('\n'),
    )
    return EXIT_OK
  }

  const agents = [...new Set(homes.map((h) => h.agent))]
  r.event({ event: 'agents', agents, global })
  r.log(
    agents.length
      ? `agents: ${agents.join(', ')}`
      : 'agents: none detected here (the skills land in .agents/skills, which every agent reads)',
  )
  const writes: SetupWrites = {
    skills: [],
    kept: [],
    rules: null,
    browser: { ran: false, path: null },
  }

  // 2. The skills. The copy this package ships is the default: it is the
  // catalog at the tag this release was cut from (skills/VERSION), reviewed
  // and tested with it, and it needs no network. `--skills-from-catalog`
  // asks skills.sh for that SAME tag through a pinned catalog CLI, so what
  // lands is what this release was tested with either way; the bundled copy
  // stays the fallback when skills.sh cannot be reached. An unpinned
  // `npx skills add vosjs/skills` ran whatever both repositories held that
  // minute, with this machine's permissions.
  let skillsVia: 'skills.sh' | 'bundled' | 'skipped' = 'skipped'
  let skillNames: string[] = []
  if (!noSkills) {
    const targets = homes.length ? homes : [fallbackSkillsHome(root)]
    const ours = bundled ? installedSkills(bundled) : []
    // Every skill directory this step can write, hashed before and after:
    // the receipt names the ones whose contents changed, so a second run
    // over the same files says it changed nothing. The catalog CLI may add
    // names this build does not know, so its directories are listed whole.
    const bases = { root, home: homedir() }
    const snapshot = (): Map<string, string | null> => {
      const seen = new Map<string, string | null>()
      for (const home of targets) {
        // The copy puts nothing behind a linked skills directory, so there
        // is nothing of its own to look for there.
        if (!fromCatalog && skillsDirLink(home, bases, DISK.isLink)) continue
        const dest = skillsDirFor(home)
        const names = fromCatalog
          ? new Set([...ours, ...installedSkills(dest)])
          : ours
        for (const name of names)
          seen.set(join(dest, name), treeDigest(join(dest, name)))
      }
      return seen
    }
    const before = snapshot()
    // The copy, decided per skill before any byte moves (`skillsTarget`): a
    // skill already there as a link, or a file standing in its place, is
    // left exactly as it is and said; nothing is copied over it, through
    // it, or after removing it. A skills directory reached through a link
    // takes nothing. Answers the directories it copied into.
    const copyBundled = (dir: string, only?: readonly string[]): string[] => {
      const names = installedSkills(dir).filter(
        (n) => !only || only.includes(n),
      )
      const into: string[] = []
      for (const home of targets) {
        const dest = skillsDirFor(home)
        const link = skillsDirLink(home, bases, DISK.isLink)
        if (link) {
          writes.kept.push({ path: dest, reason: keptBehindLink(link) })
          continue
        }
        mkdirSync(dest, { recursive: true })
        const target = skillsTarget(home, names, bases, DISK)
        const left = new Set(target.kept.map((k) => k.name))
        for (const k of target.kept)
          writes.kept.push({ path: join(dest, k.name), reason: k.reason })
        for (const name of names) {
          if (left.has(name)) continue
          cpSync(join(dir, name), join(dest, name), { recursive: true })
        }
        into.push(dest)
      }
      return into
    }
    const copiedLine = (into: string[]): string =>
      into.length ? `into ${into.join(', ')}` : 'into no directory'
    if (fromCatalog) {
      r.log(`installing the vos skills: npx ${catalog.join(' ')}`)
      const res = spawnSync(npx(), catalog, {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: process.platform === 'win32',
        timeout: 120_000,
      })
      if (res.status === 0) {
        skillsVia = 'skills.sh'
        // The catalog does not hold the skills that belong to the music
        // engine: those come from the copy this package ships, which is the
        // engine's own at the version this package depends on.
        if (bundled) {
          const names = installedSkills(bundled).filter((n) =>
            ENGINE_SKILLS.includes(n),
          )
          if (names.length) {
            const into = copyBundled(bundled, ENGINE_SKILLS)
            r.log(
              `copied ${names.join(', ')} from this package (the catalog does not hold ${names.length === 1 ? 'it' : 'them'}) ${copiedLine(into)}`,
            )
          }
        }
      } else {
        // The catalog CLI did not answer (no network, no npx, an older npm):
        // the copy this package ships is the same files at its tag.
        if (!bundled)
          throw new Error(
            `could not install the skills: npx ${catalog.join(' ')} failed (${(res.stderr ?? '').trim().split('\n').at(-1) ?? res.error?.message ?? 'no output'}) and this build carries no bundled copy`,
          )
        const into = copyBundled(bundled)
        skillsVia = 'bundled'
        r.log(
          `skills.sh did not answer; copied the bundled skills ${copiedLine(into)}`,
        )
      }
    } else if (bundled) {
      const into = copyBundled(bundled)
      skillsVia = 'bundled'
      r.log(
        `installed the bundled vos skills${version ? ` (catalog ${version})` : ''} ${copiedLine(into)}`,
      )
    }
    const left = new Set(writes.kept.map((k) => k.path))
    for (const [path, digest] of snapshot()) {
      const was = before.get(path) ?? null
      if (digest !== null && digest !== was && !left.has(path))
        writes.skills.push({ path, replaced: was !== null })
    }
    skillNames = [
      ...new Set(targets.flatMap((h) => installedSkills(skillsDirFor(h)))),
    ].sort()
  }
  r.event({
    event: 'skills',
    via: skillsVia,
    names: skillNames,
    written: writes.skills,
    kept: writes.kept,
  })

  // 3. The browser.
  let browser = probe()
  if (browser.kind === 'none' && !noBrowser) {
    r.log(`no browser found; installing Chromium: ${BROWSER_INSTALL}`)
    spawnSync(npx(), ['playwright', 'install', 'chromium'], {
      cwd: root,
      stdio: ['ignore', 'ignore', 'inherit'],
      shell: process.platform === 'win32',
      timeout: 600_000,
    })
    browser = probe()
    writes.browser = {
      ran: true,
      path: browser.kind === 'chromium' ? browser.path : null,
    }
  }
  r.event({
    event: 'browser',
    kind: browser.kind,
    path: browser.path,
    installRan: writes.browser.ran,
  })
  r.log(`browser: ${browser.line}`)

  // 4. The rules block.
  let rules: { file: string; changed: boolean } | null = null
  if (!noRules) {
    const file = rulesFileFor(root)
    const had = existsSync(file)
    const existing = had ? readFileSync(file, 'utf8') : null
    const action = rulesAction(existing)
    const { text, changed } = applyRulesBlock(existing)
    if (changed) {
      writeFileSync(file, text)
      writes.rules = {
        // A rules file that is a link was written where it points.
        file: DISK.isLink(file) ? DISK.realpath(file) : file,
        action: action === 'replace' ? 'replace' : 'write',
        created: !had,
      }
    }
    rules = { file, changed }
    r.log(
      changed
        ? `rules: wrote the vosso block into ${file}`
        : `rules: ${file} already carries the block`,
    )
  }
  r.event({ event: 'rules', ...(rules ?? { file: null, changed: false }) })

  // 5. The receipt, then doctor.
  const receipt = setupReceipt(writes, root)
  const report = doctorReport(
    await doctorFacts({
      homes: homes.length ? homes : [fallbackSkillsHome(root)],
      url,
    }),
  )
  r.done(
    {
      agents,
      skills: {
        via: skillsVia,
        names: skillNames,
        written: writes.skills,
        kept: writes.kept,
      },
      browser: {
        kind: browser.kind,
        path: browser.path,
        installRan: writes.browser.ran,
      },
      rules,
      changed: receipt.changed,
      undo: SETUP_UNDO,
      doctor: { ok: report.ok, ...report.facts },
      next_step: report.next_step,
    },
    `${receipt.lines.join('\n')}${
      skillsVia === 'skills.sh'
        ? '\n(skills.sh did the writing: this lists what changed in the skill directories, and it may keep a lock file of its own)'
        : ''
    }\n\n${report.lines.join('\n')}\n\nNext: ${report.next_step}`,
  )
  return report.ok ? EXIT_OK : EXIT_NO_BROWSER
}

/** One planned removal, carried out. Throws in words when it cannot be. */
function takeOut(item: RemovalItem): void {
  // What sits at the path NOW, never followed. The plan removes no link,
  // so a link put there since the plan was made is not removed either, and
  // what it points at is not touched. The same for the skills directory a
  // skill sits in: it must still be the real directory the plan read.
  const at = lstatSync(item.path)
  if (item.kind === 'skill' && !lstatSync(dirname(item.path)).isDirectory())
    throw new Error('its skills directory is no longer a plain directory')
  switch (item.kind) {
    case 'skill':
      if (!at.isDirectory()) throw new Error('it is no longer a directory')
      rmSync(item.path, { recursive: true })
      return
    case 'dir':
      // rmdir refuses a directory that still holds anything.
      if (!at.isDirectory()) throw new Error('it is no longer a directory')
      rmdirSync(item.path)
      return
    case 'rules':
      if (at.isSymbolicLink()) throw new Error('it is now a symbolic link')
      writeFileSync(item.path, item.text)
      return
    case 'rules-file':
      if (at.isSymbolicLink()) throw new Error('it is now a symbolic link')
      unlinkSync(item.path)
      return
  }
}

/**
 * `vos setup --remove`: the skills this package ships out of the selected
 * skill directories, and the marked block out of the rules files. What is
 * removed is decided by `planRemoval` before anything is touched; a browser,
 * the package, a credential and a take are never removed here, and the
 * lines that remove the first two are printed for the person to run.
 */
function removeSetup(
  r: Reporter,
  ask: {
    root: string
    homes: AgentHome[]
    skills: boolean
    rules: boolean
    bundled: string | null
    planOnly: boolean
  },
): number {
  if (ask.skills && !ask.bundled)
    r.warn(
      'this build carries no bundled skills, so it cannot tell which skill directories are its own: none were looked at',
    )
  const plan = planRemoval(
    {
      root: ask.root,
      home: homedir(),
      homes: ask.homes,
      skills: ask.skills,
      rules: ask.rules,
      bundledDir: ask.bundled,
    },
    DISK,
  )
  // Named, never run: signing out and uninstalling are the person's acts.
  const stored = listStored(DEFAULT_STORE).length
  const manual = [
    ...(stored ? [stored > 1 ? 'npx vos logout --all' : 'npx vos logout'] : []),
    'npm rm @vosjs/cli',
  ]
  const kept = [...plan.kept]
  const removed: RemovalItem[] = []
  if (!ask.planOnly) {
    for (const item of plan.remove) {
      try {
        takeOut(item)
        removed.push(item)
      } catch (e) {
        kept.push({
          path: item.path,
          reason: `it could not be removed (${e instanceof Error ? e.message.split('\n')[0] : String(e)})`,
        })
      }
    }
  }
  r.done(
    {
      ...(ask.planOnly
        ? { plan: { remove: plan.remove.map((item) => item.path) } }
        : {}),
      removed: removed.map((item) => item.path),
      kept,
      manual,
      next_step: ask.planOnly
        ? `Run: ${SETUP_UNDO} (it removes what this plan lists)`
        : `Run: ${manual.join(', then ')} (yours to run; npx vos setup puts the skills and the block back)`,
    },
    removalLines(
      {
        removed: ask.planOnly ? plan.remove : removed,
        kept,
        manual,
        plan: ask.planOnly,
      },
      ask.root,
    ).join('\n'),
  )
  return EXIT_OK
}

/**
 * `vos guide [film|compose|host]`: a procedure, printed from this package. The
 * text an agent follows is then the text of an installed, versioned
 * package. No network and no file is read.
 */
const GUIDES = new Map<string, () => string>([
  ['film', filmGuide],
  ['compose', composeGuide],
  ['host', hostGuide],
])

export function cmdGuide(argv: string[]): number {
  const { flags, positionals } = parseArgs(argv, BOOLEAN_FLAGS)
  const which = positionals[0]
  const guide = which === undefined ? agentGuide : GUIDES.get(which)
  if (positionals.length > 1 || !guide)
    throw new UsageError(
      `vos guide prints the steps to record a product video, vos guide film the steps to write a film as code, vos guide compose the steps to compose a track as code, and vos guide host the steps to put a finished video on vos.so; there is no "${positionals.join(' ')}" guide`,
    )
  const text = guide()
  if (flags.json === true)
    process.stdout.write(
      `${JSON.stringify({ event: 'done', guide: which ?? 'record', text })}\n`,
    )
  else process.stdout.write(text)
  return EXIT_OK
}

/** `vos doctor`: what is ready, in words; exit 3 when no browser. */
export async function cmdDoctor(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = reporterFor(flags)
  const root = process.cwd()
  const homes = detectAgents(root, { home: homedir(), global: true })
  const report = doctorReport(
    await doctorFacts({
      homes: homes.length ? homes : [fallbackSkillsHome(root)],
      url: strFlag(flags, 'url'),
    }),
  )
  r.done(
    { ok: report.ok, ...report.facts, next_step: report.next_step },
    `${report.lines.join('\n')}\n\nNext: ${report.next_step}`,
  )
  return report.ok ? EXIT_OK : EXIT_NO_BROWSER
}

/**
 * `vos whoami`: the key's name and the account it belongs to, from
 * `GET /user/whoami` (key- or session-readable on vos.so), which rung of the
 * ladder the key came from, and every other account stored for the origin
 * (MA1). Never the key.
 */
export async function cmdWhoami(argv: string[]): Promise<number> {
  const { flags } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = reporterFor(flags)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const stored = storedAccounts(origin)
  const others = stored.filter((a) => !a.active).map((a) => a.label)
  const alsoStored = others.length
    ? ` Also stored: ${others.join(', ')}; vos switch <name> to use one.`
    : ''
  const key = resolveCredential({
    key: strFlag(flags, 'key'),
    account: strFlag(flags, 'account'),
    origin,
  })
  if (!key) {
    r.done(
      {
        signedIn: false,
        origin,
        accounts: stored,
        next_step:
          'vos login (only needed for hosting, sharing or cloud rendering)',
      },
      `Not signed in to ${origin}. Recording and rendering need no account; vos login when you want a link.${alsoStored}`,
    )
    return EXIT_ERROR
  }
  const resolved = lastCredential()
  const via = resolved?.via ?? 'stored'
  const viaLine =
    via === 'flag'
      ? ' (the key passed as --key)'
      : via === 'env'
        ? ' (from VOS_API_KEY, which outranks the stored credential)'
        : via === 'account-flag'
          ? ' (--account)'
          : via === 'account-env'
            ? ` (${ACCOUNT_ENV})`
            : ''
  const res = await apiJson(origin, '/api/user/whoami', { key })
  if (res.status === 404) {
    // An origin from before the route: the credential exists, that is all
    // this CLI can say about it without printing it.
    r.done(
      {
        signedIn: true,
        origin,
        via,
        user: null,
        key: null,
        accounts: stored,
        next_step: 'vos push when you want the work hosted',
      },
      `A credential is present for ${origin}${viaLine} (this origin cannot say whose).${alsoStored}`,
    )
    return EXIT_OK
  }
  if (res.status === 401 || res.status === 403) {
    r.done(
      {
        signedIn: false,
        origin,
        via,
        error: apiError('whoami', res),
        accounts: stored,
        next_step: 'vos login',
      },
      `The stored credential is refused by ${origin}${viaLine}: ${apiError('whoami', res)}. Run vos login.${alsoStored}`,
    )
    return EXIT_ERROR
  }
  if (res.status !== 200) throw new Error(apiError('whoami', res))
  const user = res.body.user as {
    id?: string
    name?: string | null
    username?: string | null
    kind?: string
  } | null
  const actor = res.body.actor as {
    name?: string | null
    username?: string | null
  } | null
  const k = res.body.key as {
    name?: string
    prefix?: string
    scopes?: string[]
    createdAt?: string
  } | null
  const who = user?.username
    ? `@${user.username}`
    : (user?.name ?? 'an account')
  const orgLine =
    user?.kind === 'org'
      ? ` (an organization${actor ? `, ${actor.username ? `@${actor.username}` : (actor.name ?? 'you')} recorded as the person behind it` : ''})`
      : ''
  const keyLine = k
    ? `key "${k.name ?? ''}" (${k.prefix ?? '…'}, ${(k.scopes ?? []).join(', ') || 'no scopes'})`
    : 'a session, not a key'
  // A stored credential from before the account line learns its name here,
  // so `vos switch` can find it from now on.
  if (via === 'stored' && resolved && !resolved.account && user?.id) {
    const active = readActive(DEFAULT_STORE)
    if (active && active.key === key) {
      activate(DEFAULT_STORE, {
        ...active,
        account: {
          id: user.id,
          kind: user.kind === 'org' ? 'org' : 'person',
          handle: user.username ?? null,
        },
      })
    }
  }
  r.done(
    {
      signedIn: true,
      origin,
      via,
      user,
      actor: actor ?? null,
      key: k,
      accounts: storedAccounts(origin),
      next_step: 'vos push when you want the work hosted',
    },
    `Signed in to ${origin} as ${who}${orgLine}, with ${keyLine}${viaLine}.${alsoStored}`,
  )
  return EXIT_OK
}

/**
 * `vos switch [<handle>]`: make another stored credential the active one
 * (MA1). With exactly two stored for the origin and no name, the other one
 * (gh's rule); otherwise the name is required and the stored ones are
 * listed. Prints names, never a key.
 */
export function cmdSwitch(argv: string[]): number {
  const { flags, positionals } = parseArgs(argv, BOOLEAN_FLAGS)
  const r = reporterFor(flags)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const store = DEFAULT_STORE
  const stored = listStored(store, origin)
  const active = readActive(store)
  const target = switchTarget(
    stored,
    active?.key ?? null,
    positionals[0],
    origin,
  )
  if (!target.ok) throw new UsageError(target.error)
  const to = target.to
  if (active && active.key === to.key) {
    r.done(
      {
        origin,
        account: to.account,
        changed: false,
        accounts: storedAccounts(origin, store),
        next_step: 'vos push when you want the work hosted',
      },
      `${accountLabel(to.account)} is already the account in use on ${origin}.`,
    )
    return EXIT_OK
  }
  activate(store, to)
  const envKey = Boolean(process.env.VOS_API_KEY?.trim())
  r.done(
    {
      origin,
      account: to.account,
      changed: true,
      accounts: storedAccounts(origin, store),
      next_step: envKey
        ? 'unset VOS_API_KEY; it outranks the stored credential'
        : 'vos push when you want the work hosted',
    },
    `Now ${accountLabel(to.account)} on ${origin}${
      active?.account ? ` (${accountLabel(active.account)} stays stored)` : ''
    }.${envKey ? ' VOS_API_KEY is set in this shell and still outranks it.' : ''}`,
  )
  return EXIT_OK
}

/**
 * `vos logout [<handle>] [--all]`: forget the active credential, a named
 * one, or every stored one (MA1). Idempotent; says what remains.
 */
export function cmdLogout(argv: string[]): number {
  const { flags, positionals } = parseArgs(argv, LOGOUT_FLAGS)
  const r = reporterFor(flags)
  const origin = platformOrigin({
    origin: strFlag(flags, 'origin'),
    api: strFlag(flags, 'api'),
  })
  const store = DEFAULT_STORE
  const envKey = Boolean(process.env.VOS_API_KEY?.trim())
  const envNote = envKey
    ? ' VOS_API_KEY is still set in this shell and still resolves.'
    : ''
  const envStep = envKey
    ? 'unset VOS_API_KEY as well; it still resolves'
    : 'vos login when you next need hosting'
  if (flags.all === true) {
    const { had } = removeAll(store)
    // A sign-in still waiting on its approval would land a key after this.
    forgetPendingLogins()
    r.done(
      {
        path: CREDENTIALS_PATH,
        removed: had,
        all: true,
        envCredential: envKey,
        next_step: envStep,
      },
      (had ? 'Removed every stored credential.' : 'Nothing was stored.') +
        envNote,
    )
    return EXIT_OK
  }
  const ref = positionals[0]
  const target: StoredCredential | null = ref
    ? findStored(store, origin, ref)
    : readActive(store)
  if (!target) {
    const have = storedAccounts(origin, store)
    r.done(
      {
        path: CREDENTIALS_PATH,
        removed: false,
        envCredential: envKey,
        accounts: have,
        next_step: envStep,
      },
      (ref
        ? `Nothing stored for ${ref.startsWith('@') ? ref : `@${ref}`} on ${origin}.`
        : `Nothing stored at ${CREDENTIALS_PATH}.`) +
        (have.length
          ? ` Stored: ${have.map((a) => a.label).join(', ')}.`
          : '') +
        envNote,
    )
    return EXIT_OK
  }
  const { wasActive } = removeStored(store, target)
  // A sign-in on that origin still waiting on its approval would land a key
  // after this.
  filePendingStore().clear(target.origin)
  const left = storedAccounts(origin, store)
  const leftLine = left.length
    ? wasActive
      ? ` Still stored: ${left.map((a) => a.label).join(', ')}; vos switch <name> to use one.`
      : ` ${left.find((a) => a.active)?.label ?? 'another account'} stays in use.`
    : ''
  r.done(
    {
      path: CREDENTIALS_PATH,
      removed: true,
      account: target.account,
      wasActive,
      envCredential: envKey,
      accounts: left,
      next_step: left.length && wasActive ? 'vos switch <name>' : envStep,
    },
    `Removed ${accountLabel(target.account)} (${target.origin}).${leftLine}${envNote}`,
  )
  return EXIT_OK
}
