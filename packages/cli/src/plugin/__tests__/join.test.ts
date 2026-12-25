import { execFileSync } from 'node:child_process'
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
  FULL_BLEED_FRAME,
  cmdJoin,
  joinDocs,
  keptLinkLine,
  linkKeptAcrossReplace,
} from '../join'
import { readSyncState } from '../platform'
import {
  CAPTION_TOP_Y,
  STEP_CAPTIONS_FROM,
  bareCaptionsFlag,
  landStepCaptions,
  raisedLine,
} from '../stepCaptions'
import { lintDoc } from '../validateDoc'
import * as browserModule from '../../browser'
import { writeFixtureMp4 } from './fixtureMedia'
import type {
  OverlayClip,
  ProjectDoc,
  StepSpan,
  TextOverlayClip,
} from '@vosjs/studio-core'

let root: string
const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'vos-join-'))
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
})
afterAll(async () => {
  vi.restoreAllMocks()
  await rm(root, { recursive: true, force: true })
})

const meta = (durationMs: number, steps: StepSpan[]) => ({
  dpr: 1,
  zoom: 1,
  t0: 0,
  durationMs,
  width: 1280,
  height: 720,
  fps: 30,
  producer: 'cli' as const,
  steps,
})

const text = (
  id: string,
  start: number,
  over: Partial<TextOverlayClip> = {},
): TextOverlayClip => ({
  id,
  kind: 'text',
  text: id,
  preset: 'label',
  start,
  duration: 1,
  transform: { x: 0.5, y: 0.2, scale: 1, rotation: 0 },
  ...over,
})

function takeDoc(
  over: Partial<ProjectDoc> & { source: ProjectDoc['source'] },
): ProjectDoc {
  return {
    segments: [],
    zoom: [],
    audio: [],
    cursor: DEFAULT_CURSOR_STYLE,
    cam: DEFAULT_CAM_STYLE,
    frame: DEFAULT_FRAME_STYLE,
    export: { resolution: '1080p', fps: 30, format: 'mp4' },
    ...over,
  }
}

/** A take directory: footage bytes, meta, actions with captions, doc.json. */
async function writeTake(
  name: string,
  doc: ProjectDoc,
  captions: Record<string, string>,
): Promise<string> {
  const dir = join(root, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'recording.webm'), `footage of ${name}`)
  await writeFile(join(dir, 'meta.json'), JSON.stringify(doc.source.meta))
  await writeFile(join(dir, 'cursor.json'), JSON.stringify(doc.source.cursor))
  const steps = (doc.source.meta.steps ?? []).map((s) => ({
    do: 'click',
    selector: `#${s.id}`,
    id: s.id,
    ...(s.id && captions[s.id] ? { caption: captions[s.id] } : {}),
  }))
  await writeFile(join(dir, 'actions.json'), JSON.stringify({ steps }))
  await writeFile(join(dir, 'doc.json'), JSON.stringify(doc))
  return dir
}

const takeA = () =>
  takeDoc({
    source: {
      videoKey: 'recording.webm',
      cursor: [],
      meta: meta(10000, [
        { step: 0, id: 'open', do: 'click', tStart: 2, tEnd: 2.5 },
        { step: 1, id: 'save', do: 'click', tStart: 6, tEnd: 6.5 },
      ]),
    },
    segments: [{ in: 0, out: 10 }],
    zoom: [{ id: 'z1', in: 1, out: 3, level: 1.5, cx: 0.5, cy: 0.5 }],
    overlays: [text('title', 0.5)],
  })

const takeB = () =>
  takeDoc({
    source: {
      videoKey: 'recording.webm',
      cursor: [],
      meta: meta(8000, [
        { step: 0, id: 'share', do: 'click', tStart: 3, tEnd: 3.4 },
      ]),
    },
    // B is trimmed: its first second is cut.
    segments: [{ in: 1, out: 8 }],
    zoom: [{ id: 'z1', in: 3, out: 4, level: 1.6, cx: 0.4, cy: 0.4 }],
    speed: [{ id: 's1', in: 5, out: 7, rate: 2 }],
    overlays: [
      text('note', 1),
      // In B's own cut, step `share` (source 3) plays at 2; the callout
      // sits half a second after it.
      text('callout', 2.5, { pin: { step: 'share' } }),
    ],
  })

describe('vos join', () => {
  it('joins two takes and a video file into one take that validates', async () => {
    const a = await writeTake('a', takeA(), {
      open: 'Open the panel',
      save: 'Save the change',
    })
    const b = await writeTake('b', takeB(), { share: 'Share the link' })
    const clip = join(root, 'clip.mp4')
    await writeFixtureMp4(clip, { seconds: 2 })
    const out = join(root, 'film')

    expect(await cmdJoin([a, b, clip, '--out', out, '--captions'])).toBe(0)
    const doc = JSON.parse(
      await readFile(join(out, 'doc.json'), 'utf8'),
    ) as ProjectDoc

    // The primary's frame and cut; each next input a media, in order.
    expect(doc.frame).toEqual(DEFAULT_FRAME_STYLE)
    expect(doc.media!.map((m) => [m.id, m.videoKey])).toEqual([
      ['m1', 'm1/recording.webm'],
      ['m2', 'm2/recording.mp4'],
    ])
    expect(doc.media![0].meta.steps![0].id).toBe('share')
    expect(doc.media![1]).toMatchObject({
      cursor: [],
      frame: FULL_BLEED_FRAME,
      meta: { width: 640, height: 360, durationMs: 2000 },
    })
    expect(doc.segments).toEqual([
      { in: 0, out: 10 },
      { in: 1, out: 8, media: 'm1' },
      { in: 0, out: 2, media: 'm2' },
    ])
    // Spans tagged with their media and renamed per input.
    expect(doc.zoom.map((z) => [z.id, z.media])).toEqual([
      ['z1', undefined],
      ['m1-z1', 'm1'],
    ])
    expect(doc.speed).toEqual([
      { id: 'm1-s1', in: 5, out: 7, rate: 2, media: 'm1' },
    ])
    // B's layers: the plain one moved to where B now starts (10 s), the
    // pinned one anchored to its step (source 3 on m1 plays at 10 + 2).
    const byId = new Map(doc.overlays!.map((o) => [o.id, o]))
    expect(byId.get('title')!.start).toBe(0.5)
    expect(byId.get('m1-note')!.start).toBe(11)
    const callout = byId.get('m1-callout')!
    expect(callout.pin).toBeUndefined()
    expect(callout.anchor).toEqual({ step: 'share', media: 'm1', offset: 0.5 })
    expect(callout.start).toBe(12.5)
    // The step captions, anchored to their steps, each landing as its step
    // begins.
    const steps = doc.overlays!.filter((o) => o.from === STEP_CAPTIONS_FROM)
    expect(
      steps.map((o) => [o.id, (o as TextOverlayClip).text, o.anchor, o.start]),
    ).toEqual([
      ['step-open', 'Open the panel', { step: 'open', at: 'start' }, 2],
      ['step-save', 'Save the change', { step: 'save', at: 'start' }, 6],
      [
        'step-m1-share',
        'Share the link',
        { step: 'share', media: 'm1', at: 'start' },
        12,
      ],
    ])
    // Every file the document names is in the new take.
    for (const f of [
      'recording.webm',
      'm1/recording.webm',
      'm2/recording.mp4',
      'meta.json',
      'actions.json',
    ])
      expect(existsSync(join(out, f))).toBe(true)
    expect(existsSync(join(out, 'vos.json'))).toBe(false)
    expect(lintDoc(doc).problems).toEqual([])

    // An existing --out is refused, and replaced with --force.
    await expect(cmdJoin([a, b, '--out', out])).rejects.toThrow(/--force/)
    expect(await cmdJoin([a, b, '--out', out, '--force'])).toBe(0)
    const again = JSON.parse(
      await readFile(join(out, 'doc.json'), 'utf8'),
    ) as ProjectDoc
    expect(again.media!.map((m) => m.id)).toEqual(['m1'])
  })

  it('--force replaces the take and keeps its link to the vos', async () => {
    const a = await writeTake('link-a', takeA(), {})
    const b = await writeTake('link-b', takeB(), {})
    const out = join(root, 'linked-film')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    // As a push leaves it: the vos, the base version, whose it is, and the
    // files a fetch brought home.
    const link = {
      vosId: 'vos-film',
      versionId: 'version-3',
      pushedAt: '2026-12-08T00:00:00.000Z',
      title: 'The film',
      origin: 'https://vos.so',
      account: { id: 'acct-1', handle: 'maker' },
      owner: { id: 'acct-1', handle: 'maker' },
      hostedMedia: {
        'recording.webm': { ref: 'asset:old', sha256: 'abc' },
      },
    }
    await writeFile(join(out, 'vos.json'), JSON.stringify(link))
    await writeFile(join(out, 'stale.txt'), 'from the join before')

    const said: string[] = []
    const write = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk) => {
        said.push(String(chunk))
        return true
      })
    try {
      expect(await cmdJoin([a, b, '--out', out, '--force', '--json'])).toBe(0)
    } finally {
      write.mockImplementation(() => true)
    }

    // The take is replaced: what the join before left is gone, and the
    // document is written anew.
    expect(existsSync(join(out, 'stale.txt'))).toBe(false)
    const doc = JSON.parse(
      await readFile(join(out, 'doc.json'), 'utf8'),
    ) as ProjectDoc
    expect(doc.media!.map((m) => m.id)).toEqual(['m1'])
    // Its link is not: the same vos and base, so a push adds a version.
    const { hostedMedia: _files, ...kept } = link
    expect(JSON.parse(await readFile(join(out, 'vos.json'), 'utf8'))).toEqual(
      kept,
    )
    expect(readSyncState(out)).toEqual(kept)
    // The record of files brought home went with the files it vouched for.
    expect(linkKeptAcrossReplace(out)?.hostedMedia).toBeUndefined()
    // And the result says which vos it still tracks.
    const done = said
      .flatMap((s) => s.split('\n'))
      .filter(Boolean)
      .map((l) => JSON.parse(l) as { event?: string; tracks?: string })
      .find((e) => e.tracks)
    expect(done?.tracks).toBe('vos-film')
    expect(keptLinkLine(kept, 'film')).toBe(
      'film still tracks vos vos-film: vos push film adds a version to it (delete film/vos.json to push a new vos instead)',
    )
  })

  it('--force over a take that tracked nothing links it to nothing', async () => {
    const a = await writeTake('bare-a', takeA(), {})
    const b = await writeTake('bare-b', takeB(), {})
    const out = join(root, 'bare-film')
    expect(await cmdJoin([a, b, '--out', out])).toBe(0)
    expect(await cmdJoin([a, b, '--out', out, '--force'])).toBe(0)
    expect(existsSync(join(out, 'vos.json'))).toBe(false)
    // An input's own link is never the joined take's.
    await writeFile(
      join(a, 'vos.json'),
      JSON.stringify({ vosId: 'vos-a', versionId: 'v1' }),
    )
    expect(await cmdJoin([a, b, '--out', out, '--force'])).toBe(0)
    expect(existsSync(join(out, 'vos.json'))).toBe(false)
  })

  it('reads a take’s link from the old push.json, never a program’s meta.json', async () => {
    const old = join(root, 'old-link')
    await mkdir(old, { recursive: true })
    await writeFile(
      join(old, 'push.json'),
      JSON.stringify({ vosId: 'vos-old', versionId: 'v9' }),
    )
    expect(linkKeptAcrossReplace(old)).toEqual({
      vosId: 'vos-old',
      versionId: 'v9',
    })
    const program = join(root, 'program-dir')
    await mkdir(program, { recursive: true })
    await writeFile(
      join(program, 'meta.json'),
      JSON.stringify({ id: 'vos-program', currentVersionId: 'v2' }),
    )
    expect(linkKeptAcrossReplace(program)).toBeNull()
    expect(linkKeptAcrossReplace(join(root, 'nowhere'))).toBeNull()
  })

  it('refuses an --out inside an input, and one input', async () => {
    const a = await writeTake('solo', takeA(), {})
    await expect(cmdJoin([a, '--out', join(root, 'x')])).rejects.toThrow(
      /vos join/,
    )
    const b = await writeTake('solo-b', takeB(), {})
    await expect(cmdJoin([a, b, '--out', join(a, 'inner')])).rejects.toThrow(
      /overlaps/,
    )
  })
})

describe('vos join: a file’s own sound, captions per clip', () => {
  const doneOf = (writes: string[]) =>
    writes
      .flatMap((l) => l.split('\n'))
      .filter((l) => l.startsWith('{'))
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .find((e) => e.event === 'done') as {
      notes: string[]
      captions?: { landed: { id: string }[] }
    }

  it('carries a file’s sound as an audio clip, and --mute leaves it out', async () => {
    const a = await writeTake('sound-a', takeA(), {})
    const shot = join(root, 'shot.mp4')
    await writeFixtureMp4(shot, { seconds: 3, audio: true })
    const out = join(root, 'with-sound')
    const writes: string[] = []
    const stdout = process.stdout.write as unknown as ReturnType<typeof vi.fn>
    stdout.mockImplementation((chunk: string) => {
      writes.push(String(chunk))
      return true
    })
    // Node reads no AAC, so the join asks a browser to measure the sound.
    // The fixture's sound is placeholder packets and nothing here reads a
    // measurement of them, so the browser asked for does not start: the clip
    // is carried all the same, and the join says its loudness is not measured.
    const launch = vi
      .spyOn(browserModule, 'launchBrowser')
      .mockRejectedValueOnce(new Error('no browser in this test'))
    try {
      expect(await cmdJoin([a, shot, '--out', out, '--json'])).toBe(0)
      expect(launch).toHaveBeenCalledTimes(1)
      expect(doneOf(writes).notes).toContainEqual(
        expect.stringMatching(
          /its own sound plays as audio clip m1-sound, 10\.00\.\.13\.00s/,
        ),
      )
      expect(doneOf(writes).notes).toContainEqual(
        expect.stringMatching(
          /^could not measure audio clip m1-sound's loudness \(no browser in this test\); vos audio measure .* tries again$/,
        ),
      )
      const doc = JSON.parse(
        await readFile(join(out, 'doc.json'), 'utf8'),
      ) as ProjectDoc
      expect(doc.audio).toEqual([
        {
          id: 'm1-sound',
          key: 'm1/recording.mp4',
          name: 'shot.mp4',
          start: 10,
          in: 0,
          out: 3,
          duration: 3,
          gain: 1,
          fadeIn: 0.15,
          fadeOut: 0.15,
        },
      ])
      expect(lintDoc(doc).problems).toEqual([])

      writes.length = 0
      expect(
        await cmdJoin([
          a,
          shot,
          '--out',
          out,
          '--force',
          '--mute',
          shot,
          '--json',
        ]),
      ).toBe(0)
      expect(doneOf(writes).notes).toContainEqual(
        `${shot}: its own sound is left out (--mute)`,
      )
      const muted = JSON.parse(
        await readFile(join(out, 'doc.json'), 'utf8'),
      ) as ProjectDoc
      expect(muted.audio).toEqual([])
      await expect(
        cmdJoin([a, shot, '--out', out, '--force', '--mute', 'elsewhere.mp4']),
      ).rejects.toThrow(/not one of the inputs/)
      // A muted file has no sound clip, so nothing more was measured.
      expect(launch).toHaveBeenCalledTimes(1)
    } finally {
      launch.mockRestore()
      stdout.mockImplementation(() => true)
    }
  })

  // A real AAC track, which Node cannot decode, needs a real encoder to
  // make; where ffmpeg is installed, the join says one line about it.
  it.skipIf(!hasFfmpeg)(
    'says in one line that Node could not read a file’s audio, never a raw dump',
    async () => {
      const a = await writeTake('aac-a', takeA(), {})
      const shot = join(root, 'aac.mp4')
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=size=320x180:rate=30:duration=1',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=1',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        shot,
      ])
      const writes: string[] = []
      const stdout = process.stdout.write as unknown as ReturnType<typeof vi.fn>
      stdout.mockImplementation((chunk: string) => {
        writes.push(String(chunk))
        return true
      })
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        expect(
          await cmdJoin([a, shot, '--out', join(root, 'aac-film'), '--json']),
        ).toBe(0)
        expect(warn).not.toHaveBeenCalled()
        expect(doneOf(writes).notes).toContainEqual(
          "could not read aac.mp4's audio in Node, so it was copied as it is; its length comes from the container",
        )
        // The browser reads what Node cannot, and the clip carries it.
        const film = JSON.parse(
          await readFile(join(root, 'aac-film', 'doc.json'), 'utf8'),
        ) as ProjectDoc
        const sound = film.audio.find((a) => a.id === 'm1-sound')!
        expect(sound.loudness?.src).toBe(sound.key)
        expect(sound).not.toHaveProperty('normalize')
      } finally {
        warn.mockRestore()
        stdout.mockImplementation(() => true)
      }
    },
    60_000,
  )

  it('ends a caption with its clip, read in full, and names an input with no caption', async () => {
    // A's last step begins at 8.5 s of its 10 s: 1.5 s of room, less than
    // its nine words take to read (3.3 s). It still ends with its clip, so
    // it begins 1.8 s before its step, and stays anchored to it.
    const doc = takeA()
    doc.source.meta.steps = [
      ...doc.source.meta.steps!,
      { step: 2, id: 'wrap', do: 'click', tStart: 8.5, tEnd: 8.8 },
    ]
    const a = await writeTake('cap-a', doc, {
      open: 'Open the panel',
      wrap: 'Wrap the whole flow up and send the link',
    })
    const b = await writeTake('cap-b', takeB(), {})
    const out = join(root, 'cap-film')
    const writes: string[] = []
    const stdout = process.stdout.write as unknown as ReturnType<typeof vi.fn>
    stdout.mockImplementation((chunk: string) => {
      writes.push(String(chunk))
      return true
    })
    try {
      expect(await cmdJoin([a, b, '--out', out, '--captions', '--json'])).toBe(
        0,
      )
      expect(doneOf(writes).notes).toContainEqual(
        `no step in ${b} carries a caption`,
      )
      expect(doneOf(writes).notes).toContainEqual(
        expect.stringMatching(
          /^step "wrap" begins 1\.80s before its step so it can be read \(3\.30s\) before its clip ends/,
        ),
      )
    } finally {
      stdout.mockImplementation(() => true)
    }
    const joined = JSON.parse(
      await readFile(join(out, 'doc.json'), 'utf8'),
    ) as ProjectDoc
    const wrap = joined.overlays!.find((o) => o.id === 'step-wrap')!
    expect(wrap.start).toBe(6.7)
    expect(wrap.duration).toBe(3.3)
    expect(wrap.anchor).toEqual({ step: 'wrap', at: 'start', offset: -1.8 })
    // Where it plays is where its anchor puts it: `vos validate` has
    // nothing to say about how long it is up, or about it and its neighbour.
    expect(
      lintDoc(joined).warnings.filter((w) => /to be read|same time/.test(w)),
    ).toEqual([])
    // Nothing of A's outlives A's clip, which ends at 10 s.
    for (const o of joined.overlays!.filter((o) => o.from === 'steps'))
      expect(o.start! + o.duration).toBeLessThanOrEqual(10 + 1e-9)
  })
})

describe('vos join: endings', () => {
  it('drops every input’s ending but the last’s, and says so', () => {
    const part = (label: string, doc: ProjectDoc) => ({
      label,
      kind: 'take' as const,
      doc,
      dir: join(root, label),
      actions: null,
    })
    // A plays 10 s; its outro starts after that. B plays 6 s (1..8 with
    // 5..7 at 2×); its outro starts at 6.5 s of its own cut.
    const a = takeA()
    a.overlays!.push(text('outro', 10.2))
    const b = takeB()
    b.overlays!.push(text('outro', 6.5))
    const mid = takeB()
    mid.overlays!.push(text('outro', 6.5))
    const plan = joinDocs([part('a', a), part('mid', mid), part('b', b)])
    const ids = plan.doc.overlays!.map((o) => [o.id, o.start])
    // A's and the middle input's endings are gone; B's plays at the end:
    // 10 + 6 + 6.5.
    expect(ids.find(([id]) => id === 'outro')).toBeUndefined()
    expect(ids.find(([id]) => id === 'm1-outro')).toBeUndefined()
    expect(ids).toContainEqual(['m2-outro', 22.5])
    expect(plan.notes).toContainEqual(
      expect.stringMatching(
        /^a: dropped outro, which played after its footage/,
      ),
    )
    expect(plan.notes).toContainEqual(
      expect.stringMatching(/^mid: dropped outro, which played/),
    )
    // Layers inside the footage are kept everywhere.
    expect(ids).toContainEqual(['title', 0.5])
    expect(ids).toContainEqual(['m1-note', 11])
    expect(lintDoc(plan.doc).problems).toEqual([])
  })
})

describe('step captions', () => {
  it('a re-run replaces only its own, and skips a step a caption already speaks for', () => {
    const doc = takeA()
    const actions = new Map([
      [
        '',
        {
          steps: [
            {
              do: 'click' as const,
              selector: '#open',
              id: 'open',
              caption: 'Open it',
            },
            {
              do: 'click' as const,
              selector: '#save',
              id: 'save',
              caption: 'Save it',
            },
          ],
        },
      ],
    ])
    // A caption a person anchored to `save` by hand.
    doc.overlays!.push(
      text('mine', 7, { preset: 'caption', anchor: { step: 'save' } }),
    )
    const first = landStepCaptions(doc, actions)
    expect(first.landed.map((l) => l.id)).toEqual(['step-open'])
    expect(first.skipped).toEqual([
      'step "save": a caption is already anchored to it',
    ])
    landStepCaptions(doc, actions)
    expect(doc.overlays!.map((o: OverlayClip) => o.id)).toEqual([
      'title',
      'mine',
      'step-open',
    ])
    expect(lintDoc(doc).problems).toEqual([])
  })

  it('an input pressed in its lower third has its captions at the top, each input for itself', () => {
    const a = takeA()
    const h = a.source.meta.height
    const w = a.source.meta.width
    const press = (t: number, y: number, rh = 40) =>
      ({
        t,
        x: w / 2,
        y,
        type: 'down',
        rect: { x: w / 4, y: y - rh / 2, w: w / 2, h: rh },
      }) as ProjectDoc['source']['cursor'][number]
    const say = (doc: ProjectDoc) =>
      landStepCaptions(
        doc,
        new Map([
          [
            '',
            {
              steps: [
                {
                  do: 'click' as const,
                  selector: '#open',
                  id: 'open',
                  caption: 'Ask for it',
                },
                {
                  do: 'click' as const,
                  selector: '#save',
                  id: 'save',
                  caption: 'Keep it',
                },
              ],
            },
          ],
        ]),
      )
    const ys = (doc: ProjectDoc) =>
      doc
        .overlays!.filter((o) => o.from === STEP_CAPTIONS_FROM)
        .map((o) => o.transform.y)

    // A composer at the foot of the window: the lower third is the app's.
    const chat = takeA()
    chat.source.cursor = [press(2000, h * 0.9), press(6000, h * 0.9)]
    const raised = say(chat)
    expect(raised.raised).toEqual([''])
    expect(ys(chat)).toEqual([CAPTION_TOP_Y, CAPTION_TOP_Y])
    expect(raisedLine(raised)).toMatch(
      /^captions over this take sit at the top: the lower third is where that take was pressed/,
    )
    expect(lintDoc(chat).problems).toEqual([])

    // Pressed mid-window, or at both ends, or not at all: the house place.
    const mid = takeA()
    mid.source.cursor = [press(2000, h * 0.5)]
    expect(say(mid).raised).toEqual([])
    expect(ys(mid).every((y) => y > 0.8)).toBe(true)
    const both = takeA()
    both.source.cursor = [press(2000, h * 0.9), press(6000, h * 0.08)]
    expect(say(both).raised).toEqual([])
    expect(say(takeA()).raised).toEqual([])
    expect(raisedLine(say(takeA()))).toBe('')

    // A terminal: one element as tall as the window, pressed at its top
    // line. It counts as that line, not as the whole window.
    const term = takeA()
    term.source.cursor = [press(2000, h * 0.5, h * 0.96)]
    expect(say(term).raised).toEqual([])
    const low = takeA()
    low.source.cursor = [{ ...press(2000, h * 0.5, h * 0.96), y: h * 0.9 }]
    expect(say(low).raised).toEqual([''])
  })

  it('a bare --captions on plan asks for them; --captions none keeps its meaning', () => {
    expect(bareCaptionsFlag(['take', '--captions'])).toEqual([
      'take',
      '--captions=steps',
    ])
    expect(bareCaptionsFlag(['take', '--captions', '--json'])).toEqual([
      'take',
      '--captions=steps',
      '--json',
    ])
    expect(bareCaptionsFlag(['take', '--captions', 'none'])).toEqual([
      'take',
      '--captions',
      'none',
    ])
  })
})
