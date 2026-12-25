import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
} from '@vosjs/studio-core'
import {
  SCORE_ID,
  cmdScore,
  findSwell,
  levelCurve,
  measureTrack,
  planScore,
  resolveAt,
  spanLoudness,
} from '../score'
import { writeFixtureWav } from './fixtureMedia'
import type { ProjectDoc } from '@vosjs/studio-core'

let root: string
let track: string
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'vos-score-'))
  // Twenty seconds: a quiet bar, a build from 6 to 8 s, the swell held to
  // 14 s, quiet again. The swell ARRIVES at 8 s.
  track = join(root, 'track.wav')
  const amp = (t: number) =>
    t < 6 ? 0.03 : t < 8 ? 0.03 + ((t - 6) / 2) * 0.57 : t < 14 ? 0.6 : 0.03
  await writeFixtureWav(
    track,
    20,
    (t) => amp(t) * Math.sin(2 * Math.PI * 440 * t),
  )
})
afterAll(async () => {
  vi.restoreAllMocks()
  await rm(root, { recursive: true, force: true })
})

/** A take of 10 s footage trimmed to 6 s of film, with one step. */
async function writeTake(name: string): Promise<string> {
  const dir = join(root, name)
  await mkdir(dir, { recursive: true })
  const meta = {
    dpr: 1,
    zoom: 1,
    t0: 0,
    durationMs: 10000,
    width: 1280,
    height: 720,
    fps: 30,
    steps: [{ step: 0, id: 'payoff', do: 'click', tStart: 5, tEnd: 5.5 }],
  }
  const doc: ProjectDoc = {
    source: { videoKey: 'recording.webm', cursor: [], meta },
    segments: [
      { in: 0, out: 2 },
      { in: 4, out: 8 },
    ],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
  }
  await writeFile(join(dir, 'meta.json'), JSON.stringify(meta))
  await writeFile(join(dir, 'doc.json'), JSON.stringify(doc))
  return dir
}

const readDoc = async (dir: string) =>
  JSON.parse(await readFile(join(dir, 'doc.json'), 'utf8')) as ProjectDoc

describe('the loudness envelope', () => {
  it('finds the swell where it arrives, K-weighted', async () => {
    const m = await measureTrack(track)
    expect(m.via).toBe('node')
    expect(m.unit).toBe('LUFS')
    expect(m.duration).toBeCloseTo(20, 2)
    const curve = levelCurve(m.blocks, m.unit)
    const swell = findSwell(curve)!
    expect(swell.at).toBeCloseTo(8, 0)
    expect(Math.abs(swell.at - 8)).toBeLessThanOrEqual(0.5)
    expect(swell.rise).toBeGreaterThan(20)
    expect(swell.from).toBeLessThan(6.5)
  })
})

describe('the loudness of the stretch a clip plays', () => {
  it('is read from the measured blocks, not the whole file', async () => {
    const m = await measureTrack(track)
    // 8..14 s is the swell held at 0.6 of full scale: a 440 Hz sine there (K-weighted a little under 0 dB at 440 Hz)
    // reads about -3 + 20·log10(0.6) LUFS.
    const swell = spanLoudness(m, 8, 14)!
    expect(Math.abs(swell - (-3.01 + 20 * Math.log10(0.6)))).toBeLessThan(1)
    // The quiet bar, at 0.03: a clip that plays only it is 26 dB under what
    // the whole file measures (the gate keeps the swell).
    const bar = spanLoudness(m, 0, 5)!
    expect(Math.abs(bar - (-3.01 + 20 * Math.log10(0.03)))).toBeLessThan(1)
    expect(m.lufs! - bar).toBeGreaterThan(20)
  })
})

describe('a track that fades in from silence', () => {
  it('is starting, not swelling: the later swell wins', async () => {
    // 0..4 s a fade in from silence, a steady bed to 20 s, a build to 22 s,
    // held to 30 s, the bed again to 40 s.
    const path = join(root, 'fade-in.wav')
    const amp = (t: number) =>
      t < 4
        ? (t / 4) * 0.15
        : t < 20
          ? 0.15
          : t < 22
            ? 0.15 + ((t - 20) / 2) * 0.45
            : t < 30
              ? 0.6
              : 0.15
    await writeFixtureWav(
      path,
      40,
      (t) => amp(t) * Math.sin(2 * Math.PI * 440 * t),
    )
    const m = await measureTrack(path)
    const swell = findSwell(levelCurve(m.blocks, m.unit))!
    expect(Math.abs(swell.at - 22)).toBeLessThanOrEqual(0.75)
    expect(swell.from).toBeGreaterThan(5)
    expect(swell.rise).toBeGreaterThan(8)
    expect(swell.rise).toBeLessThan(16)
  })
})

describe('planScore', () => {
  const curve = [
    { t: 0.5, level: -40 },
    { t: 1, level: -20 },
  ]
  const swell = { at: 8, from: 5, peak: 8.5, rise: 25, peakLevel: -8 }
  it('offsets the track so the swell lands where asked, and covers the film', () => {
    expect(
      planScore({ trackDuration: 20, film: 6, curve, swell, at: 2 }),
    ).toEqual({
      in: 6,
      out: 12,
      swellAt: 2,
      notes: [],
    })
  })
  it('says what it cannot have', () => {
    const early = planScore({
      trackDuration: 20,
      film: 6,
      curve,
      swell,
      at: 10,
    })
    expect(early.in).toBe(0)
    expect(early.notes[0]).toMatch(/comes before 10\.0s of film/)
    const late = planScore({ trackDuration: 10, film: 6, curve, swell, at: 1 })
    expect(late).toMatchObject({ in: 4, out: 10, swellAt: 4 })
    expect(late.notes[0]).toMatch(/ends before the film does/)
    const short = planScore({
      trackDuration: 4,
      film: 6,
      curve,
      swell: null,
      at: null,
    })
    expect(short).toMatchObject({ in: 0, out: 4 })
    expect(short.notes[0]).toMatch(/cannot cover it/)
  })
})

describe('vos score', () => {
  beforeAll(() => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
  })

  it('--dry-run picks the offset and leaves doc.json alone', async () => {
    const dir = await writeTake('dry')
    const out: string[] = []
    ;(
      process.stdout.write as unknown as ReturnType<typeof vi.fn>
    ).mockImplementation((s: string) => {
      out.push(String(s))
      return true
    })
    expect(
      await cmdScore([
        dir,
        '--track',
        track,
        '--at',
        '2',
        '--dry-run',
        '--json',
      ]),
    ).toBe(0)
    const done = out
      .flatMap((l) => l.split('\n'))
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .find((e) => e.event === 'done') as {
      clip: { in: number; out: number; key: string }
      film: number
      playsAt: number
    }
    expect(done.film).toBe(6)
    // The level it reports is the stretch the film plays, at its gain.
    const m = await measureTrack(track)
    const g = Math.pow(10, (-16 - m.lufs!) / 20) * 0.5
    expect(done.playsAt).toBeCloseTo(
      spanLoudness(m, done.clip.in, done.clip.out)! + 20 * Math.log10(g),
      0,
    )
    expect(Math.abs(done.clip.in - 6)).toBeLessThanOrEqual(0.5)
    expect(done.clip.out - done.clip.in).toBeCloseTo(6, 6)
    expect((await readDoc(dir)).audio).toEqual([])
  })

  it('writes one score clip, landing the swell on a step', async () => {
    const dir = await writeTake('wet')
    // Step `payoff` at source 5 plays at 2 + 1 = 3 s of film.
    expect(resolveAt(await readDoc(dir), 'payoff')).toEqual({
      at: 3,
      via: 'step payoff (3.00s)',
    })
    expect(
      await cmdScore([
        dir,
        '--track',
        track,
        '--at',
        'payoff',
        '--gain',
        '0.4',
      ]),
    ).toBe(0)
    const clips = (await readDoc(dir)).audio
    expect(clips).toHaveLength(1)
    const c = clips[0]
    expect(c).toMatchObject({
      id: SCORE_ID,
      key: 'music/track.wav',
      // A score says it is the music, a file of your own included.
      kind: 'music',
      start: 0,
      gain: 0.4,
      fadeIn: 0.8,
      fadeOut: 1.5,
    })
    expect(Math.abs(c.in - 5)).toBeLessThanOrEqual(0.5)
    expect(c.out - c.in).toBeCloseTo(6, 6)
    // `--fade-in` sets the opening fade, 0 for a cut.
    expect(
      await cmdScore([
        dir,
        '--track',
        track,
        '--at',
        'payoff',
        '--fade-in',
        '0',
      ]),
    ).toBe(0)
    expect((await readDoc(dir)).audio[0].fadeIn).toBe(0)
    // A second run replaces it.
    expect(await cmdScore([dir, '--track', track])).toBe(0)
    const again = (await readDoc(dir)).audio
    expect(again).toHaveLength(1)
    // Without --at: from its first rise above the median level.
    expect(again[0].in).toBeGreaterThan(5)
    expect(again[0].in).toBeLessThan(8)
  })

  it('carries the track’s loudness and a -16 LUFS target, unless --normalize says', async () => {
    const dir = await writeTake('level')
    expect(await cmdScore([dir, '--track', track])).toBe(0)
    const [c] = (await readDoc(dir)).audio
    expect(c.normalize).toBe(-16)
    expect(c.gain).toBe(0.5)
    expect(c.loudness?.src).toBe(c.key)
    expect(c.loudness!.lufs).toBeLessThan(-6)
    expect(c.loudness!.lufs).toBeGreaterThan(-30)
    // The swell peaks at 0.6 of full scale.
    expect(c.loudness!.peakDb).toBeCloseTo(20 * Math.log10(0.6), 0)
    expect(await cmdScore([dir, '--track', track, '--normalize', '-20'])).toBe(
      0,
    )
    expect((await readDoc(dir)).audio[0].normalize).toBe(-20)
    expect(await cmdScore([dir, '--track', track, '--normalize', 'off'])).toBe(
      0,
    )
    const off = (await readDoc(dir)).audio[0]
    expect(off).not.toHaveProperty('normalize')
    expect(off.loudness?.src).toBe(off.key)
    await expect(
      cmdScore([dir, '--track', track, '--normalize', '-3']),
    ).rejects.toThrow(/--normalize expects LUFS from -30 to -6/)
  })

  /** A film written as code: a program directory of six seconds. */
  async function writeFilm(name: string, file = 'config.json') {
    const dir = join(root, name)
    await mkdir(dir, { recursive: true })
    const config = {
      version: 2,
      duration: 6,
      createContent: '() => ({})',
      createTimeline: '() => {}',
    }
    await writeFile(join(dir, file), JSON.stringify(config))
    return dir
  }
  const readFilmDoc = async (dir: string) =>
    JSON.parse(await readFile(join(dir, 'doc.json'), 'utf8')) as {
      program: Record<string, unknown>
      audio: {
        id: string
        in: number
        out: number
        key: string
        gain: number
      }[]
      still?: number
    }

  it('scores a film written as code, in the document beside its config', async () => {
    const dir = await writeFilm('film')
    const before = await readFile(join(dir, 'config.json'), 'utf8')
    expect(await cmdScore([dir, '--track', track, '--at', '2'])).toBe(0)
    const doc = await readFilmDoc(dir)
    // The least a program document is, with the one clip; the config is
    // the film's own and stays out of it.
    expect(doc.program).toEqual({})
    expect(doc.audio).toHaveLength(1)
    expect(doc.audio[0]).toMatchObject({
      id: SCORE_ID,
      key: 'music/track.wav',
      kind: 'music',
      start: 0,
    })
    // With no voice over it the music is the film's only sound: full level.
    expect(doc.audio[0]).toMatchObject({ gain: 1 })
    // The film is its config's six seconds, and the swell lands at 2 s.
    expect(doc.audio[0].out - doc.audio[0].in).toBeCloseTo(6, 6)
    expect(Math.abs(doc.audio[0].in - 6)).toBeLessThanOrEqual(0.5)
    expect(await readFile(join(dir, 'config.json'), 'utf8')).toBe(before)
  })

  it('takes the config’s own path, and keeps what the document already holds', async () => {
    const dir = await writeFilm('film-doc')
    await writeFile(
      join(dir, 'doc.json'),
      JSON.stringify({
        program: {},
        still: 3,
        audio: [
          {
            id: 'voice',
            key: 'voice.wav',
            kind: 'voice',
            start: 1,
            in: 0,
            out: 2,
            duration: 2,
            gain: 1,
          },
        ],
      }),
    )
    expect(await cmdScore([join(dir, 'config.json'), '--track', track])).toBe(0)
    expect(await cmdScore([dir, '--track', track])).toBe(0)
    const doc = await readFilmDoc(dir)
    expect(doc.still).toBe(3)
    expect(doc.audio.map((a) => a.id)).toEqual(['voice', SCORE_ID])
    // Music under a voice goes under it, at a bed's level.
    expect(doc.audio[1]).toMatchObject({ duck: true, gain: 0.5 })
    // And a level that is asked for is the level.
    expect(await cmdScore([dir, '--track', track, '--gain', '0.3'])).toBe(0)
    expect((await readFilmDoc(dir)).audio[1]).toMatchObject({ gain: 0.3 })
  })

  it('names a moment in a film by seconds, never by a step', async () => {
    const dir = await writeFilm('film-at')
    await expect(
      cmdScore([dir, '--track', track, '--at', 'payoff']),
    ).rejects.toThrow(/no steps; name the moment in output seconds/)
    expect(existsSync(join(dir, 'doc.json'))).toBe(false)
  })

  it('refuses a config with nowhere to keep a document', async () => {
    const dir = await writeFilm('film-loose', 'launch.json')
    await expect(
      cmdScore([join(dir, 'launch.json'), '--track', track]),
    ).rejects.toThrow(/keeps its sound in doc\.json beside config\.json/)
  })
})
