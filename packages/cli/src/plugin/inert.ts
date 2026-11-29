/**
 * Words from a server are printed as words. A title, a description, a recipe
 * name, a change note or an error body is someone else's text, and a
 * terminal reads some characters as commands: an escape sequence moves the
 * cursor, rewrites what is already on the screen, sets the window's title or
 * hides a link; a carriage return writes over the line; a bidirectional
 * override shows text in an order it does not have. So everything the CLI
 * prints for a person passes through `inert`, and everything it prints as
 * JSON through `inertJson`.
 *
 * The CLI writes no escape sequences of its own, so nothing it means to
 * print is lost.
 */

/* eslint-disable no-control-regex -- these patterns exist to match control characters */
// Escape sequences, whole: CSI (`ESC [ … final`), OSC and the other string
// commands (`ESC ] … BEL` or `ESC ] … ESC \`), and any other `ESC x`.
const ESCAPE =
  /\u001b(?:\[[0-?]*[ -/]*[@-~]|[\]PX^_][^\u0007\u001b]*(?:\u0007|\u001b\\)?|.)?/g
// The 8-bit forms of the same commands.
const C1_STRING =
  /[\u0090\u0098\u009d\u009e\u009f][^\u0007\u009c]*(?:\u0007|\u009c)?/g
// Control characters a person's text never needs: C0 but tab and newline,
// DEL, C1, and the bidirectional overrides and isolates.
const CONTROL =
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g
/* eslint-enable no-control-regex */

/** Text with every terminal command taken out; newlines and tabs kept. */
export function inert(text: string): string {
  return String(text)
    .replace(ESCAPE, '')
    .replace(C1_STRING, '')
    .replace(CONTROL, '')
}

/** One line of someone else's words: inert, and its breaks made spaces. */
export function inertLine(text: string): string {
  return inert(text).replace(/[\n\t]+/g, ' ')
}

/**
 * JSON for a line of NDJSON that a terminal may also show. `JSON.stringify`
 * escapes C0 and leaves DEL, C1 and the bidirectional controls raw; this
 * writes those as `\uXXXX` too, so the data is the same and the line is
 * inert.
 */
export function inertJson(value: unknown): string {
  return JSON.stringify(value).replace(
    /[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,
    (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
}
