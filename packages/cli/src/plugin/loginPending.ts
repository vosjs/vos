/**
 * A sign-in that was started and has not ended, kept so a second `vos login`
 * can go on with it.
 *
 * The device flow's poll secret used to live only in the process that
 * started it. A coding agent's shell stops a command that blocks for long
 * (two minutes is common), so the process died while the person was still
 * reading the code; the agent ran `vos login` again, which made a NEW code,
 * and the person approved the first one, whose secret nobody held any more.
 * The approval was lost and the codes "expired" one after another.
 *
 * So the pending sign-in is written beside the credentials, one per origin:
 * the same directory, the same permissions (the directory 0700, the file
 * 0600) and a far smaller prize than the key that sits next to it, since the
 * secret works once and for minutes. It is removed when the sign-in ends,
 * however it ends. Nothing here is ever printed.
 *
 * Losing this file costs nothing but the resume, so no failure to read or
 * write it ever fails a sign-in.
 */
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { originOf } from './accounts'

export const PENDING_LOGIN_PATH = join(
  homedir(),
  '.config',
  'vos',
  'login-pending',
)

export interface PendingLogin {
  /** the platform that issued it, as an origin */
  origin: string
  /** the poll secret: what makes this resumable, and never printed */
  secret: string
  /** the code the person confirms */
  code: string
  /** the approval page */
  verifyUrl: string
  /** when it was started, on this machine's clock, ms */
  startedAt: number
  /** when the code stops working, on this machine's clock, ms */
  deadline: number
  /** the pause between polls the platform asked for, ms */
  intervalMs: number
  /** the account the terminal asked the approval page to select, if it asked */
  account?: string
}

/** Where pending sign-ins are kept; a test hands in its own. */
export interface PendingStore {
  read: (origin: string) => PendingLogin | null
  write: (login: PendingLogin) => void
  clear: (origin: string) => void
}

const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max
const isTime = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0

/** One stored entry, or null when it is not one: the file is never trusted. */
export function parsePending(value: unknown): PendingLogin | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (
    !isText(v.origin, 512) ||
    !isText(v.secret, 512) ||
    !isText(v.code, 64) ||
    !isText(v.verifyUrl, 2048) ||
    !isTime(v.startedAt) ||
    !isTime(v.deadline) ||
    !isTime(v.intervalMs)
  )
    return null
  return {
    origin: v.origin,
    secret: v.secret,
    code: v.code,
    verifyUrl: v.verifyUrl,
    startedAt: v.startedAt,
    deadline: v.deadline,
    intervalMs: v.intervalMs,
    ...(isText(v.account, 64) ? { account: v.account } : {}),
  }
}

type Logins = Record<string, PendingLogin>

function readAll(path: string): Logins {
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return {}
  }
  const logins = (raw as { logins?: unknown } | null)?.logins
  if (!logins || typeof logins !== 'object') return {}
  const out: Logins = {}
  for (const [origin, entry] of Object.entries(logins)) {
    const login = parsePending(entry)
    // Filed under the origin it names, or it is not that origin's.
    if (login && login.origin === origin) out[origin] = login
  }
  return out
}

function writeAll(path: string, logins: Logins): void {
  if (!Object.keys(logins).length) {
    rmSync(path, { force: true })
    return
  }
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  // Whole or not at all: a reader never meets half a file.
  const tmp = `${path}.${process.pid}.tmp`
  try {
    writeFileSync(tmp, JSON.stringify({ version: 1, logins }), { mode: 0o600 })
    renameSync(tmp, path)
  } catch (e) {
    rmSync(tmp, { force: true })
    throw e
  }
}

/** The store on disk. Every failure is swallowed: see the head of this file. */
export function filePendingStore(path = PENDING_LOGIN_PATH): PendingStore {
  return {
    read: (origin) => readAll(path)[originOf(origin)] ?? null,
    write: (login) => {
      try {
        writeAll(path, {
          ...readAll(path),
          [login.origin]: login,
        })
      } catch {
        // no resume, and the sign-in goes on
      }
    },
    clear: (origin) => {
      try {
        const logins = readAll(path)
        if (!(originOf(origin) in logins)) return
        delete logins[originOf(origin)]
        writeAll(path, logins)
      } catch {
        // an entry left behind runs out by itself
      }
    },
  }
}

/** Forget every pending sign-in, every origin (`vos logout --all`). */
export function forgetPendingLogins(path = PENDING_LOGIN_PATH): void {
  try {
    rmSync(path, { force: true })
  } catch {
    // nothing to forget
  }
}
