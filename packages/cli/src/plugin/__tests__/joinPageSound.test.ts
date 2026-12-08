/**
 * The sound a take's page played is part of what its footage is, so in a
 * film of several takes it comes along with EVERY take. It used to come
 * with the first only: a later take's `source: 'page'` clips were left
 * behind with the sound someone had added to it, its files were never
 * copied, and the film went silent after its first scene.
 *
 * Held here through the real command (`cmdJoin`, real directories): a later
 * take's page clips land where its footage now plays, under its media's
 * name, keyed to files copied under its directory; what the recording says
 * was heard points at the copied file, so a later plan places the same
 * clips instead of deleting them; an edit made to a clip in the input (its
 * level, its removal) holds; added sound still stays behind; --mute leaves
 * a take's page sound out; no page's sound plays on into the next take's
 * scene; and a re-join keeps, moves, drops, re-places and (for a film
 * joined before this) brings that sound.
 */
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
import { withPageSound } from '@vosjs/render-core/record'
import { cmdJoin } from '../join'
import { lintDoc } from '../validateDoc'
import type {
  AudioClip,
  ProjectDoc,
  RecordingPageMedia,
  StepSpan,
} from '@vosjs/studio-core'
import type { RejoinReport } from '../rejoin'

let root: string
let writes: string[] = []
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'vos-join-sound-'))
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    writes.push(String(chunk))
    return true
  })
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
})
afterAll(async () => {
  vi.restoreAllMocks()
  await rm(root, { recursive: true, force: true })
})

/** The done event of the last command run with --json. */
function done(): Record<string, unknown> & {
  notes?: string[]
  keptEdits?: RejoinReport
} {
  const events = writes
    .flatMap((l) => l.split('\n'))
    .filter((l) => l.startsWith('{'))
    .map((l) => JSON.parse(l) as Record<string, unknown>)
  writes = []
  return events.reverse().find((e) => e.event === 'done') as Record<
    string,
    unknown
  >
}

const step = (n: number, id: string, t: number): StepSpan => ({
  step: n,
  id,
  do: 'click',
  tStart: t,
  tEnd: t + 0.5,
})

/** What a page played: one file, heard once from footage second `at`. */
const played = (name: string, at: number, length: number, volume = 1) => ({
  src: `https://app.test/${name}`,
  tag: 'audio' as const,
  duration: length,
  volume,
  intervals: [{ at, from: 0, to: length }],
  file: `page-sound/${name}`,
})

/** The clip a plan places for it, in a cut that starts at source second `from`. */
const heard = (
  n: number,
  m: RecordingPageMedia,
  from = 0,
  over: Partial<AudioClip> = {},
): AudioClip => ({
  id: `page-${n}-1`,
  key: m.file!,
  name: m.file!.split('/').pop()!,
  start: m.intervals[0].at - from,
  in: 0,
  out: m.intervals[0].to,
  duration: m.duration!,
  gain: m.volume ?? 1,
  fadeIn: 0,
  fadeOut: 0,
  source: 'page',
  ...over,
})

const score: AudioClip = {
  id: 'score',
  key: 'https://assets.example.test/music/theme.mp3',
  name: 'Theme',
  start: 0,
  in: 0,
  out: 6,
  duration: 120,
  gain: 0.5,
  fadeIn: 0,
  fadeOut: 1,
}

/** A take: footage bytes, meta (with what its page played), doc.json, and the sound files. */
async function writeTake(
  name: string,
  durationMs: number,
  steps: StepSpan[],
  page: RecordingPageMedia[],
  over: Partial<ProjectDoc> = {},
): Promise<string> {
  const dir = join(root, name)
  await mkdir(join(dir, 'page-sound'), { recursive: true })
  const meta = {
    dpr: 1,
    zoom: 1,
    t0: 0,
    durationMs,
    width: 1280,
    height: 720,
    fps: 30,
    producer: 'cli' as const,
    steps,
    ...(page.length ? { media: page } : {}),
  }
  const doc: ProjectDoc = {
    source: { videoKey: 'recording.webm', cursor: [], meta },
    segments: [{ in: 0, out: durationMs / 1000 }],
    zoom: [],
    audio: page.map((m, i) => heard(i + 1, m)),
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
    ...over,
  }
  await writeFile(join(dir, 'recording.webm'), `footage of ${name}`)
  await writeFile(join(dir, 'meta.json'), JSON.stringify(meta))
  await writeFile(
    join(dir, 'actions.json'),
    JSON.stringify({
      steps: steps.map((s) => ({
        do: 'click',
        selector: `#${s.id}`,
        id: s.id,
      })),
    }),
  )
  for (const m of page)
    await writeFile(join(dir, m.file!), `the sound ${name} played: ${m.src}`)
  await writeFile(join(dir, 'doc.json'), JSON.stringify(doc))
  return dir
}

const readDoc = async (dir: string) =>
  JSON.parse(await readFile(join(dir, 'doc.json'), 'utf8')) as ProjectDoc
const writeDoc = (dir: string, doc: ProjectDoc) =>
  writeFile(join(dir, 'doc.json'), JSON.stringify(doc, null, 2))
const sound = (doc: ProjectDoc) =>
  doc.audio.map((a) => [a.id, a.key, a.start, a.out, a.source])
const filesOf = (doc: ProjectDoc, id: string) =>
  (doc.media ?? [])
    .find((m) => m.id === id)!
    .meta.media!.map((m) => m.file ?? null)

describe('vos join carries what each take’s page played', () => {
  it('places a later take’s page sound where its footage plays, keyed to its own copied file', async () => {
    const intro = played('intro.mp3', 4, 2)
    const demo = played('demo.mp3', 3, 2)
    const outro = played('outro.mp3', 1, 3)
    const a = await writeTake('a1', 10000, [step(0, 'open', 2)], [intro])
    // b is trimmed (its first second is cut), someone turned its page's
    // sound down, and it has a score of its own.
    const b = await writeTake('b1', 8000, [step(0, 'share', 3)], [demo], {
      segments: [{ in: 1, out: 8 }],
      audio: [heard(1, demo, 1, { gain: 0.4 }), score],
    })
    const c = await writeTake('c1', 5000, [step(0, 'done', 1)], [outro])
    const out = join(root, 'film1')
    expect(await cmdJoin([a, b, c, '--out', out, '--json'])).toBe(0)
    const notes = done().notes!
    const doc = await readDoc(out)

    expect(sound(doc)).toEqual([
      ['page-1-1', 'page-sound/intro.mp3', 4, 2, 'page'],
      // b plays from 10 s; its page spoke 2 s into its cut
      ['m1-page-1-1', 'm1/page-sound/demo.mp3', 12, 2, 'page'],
      // c plays from 17 s
      ['m2-page-1-1', 'm2/page-sound/outro.mp3', 18, 3, 'page'],
    ])
    // the level someone set in b holds
    expect(doc.audio[1].gain).toBe(0.4)
    // each file under its take's directory, the bytes its own
    expect(await readFile(join(out, 'page-sound/intro.mp3'), 'utf8')).toMatch(
      /a1 played/,
    )
    expect(await readFile(join(out, 'm1/page-sound/demo.mp3'), 'utf8')).toMatch(
      /b1 played/,
    )
    expect(
      await readFile(join(out, 'm2/page-sound/outro.mp3'), 'utf8'),
    ).toMatch(/c1 played/)
    // what each recording heard points at the copied file
    expect(filesOf(doc, 'm1')).toEqual(['m1/page-sound/demo.mp3'])
    expect(filesOf(doc, 'm2')).toEqual(['m2/page-sound/outro.mp3'])
    expect(lintDoc(doc).problems).toEqual([])

    // said: what came along, and that only ADDED sound stays behind
    expect(notes).toContain(
      `${b}: the sound its page played comes along as audio clip m1-page-1-1 (--mute ${b} to leave it out)`,
    )
    expect(notes).toContain(
      `${b}: its 1 added sound clip stay behind (the film's added sound is the first input's; add a score with vos score)`,
    )
    expect(notes.join('\n')).not.toMatch(new RegExp(`${c}: its .* stay behind`))

    // a later plan places the same clips again and deletes none
    const again = withPageSound(structuredClone(doc), doc.source.meta.media)
    expect(sound(again)).toEqual(sound(doc))
  })

  it('--mute leaves a take’s page sound out, for good', async () => {
    const a = await writeTake('a2', 6000, [step(0, 'open', 2)], [])
    const b = await writeTake(
      'b2',
      6000,
      [step(0, 'share', 3)],
      [played('demo.mp3', 2, 2)],
    )
    const out = join(root, 'film2')
    expect(await cmdJoin([a, b, '--out', out, '--mute', b, '--json'])).toBe(0)
    const notes = done().notes!
    const doc = await readDoc(out)
    expect(doc.audio).toEqual([])
    expect(existsSync(join(out, 'm1/page-sound'))).toBe(false)
    expect(filesOf(doc, 'm1')).toEqual([null])
    expect(notes).toContain(
      `${b}: the sound its page played is left out (--mute)`,
    )
    expect(notes.join('\n')).not.toMatch(/leaves nothing out/)
    // and a plan does not bring it back
    expect(withPageSound(structuredClone(doc), undefined).audio).toEqual([])
  })

  it('says --mute left nothing out for a take whose page was silent', async () => {
    const a = await writeTake('a3', 6000, [step(0, 'open', 2)], [])
    const b = await writeTake('b3', 6000, [step(0, 'share', 3)], [])
    const out = join(root, 'film3')
    expect(await cmdJoin([a, b, '--out', out, '--mute', b, '--json'])).toBe(0)
    expect(done().notes).toContain(
      `${b}: --mute leaves nothing out (its page played no sound, and its added sound stays behind anyway)`,
    )
  })

  it('keeps a page clip deleted in the input deleted, through the join and a later plan', async () => {
    const voice = played('voice.mp3', 1, 2)
    const jingle = played('jingle.mp3', 4, 1)
    const a = await writeTake('a4', 6000, [step(0, 'open', 2)], [])
    // b's page played two things; someone took the jingle out.
    const b = await writeTake(
      'b4',
      6000,
      [step(0, 'share', 3)],
      [voice, jingle],
      { audio: [heard(1, voice)] },
    )
    const out = join(root, 'film4')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    const doc = await readDoc(out)
    expect(doc.audio.map((x) => x.id)).toEqual(['m1-page-1-1'])
    expect(filesOf(doc, 'm1')).toEqual(['m1/page-sound/voice.mp3', null])
    expect(existsSync(join(out, 'm1/page-sound/jingle.mp3'))).toBe(false)
    expect(
      withPageSound(structuredClone(doc), undefined).audio.map((x) => x.id),
    ).toEqual(['m1-page-1-1'])
  })

  it('stops a page’s sound where its take gives way to the next, the first take’s too', async () => {
    // a's page goes on for 5 s from its 8th second; a is 10 s long.
    const a = await writeTake(
      'a5',
      10000,
      [step(0, 'open', 2)],
      [played('long.mp3', 8, 5)],
    )
    // b's page goes on for 6 s from its 3rd second; b is cut at 5 s.
    const b = await writeTake(
      'b5',
      8000,
      [step(0, 'share', 3)],
      [played('demo.mp3', 3, 6)],
      { segments: [{ in: 0, out: 5 }] },
    )
    // c's page starts in its last second and rings past its footage.
    const c = await writeTake(
      'c5',
      4000,
      [step(0, 'done', 1)],
      [played('outro.mp3', 3.5, 3)],
    )
    const out = join(root, 'film5')
    expect(await cmdJoin([a, b, c, '--out', out, '--json'])).toBe(0)
    const notes = done().notes!
    const doc = await readDoc(out)
    expect(doc.audio.map((x) => [x.id, x.start, x.out, x.fadeOut])).toEqual([
      // cut at 10 s, where b starts
      ['page-1-1', 8, 2, 0.15],
      // cut at 15 s, where c starts
      ['m1-page-1-1', 13, 2, 0.15],
      // the last take's rings on, as it does in a take alone
      ['m2-page-1-1', 18.5, 3, 0],
    ])
    expect(notes).toContain(
      `${a}: its page's sound page-1-1 stops at 10.00s, where its footage ends and the next input starts`,
    )
    expect(notes).toContain(
      `${b}: its page's sound m1-page-1-1 stops at 15.00s, where its footage ends and the next input starts`,
    )
    expect(lintDoc(doc).problems).toEqual([])
  })

  it('carries a film’s own takes when the film is joined into another', async () => {
    const a = await writeTake('a6', 4000, [step(0, 'open', 1)], [])
    const b = await writeTake(
      'b6',
      4000,
      [step(0, 'share', 1)],
      [played('demo.mp3', 1, 1)],
    )
    const inner = join(root, 'inner6')
    expect(await cmdJoin([a, b, '--out', inner])).toBe(0)
    const opener = await writeTake('o6', 3000, [step(0, 'hello', 1)], [])
    const out = join(root, 'film6')
    expect(await cmdJoin([opener, inner, '--out', out])).toBe(0)
    const doc = await readDoc(out)
    // the inner film is m1, its own second take m2: the clip is m2's
    expect(doc.media!.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(sound(doc)).toEqual([
      // 3 s of opener, 4 s of a6, then b6's 1 s
      ['m2-page-1-1', 'm1/m1/page-sound/demo.mp3', 8, 1, 'page'],
    ])
    expect(filesOf(doc, 'm2')).toEqual(['m1/m1/page-sound/demo.mp3'])
    expect(existsSync(join(out, 'm1/m1/page-sound/demo.mp3'))).toBe(true)
    expect(
      sound(withPageSound(structuredClone(doc), doc.source.meta.media)),
    ).toEqual(sound(doc))
    expect(lintDoc(doc).problems).toEqual([])
  })

  it('places the page sound of a take that was never planned', async () => {
    const a = await writeTake('a7', 4000, [step(0, 'open', 1)], [])
    const b = await writeTake(
      'b7',
      4000,
      [step(0, 'share', 1)],
      [played('demo.mp3', 1, 1)],
    )
    await rm(join(b, 'doc.json'))
    const out = join(root, 'film7')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    expect(sound(await readDoc(out))).toEqual([
      ['m1-page-1-1', 'm1/page-sound/demo.mp3', 5, 1, 'page'],
    ])
  })
})

describe('vos join --keep-edits and page sound', () => {
  it('moves a kept take’s page sound with its footage, drops a removed take’s, and adds a new take’s', async () => {
    const a = await writeTake(
      'ka',
      6000,
      [step(0, 'open', 2)],
      [played('intro.mp3', 1, 2)],
    )
    const b = await writeTake(
      'kb',
      6000,
      [step(0, 'share', 3)],
      [played('demo.mp3', 2, 2)],
    )
    const c = await writeTake(
      'kc',
      4000,
      [step(0, 'done', 1)],
      [played('outro.mp3', 1, 1)],
    )
    const out = join(root, 'kfilm')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    // someone turns b's page sound down, and moves b to the front
    const joined = await readDoc(out)
    await writeDoc(out, {
      ...joined,
      segments: [
        { in: 0, out: 6, media: 'm1' },
        { in: 0, out: 6 },
      ],
      audio: joined.audio.map((x) =>
        x.id === 'm1-page-1-1'
          ? { ...x, start: 2, gain: 0.3 }
          : { ...x, start: 7 },
      ),
    })
    // c is added between them in argument order: before b's kept segments
    expect(
      await cmdJoin([a, c, b, '--out', out, '--keep-edits', '--json']),
    ).toBe(0)
    done()
    const doc = await readDoc(out)
    expect(doc.segments).toEqual([
      { in: 0, out: 4, media: 'm2' },
      { in: 0, out: 6, media: 'm1' },
      { in: 0, out: 6 },
    ])
    const by = Object.fromEntries(doc.audio.map((x) => [x.id, x]))
    // b's followed its footage 4 s later, its level as edited
    expect(by['m1-page-1-1']).toMatchObject({ start: 6, gain: 0.3 })
    // the primary's followed its footage too
    expect(by['page-1-1']).toMatchObject({ start: 11 })
    // c's is new, where c plays
    expect(by['m2-page-1-1']).toMatchObject({
      start: 1,
      key: 'm2/page-sound/outro.mp3',
    })
    expect(existsSync(join(out, 'm2/page-sound/outro.mp3'))).toBe(true)
    expect(lintDoc(doc).problems).toEqual([])

    // b is taken out: its sound goes with it, named
    expect(await cmdJoin([a, c, '--out', out, '--keep-edits', '--json'])).toBe(
      0,
    )
    const report = done().keptEdits!
    expect(report.dropped).toMatchObject([{ id: 'm1', sound: ['m1-page-1-1'] }])
    expect((await readDoc(out)).audio.map((x) => x.id).sort()).toEqual([
      'm2-page-1-1',
      'page-1-1',
    ])
  })

  it('places a re-recorded take’s page sound from what its new recording heard', async () => {
    const a = await writeTake('ra', 6000, [step(0, 'open', 2)], [])
    const e = await writeTake(
      're',
      5000,
      [step(0, 'go', 1)],
      [played('voice.mp3', 1, 2)],
    )
    const out = join(root, 'rfilm')
    expect(await cmdJoin([a, e, '--out', out])).toBe(0)
    expect(sound(await readDoc(out))).toEqual([
      ['m1-page-1-1', 'm1/page-sound/voice.mp3', 7, 2, 'page'],
    ])
    // e again: the same script, its page speaking 0.6 s later and longer
    await writeTake(
      're',
      5600,
      [step(0, 'go', 1.6)],
      [played('voice.mp3', 1.6, 2.5)],
    )
    await writeFile(join(e, 'recording.webm'), 'new footage of re')
    expect(await cmdJoin([a, e, '--out', out, '--keep-edits', '--json'])).toBe(
      0,
    )
    const report = done().keptEdits!
    expect(report.rerecorded).toMatchObject([{ from: 'm1', id: 'm2' }])
    // Said as replaced, never as a sound that only went away.
    expect(report.rerecorded[0]!.flagged).toEqual([
      "sound m1-page-1-1: the old recording's page sound; the new recording's takes its place, as m2-page-1-1",
    ])
    const doc = await readDoc(out)
    expect(sound(doc)).toEqual([
      ['m2-page-1-1', 'm2/page-sound/voice.mp3', 7.6, 2.5, 'page'],
    ])
    expect(existsSync(join(out, 'm2/page-sound/voice.mp3'))).toBe(true)
    expect(lintDoc(doc).problems).toEqual([])
  })

  it('brings the sound a film joined before this never got, and until then a plan places no wrong file', async () => {
    const a = await writeTake(
      'oa',
      6000,
      [step(0, 'open', 2)],
      [played('voice.mp3', 1, 2)],
    )
    const b = await writeTake(
      'ob',
      6000,
      [step(0, 'share', 3)],
      [played('voice.mp3', 2, 2)],
    )
    const out = join(root, 'ofilm')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    // As a join made before: b's clip was left behind, its file not copied,
    // and its media still names the sound at b's own path. The film has
    // been edited since (b trimmed by a second).
    const joined = await readDoc(out)
    await rm(join(out, 'm1/page-sound'), { recursive: true })
    const old: ProjectDoc = {
      ...joined,
      segments: [
        { in: 0, out: 6 },
        { in: 1, out: 6, media: 'm1' },
      ],
      audio: joined.audio.filter((x) => x.id === 'page-1-1'),
      media: joined.media!.map((m) => ({
        ...m,
        meta: {
          ...m.meta,
          media: m.meta.media!.map((x) => ({
            ...x,
            file: 'page-sound/voice.mp3',
          })),
        },
      })),
    }
    await writeDoc(out, old)
    // A plan on it must not key b's sound to the FIRST take's file of the
    // same name.
    expect(
      withPageSound(structuredClone(old), old.source.meta.media).audio.map(
        (x) => x.id,
      ),
    ).toEqual(['page-1-1'])

    expect(await cmdJoin([a, b, '--out', out, '--keep-edits', '--json'])).toBe(
      0,
    )
    const report = done().keptEdits!
    expect(report.notes).toContain(
      `${b}: the sound its page played is brought now, as m1-page-1-1 (it was joined before a page's sound came along with its take)`,
    )
    const doc = await readDoc(out)
    // the edit held, and the sound sits where b's 2nd second now plays
    expect(doc.segments[1]).toEqual({ in: 1, out: 6, media: 'm1' })
    expect(sound(doc)).toEqual([
      ['page-1-1', 'page-sound/voice.mp3', 1, 2, 'page'],
      ['m1-page-1-1', 'm1/page-sound/voice.mp3', 7, 2, 'page'],
    ])
    expect(
      await readFile(join(out, 'm1/page-sound/voice.mp3'), 'utf8'),
    ).toMatch(/ob played/)
    expect(filesOf(doc, 'm1')).toEqual(['m1/page-sound/voice.mp3'])
    expect(lintDoc(doc).problems).toEqual([])

    // again: nothing more to bring, nothing doubled
    expect(await cmdJoin([a, b, '--out', out, '--keep-edits', '--json'])).toBe(
      0,
    )
    expect(done().keptEdits!.notes.join('\n')).not.toMatch(/brought now/)
    expect(sound(await readDoc(out))).toEqual(sound(doc))
  })
})
