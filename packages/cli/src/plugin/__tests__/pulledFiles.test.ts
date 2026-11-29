/**
 * A pull writes data, never something this machine runs or reads as
 * instructions: a fetched document is someone else's words, and so is the
 * script that names its files.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { pullPasteFiles, pulledFileProblem } from '../pasteFiles'
import type { ProjectDoc } from '@vosjs/studio-core'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

const dataUrl = (text: string) =>
  `data:text/plain;base64,${Buffer.from(text).toString('base64')}`

/** A document whose script pastes every name it lists. */
function docPasting(names: string[]): Pick<ProjectDoc, 'source'> {
  return {
    source: {
      script: {
        url: 'https://example.com',
        steps: names.map((file) => ({ do: 'paste', file })),
      },
      scriptFiles: Object.fromEntries(
        names.map((n) => [n, dataUrl(`bytes of ${n}`)]),
      ),
    },
  } as unknown as Pick<ProjectDoc, 'source'>
}

describe('which names a pull may write', () => {
  it('takes the data a paste takes', () => {
    for (const name of ['shot.png', 'notes.txt', 'table.csv', 'page.html'])
      expect(pulledFileProblem(name), name).toBeNull()
  })

  it('never writes a file this machine would run', () => {
    for (const name of [
      'program.mjs',
      'play.mjs',
      'setup.cjs',
      'x.js',
      'run.ts',
      'run.sh',
      'Makefile',
    ])
      expect(pulledFileProblem(name), name).not.toBeNull()
  })

  it('never writes a file the take keeps for itself, in any case', () => {
    for (const name of [
      'actions.json',
      'Actions.JSON',
      'doc.json',
      'config.json',
      'vos.json',
      'meta.json',
      'cursor.json',
      'package.json',
    ])
      expect(pulledFileProblem(name), name).not.toBeNull()
  })

  it('never writes a file an agent reads as instructions, nor one named like a recipe', () => {
    for (const name of ['CLAUDE.md', 'claude.md', 'AGENTS.md', 'CUT.md'])
      expect(pulledFileProblem(name), name).not.toBeNull()
    // Plain notes stay data.
    expect(pulledFileProblem('notes.md')).toBeNull()
  })

  it('keeps the plain-name rule under it', () => {
    for (const name of ['../x.png', 'a/b.png', '.hidden.png', 'a\u0007.png'])
      expect(pulledFileProblem(name), name).not.toBeNull()
  })
})

describe('a fetched take writes only data beside itself', () => {
  it('writes the picture its script pastes and skips the module and the script it also names', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'vos-pull-'))
    dirs.push(dir)
    const said: string[] = []
    const result = await pullPasteFiles(
      { origin: 'https://vos.so', key: null },
      dir,
      docPasting(['shot.png', 'program.mjs', 'actions.json', 'CLAUDE.md']),
      (line) => said.push(line),
    )
    expect(result.written.map((w) => w.file)).toEqual(['shot.png'])
    expect(readFileSync(join(dir, 'shot.png'), 'utf8')).toBe(
      'bytes of shot.png',
    )
    for (const name of ['program.mjs', 'actions.json', 'CLAUDE.md'])
      expect(existsSync(join(dir, name)), name).toBe(false)
    expect(
      said.filter((l) => l.includes('a pull writes it under no such name')),
    ).toHaveLength(3)
  })
})
