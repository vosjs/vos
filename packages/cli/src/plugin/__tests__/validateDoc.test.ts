import { describe, expect, it } from 'vitest'
import { lintDoc } from '../validateDoc'
import type { ProjectDoc } from '@vosjs/studio-core'

/** Minimal doc — only the fields lintDoc reads; 20s of 1280×720 footage. */
function makeDoc(over: Partial<ProjectDoc> = {}): ProjectDoc {
  return {
    source: {
      videoKey: 'blob:recording',
      cursor: [],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 20000,
        width: 1280,
        height: 720,
        fps: 30,
        hasAudio: false,
        captureWidth: 1280,
        captureHeight: 720,
      },
    },
    segments: [{ in: 0, out: 20 }],
    zoom: [],
    audio: [],
    cursor: { smoothing: 0.5, size: 1 },
    cam: {},
    frame: {
      background: '#111',
      padding: 48,
      radius: 12,
      shadow: 0.4,
      border: 0,
      aspectRatio: 'auto',
      browserBar: { kind: 'none' },
    },
    export: { resolution: '720p', fps: 30, format: 'mp4' },
    ...over,
  } as unknown as ProjectDoc
}

describe('lintDoc on click effects', () => {
  function problems(clickFx: unknown) {
    const doc = makeDoc()
    Object.assign(doc.cursor, { clickFx })
    return lintDoc(doc).problems
  }

  it('reports unsupported intensity before a preview tries to lower it', () => {
    for (const intensity of ['low', 'constructor', null, 1, undefined]) {
      expect(problems({ intensity }).join(' ')).toMatch(
        /cursor\.clickFx\.intensity.*subtle.*medium.*strong/,
      )
    }
    expect(problems(null)).toContain('cursor.clickFx must be an object')
  })

  it('accepts the three supported levels and legacy takes with no effect', () => {
    for (const intensity of ['subtle', 'medium', 'strong']) {
      expect(problems({ intensity })).toEqual([])
    }
    expect(problems(undefined)).toEqual([])
  })
})

describe('lintDoc on a joined take', () => {
  // The first input is 20 s; the second, m1, is 35 s.
  const joined = (over: Partial<ProjectDoc> = {}) => {
    const base = makeDoc()
    return makeDoc({
      segments: [
        { in: 0, out: 20 },
        { in: 0, out: 35, media: 'm1' },
      ],
      media: [
        {
          ...base.source,
          id: 'm1',
          meta: { ...base.source.meta, durationMs: 35000 },
        },
      ],
      ...over,
    } as Partial<ProjectDoc>)
  }

  it('says when the inputs were recorded under two appearances', () => {
    const look = (first: string | undefined, second: string | undefined) => {
      const d = joined()
      const set = (m: Record<string, unknown>, a: string | undefined) =>
        a ? { ...m, appearance: a } : m
      d.source.meta = set(d.source.meta as never, first) as never
      d.media![0].meta = set(d.media![0].meta as never, second) as never
      return lintDoc(d).warnings.filter((w) => /appearances/.test(w))
    }
    expect(look('light', 'dark')).toEqual([
      'the inputs were recorded under two appearances (light: the first input; dark: m1): the film changes look where it changes input. Record them under one, or say it is meant',
    ])
    expect(look('dark', 'dark')).toEqual([])
    // A take that does not say (an older helper, a page) is not guessed at.
    expect(look('light', undefined)).toEqual([])
  })

  it('measures a rejection against its own input, not the first', () => {
    // A proposal at 32 s of the 35 s input is one that can be rejected.
    const ok = lintDoc(
      joined({
        rejected: [{ id: 'd9', lane: 'zoom', in: 32, out: 33.7, media: 'm1' }],
      } as Partial<ProjectDoc>),
    )
    expect(ok.problems).toEqual([])
    // Past ITS input's end it is still refused, with that input's length.
    const past = lintDoc(
      joined({
        rejected: [{ id: 'd9', lane: 'zoom', in: 36, out: 37, media: 'm1' }],
      } as Partial<ProjectDoc>),
    )
    expect(past.problems.join('\n')).toMatch(/past the footage \(35\.00s\)/)
    // The first input's own bound is unchanged.
    const first = lintDoc(
      joined({
        rejected: [{ id: 'z1', lane: 'zoom', in: 32, out: 33 }],
      } as Partial<ProjectDoc>),
    )
    expect(first.problems.join('\n')).toMatch(/past the footage \(20\.00s\)/)
    const nowhere = lintDoc(
      joined({
        rejected: [{ id: 'z1', lane: 'zoom', in: 1, out: 2, media: 'm9' }],
      } as Partial<ProjectDoc>),
    )
    expect(nowhere.problems.join('\n')).toMatch(
      /media "m9" is not one of media/,
    )
  })
})

describe('lintDoc: a zoom over a field that was typed into', () => {
  // An address bar as wide as the window, pressed at its middle to type into
  // it. The words start at its left edge.
  const bar = { x: 95, y: 40, w: 1090, h: 34 }
  const typedDoc = (zoom: unknown, steps: unknown) =>
    makeDoc({
      source: {
        ...makeDoc().source,
        cursor: [
          { t: 1500, x: 640, y: 57, type: 'down', button: 0, rect: bar },
          { t: 1560, x: 640, y: 57, type: 'up', button: 0 },
        ],
        meta: { ...makeDoc().source.meta, steps },
      },
      zoom: [zoom],
    } as unknown as Partial<ProjectDoc>)
  const leftOfBar = {
    id: 'u1',
    in: 1,
    out: 4,
    level: 1.7,
    cx: 0.25,
    cy: 0.08,
    source: 'manual',
  }

  it('is held to the typed line, from the field’s left edge to the press', () => {
    const typed = [{ step: 0, id: 'url', do: 'type', tStart: 1.2, tEnd: 3.6 }]
    expect(lintDoc(typedDoc(leftOfBar, typed)).warnings).toEqual([])
    // Framed on the field's far end, the words are out of the picture.
    const far = { ...leftOfBar, cx: 0.85 }
    expect(lintDoc(typedDoc(far, typed)).warnings.join('\n')).toMatch(
      /points beside what was clicked/,
    )
  })

  it('a press that is not a typed step’s is held to the whole element, as before', () => {
    const clicked = [
      { step: 0, id: 'bar', do: 'click', tStart: 1.2, tEnd: 3.6 },
    ]
    expect(lintDoc(typedDoc(leftOfBar, clicked)).warnings.join('\n')).toMatch(
      /points beside what was clicked/,
    )
  })
})

describe('lintDoc: a zoom over a step that named its subject', () => {
  // Play pressed at the bottom left; the step's script said `frame` and the
  // recorder measured the picture it starts.
  const play = { x: 40, y: 640, w: 80, h: 36 }
  const picture = { x: 320, y: 60, w: 640, h: 360 }
  const framedDoc = (
    zoom: Record<string, unknown>,
    frame: Record<string, number> | undefined,
  ) =>
    makeDoc({
      source: {
        ...makeDoc().source,
        cursor: [
          { t: 1500, x: 80, y: 658, type: 'down', button: 0, rect: play },
          { t: 1560, x: 80, y: 658, type: 'up', button: 0 },
        ],
        meta: {
          ...makeDoc().source.meta,
          width: 1280,
          height: 720,
          steps: [
            {
              step: 0,
              id: 'play',
              do: 'click',
              tStart: 1.2,
              tEnd: 2.4,
              rect: play,
              ...(frame ? { frame } : {}),
            },
          ],
        },
      },
      zoom: [zoom],
    } as unknown as Partial<ProjectDoc>)
  const onPicture = {
    id: 'z0',
    in: 1,
    out: 4,
    level: 1.5,
    cx: 0.5,
    cy: 0.333,
    source: 'auto',
  }
  const beside = (doc: ProjectDoc) =>
    lintDoc(doc).warnings.filter((w) => w.includes('points beside'))

  it('is held to the subject: a span on the picture is not "beside what was clicked"', () => {
    expect(beside(framedDoc(onPicture, picture))).toEqual([])
    // The same span with no subject named is beside the button, as before.
    expect(beside(framedDoc(onPicture, undefined)).join('\n')).toMatch(
      /points beside what was clicked at 1\.5s/,
    )
  })

  it('says so when the span is off the subject its step frames', () => {
    const onButton = { ...onPicture, cx: 0.06, cy: 0.91 }
    expect(beside(framedDoc(onButton, picture)).join('\n')).toMatch(
      /^zoom z0: points beside what its step frames at 1\.5s/,
    )
  })
})

describe('lintDoc: a typed field is read where its caret was', () => {
  // A terminal: one element as tall as the window, pressed at its middle,
  // typed into on its first line. No step says it was typed (a play types
  // inside its own step): the take's key events do.
  const term = { x: 0, y: 0, w: 1280, h: 720 }
  const terminal = (over: Partial<ProjectDoc>) =>
    makeDoc({
      source: {
        ...makeDoc().source,
        cursor: [
          { t: 1000, x: 640, y: 360, type: 'down', button: 0, rect: term },
          { t: 1060, x: 640, y: 360, type: 'up', button: 0 },
          { t: 1300, x: 640, y: 40, type: 'key' },
          { t: 1700, x: 640, y: 40, type: 'key' },
          { t: 2400, x: 640, y: 40, type: 'key' },
        ],
      },
      ...over,
    } as unknown as Partial<ProjectDoc>)
  const onWords = {
    id: 'u1',
    in: 0.8,
    out: 4,
    level: 1.2,
    cx: 0.3,
    cy: 0.3,
    source: 'manual',
  }

  it('a zoom on the typed line is right, and one on the pressed middle is not', () => {
    expect(
      lintDoc(terminal({ zoom: [onWords] } as unknown as Partial<ProjectDoc>))
        .warnings,
    ).toEqual([])
    const onPress = { ...onWords, level: 1.4, cx: 0.5, cy: 0.75 }
    expect(
      lintDoc(
        terminal({ zoom: [onPress] } as unknown as Partial<ProjectDoc>),
      ).warnings.join('\n'),
    ).toMatch(/points beside what was clicked/)
  })

  it('a caption in the lower third does not sit on a terminal that was typed into at its top', () => {
    const caption = {
      id: 'c1',
      kind: 'text',
      text: 'Start it',
      preset: 'caption',
      start: 0.9,
      duration: 2,
      transform: { x: 0.5, y: 0.86, scale: 1, rotation: 0 },
    }
    expect(
      lintDoc(terminal({ overlays: [caption] } as Partial<ProjectDoc>))
        .warnings,
    ).toEqual([])
    // With no typing after it, the press is the whole element, as before.
    const pressed = terminal({ overlays: [caption] } as Partial<ProjectDoc>)
    pressed.source.cursor = pressed.source.cursor.filter(
      (e) => e.type !== 'key',
    )
    expect(lintDoc(pressed).warnings.join('\n')).toMatch(
      /sits over the thing being clicked/,
    )
  })
})

describe('lintDoc', () => {
  it('passes a clean doc', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [
          {
            id: 'z1',
            in: 1,
            out: 3,
            level: 1.8,
            cx: 0.5,
            cy: 0.4,
            source: 'auto',
          },
          {
            id: 'u1',
            in: 5,
            out: 8,
            level: 2.2,
            cx: 0.64,
            cy: 0.5,
            source: 'manual',
          },
        ],
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('lets a segment replay seconds an earlier one played, and says so once', () => {
    const r = lintDoc(
      makeDoc({
        // A cold open of the last two seconds, then the whole take.
        segments: [
          { in: 18, out: 20 },
          { in: 0, out: 10 },
          { in: 10, out: 20 },
        ],
        zoom: [{ id: 'z1', in: 18.5, out: 19.5, level: 2, cx: 0.5, cy: 0.5 }],
      }),
    )
    expect(r.problems).toEqual([])
    // The seconds played again are the cold open's, in the one segment
    // that holds them; 0..10 plays for the first time.
    expect(r.notes).toEqual([
      expect.stringContaining(
        'segments[2] replays 18.00–20.00s of the recording',
      ),
    ])
  })

  it('names no replay for the trims after a cold open, nor for a reordered cut', () => {
    const coldOpen = lintDoc(
      makeDoc({
        segments: [
          { in: 18, out: 19.5 },
          { in: 1, out: 4 },
          { in: 6, out: 9 },
          { in: 11, out: 20 },
        ],
      }),
    )
    expect(coldOpen.notes).toEqual([
      expect.stringContaining(
        'segments[3] replays 18.00–19.50s of the recording',
      ),
    ])
    const reordered = lintDoc(
      makeDoc({
        segments: [
          { in: 10, out: 20 },
          { in: 0, out: 10 },
        ],
      }),
    )
    expect((reordered.notes ?? []).filter((n) => /replays/.test(n))).toEqual([])
  })

  it('still holds a replayed segment to its footage, and other spans to one per second', () => {
    const r = lintDoc(
      makeDoc({
        segments: [
          { in: 5, out: 8 },
          { in: 0, out: 22 },
        ],
        zoom: [
          { id: 'z1', in: 1, out: 3, level: 2, cx: 0.5, cy: 0.5 },
          { id: 'z2', in: 2, out: 4, level: 2, cx: 0.5, cy: 0.5 },
        ],
      }),
    )
    expect(r.problems.some((p) => p.includes('exceeds the footage'))).toBe(true)
    expect(r.problems.some((p) => p.includes('z2 overlaps zoom z1'))).toBe(true)
    expect(r.problems.some((p) => p.includes('segment'))).toBe(true)
    expect(r.problems.some((p) => /segment .* overlaps/.test(p))).toBe(false)
  })

  it('lets a clip rest the camera, and warns of a camera span that plays only there', () => {
    const r = lintDoc(
      makeDoc({
        segments: [
          { in: 18, out: 20, camera: 'rest' },
          { in: 0, out: 10 },
          { in: 2, out: 4, camera: 'still' },
        ],
        zoom: [
          { id: 'z1', in: 18.5, out: 19.5, level: 2, cx: 0.5, cy: 0.5 },
          { id: 'z2', in: 2.5, out: 3, level: 2, cx: 0.5, cy: 0.5 },
        ],
      } as unknown as Partial<ProjectDoc>),
    )
    expect(r.problems).toEqual([
      'segments[2].camera must be "rest" (the camera rests through this clip\'s pass); absent = the camera plays here',
    ])
    expect(r.warnings).toContainEqual(
      'zoom z1: it plays only in segments whose camera rests (segments[].camera: "rest"), so it never moves the camera',
    )
    expect(r.warnings.some((w) => w.startsWith('zoom z2'))).toBe(false)
  })

  it('says a replay plays the camera only where it is not at rest, the cold open first', () => {
    const r = lintDoc(
      makeDoc({
        // A cold open at rest, then the trimmed recording replays it.
        segments: [
          { in: 18, out: 20, camera: 'rest' },
          { in: 0, out: 10 },
          { in: 12, out: 20 },
        ],
        zoom: [{ id: 'z1', in: 17, out: 19.5, level: 2, cx: 0.5, cy: 0.5 }],
      } as unknown as Partial<ProjectDoc>),
    )
    expect(r.problems).toEqual([])
    expect(r.notes).toEqual([
      'segments[2] replays 18.00–20.00s of the recording, which segments[0] played with the camera at rest: clicks, freezes and speed spans over those seconds play in every occurrence, zooms, tilts and cam moves only in segments[2]',
    ])
  })

  it('catches the pixel-coords trap (cx/cy must be normalized [0..1])', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [{ id: 'z1', in: 1, out: 3, level: 1.8, cx: 640, cy: 360 }],
      }),
    )
    expect(
      r.problems.some((p) => p.includes('cx=640') && p.includes('NORMALIZED')),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('cy=360'))).toBe(true)
  })

  it('catches overlapping zoom spans and out-of-footage spans', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [
          { id: 'z1', in: 1, out: 5, level: 1.8, cx: 0.5, cy: 0.5 },
          { id: 'z2', in: 4, out: 7, level: 1.8, cx: 0.5, cy: 0.5 },
          { id: 'z3', in: 18, out: 30, level: 1.8, cx: 0.5, cy: 0.5 },
        ],
      }),
    )
    expect(r.problems.some((p) => p.includes('z2 overlaps zoom z1'))).toBe(true)
    expect(
      r.problems.some(
        (p) => p.includes('z3') && p.includes('exceeds the footage'),
      ),
    ).toBe(true)
  })

  it('catches level, rate, and export enum violations', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [{ id: 'z1', in: 1, out: 3, level: 9, cx: 0.5, cy: 0.5 }],
        speed: [{ id: 's1', in: 4, out: 6, rate: 40 }],
        export: { resolution: '8k' as never, fps: 24 as never, format: 'mp4' },
      }),
    )
    expect(r.problems.some((p) => p.includes('level=9'))).toBe(true)
    expect(r.problems.some((p) => p.includes('rate=40'))).toBe(true)
    expect(r.problems.some((p) => p.includes('export.resolution "8k"'))).toBe(
      true,
    )
    expect(r.problems.some((p) => p.includes('fps must be 30 or 60'))).toBe(
      true,
    )
  })

  it('warns (not errors) on footage-upscaling export and sub-minimum spans', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [{ id: 'z1', in: 1, out: 1.1, level: 1.8, cx: 0.5, cy: 0.5 }],
        export: { resolution: '4k', fps: 30, format: 'mp4' },
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('upscales the footage'))).toBe(
      true,
    )
    expect(
      r.warnings.some((w) => w.includes('z1') && w.includes('minimum')),
    ).toBe(true)
  })

  const withBg = (bgm: unknown) =>
    lintDoc(
      makeDoc({
        frame: {
          background: '#111',
          backgroundMedia: bgm,
          padding: 48,
          radius: 12,
          shadow: 0.4,
          border: 0,
          aspectRatio: 'auto',
          browserBar: { kind: 'none' },
        },
      } as unknown as Partial<ProjectDoc>),
    )

  it('lints freezes and reads a segment hold as the legacy spelling', () => {
    const ok = lintDoc(makeDoc({ freeze: [{ id: 'f0', at: 4, seconds: 2 }] }))
    expect(ok.problems).toEqual([])
    const legacy = lintDoc(makeDoc({ segments: [{ in: 0, out: 20, hold: 2 }] }))
    expect(legacy.problems).toEqual([])
    expect(legacy.warnings.join(' ')).toMatch(/hold is a legacy spelling/)
    const bad = lintDoc(
      makeDoc({
        freeze: [
          { id: 'f0', at: 40, seconds: 2 },
          { id: 'f0', at: 1, seconds: 0.1 },
          { at: 2, seconds: 99 } as unknown as {
            id: string
            at: number
            seconds: number
          },
        ],
      }),
    )
    expect(bad.problems.join('\n')).toMatch(/freeze\[0\].*at must be/)
    expect(bad.problems.join('\n')).toMatch(/freeze\[1\].*duplicate id/)
    expect(bad.problems.join('\n')).toMatch(/freeze\[1\].*seconds must be/)
    expect(bad.problems.join('\n')).toMatch(/freeze\[2\]: id must be/)
    expect(bad.problems.join('\n')).toMatch(/freeze\[2\].*seconds must be/)
  })

  it('accepts a valid video background', () => {
    const r = withBg({ kind: 'video', key: '/bg.webm', duration: 10, dim: 0.2 })
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('accepts a valid image background', () => {
    const r = withBg({
      kind: 'image',
      key: 'https://assets.vos.so/x.jpg',
      dim: 0,
    })
    expect(r.problems).toEqual([])
  })

  it('flags a video background with no key, bad kind, and out-of-range dim', () => {
    const r = withBg({ kind: 'gif', key: '', dim: 1.5 })
    expect(r.problems.some((p) => p.includes('kind must be'))).toBe(true)
    expect(r.problems.some((p) => p.includes('key must be'))).toBe(true)
    expect(r.problems.some((p) => p.includes('dim must be 0..1'))).toBe(true)
  })

  it('errors on a non-positive video duration, warns when duration is absent', () => {
    expect(
      withBg({
        kind: 'video',
        key: '/bg.webm',
        duration: 0,
        dim: 0,
      }).problems.some((p) => p.includes('duration must be > 0')),
    ).toBe(true)
    const r = withBg({ kind: 'video', key: '/bg.webm', dim: 0 })
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('no `duration`'))).toBe(true)
  })

  const withCard = (card: unknown) =>
    lintDoc(makeDoc({ card } as unknown as Partial<ProjectDoc>))

  // `card` was removed (decided 2026-08-03) — a doc written against the old
  // schema must be TOLD, not silently rendered without its pose.
  it('accepts valid tilt spans + tiltStyle', () => {
    const r = lintDoc(
      makeDoc({
        tilt: [
          { id: 't-z0', in: 1, out: 4, rx: 6, ry: -9, source: 'auto' },
          { id: 'u0', in: 8, out: 11, rx: -10, ry: 0, source: 'manual' },
        ],
        tiltStyle: 'medium',
      } as Partial<ProjectDoc>),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('reads motionBlur as a shutter in seconds', () => {
    const blur = (motionBlur: unknown) =>
      lintDoc(makeDoc({ motionBlur } as unknown as Partial<ProjectDoc>))
    for (const ok of [1 / 60, 0.016667, 0, 1 / 30]) {
      expect(blur(ok).problems).toEqual([])
      expect(blur(ok).warnings).toEqual([])
    }
    // a switch written as a word, or a negative shutter, is refused
    for (const bad of [true, 'on', -0.01, Number.NaN])
      expect(blur(bad).problems.some((p) => p.includes('motionBlur'))).toBe(
        true,
      )
    // past the longest shutter painted it still renders, at the cap: said
    const long = blur(0.2)
    expect(long.problems).toEqual([])
    expect(long.warnings.some((w) => w.includes('motionBlur'))).toBe(true)
  })

  it("reads frame.shadowSide as the share of the shadow's drop thrown sideways", () => {
    const side = (shadowSide: unknown) =>
      lintDoc(
        makeDoc({
          frame: { ...makeDoc().frame, shadowSide },
        } as unknown as Partial<ProjectDoc>),
      )
    for (const ok of [0, 0.5, 1, -1, -0.25]) {
      expect(side(ok).problems).toEqual([])
      expect(side(ok).warnings).toEqual([])
    }
    // a direction written as a word, or past all of the drop, is refused
    for (const bad of ['right', true, 1.5, -2, Number.NaN])
      expect(side(bad).problems.some((p) => p.includes('shadowSide'))).toBe(
        true,
      )
  })

  it('catches tilt overlap, degree range, bad source, and bad tiltStyle', () => {
    const r = lintDoc(
      makeDoc({
        tilt: [
          { id: 'a', in: 1, out: 5, rx: 90, ry: 0 },
          { id: 'b', in: 4, out: 8, rx: 0, ry: 5, source: 'wand' },
        ],
        tiltStyle: 'loud',
      } as unknown as Partial<ProjectDoc>),
    )
    expect(
      r.problems.some((p) => p.includes('rx=90') && p.includes('DEGREES')),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('overlaps'))).toBe(true)
    expect(
      r.problems.some((p) => p.includes("source must be 'manual' or 'auto'")),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('tiltStyle'))).toBe(true)
  })

  it('warns on dramatic combined lean and sub-minimum tilt spans', () => {
    const r = lintDoc(
      makeDoc({
        tilt: [
          { id: 'a', in: 1, out: 3, rx: 20, ry: -15 },
          { id: 'b', in: 5, out: 5.4, rx: 5, ry: 0 },
        ],
      } as Partial<ProjectDoc>),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('reads dramatic'))).toBe(true)
    expect(r.warnings.some((w) => w.includes('under the 0.8s minimum'))).toBe(
      true,
    )
  })

  it('accepts valid camMotion spans on a take with a cam track', () => {
    const doc = makeDoc({
      camMotion: [
        { id: 'm1', in: 2, out: 5, x: 0.5, y: 0.55, size: 0.45 },
        { id: 'm2', in: 8, out: 12, size: 0.2, ease: 'power2.out' },
      ],
    })
    ;(doc.source as { camKey?: string }).camKey = 'blob:cam'
    const r = lintDoc(doc)
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('accepts transition speeds and flags unknown ones', () => {
    const ok = lintDoc(
      makeDoc({
        zoom: [
          {
            id: 'z1',
            in: 1,
            out: 3,
            level: 1.8,
            cx: 0.5,
            cy: 0.5,
            transition: 'instant',
          },
        ],
        tilt: [{ id: 't1', in: 5, out: 8, rx: 6, ry: -9, transition: 'slow' }],
      } as Partial<ProjectDoc>),
    )
    expect(ok.problems).toEqual([])
    const bad = lintDoc(
      makeDoc({
        zoom: [
          {
            id: 'z1',
            in: 1,
            out: 3,
            level: 1.8,
            cx: 0.5,
            cy: 0.5,
            transition: 'zippy',
          },
        ] as never,
      }),
    )
    expect(
      bad.problems.some(
        (p) => p.includes('transition must be') && p.includes('zippy'),
      ),
    ).toBe(true)
  })

  it('catches camMotion fraction/size/source violations and overlap', () => {
    const doc = makeDoc({
      camMotion: [
        { id: 'm1', in: 2, out: 6, x: 640, y: 0.5, size: 0.45 },
        { id: 'm2', in: 5, out: 9, size: 0.9, source: 'wand' },
      ] as never,
    })
    ;(doc.source as { camKey?: string }).camKey = 'blob:cam'
    const r = lintDoc(doc)
    expect(
      r.problems.some((p) => p.includes('m1') && p.includes('FRACTIONS')),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('m2') && p.includes('size'))).toBe(
      true,
    )
    expect(
      r.problems.some((p) => p.includes("source must be 'manual' or 'auto'")),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('overlaps'))).toBe(true)
  })

  it('warns on camMotion without a cam track, empty poses, and short spans', () => {
    const r = lintDoc(
      makeDoc({
        camMotion: [
          { id: 'm1', in: 2, out: 2.3, x: 0.5 },
          { id: 'm2', in: 4, out: 6 },
        ],
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('no cam track'))).toBe(true)
    expect(
      r.warnings.some((w) => w.includes('m2') && w.includes('rest pose')),
    ).toBe(true)
    expect(
      r.warnings.some((w) => w.includes('m1') && w.includes('0.5s minimum')),
    ).toBe(true)
  })

  it('flags any `card` field as removed, pointing at tilt spans', () => {
    const r = withCard({ tilt: { rx: 8, ry: -12 }, entrance: 'rise' })
    expect(r.problems.some((p) => p.includes('card was removed'))).toBe(true)
    expect(r.problems.some((p) => p.includes('doc.tilt'))).toBe(true)
  })

  it('flags frame.vignette as removed', () => {
    const doc = makeDoc()
    ;(doc.frame as unknown as Record<string, unknown>).vignette = 0.4
    const r = lintDoc(doc)
    expect(
      r.problems.some((p) => p.includes('frame.vignette was removed')),
    ).toBe(true)
  })

  const withOverlays = (overlays: unknown) =>
    lintDoc(makeDoc({ overlays } as unknown as Partial<ProjectDoc>))

  it('accepts a valid text overlay', () => {
    const r = withOverlays([
      {
        id: 't0',
        kind: 'text',
        start: 1,
        duration: 3,
        text: 'Ship it',
        preset: 'title',
        transform: { x: 0.5, y: 0.82, scale: 1, rotation: 0 },
        anim: { enter: 'rise', exit: 'fade' },
      },
    ])
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  const htmlClip = (over: Record<string, unknown> = {}) => ({
    id: 'h0',
    kind: 'html',
    start: 1,
    duration: 3,
    html: '<div class="card">Open Code</div>',
    css: ".card{font-family:'Inter';background:#0b0b0d;box-shadow:0 24px 60px rgba(0,0,0,.45)}",
    box: { width: 452, height: 132 },
    transform: { x: 0.7, y: 0.5, scale: 1, rotation: 0 },
    ...over,
  })

  it('accepts a valid html layer, with nothing to say', () => {
    const r = withOverlays([htmlClip()])
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('refuses an html layer that would silently not paint, in words', () => {
    const r = withOverlays([
      htmlClip({ html: '<div>Tom & Jerry<br></div>', box: { width: 0 } }),
    ])
    expect(r.problems.some((p) => p.includes('&amp;'))).toBe(true)
    expect(r.problems.some((p) => p.includes('<br />'))).toBe(true)
    expect(r.problems.some((p) => p.includes('.box must be'))).toBe(true)
  })

  it("refuses a media clip's fields on an html layer by name", () => {
    const r = withOverlays([htmlClip({ key: 'x.png', shadow: 'soft' })])
    expect(r.problems.some((p) => p.includes('"key"'))).toBe(true)
    expect(r.problems.some((p) => p.includes('"shadow"'))).toBe(true)
  })

  it('warns on the wall clock, an unhosted family and a URL resource', () => {
    const r = withOverlays([
      htmlClip({
        css: ".a{font-family:'Geist';animation:spin 1s linear infinite}",
        html: '<img src="https://x.test/a.png" />',
      }),
    ])
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('wall clock'))).toBe(true)
    expect(r.warnings.some((w) => w.includes('Geist'))).toBe(true)
    expect(r.warnings.some((w) => w.includes('data: URI'))).toBe(true)
  })

  it('reads live and data, and turns the wall-clock warning into the scrub rules', () => {
    const live = withOverlays([
      htmlClip({
        live: true,
        data: { label: 'Rendering', n: 3, on: true },
        html: '<div>{{data.label}} {{t}}</div>',
        css: '.a{animation:fill 4s linear forwards;animation-delay:.5s}',
      }),
    ])
    expect(live.problems).toEqual([])
    expect(live.warnings.some((w) => w.includes('wall clock'))).toBe(false)
    expect(live.warnings.some((w) => w.includes('animation-delay'))).toBe(true)

    const still = withOverlays([htmlClip({ html: '<div>{{t}}</div>' })])
    expect(still.warnings.some((w) => w.includes('live: true'))).toBe(true)

    const bad = withOverlays([
      htmlClip({ live: 'yes', data: { deep: { no: 1 } } } as never),
    ])
    expect(bad.problems.some((p) => p.includes('.live must be'))).toBe(true)
    expect(bad.problems.some((p) => p.includes('.data must be'))).toBe(true)
  })

  it('names the host an image must be on, and says nothing about a hosted one', () => {
    const r = withOverlays([
      htmlClip({
        html: '<img src="https://assets.vos.so/i/a.png" /><img src="https://x.test/b.png" />',
      }),
    ])
    const ext = r.warnings.filter((w) => w.includes('by URL'))
    expect(ext).toHaveLength(1)
    expect(ext[0]).toContain('https://x.test/b.png')
    expect(ext[0]).toContain('assets.vos.so')
  })

  it('holds an html layer to the media anim table and the fraction transform', () => {
    const r = withOverlays([
      htmlClip({
        anim: { enter: 'typewriter' },
        transform: { x: 640, y: 360, scale: 1, rotation: 0 },
      }),
    ])
    expect(r.problems.some((p) => p.includes('cannot be "typewriter"'))).toBe(
      true,
    )
    expect(r.problems.some((p) => p.includes('look like PIXELS'))).toBe(true)
  })

  it('flags bad overlay kind, timing, transform, and transitions', () => {
    const r = withOverlays([
      {
        id: 't0',
        kind: 'sticker',
        start: -1,
        duration: 0,
        text: 'x',
        preset: 'title',
        transform: { x: 'mid', y: 100 },
        enter: 'spin',
      },
    ])
    expect(
      r.problems.some((p) =>
        p.includes('kind must be "text" | "image" | "video"'),
      ),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('start must be'))).toBe(true)
    expect(r.problems.some((p) => p.includes('duration must be'))).toBe(true)
    expect(
      r.problems.some((p) => p.includes('transform.x/y must be numbers')),
    ).toBe(true)
    expect(r.problems.some((p) => p.includes('enter must be'))).toBe(true)
  })

  it('accepts a valid media overlay and flags a bad one', () => {
    const ok = withOverlays([
      {
        id: 'm0',
        kind: 'video',
        start: 0,
        duration: 3,
        key: '/clip.webm',
        width: 0.4,
        radius: 12,
        opacity: 0.9,
        loop: true,
        transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
      },
    ])
    expect(ok.problems).toEqual([])
    const bad = withOverlays([
      {
        id: 'm1',
        kind: 'image',
        start: 0,
        duration: 3,
        key: '',
        width: 2,
        opacity: 5,
        transform: { x: 0.5, y: 0.5 },
      },
    ])
    expect(
      bad.problems.some((p) => p.includes('key must be a non-empty')),
    ).toBe(true)
    expect(
      bad.problems.some((p) => p.includes('width must be a fraction')),
    ).toBe(true)
    expect(bad.problems.some((p) => p.includes('opacity must be 0..1'))).toBe(
      true,
    )
  })

  it('errors on pixel-looking overlay coords (the fraction trap)', () => {
    const r = withOverlays([
      {
        id: 't0',
        kind: 'text',
        start: 0,
        duration: 2,
        text: 'x',
        preset: 'caption',
        transform: { x: 960, y: 885 },
      },
    ])
    expect(r.problems.some((p) => p.includes('look like PIXELS'))).toBe(true)
  })

  it('warns on off-frame overlay coords', () => {
    const r = withOverlays([
      {
        id: 't0',
        kind: 'text',
        start: 0,
        duration: 2,
        text: 'x',
        preset: 'caption',
        transform: { x: 1.6, y: 0.5 },
      },
    ])
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('outside the frame'))).toBe(true)
  })

  it('warns (not errors) on an unknown overlay preset', () => {
    const r = withOverlays([
      {
        id: 't0',
        kind: 'text',
        start: 0,
        duration: 2,
        text: 'x',
        preset: 'display',
        transform: { x: 0.5, y: 0.5 },
      },
    ])
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('not a known preset'))).toBe(true)
  })

  it('reverse-ordered but non-overlapping spans are fine (sorted before checks)', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [
          { id: 'z2', in: 5, out: 8, level: 1.8, cx: 0.5, cy: 0.5 },
          { id: 'z1', in: 1, out: 3, level: 1.8, cx: 0.5, cy: 0.5 },
        ],
      }),
    )
    expect(r.problems).toEqual([])
  })

  // The frame is the fixture's own, plus whatever the border case is about.
  // Cast for the same reason makeDoc does: these are partial docs on purpose.
  const borderDoc = (over: Record<string, unknown>) =>
    makeDoc({
      frame: {
        background: '#111',
        padding: 48,
        radius: 12,
        shadow: 0.4,
        border: 0.6,
        aspectRatio: 'auto',
        browserBar: { kind: 'none' },
        ...over,
      },
    } as unknown as Partial<ProjectDoc>)

  it('accepts a border with its own width and colour', () => {
    const r = lintDoc(borderDoc({ borderWidth: 8, borderColor: '#00aaff' }))
    expect(r.problems).toEqual([])
  })

  it('refuses a border width ON_FRAME would silently replace with the hairline', () => {
    const problems = (over: Record<string, unknown>) =>
      lintDoc(borderDoc(over)).problems.join(' ')
    expect(problems({ borderWidth: 0 })).toContain('frame.borderWidth')
    expect(problems({ borderWidth: 40 })).toContain('frame.borderWidth')
    expect(problems({ borderColor: '' })).toContain('frame.borderColor')
  })

  it('says so when a width or colour is set but the border is off', () => {
    const r = lintDoc(borderDoc({ border: 0, borderWidth: 8 }))
    expect(r.problems.join(' ')).toContain('frame.border is 0')
  })

  it('warns when the border is wider than the padding (the frame crops it)', () => {
    // The border grows outward into the padding ring; past the frame edge it
    // crops flat. Still renders, so a warning, never a problem.
    const r = lintDoc(borderDoc({ borderWidth: 12, padding: 8 }))
    expect(r.problems).toEqual([])
    expect(r.warnings.join(' ')).toContain('wider than frame.padding')
  })

  it('a border narrower than the padding warns nothing', () => {
    const r = lintDoc(borderDoc({ borderWidth: 8 })) // fixture padding 48
    expect(r.problems).toEqual([])
    expect(r.warnings.filter((w) => w.includes('frame.padding'))).toEqual([])
  })
})

describe('lintDoc: transitions at a boundary', () => {
  it('accepts the footage kinds and a slide’s side, refuses the rest', () => {
    const ok = lintDoc(
      makeDoc({
        segments: [
          { in: 0, out: 5, anim: { exit: { kind: 'slide', side: 'up' } } },
          { in: 5, out: 10, anim: { enter: 'fade' } },
        ],
      }),
    )
    expect(ok.problems).toEqual([])
    const bad = lintDoc(
      makeDoc({
        segments: [
          { in: 0, out: 5, anim: { exit: 'recede' } },
          { in: 5, out: 10, anim: { enter: { kind: 'fade', side: 'left' } } },
        ],
      }),
    )
    expect(bad.problems.join(' ')).toMatch(
      /segments\[0\].anim.exit cannot be "recede"/,
    )
    expect(bad.problems.join(' ')).toMatch(
      /segments\[1\].anim.enter.side is for a slide/,
    )
  })

  it('refuses a transition longer than half the shorter clip, and warns on the outer edges', () => {
    const r = lintDoc(
      makeDoc({
        segments: [
          {
            in: 0,
            out: 5,
            anim: { enter: 'slide', exit: { kind: 'slide', seconds: 1.5 } },
          },
          { in: 5, out: 7, anim: { enter: 'scale', exit: 'fade' } },
        ],
      }),
    )
    expect(r.problems.join(' ')).toMatch(
      /segments\[0\].anim.exit: 1.5s is longer than half the shorter clip/,
    )
    expect(r.warnings.join(' ')).toMatch(/segments\[0\].anim.enter is ignored/)
    expect(r.warnings.join(' ')).toMatch(/segments\[1\].anim.exit is ignored/)
  })
})

describe('framing warnings', () => {
  const rect = { x: 380, y: 180, w: 120, h: 40 } // centre (0.34, 0.31)
  const click = {
    t: 2100,
    x: 400,
    y: 200,
    type: 'down' as const,
    button: 0 as const,
    rect,
  }
  const withClick = (over: Partial<ProjectDoc>) =>
    makeDoc({
      ...over,
      source: { ...makeDoc().source, cursor: [click] } as ProjectDoc['source'],
    })

  it('a zoom that contains what was clicked under it warns nothing', () => {
    const r = lintDoc(
      withClick({
        zoom: [{ id: 'z1', in: 1.5, out: 3, level: 2.2, cx: 0.34, cy: 0.31 }],
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.filter((w) => w.includes('points beside'))).toEqual([])
  })

  it('a zoom pointing elsewhere warns, naming the click time and the target', () => {
    const r = lintDoc(
      withClick({
        zoom: [{ id: 'z1', in: 1.5, out: 3, level: 2.2, cx: 0.85, cy: 0.85 }],
      }),
    )
    expect(r.problems).toEqual([])
    const w = r.warnings.find((x) => x.includes('points beside'))
    expect(w).toContain('zoom z1')
    expect(w).toContain('2.1s')
    expect(w).toContain('0.34, 0.28')
  })

  it('a card whose BOX covers the clicked element under the camera warns, whatever its kind', () => {
    // The anchor point sits beside the target, but a 420-wide card centred
    // there covers it; the old point test warned nothing.
    const r = lintDoc(
      withClick({
        overlays: [
          {
            id: 'h0',
            kind: 'html',
            start: 1,
            duration: 3,
            html: '<div>Export</div>',
            css: 'div{color:#fff}',
            box: { width: 420, height: 120 },
            transform: { x: 0.44, y: 0.31, scale: 1, rotation: 0 },
          },
        ],
      }),
    )
    const w = r.warnings.find((x) =>
      x.includes('sits over the thing being clicked'),
    )
    expect(w).toBeDefined()
    expect(w).toContain('pin it to that step')
  })

  it('a caption over the thing being clicked warns; one beside it does not', () => {
    const over = lintDoc(
      withClick({
        overlays: [
          {
            id: 't0',
            kind: 'text',
            start: 1,
            duration: 3,
            text: 'Export',
            preset: 'caption',
            transform: { x: 0.34, y: 0.31, scale: 1, rotation: 0 },
          },
        ],
      }),
    )
    expect(
      over.warnings.some((w) =>
        w.includes('sits over the thing being clicked'),
      ),
    ).toBe(true)
    const beside = lintDoc(
      withClick({
        overlays: [
          {
            id: 't0',
            kind: 'text',
            start: 1,
            duration: 3,
            text: 'Export',
            preset: 'caption',
            transform: { x: 0.5, y: 0.82, scale: 1, rotation: 0 },
          },
        ],
      }),
    )
    expect(beside.warnings.some((w) => w.includes('sits over'))).toBe(false)
  })

  it('a take with no cursor rects (browser recorder) warns nothing', () => {
    const r = lintDoc(
      makeDoc({
        zoom: [{ id: 'z1', in: 1.5, out: 3, level: 2.2, cx: 0.85, cy: 0.85 }],
      }),
    )
    expect(r.warnings.filter((w) => w.includes('points beside'))).toEqual([])
  })
})

describe('cover fit', () => {
  const withFrame = (extra: Record<string, unknown>) =>
    lintDoc(
      makeDoc({
        frame: {
          background: '#111',
          padding: 48,
          radius: 12,
          shadow: 0.4,
          border: 0,
          aspectRatio: 'auto',
          browserBar: { kind: 'none' },
          ...extra,
        },
      } as unknown as Partial<ProjectDoc>),
    )

  it('accepts cover with a normalized focus', () => {
    const r = withFrame({ fit: 'cover', focus: { cx: 0.7, cy: 0.3 } })
    expect(r.problems).toEqual([])
  })

  it('refuses an unknown fit and pixel-looking focus values in words', () => {
    const bad = withFrame({ fit: 'fill' })
    expect(bad.problems.some((p) => p.includes('frame.fit must be'))).toBe(true)
    const px = withFrame({ fit: 'cover', focus: { cx: 640, cy: 0.5 } })
    expect(
      px.problems.some((p) =>
        p.includes('frame.focus.cx must be a normalized video fraction'),
      ),
    ).toBe(true)
  })

  it('warns when focus rides a contain frame', () => {
    const r = withFrame({ focus: { cx: 0.5, cy: 0.5 } })
    expect(r.problems).toEqual([])
    expect(r.warnings.some((w) => w.includes('only acts under'))).toBe(true)
  })
})

describe('step anchors', () => {
  const span = (anchor: unknown) =>
    lintDoc(
      makeDoc({
        zoom: [
          {
            id: 'u1',
            in: 1,
            out: 3,
            level: 2,
            cx: 0.5,
            cy: 0.5,
            source: 'manual',
            anchor,
          } as never,
        ],
      }),
    )

  it('accepts a well-formed anchor by id or index', () => {
    expect(span({ step: 'cta' }).problems).toEqual([])
    expect(span({ step: 2, at: 'end', offset: -0.3 }).problems).toEqual([])
  })

  it('refuses a malformed anchor in words', () => {
    expect(
      span({ step: 1.5 }).problems.some((p) => p.includes('anchor.step')),
    ).toBe(true)
    expect(
      span({ step: 'cta', at: 'middle' }).problems.some((p) =>
        p.includes('anchor.at'),
      ),
    ).toBe(true)
    expect(span('cta').problems.some((p) => p.includes('anchor must be'))).toBe(
      true,
    )
  })
})

describe('lintDoc: many media', () => {
  it('measures a span against its own media, and names a stranger', () => {
    const base = makeDoc({
      media: [
        {
          id: 'm1',
          videoKey: 'media/second.webm',
          cursor: [],
          meta: { ...makeDoc().source.meta, durationMs: 6000 },
        },
      ],
      segments: [
        { in: 0, out: 20 },
        { in: 1, out: 5, media: 'm1' },
      ],
    })
    expect(lintDoc(base).problems).toEqual([])
    const late = lintDoc(
      makeDoc({
        ...base,
        zoom: [
          {
            id: 'u1',
            in: 7,
            out: 8,
            level: 1.5,
            cx: 0.5,
            cy: 0.5,
            media: 'm1',
          },
        ],
      }),
    )
    expect(late.problems.join('\n')).toMatch(
      /zoom u1.*outside the footage \(0\.\.6\.00s\)/,
    )
    const stranger = lintDoc(
      makeDoc({
        ...base,
        speed: [{ id: 's1', in: 1, out: 2, rate: 2, media: 'zz' }],
      }),
    )
    expect(stranger.problems.join('\n')).toMatch(
      /speed s1.*media "zz" is not one of media\[\]\.id/,
    )
    const dup = lintDoc(
      makeDoc({ ...base, media: [base.media![0], base.media![0]] }),
    )
    expect(dup.problems.join('\n')).toMatch(/media\[1\] \(m1\): duplicate id/)
  })
})

describe('lintDoc: a media’s own card', () => {
  it('takes the card fields and names a frame-wide one', () => {
    const base = makeDoc({
      media: [
        {
          id: 'm1',
          videoKey: 'media/second.webm',
          cursor: [],
          meta: { ...makeDoc().source.meta, durationMs: 6000 },
          frame: {
            inset: { left: 0.4 },
            radius: 4,
            browserBar: { kind: 'none' },
          },
        },
      ],
      segments: [
        { in: 0, out: 20 },
        { in: 1, out: 5, media: 'm1' },
      ],
    })
    expect(lintDoc(base).problems).toEqual([])
    const wide = lintDoc(
      makeDoc({
        ...base,
        media: [{ ...base.media![0], frame: { padding: 40 } as never }],
      }),
    )
    expect(wide.problems.join('\n')).toMatch(
      /media\[0\] \(m1\)\.frame\.padding: not a card field/,
    )
  })
})

describe('lintDoc: the still', () => {
  it('takes an output moment inside the take and names one past it', () => {
    expect(lintDoc(makeDoc({ still: 3.5 })).problems).toEqual([])
    expect(lintDoc(makeDoc({ still: -1 })).problems.join('\n')).toMatch(
      /still must be a number ≥ 0/,
    )
    expect(lintDoc(makeDoc({ still: 9999 })).problems.join('\n')).toMatch(
      /still=9999 is past the output/,
    )
  })
})

describe('lintDoc: cursor-off ranges', () => {
  const withOff = (off: unknown) =>
    lintDoc(
      makeDoc({
        cursor: { smoothing: 0.5, size: 1, off },
      } as unknown as Partial<ProjectDoc>),
    )

  it('takes ranges in output seconds, open-ended and overlapping ones too', () => {
    const r = withOff([
      { in: 0, out: 2 },
      { in: 1.5, out: 4 },
      { in: 18, from: 'endcard' },
    ])
    expect(r.problems).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('names a malformed list or range', () => {
    expect(withOff({ in: 1 }).problems).toEqual([
      'cursor.off must be an array of { in, out?, from? } ranges (OUTPUT seconds)',
    ])
    expect(
      withOff([
        3,
        { in: -1 },
        { in: 'x' },
        { in: 4, out: 4 },
        { in: 4, out: 'end' },
        { in: 1, from: '' },
        { in: 1, until: 2 },
      ]).problems,
    ).toEqual([
      'cursor.off[0] must be an object { in, out?, from? } (OUTPUT seconds)',
      'cursor.off[1].in=-1 must be a number ≥ 0 (OUTPUT seconds)',
      'cursor.off[2].in=x must be a number ≥ 0 (OUTPUT seconds)',
      'cursor.off[3].out=4 must be a number past in (4s); leave it out to hide the cursor to the end of the film',
      'cursor.off[4].out=end must be a number past in (4s); leave it out to hide the cursor to the end of the film',
      'cursor.off[5].from must be the id of the template that placed it',
      'cursor.off[6].until: not a range field (in, out, from)',
    ])
  })

  it('warns on a range that starts past the film', () => {
    expect(withOff([{ in: 25 }]).warnings).toEqual([
      "cursor.off[0] starts at 25s, past the film's end (20.00s): it hides nothing",
    ])
  })
})

describe('lintDoc: a layer that shows a document media, as a card', () => {
  it('takes a known reference and a card, names a stranger and a foreign field', () => {
    const base = makeDoc({
      media: [
        {
          id: 'm1',
          videoKey: 'media/second.webm',
          cursor: [],
          meta: { ...makeDoc().source.meta, durationMs: 6000 },
        },
      ],
      overlays: [
        {
          id: 'l1',
          kind: 'video',
          key: 'media:m1',
          start: 1,
          duration: 3,
          transform: { x: 0.7, y: 0.5, scale: 1, rotation: 0 },
          frame: { browserBar: { kind: 'mac-light' }, lean: { rx: 2, ry: 8 } },
        },
      ],
    })
    expect(lintDoc(base).problems).toEqual([])
    const stranger = lintDoc(
      makeDoc({
        ...base,
        overlays: [{ ...base.overlays![0], key: 'media:zz' } as never],
      }),
    )
    expect(stranger.problems.join('\n')).toMatch(
      /names media "zz", which is not one of media\[\]\.id/,
    )
    const wide = lintDoc(
      makeDoc({
        ...base,
        overlays: [{ ...base.overlays![0], frame: { padding: 4 } } as never],
      }),
    )
    expect(wide.problems.join('\n')).toMatch(
      /frame\.padding: not a layer card field/,
    )
  })
})

describe('pinned layers', () => {
  const COPY = { x: 1100, y: 80, w: 96, h: 36 }
  const steps = [
    { step: 0, do: 'wait', tStart: 0, tEnd: 1.5 },
    {
      step: 1,
      id: 'copy',
      do: 'click',
      selector: 'button',
      tStart: 1.6,
      tEnd: 2.4,
      rect: COPY,
    },
    { step: 2, do: 'scroll', tStart: 6, tEnd: 6.5 },
    {
      step: 3,
      id: 'gone',
      do: 'click',
      selector: 'x',
      tStart: 7,
      tEnd: 7.4,
      skipped: true,
    },
  ]
  const withSteps = (over: Partial<ProjectDoc>) => {
    const base = makeDoc()
    return makeDoc({
      ...over,
      source: {
        ...base.source,
        cursor: [
          { t: 2000, x: 1148, y: 98, type: 'down', button: 0, rect: COPY },
          { t: 2100, x: 1148, y: 98, type: 'up', button: 0, rect: COPY },
        ],
        meta: { ...base.source.meta, steps },
      } as ProjectDoc['source'],
    })
  }
  const card = (
    pin: Record<string, unknown>,
    over: Record<string, unknown> = {},
  ) => ({
    id: 'h0',
    kind: 'html' as const,
    start: 1.5,
    duration: 3,
    html: '<div>Copy</div>',
    css: 'div{color:#fff}',
    box: { width: 420, height: 120 },
    transform: { x: 0.5, y: 0.82, scale: 1, rotation: 0 },
    pin,
    ...over,
  })

  it('a well-formed pin to a step with a rect lints clean', () => {
    const r = lintDoc(
      withSteps({
        overlays: [card({ step: 'copy', mark: 'ring', leader: true })],
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.filter((w) => w.includes('overlays[0]'))).toEqual([])
  })

  it('a layer over its referent lints clean, and says what it does not read', () => {
    const clean = lintDoc(
      withSteps({
        overlays: [card({ step: 'copy', side: 'over', mark: 'ring' })],
      }),
    )
    expect(clean.problems).toEqual([])
    expect(clean.warnings.filter((w) => w.includes('overlays[0]'))).toEqual([])
    const unread = lintDoc(
      withSteps({
        overlays: [card({ step: 'copy', side: 'over', leader: true, gap: 8 })],
      }),
    )
    expect(unread.problems).toEqual([])
    const said = unread.warnings.find((w) => w.includes('pin.side is "over"'))
    expect(said).toContain('leader and gap are not read')
    // It is the pinned kind of over: never the caption sitting on a click.
    expect(
      unread.warnings.some((w) =>
        w.includes('sits over the thing being clicked'),
      ),
    ).toBe(false)
    const one = lintDoc(
      withSteps({ overlays: [card({ step: 'copy', side: 'over', gap: 8 })] }),
    )
    expect(
      one.warnings.find((w) => w.includes('pin.side is "over"')),
    ).toContain('gap is not read')
  })

  it('a pin must name exactly one referent, in the right shapes', () => {
    const none = lintDoc(withSteps({ overlays: [card({ side: 'left' })] }))
    expect(none.problems.some((m) => m.includes('exactly one of step'))).toBe(
      true,
    )
    const two = lintDoc(
      withSteps({ overlays: [card({ step: 'copy', press: 2 })] }),
    )
    expect(two.problems.some((m) => m.includes('exactly one of step'))).toBe(
      true,
    )
    const px = lintDoc(
      withSteps({
        overlays: [card({ rect: { x: 1100, y: 80, w: 96, h: 36 } })],
      }),
    )
    expect(px.problems.some((m) => m.includes('looks like PIXELS'))).toBe(true)
    const bad = lintDoc(
      withSteps({
        overlays: [
          card({
            step: 'copy',
            side: 'up',
            mark: 'glow',
            gap: -1,
            leader: 'yes',
          }),
        ],
      }),
    )
    expect(bad.problems.some((m) => m.includes('pin.side'))).toBe(true)
    expect(bad.problems.some((m) => m.includes('pin.mark'))).toBe(true)
    expect(bad.problems.some((m) => m.includes('pin.gap'))).toBe(true)
    expect(bad.problems.some((m) => m.includes('pin.leader'))).toBe(true)
  })

  it('an unknown step is a problem that lists the steps with an element; a skipped one says so', () => {
    const r = lintDoc(withSteps({ overlays: [card({ step: 'nope' })] }))
    const m = r.problems.find((x) => x.includes('is not a step of this take'))
    expect(m).toBeDefined()
    expect(m).toContain('copy')
    const skipped = lintDoc(withSteps({ overlays: [card({ step: 'gone' })] }))
    expect(
      skipped.problems.some((x) => x.includes('was skipped at record time')),
    ).toBe(true)
    const wait = lintDoc(withSteps({ overlays: [card({ step: 0 })] }))
    expect(
      wait.problems.some((x) => x.includes('has no element rect and no press')),
    ).toBe(true)
  })

  it('a scroll inside the pinned layer window warns that the referent may have moved', () => {
    const r = lintDoc(
      withSteps({
        overlays: [card({ step: 'copy' }, { start: 1.5, duration: 6 })],
      }),
    )
    expect(r.problems).toEqual([])
    const w = r.warnings.find((x) => x.includes('referent may have moved'))
    expect(w).toBeDefined()
    expect(w).toContain('a scroll at 6.0s')
  })

  it('a pin on a program is a problem', () => {
    const r = lintDoc({
      source: 'program',
      program: { config: { version: 2, duration: 4 } },
      overlays: [card({ step: 'copy' })],
    } as never)
    expect(
      r.problems.some((x) => x.includes('a program has no referents')),
    ).toBe(true)
  })

  it('a pinned layer that the frame has no room for reports the side and the distance', () => {
    const r = lintDoc(
      withSteps({
        overlays: [
          card(
            { step: 'copy', side: 'right' },
            { box: { width: 900, height: 120 } },
          ),
        ],
      }),
    )
    expect(r.problems).toEqual([])
    const w = r.warnings.find((x) => x.includes('no room there'))
    expect(w).toBeDefined()
    expect(w).toContain('pinned right')
  })
})

describe('a card that waits (frame.anim.enter.at)', () => {
  const withEnter = (enter: unknown, exit?: unknown) =>
    makeDoc({
      frame: {
        ...makeDoc().frame,
        anim: { enter, ...(exit !== undefined ? { exit } : {}) },
      } as ProjectDoc['frame'],
    })
  const about = (r: ReturnType<typeof lintDoc>) =>
    r.problems.filter((p) => p.includes('.at'))

  it("takes OUTPUT seconds on the card's enter", () => {
    expect(about(lintDoc(withEnter({ kind: 'tilt-in', at: 2.5 })))).toEqual([])
  })

  it('refuses a time outside 0..30, in words', () => {
    const [p] = about(lintDoc(withEnter({ kind: 'rise', at: 45 })))
    expect(p).toContain('frame.anim.enter.at must be OUTPUT seconds in 0..30')
  })

  it('refuses it on an exit, and on a card with no entrance to delay', () => {
    expect(
      about(lintDoc(withEnter('rise', { kind: 'fade', at: 1 })))[0],
    ).toContain("is the card's own")
    expect(about(lintDoc(withEnter({ kind: 'none', at: 1 })))[0]).toContain(
      'has nothing to delay',
    )
  })

  it("refuses it on a clip's step: a clip starts at its own start", () => {
    const r = lintDoc(
      makeDoc({
        overlays: [
          {
            id: 't0',
            kind: 'text',
            start: 1,
            duration: 3,
            text: 'Hello',
            transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
            anim: { enter: { kind: 'fade', at: 2 } },
          },
        ] as unknown as ProjectDoc['overlays'],
      }),
    )
    expect(about(r)[0]).toContain("is the card's own")
  })
})

describe('a layer is ABOUT a step only by its words or its place', () => {
  const stepDoc = (overlays: ProjectDoc['overlays']) =>
    makeDoc({
      source: {
        ...makeDoc().source,
        // A recorded take: the framing lints read the presses' rects.
        cursor: [
          {
            t: 2100,
            x: 440,
            y: 200,
            type: 'down' as const,
            button: 0 as const,
            rect: { x: 380, y: 180, w: 120, h: 40 },
          },
        ],
        meta: {
          ...makeDoc().source.meta,
          steps: [
            {
              id: 'ohlc',
              do: 'click',
              selector:
                "[data-testid='Candlestick style editor'] label:has-text('OHLC Bars')",
              tStart: 2,
              tEnd: 3,
              rect: { x: 380, y: 180, w: 120, h: 40 },
            },
          ],
        },
      } as ProjectDoc['source'],
      overlays,
    })
  const html = (id: string, words: string, x: number, y: number) => ({
    id,
    kind: 'html' as const,
    start: 1,
    duration: 3,
    html: `<div>${words}</div>`,
    css: 'div{color:#fff}',
    box: { width: 200, height: 60 },
    transform: { x, y, scale: 1, rotation: 0 },
  })
  const pinAdvice = (r: ReturnType<typeof lintDoc>) =>
    r.warnings.filter((w) => w.includes('is not pinned'))

  it('a caption that only shares the step window warns nothing', () => {
    const r = lintDoc(stepDoc([html('c0', 'Every option, live', 0.5, 0.92)]))
    expect(pinAdvice(r)).toEqual([])
  })

  it('a layer whose words name the element names the pin, and says why', () => {
    const r = lintDoc(
      stepDoc([html('c0', 'Switch to OHLC bars in one click', 0.5, 0.92)]),
    )
    const [w] = pinAdvice(r)
    expect(w).toContain('its words name ohlc')
    expect(w).toContain('"ohlc bars"')
    expect(w).toContain('pin: { step: "ohlc" }')
  })

  it('a layer beside the element names the pin', () => {
    const r = lintDoc(stepDoc([html('c0', 'Faster', 0.46, 0.3)]))
    const [w] = pinAdvice(r)
    expect(w).toContain("sits beside ohlc's element")
  })

  it('a layer on a SURFACE the step touched (a chart, a canvas) is not beside it', () => {
    const surface = stepDoc([html('c0', 'Faster', 0.46, 0.3)])
    const steps = surface.source.meta.steps ?? []
    steps[0] = { ...steps[0], rect: { x: 100, y: 80, w: 1000, h: 500 } }
    expect(pinAdvice(lintDoc(surface))).toEqual([])
  })

  it('a test id is never read as words a person sees', () => {
    const r = lintDoc(stepDoc([html('c0', 'Candlestick style', 0.5, 0.92)]))
    expect(pinAdvice(r)).toEqual([])
  })
})

describe('a strong lean is said once', () => {
  it('four dramatic spans make one warning that lists them', () => {
    const r = lintDoc(
      makeDoc({
        tilt: [
          { id: 'u1', in: 0.5, out: 3, rx: 9, ry: 20 },
          { id: 'u2', in: 3.2, out: 6, rx: 7, ry: -24 },
          { id: 'u3', in: 6.2, out: 9, rx: 10, ry: -18 },
          { id: 'u4', in: 9.2, out: 12, rx: 13, ry: 15 },
        ],
      }),
    )
    const lines = r.warnings.filter((w) => w.includes('dramatic'))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('4 spans lean past 25°')
    expect(lines[0]).toContain('tilt u3 28°')
  })
})

describe('styled text (overlays[].text as runs)', () => {
  const textDoc = (text: unknown, over: Record<string, unknown> = {}) =>
    makeDoc({
      overlays: [
        {
          id: 't0',
          kind: 'text',
          start: 1,
          duration: 3,
          text,
          transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
          ...over,
        },
      ] as unknown as ProjectDoc['overlays'],
    })
  const about = (r: ReturnType<typeof lintDoc>, word: string) =>
    [...r.problems, ...r.warnings].filter((x) => x.includes(word))

  it('takes a string, and a list of runs in every style', () => {
    expect(about(lintDoc(textDoc('Plain words')), 'text')).toEqual([])
    const r = lintDoc(
      textDoc([
        { text: 'Ship ' },
        { text: 'faster', weight: 700, underline: true, color: '#ff0000' },
        { text: ' now', italic: true, strike: true, highlight: '#222222' },
      ]),
    )
    expect(about(r, 'text')).toEqual([])
  })

  it('refuses a field a run does not have, and says what to write', () => {
    const r = lintDoc(textDoc([{ text: 'a', bold: true }]))
    expect(r.problems.join('\n')).toContain(
      'overlays[0].text[0].bold is not a run field',
    )
    expect(r.problems.join('\n')).toContain('write weight: 700')
  })

  it('refuses a malformed run in words', () => {
    const bad = (run: unknown) => lintDoc(textDoc([run])).problems.join('\n')
    expect(bad('a')).toContain('text[0] must be a run')
    expect(bad({ weight: 700 })).toContain('text[0].text must be a string')
    expect(bad({ text: 'a', weight: 2000 })).toContain(
      'text[0].weight must be 100..900',
    )
    expect(bad({ text: 'a', underline: 'yes' })).toContain(
      'text[0].underline must be true or false',
    )
    expect(bad({ text: 'a', color: 3 })).toContain(
      'text[0].color must be a CSS colour',
    )
    // A layer has no data: a binding there is a program element's spelling.
    expect(bad({ text: 'a', highlight: { $data: 'accent' } })).toContain(
      'text[0].highlight must be a CSS colour: a layer has no data to read',
    )
    expect(lintDoc(textDoc(42)).problems.join('\n')).toContain(
      'text must be a string, or a list of runs',
    )
  })

  it('warns on an empty run, and on a weight the family cannot offer', () => {
    expect(
      lintDoc(textDoc([{ text: 'a' }, { text: '' }])).warnings.join('\n'),
    ).toContain('text[1] has no text')
    const r = lintDoc(
      textDoc([{ text: 'a ' }, { text: 'b', weight: 700 }], {
        family: 'Bebas Neue',
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings.join('\n')).toContain('paints no differently')
    // A family that hosts the weight says nothing.
    expect(
      about(
        lintDoc(textDoc([{ text: 'a ' }, { text: 'b', weight: 700 }])),
        'paints no differently',
      ),
    ).toEqual([])
  })

  it('reads the words of runs when it says how long a caption takes to read', () => {
    // Two words across two runs, on screen for one second.
    const r = lintDoc(
      textDoc([{ text: 'Ship ' }, { text: 'it', weight: 700 }], {
        preset: 'caption',
        duration: 1,
      }),
    )
    expect(r.problems).toEqual([])
    expect(r.warnings).toContainEqual(
      expect.stringContaining(
        'overlays[0] (t0): “Ship it” is on screen 1.00s and its 2 words need 2.00s to be read',
      ),
    )
  })

  it('says emphasis is retired and prints the runs to write, never refuses', () => {
    const r = lintDoc(textDoc('Read *every candle*', { emphasis: {} }))
    expect(r.problems).toEqual([])
    const line = about(r, 'emphasis is retired')[0]
    expect(line).toContain(
      '"text": [{"text":"Read "},{"text":"every","weight":700},{"text":" "},{"text":"candle","weight":700}]',
    )
  })

  it('says asterisks show as typed, and prints the runs that would set them bold', () => {
    const r = lintDoc(textDoc('Read *every* candle'))
    expect(r.problems).toEqual([])
    const line = about(r, 'between asterisks')[0]
    expect(line).toContain(
      '"text": [{"text":"Read "},{"text":"every","weight":700},{"text":" candle"}]',
    )
    expect(about(lintDoc(textDoc('2 * 3 = 6')), 'asterisks')).toEqual([])
  })
})

describe('a zoom placed on screen (zoom[].screen)', () => {
  const placedDoc = (
    screen: unknown,
    over: Record<string, unknown> = {},
    camera: 'stage' | 'card' = 'stage',
  ) =>
    makeDoc({
      frame: { ...makeDoc().frame, camera } as ProjectDoc['frame'],
      zoom: [
        {
          id: 'z1',
          in: 1.5,
          out: 3,
          level: 2,
          cx: 0.5,
          cy: 0.5,
          screen,
          ...over,
        },
      ] as unknown as ProjectDoc['zoom'],
    })
  const about = (r: ReturnType<typeof lintDoc>) =>
    [...r.problems, ...r.warnings].filter((x) => x.includes('screen'))

  it('takes frame fractions under the stage camera, and says nothing', () => {
    expect(about(lintDoc(placedDoc({ x: 0.3, y: 0.5 })))).toEqual([])
  })

  it('refuses pixels, or a missing axis, in words', () => {
    const [p] = lintDoc(placedDoc({ x: 640, y: 360 })).problems.filter((x) =>
      x.includes('screen'),
    )
    expect(p).toContain('FRACTIONS of the frame')
    expect(
      lintDoc(placedDoc({ x: 0.3 })).problems.some((x) =>
        x.includes('screen must be'),
      ),
    ).toBe(true)
  })

  it('warns where it cannot act: a follow span, the magnifier camera', () => {
    expect(
      about(lintDoc(placedDoc({ x: 0.3, y: 0.5 }, { focusMode: 'auto' })))[0],
    ).toContain('follows the cursor')
    expect(
      about(lintDoc(placedDoc({ x: 0.3, y: 0.5 }, {}, 'card')))[0],
    ).toContain('stage camera only')
  })
})

describe("the browser bar's host", () => {
  const withBar = (browserBar: Record<string, unknown>, pageUrl?: string) => {
    const base = makeDoc()
    return lintDoc({
      ...base,
      source: {
        ...base.source,
        meta: { ...base.source.meta, ...(pageUrl ? { pageUrl } : {}) },
      },
      frame: { ...base.frame, browserBar },
    } as unknown as ProjectDoc)
  }
  const said = (r: { warnings: string[] }) =>
    r.warnings.filter((w) => w.startsWith('frame.browserBar.host'))

  it('says nothing while the address is the one the take opened with', () => {
    const r = withBar(
      { kind: 'mac-light', url: 'localhost/home', host: 'app.acme.com' },
      'http://localhost:3000/home',
    )
    expect(said(r)).toEqual([])
    expect(r.problems.filter((p) => p.includes('browserBar'))).toEqual([])
  })

  it('says a host beside a typed address does nothing, and how to follow again', () => {
    const r = withBar(
      { kind: 'mac-light', url: 'acme.com', host: 'app.acme.com' },
      'http://localhost:3000/home',
    )
    expect(said(r)).toEqual([
      'frame.browserBar.host does nothing while frame.browserBar.url is typed over ("acme.com"): the pill says that for the whole take. Set url back to "localhost/home" and the pill follows the page under the host',
    ])
  })

  it('says a host on a recording that names no page does nothing', () => {
    const r = withBar({ kind: 'mac-light', url: '', host: 'app.acme.com' })
    expect(said(r)).toHaveLength(1)
    expect(said(r)[0]).toContain('the recording names no page')
  })

  it('refuses a host that is not a string', () => {
    const r = withBar(
      { kind: 'mac-light', url: 'localhost/home', host: 3000 },
      'http://localhost:3000/home',
    )
    expect(r.problems).toContain(
      'frame.browserBar.host must be a string, the host the address pill names (got 3000)',
    )
  })
})

describe("a sound's stated kind (audio[].kind)", () => {
  const clip = (kind?: unknown) => ({
    id: 'vo',
    key: 'voice-over.m4a',
    name: 'Voice-over',
    start: 0,
    in: 0,
    out: 20,
    duration: 20,
    gain: 1,
    fadeIn: 0,
    fadeOut: 0,
    ...(kind === undefined ? {} : { kind }),
  })
  const problemsOf = (kind?: unknown) =>
    lintDoc(makeDoc({ audio: [clip(kind)] } as Partial<ProjectDoc>)).problems

  it('takes music, effect and voice, and a clip that states none', () => {
    for (const kind of ['music', 'effect', 'voice', undefined])
      expect(problemsOf(kind).filter((p) => p.includes('kind'))).toEqual([])
  })

  it('names the kinds when a clip states another', () => {
    expect(problemsOf('ambience')).toContain(
      'audio vo: kind must be one of "music", "effect", "voice" (got "ambience"), or absent to let the clip\'s file say what it is',
    )
  })
})

describe("the length of a sound's file (audio[].duration)", () => {
  const clip = (over: Record<string, unknown> = {}) => ({
    id: 'score',
    key: 'score.mp3',
    name: 'Score',
    start: 0,
    in: 145.984,
    out: 164.409,
    duration: 194.646,
    gain: 0.76,
    fadeIn: 0,
    fadeOut: 0,
    ...over,
  })
  const problemsOf = (c: Record<string, unknown>) =>
    lintDoc(
      makeDoc({ audio: [c] } as unknown as Partial<ProjectDoc>),
    ).problems.filter((p) => p.startsWith('audio score'))

  it('takes an excerpt of a longer file, and a clip of the whole file', () => {
    expect(problemsOf(clip())).toEqual([])
    expect(problemsOf(clip({ in: 0, out: 20, duration: 20 }))).toEqual([])
    // A length and a span rounded apart are the same file.
    expect(problemsOf(clip({ in: 0, out: 20.004, duration: 20 }))).toEqual([])
  })

  it('says so when a clip does not state it, though the clip plays', () => {
    const { duration: _, ...bare } = clip()
    for (const c of [bare, clip({ duration: 0 }), clip({ duration: '194' })])
      expect(problemsOf(c)).toEqual([
        `audio score: duration must be the full length of the clip's file in seconds (got ${String((c as { duration?: unknown }).duration)}); the clip plays without it, and an editor works its trim and its wave out from it`,
      ])
  })

  it("names the compiled player's fields when a clip is written in them", () => {
    const { duration: _, ...bare } = clip()
    expect(
      problemsOf({ ...bare, len: 194.646, env: [{ t: 0, g: 0.76 }] }),
    ).toEqual([
      "audio score: duration must be the full length of the clip's file in seconds (got undefined); the clip plays without it, and an editor works its trim and its wave out from it. `len` and `env` belong to the compiled player, never to the document: delete them",
    ])
  })

  it("refuses the clip's own length written where the file's belongs", () => {
    expect(problemsOf(clip({ duration: 18.425 }))).toEqual([
      'audio score: out=164.409s is past the end of its file (duration 18.425s); duration is the full length of the file the clip reads, not the length of the clip',
    ])
  })
})

describe("where the take's voice speaks (source.meta.speech)", () => {
  const SAYS =
    'source.meta.speech must be a list of [from, to] stretches in SOURCE seconds, each with to after from. It is measured by the studio; delete it to have it measured again'
  const problemsOf = (speech: unknown) => {
    const doc = makeDoc()
    ;(doc.source.meta as { speech?: unknown }).speech = speech
    return lintDoc(doc).problems
  }

  it('takes stretches as the studio writes them, and none', () => {
    expect(
      problemsOf([
        [0.5, 2],
        [3.1, 4.25],
      ]),
    ).not.toContain(SAYS)
    expect(problemsOf([])).not.toContain(SAYS)
    expect(lintDoc(makeDoc()).problems).not.toContain(SAYS)
  })

  it('says a shape the lowering cannot read', () => {
    expect(problemsOf([[2, 1]])).toContain(SAYS)
    expect(problemsOf([[1, 1]])).toContain(SAYS)
    expect(problemsOf([{ from: 1, to: 2 }])).toContain(SAYS)
    expect(problemsOf('1-2')).toContain(SAYS)
  })
})
