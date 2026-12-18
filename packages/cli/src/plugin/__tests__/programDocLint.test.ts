/**
 * A program directory's document, linted as a push lints it. `vos check`
 * reads this before a push does, so a directory a push would refuse is not
 * called ok.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { lintProgramDirectory } from '../program'

let dir: string | undefined

async function directory(doc?: unknown): Promise<string> {
  dir = await mkdtemp(join(tmpdir(), 'vos-program-doc-'))
  await writeFile(
    join(dir, 'config.json'),
    JSON.stringify({ version: 2, duration: 18.425, elements: [] }),
  )
  if (doc !== undefined)
    await writeFile(join(dir, 'doc.json'), JSON.stringify(doc))
  return dir
}

afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true })
  dir = undefined
})

const clip = {
  id: 'score',
  key: 'assets/score.mp3',
  name: 'Score',
  start: 0,
  in: 145.984,
  out: 164.409,
  duration: 194.646,
  gain: 0.76,
  fadeIn: 0.009,
  fadeOut: 0.36,
}

describe('the lint of a program directory', () => {
  it('has nothing to read when the directory holds no document', async () => {
    expect(await lintProgramDirectory(await directory())).toBeNull()
  })

  it('passes a document whose sound states the length of its file', async () => {
    const lint = await lintProgramDirectory(
      await directory({ program: {}, audio: [clip] }),
    )
    expect(lint?.problems).toEqual([])
  })

  it('names a sound written without the length of its file', async () => {
    const { duration: _, ...bare } = clip
    const lint = await lintProgramDirectory(
      await directory({
        program: {},
        audio: [{ ...bare, len: 194.646, env: [{ t: 0, g: 0.76 }] }],
      }),
    )
    expect(lint?.problems).toEqual([
      "audio score: duration must be the full length of the clip's file in seconds (got undefined); the clip plays without it, and an editor works its trim and its wave out from it. `len` and `env` belong to the compiled player, never to the document: delete them",
    ])
  })
})
