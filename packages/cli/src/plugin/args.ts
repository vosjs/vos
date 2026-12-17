/** Minimal argv parser — mirrors @vosjs/cli's conventions. */
import { noteGivenFlag, trackFlags } from '../flagUse'
import { UsageError } from '../args'

export interface ParsedArgs {
  positionals: string[]
  flags: Record<string, string | true>
  /** Values of flags declared repeatable (multiFlags) — accumulated in order. */
  multi: Record<string, string[]>
}

// ONE usage error for the whole CLI: a verb that reaches a shared helper
// (outputs.ts) must be reported as a usage error on either side.
export { UsageError }

export function parseArgs(
  argv: string[],
  booleanFlags: ReadonlySet<string>,
  multiFlags: ReadonlySet<string> = new Set(),
): ParsedArgs {
  const positionals: string[] = []
  const flags: Record<string, string | true> = {}
  const multi: Record<string, string[]> = {}
  const put = (name: string, value: string): void => {
    if (multiFlags.has(name)) (multi[name] ??= []).push(value)
    else flags[name] = value
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') {
      positionals.push(...argv.slice(i + 1))
      break
    }
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=')
      if (eq !== -1) {
        put(arg.slice(2, eq), arg.slice(eq + 1))
        continue
      }
      const name = arg.slice(2)
      if (booleanFlags.has(name)) {
        flags[name] = true
        continue
      }
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
        throw new UsageError(`--${name} expects a value`)
      }
      put(name, argv[i + 1])
      i++
      continue
    }
    positionals.push(arg)
  }
  for (const name of Object.keys(flags)) noteGivenFlag(name)
  for (const name of Object.keys(multi)) noteGivenFlag(name)
  return { positionals, flags: trackFlags(flags), multi: trackFlags(multi) }
}

export function numFlag(
  flags: ParsedArgs['flags'],
  name: string,
  fallback: number,
): number {
  const v = flags[name]
  if (typeof v !== 'string') return fallback
  const n = Number(v)
  if (!Number.isFinite(n))
    throw new UsageError(`--${name} expects a number, got "${v}"`)
  return n
}

/** String flag value, or undefined when absent (or boolean). */
export function strFlag(
  flags: ParsedArgs['flags'],
  name: string,
): string | undefined {
  const v = flags[name]
  return typeof v === 'string' ? v : undefined
}

/** Video encoder target in bits per second. Omitted keeps the renderer default. */
export function takeBitrate(flags: ParsedArgs['flags']): number | undefined {
  if (!hasFlag(flags, 'bitrate')) return undefined
  const value = numFlag(flags, 'bitrate', 0)
  if (!Number.isSafeInteger(value) || value <= 0)
    throw new UsageError(
      '--bitrate expects a positive integer in bits per second',
    )
  return value
}

export function hasFlag(flags: ParsedArgs['flags'], name: string): boolean {
  return Object.prototype.hasOwnProperty.call(flags, name)
}
