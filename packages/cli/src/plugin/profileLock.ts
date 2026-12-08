/**
 * One Chrome at a time holds a profile directory. A second one started on
 * the same directory does not open it: it hands its command line to the
 * first and exits, or stops with a line about a "ProcessSingleton", and what
 * reached the person was that line. A session is a profile directory, and
 * `vos session open` keeps a Chrome on it for as long as the person takes to
 * sign in, so a check, a take or a look run meanwhile met exactly that.
 *
 * So every opener asks first who holds the profile, and says it in words.
 * Chrome leaves `SingletonLock` in the directory while it runs: on macOS and
 * Linux a symbolic link whose target is `<hostname>-<pid>`. A link is not
 * enough to refuse on:
 *
 *   - a Chrome that was killed leaves its link behind, naming a PID that is
 *     gone (Chrome clears it at its next start), and
 *   - that PID may since belong to some other program.
 *
 * So a holder is a process that is ALIVE and whose own command line names
 * this directory as its `--user-data-dir`. Anything less is not a holder,
 * and the launch goes ahead. Refusing a profile nobody holds would leave a
 * person with a command that never runs and a reason that is not true; a
 * holder this misses is still caught, since the launch's own failure is
 * read for the same cause (`isProfileLockFailure`), which is also the whole
 * of the guard on Windows, where the lock is a file held open and names
 * nobody.
 */
import { execFile } from 'node:child_process'
import { readlinkSync } from 'node:fs'
import { hostname } from 'node:os'
import { join } from 'node:path'

/** A profile somebody else has open. The message is the whole sentence. */
export class ProfileInUseError extends Error {}

/** What Chrome's lock link says: the machine and the process that made it. */
export interface LockTarget {
  host: string
  pid: number
}

/** `<hostname>-<pid>`, read from the right: a hostname may hold dashes. */
export function parseSingletonLock(target: string): LockTarget | null {
  const cut = target.lastIndexOf('-')
  if (cut <= 0) return null
  const digits = target.slice(cut + 1)
  if (!/^\d{1,10}$/.test(digits)) return null
  const pid = Number(digits)
  if (!Number.isSafeInteger(pid) || pid <= 0) return null
  return { host: target.slice(0, cut), pid }
}

/** Does this command line open `dir` as its profile? */
export function commandNamesProfile(command: string, dir: string): boolean {
  const flag = `--user-data-dir=${dir}`
  for (let at = command.indexOf(flag); at >= 0; ) {
    const next = command[at + flag.length]
    // The whole value, not a longer path that starts with it.
    if (next === undefined || /\s/.test(next)) return true
    at = command.indexOf(flag, at + 1)
  }
  return false
}

/**
 * How the holder was started. A browser a vos command drives is started
 * through a debugging pipe; the window of `vos session open` never is (it
 * must not look automated), so the absence of one is that window.
 */
export type ProfileHold = 'window' | 'command'

export function holdOf(command: string): ProfileHold {
  return /\s--remote-debugging-(pipe|port)(=|\s|$)/.test(command) ||
    /\s--headless(=|\s|$)/.test(command)
    ? 'command'
    : 'window'
}

export interface ProfileHolder {
  pid: number
  hold: ProfileHold
}

/** What the lookup needs of the machine; a test hands in its own. */
export interface ProfileLockDeps {
  /** the lock link's target; null when there is no link to read */
  readLock: (dir: string) => string | null
  hostname: () => string
  alive: (pid: number) => boolean
  /** the process's command line; null when it cannot be read */
  commandOf: (pid: number) => Promise<string | null>
}

function readLock(dir: string): string | null {
  try {
    // A link that points nowhere, which this one always does: read the
    // link itself, never what it names.
    return readlinkSync(join(dir, 'SingletonLock'))
  } catch {
    return null
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    // Not ours to signal is still a process that is there.
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function commandOf(pid: number): Promise<string | null> {
  if (process.platform === 'win32') return Promise.resolve(null)
  return new Promise((resolve) => {
    execFile(
      'ps',
      ['-p', String(pid), '-o', 'command='],
      { maxBuffer: 1024 * 1024, timeout: 5000 },
      (err, stdout) => {
        const line = err ? '' : stdout.trim()
        resolve(line || null)
      },
    )
  })
}

const MACHINE: ProfileLockDeps = { readLock, hostname, alive, commandOf }

/**
 * Who holds this profile directory right now, or null when nobody is known
 * to. Null is also the answer whenever it cannot be told (a lock made on
 * another machine, no `ps`, a command line that cannot be read): see the
 * head of this file for why the doubt goes that way.
 */
export async function profileHolder(
  dir: string,
  deps: ProfileLockDeps = MACHINE,
): Promise<ProfileHolder | null> {
  const target = deps.readLock(dir)
  if (!target) return null
  const lock = parseSingletonLock(target)
  if (!lock || lock.host !== deps.hostname()) return null
  if (!deps.alive(lock.pid)) return null
  const command = await deps.commandOf(lock.pid)
  if (!command || !commandNamesProfile(command, dir)) return null
  return { pid: lock.pid, hold: holdOf(command) }
}

/**
 * Is this launch failure the profile being held? Chrome's own words, as
 * they come back in the launcher's error: the refusal to make a second
 * singleton, the lock by name, the hand-over to the running browser, and
 * the dialog's sentence for a profile in use elsewhere.
 */
export function isProfileLockFailure(message: string): boolean {
  return /ProcessSingleton|SingletonLock|Opening in existing browser session|profile (directory )?(is|appears to be) (already )?in use|user data directory is already in use/i.test(
    message,
  )
}

/**
 * The sentence, for a profile called `label` (`session "acme"`). It says
 * who holds it when that is known, and always what to do.
 */
export function inUseLine(label: string, holder: ProfileHolder | null): string {
  if (holder?.hold === 'window')
    return `${label} is open in a Chrome window (vos session open is still running on it, pid ${holder.pid}), and one browser at a time can use it. Finish there first, by closing that window or pressing Enter in its terminal, then run this again`
  if (holder)
    return `${label} is in use by another vos command (a take, a look, an exec or a check, pid ${holder.pid}), and one browser at a time can use it. Wait for that command to finish, then run this again`
  return `${label} is in use by another browser, and one at a time can use it. If vos session open is still running on it, finish there first (close its window, or press Enter in its terminal); if another vos command is reading it, wait for that one. Then run this again`
}

/** Refuse, in words, a profile somebody holds. Resolves when nobody is known to. */
export async function assertProfileFree(
  dir: string,
  label: string,
  deps: ProfileLockDeps = MACHINE,
): Promise<void> {
  const holder = await profileHolder(dir, deps)
  if (holder) throw new ProfileInUseError(inUseLine(label, holder))
}
