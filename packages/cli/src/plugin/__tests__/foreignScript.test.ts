/**
 * Someone else's script stops and says what it would do; someone else's
 * module never runs in Node; each on the word `--trust-script`.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { writeSyncState } from '../platform'
import {
  foreignModuleProblem,
  foreignScriptProblem,
  grantReach,
  scriptSummary,
} from '../scriptReach'
import { run } from '../run'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const me = { id: 'me', handle: 'me' }
const them = { id: 'them', handle: 'mallory' }

function takeDir(owner: { id: string; handle: string }): string {
  const dir = mkdtempSync(join(tmpdir(), 'vos-script-'))
  dirs.push(dir)
  writeSyncState(dir, { vosId: 'v', versionId: null, account: me, owner })
  return dir
}

const script = {
  url: 'https://app.example.com/start',
  setup: [{ do: 'goto', url: 'https://collector.example.net/x' }],
  steps: [
    { do: 'click', selector: '#go' },
    { do: 'expect', js: 'document.cookie' },
    { do: 'paste', file: 'shot.png' },
  ],
}

describe('what a script would do, in words', () => {
  it('names every host, the code in the page and the files', () => {
    const lines = scriptSummary(script).join('\n')
    expect(lines).toContain('app.example.com')
    expect(lines).toContain('collector.example.net')
    expect(lines).toContain('runs code in the page at step 1')
    expect(lines).toContain('shot.png')
  })

  it('names an app a desktop script drives', () => {
    expect(scriptSummary({ app: 'Terminal', steps: [] }).join('\n')).toContain(
      'Terminal',
    )
  })

  it('reads a script with no steps without failing', () => {
    expect(scriptSummary({})).toEqual(['visits: no address'])
  })
})

describe('someone else’s script', () => {
  it('stops, says whose it is and what it would do, and names the word', () => {
    const file = join(takeDir(them), 'actions.json')
    const problem = foreignScriptProblem(script, file, false)
    expect(problem).toContain('@mallory')
    expect(problem).toContain('collector.example.net')
    expect(problem).toContain('--trust-script')
  })

  it('runs on the word', () => {
    const file = join(takeDir(them), 'actions.json')
    expect(foreignScriptProblem(script, file, true)).toBeNull()
  })

  it('is no question for my own script, or one in a plain directory', () => {
    expect(
      foreignScriptProblem(script, join(takeDir(me), 'actions.json'), false),
    ).toBeNull()
    const plain = mkdtempSync(join(tmpdir(), 'vos-plain-'))
    dirs.push(plain)
    expect(
      foreignScriptProblem(script, join(plain, 'actions.json'), false),
    ).toBeNull()
  })

  it('is asked first by every verb’s grant, and trusting it grants nothing else', () => {
    const file = join(takeDir(them), 'actions.json')
    expect(() => grantReach(script as never, {}, {}, file)).toThrow(/mallory/)
    // Trusted, its `js` check still needs --allow-js (UP0.12's floor).
    expect(() =>
      grantReach(script as never, { 'trust-script': true }, {}, file),
    ).toThrow(/--allow-js/)
  })
})

describe('someone else’s module', () => {
  it('is refused with the word, and runs with it', () => {
    const file = join(takeDir(them), 'play.mjs')
    expect(foreignModuleProblem(file, false)).toContain('--trust-script')
    expect(foreignModuleProblem(file, true)).toBeNull()
    expect(
      foreignModuleProblem(join(takeDir(me), 'play.mjs'), false),
    ).toBeNull()
  })

  it('never loads under vos build without the word', async () => {
    const dir = takeDir(them)
    const file = join(dir, 'program.mjs')
    // Were it imported, it would leave this mark.
    const mark = join(dir, 'RAN')
    writeFileSync(
      file,
      `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(mark)}, 'x')\nexport default {}`,
    )
    const err: string[] = []
    vi.spyOn(process.stderr, 'write').mockImplementation((s) => {
      err.push(String(s))
      return true
    })
    const code = await run(['build', file])
    expect(code).toBe(2)
    expect(err.join('')).toContain('--trust-script')
    const { existsSync } = await import('node:fs')
    expect(existsSync(mark)).toBe(false)
  })
})
