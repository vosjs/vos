import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadFilm } from '../film'

let root: string
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'vos-film-'))
})
afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

const CONFIG = { version: 2, duration: 8, createContent: '() => ({})' }

async function program(name: string, file = 'config.json'): Promise<string> {
  const dir = join(root, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, file), JSON.stringify(CONFIG))
  return dir
}

describe('the film a path names', () => {
  it('reads a program directory and its config.json as the same film', async () => {
    const dir = await program('launch')
    const byDir = await loadFilm(dir)
    const byFile = await loadFilm(join(dir, 'config.json'))
    for (const film of [byDir, byFile]) {
      expect(film.kind).toBe('program')
      expect(film.dir).toBe(dir)
      // One seed either way, so a pick and the score that follows agree.
      expect(film.seed).toBe(`${basename(root)}/launch`)
      expect(film.doc).toMatchObject({ program: { config: CONFIG }, audio: [] })
    }
  })

  it('tells two films apart by the project each stands in, never by `film`', async () => {
    // Every project that follows the guide keeps its film in `film/`.
    const seeds: string[] = []
    for (const name of ['tally', 'larder']) {
      const project = join(root, `project-${name}`)
      await mkdir(join(project, 'film'), { recursive: true })
      await writeFile(join(project, 'package.json'), JSON.stringify({ name }))
      await writeFile(
        join(project, 'film', 'config.json'),
        JSON.stringify(CONFIG),
      )
      seeds.push((await loadFilm(join(project, 'film'))).seed)
    }
    expect(seeds).toEqual(['tally/film', 'larder/film'])
  })

  it('reads the document beside the config, and writes sound back into it alone', async () => {
    const dir = await program('with-doc')
    await writeFile(
      join(dir, 'doc.json'),
      JSON.stringify({ program: { duration: 9 }, still: 2, audio: [] }),
    )
    const film = await loadFilm(dir)
    expect(film.doc).toMatchObject({
      program: { duration: 9, config: CONFIG },
      still: 2,
    })
    await film.writeAudio([])
    // On disk the document never holds the config: config.json is the config.
    expect(JSON.parse(await readFile(join(dir, 'doc.json'), 'utf8'))).toEqual({
      program: { duration: 9 },
      still: 2,
      audio: [],
    })
  })

  it('reads a config that stands alone, with nowhere to keep sound', async () => {
    const dir = await program('loose', 'launch.json')
    const film = await loadFilm(join(dir, 'launch.json'))
    expect(film.kind).toBe('program')
    expect(film.dir).toBeNull()
    await expect(film.writeAudio([])).rejects.toThrow(
      /doc\.json beside config\.json/,
    )
  })

  it('says what a path is not', async () => {
    await expect(loadFilm(join(root, 'nothing'))).rejects.toThrow(
      /no such take or file/,
    )
    const dir = join(root, 'empty')
    await mkdir(dir)
    await expect(loadFilm(dir)).rejects.toThrow(/not a take directory/)
  })
})
