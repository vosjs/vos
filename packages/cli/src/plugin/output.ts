/** Output conventions — logs on stderr, results on stdout, --json NDJSON. */
import { inert, inertJson } from './inert'
export const EXIT_OK = 0
export const EXIT_ERROR = 1
export const EXIT_USAGE = 2
export const EXIT_NO_BROWSER = 3
/** The recorder met a sign-in instead of the page it was asked for. */
export const EXIT_WALL = 4

export interface Reporter {
  json: boolean
  log: (msg: string) => void
  /**
   * Something the person must hear about. Under --json it is a `warning`
   * event, because a log line is silent there and an agent driving the CLI
   * reads only events: a dropped file said only on stderr was never said.
   */
  warn: (msg: string) => void
  event: (obj: Record<string, unknown>) => void
  done: (obj: Record<string, unknown>, humanLine: string) => void
}

export function createReporter(json: boolean): Reporter {
  // Everything printed passes through `inert` (a person's terminal) or
  // `inertJson` (NDJSON): what the CLI prints is often a server's words.
  return {
    json,
    log: (msg) => {
      if (!json) process.stderr.write(`${inert(msg)}\n`)
    },
    warn: (msg) => {
      if (json) {
        process.stdout.write(
          `${inertJson({ event: 'warning', message: msg })}\n`,
        )
      } else process.stderr.write(`warning ${inert(msg)}\n`)
    },
    event: (obj) => {
      if (json) process.stdout.write(`${inertJson(obj)}\n`)
    },
    done: (obj, humanLine) => {
      if (json)
        process.stdout.write(`${inertJson({ event: 'done', ...obj })}\n`)
      else process.stdout.write(`${inert(humanLine)}\n`)
    },
  }
}
