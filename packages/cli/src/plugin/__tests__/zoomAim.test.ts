import { describe, expect, it } from 'vitest'
import { composeZoom, parsePoint, parseRect, zoomLine } from '../zoomAim'
import { lintDoc } from '../validateDoc'
import type { ProjectDoc } from '@vosjs/studio-core'

/**
 * `vos zoom`: WHEN (a span, a step, source seconds) and WHAT (a recorded
 * step's element, a press, a rect) are named, and the span is computed
 * through the functions the lowering renders with. The picture itself is
 * held end to end elsewhere (a rendered frame against what the verb said);
 * here, what it writes and what it refuses.
 */
const PLAY = { x: 1150, y: 650, w: 100, h: 40 }
const VIDEO = { x: 200, y: 150, w: 480, h: 270 }
const CHIP = { x: 1100, y: 40, w: 140, h: 70 }

function take(over: Partial<ProjectDoc> = {}): ProjectDoc {
  return {
    source: {
      videoKey: 'blob:v',
      cursor: [
        { t: 3800, x: 1200, y: 670, type: 'down', button: 0, rect: PLAY },
        { t: 3900, x: 1200, y: 670, type: 'up', button: 0, rect: PLAY },
      ],
      meta: {
        dpr: 1,
        zoom: 1,
        t0: 0,
        durationMs: 12000,
        width: 1280,
        height: 720,
        fps: 30,
        steps: [
          { step: 0, do: 'wait', tStart: 0, tEnd: 0.6 },
          {
            step: 1,
            id: 'video',
            do: 'hover',
            selector: '#video',
            tStart: 0.6,
            tEnd: 1.7,
            rect: VIDEO,
          },
          {
            step: 2,
            id: 'chip',
            do: 'hover',
            selector: '#chip',
            tStart: 2.1,
            tEnd: 3.4,
            rect: CHIP,
          },
          {
            step: 3,
            id: 'press',
            do: 'click',
            selector: '#btn',
            tStart: 3.8,
            tEnd: 5,
            rect: PLAY,
          },
          { step: 4, id: 'rest', do: 'wait', tStart: 5, tEnd: 9 },
          {
            step: 5,
            id: 'gone',
            do: 'click',
            selector: '#x',
            tStart: 9.5,
            tEnd: 10,
            skipped: true,
          },
        ],
      },
    },
    segments: [{ in: 0, out: 12 }],
    zoom: [
      {
        id: 'z0',
        in: 3.6,
        out: 5.5,
        level: 1.8,
        cx: 0.94,
        cy: 0.93,
        focusMode: 'auto',
        source: 'auto',
      },
    ],
    audio: [],
    cursor: { smoothing: 0.5, size: 1 } as ProjectDoc['cursor'],
    cam: {} as ProjectDoc['cam'],
    frame: {
      background: '#fff',
      padding: 90,
      radius: 12,
      shadow: 0.4,
      border: 0,
      aspectRatio: 'auto',
      browserBar: { kind: 'none' },
      camera: 'stage',
    } as ProjectDoc['frame'],
    export: { resolution: '1080p', fps: 60, format: 'mp4' },
    ...over,
  }
}

/** A second input, as a join leaves it: its own recording, steps and size. */
function joined(): ProjectDoc {
  const base = take()
  return {
    ...base,
    media: [
      {
        id: 'm1',
        videoKey: 'blob:m1',
        cursor: [],
        meta: {
          ...base.source.meta,
          width: 1000,
          height: 500,
          durationMs: 8000,
          steps: [
            {
              step: 0,
              id: 'ready',
              do: 'hover',
              selector: '.ready',
              tStart: 1,
              tEnd: 2,
              rect: { x: 100, y: 100, w: 200, h: 100 },
            },
            // An id the first input carries too.
            {
              step: 1,
              id: 'press',
              do: 'click',
              selector: '.go',
              tStart: 3,
              tEnd: 4,
              rect: { x: 700, y: 300, w: 100, h: 50 },
            },
          ],
        },
      },
    ],
  } as ProjectDoc
}

describe('vos zoom: when', () => {
  it('re-aims the span already playing over a step, and keeps its seconds and its id', () => {
    const c = composeZoom(take(), { step: 'press' })
    expect(c.was?.id).toBe('z0')
    expect(c.span).toMatchObject({
      id: 'z0',
      in: 3.6,
      out: 5.5,
      source: 'manual',
    })
    // The button's own centre, in fractions of the video.
    expect(c.span.cx).toBeCloseTo(1200 / 1280, 4)
    expect(c.span.cy).toBeCloseTo(670 / 720, 4)
    // It held a focus now, so it no longer follows the cursor.
    expect(c.span.focusMode).toBeUndefined()
    expect(c.notes.join('\n')).toMatch(/z0 followed the cursor/)
    expect(c.next.zoom).toHaveLength(1)
  })

  it('adds a span over a step no zoom plays over, from the style’s lead and hold, clipped by its neighbours', () => {
    const c = composeZoom(take(), { step: 'chip' })
    expect(c.was).toBeNull()
    expect(c.span.id).toBe('u0')
    expect(c.span.source).toBe('manual')
    // A hover's press is its end (3.4 s); the span leads it and holds
    // after, and stops where z0 begins.
    expect(c.span.in).toBeLessThan(2.1 + 1e-9)
    expect(c.span.out).toBe(3.6)
    expect(c.next.zoom!.map((z) => z.id)).toEqual(['u0', 'z0'])
    expect(lintDoc(c.next).problems).toEqual([])
  })

  it('takes source seconds as given, and refuses the ones it cannot keep', () => {
    const c = composeZoom(take(), {
      in: 6,
      out: 8.5,
      rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
    })
    expect(c.span).toMatchObject({ id: 'u0', in: 6, out: 8.5 })
    expect(() =>
      composeZoom(take(), {
        in: 5,
        out: 7,
        rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      }),
    ).toThrow(/zoom z0 already plays 3\.60s to 5\.50s.*--span z0/)
    expect(() =>
      composeZoom(take(), {
        in: 7,
        out: 7.1,
        rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      }),
    ).toThrow(/at least 0\.3s/)
    expect(() =>
      composeZoom(take(), { in: 7, rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } }),
    ).toThrow(/--in and --out go together/)
  })

  it('re-aims a span by its id, dropping a place on screen it carried unless one is given', () => {
    const doc = take({
      zoom: [
        {
          id: 'hand',
          in: 6,
          out: 8,
          level: 2.2,
          cx: 0.5,
          cy: 0.5,
          screen: { x: 0.3, y: 0.5 },
          transition: 'fast',
          source: 'manual',
        },
      ],
    })
    const c = composeZoom(doc, { span: 'hand', on: 'video' })
    expect(c.span.screen).toBeUndefined()
    expect(c.span.transition).toBe('fast')
    expect(c.notes.join('\n')).toMatch(/was placed on screen at 0\.30, 0\.50/)
    const placed = composeZoom(doc, {
      span: 'hand',
      on: 'video',
      screen: { x: 0.4, y: 0.4 },
    })
    expect(placed.span.screen).toEqual({ x: 0.4, y: 0.4 })
    expect(() => composeZoom(doc, { span: 'nope', on: 'video' })).toThrow(
      /no zoom span by that id\. Spans here: hand/,
    )
  })

  it('asks for when, once', () => {
    expect(() => composeZoom(take(), { on: 'video' })).toThrow(
      /say when the zoom plays/,
    )
    expect(() => composeZoom(take(), { step: 'press', span: 'z0' })).toThrow(
      /say when ONCE/,
    )
    expect(() => composeZoom(take(), { step: 'gone' })).toThrow(
      /the recorder skipped that step/,
    )
    expect(() => composeZoom(take(), { step: 'nope' })).toThrow(
      /no step by that id or index in this take\. Steps here: 0, video, chip, press, rest, gone/,
    )
  })
})

describe('vos zoom: what', () => {
  it('frames another step’s element while the named step plays', () => {
    const c = composeZoom(take(), { step: 'press', on: 'video' })
    expect(c.span.id).toBe('z0')
    expect(c.target).toBe('step video’s element (#video)')
    expect(c.rect).toEqual({ x: 0.156, y: 0.208, w: 0.375, h: 0.375 })
    expect(c.span.cx).toBeCloseTo(440 / 1280, 4)
    expect(c.span.cy).toBeCloseTo(285 / 720, 4)
  })

  it('frames the subject a step named, in place of the control it pressed', () => {
    // `press` clicked the button and its script said `frame: "#video"`.
    const doc = take()
    doc.source.meta.steps![3] = { ...doc.source.meta.steps![3], frame: VIDEO }
    const c = composeZoom(doc, { step: 'press' })
    expect(c.span.id).toBe('z0')
    expect(c.target).toBe('what step press frames')
    expect(c.span.cx).toBeCloseTo(440 / 1280, 4)
    expect(c.span.cy).toBeCloseTo(285 / 720, 4)
    expect(c.span.focusMode).toBeUndefined()
    // Named from another step too.
    expect(composeZoom(doc, { in: 6, out: 8, on: 'press' }).target).toBe(
      'what step press frames',
    )
    // Without one, the step is still its element.
    expect(composeZoom(take(), { step: 'press' }).target).toBe(
      'step press’s element (#btn)',
    )
  })

  it('reads a rect as fractions of the video, or as the recording’s px on --px', () => {
    const frac = composeZoom(take(), {
      in: 6,
      out: 8,
      rect: { x: 0.15625, y: 0.208333, w: 0.375, h: 0.375 },
    })
    const px = composeZoom(take(), { in: 6, out: 8, rect: VIDEO, px: true })
    expect(px.span.cx).toBeCloseTo(frac.span.cx, 3)
    expect(px.span.level).toBe(frac.span.level)
    expect(() => composeZoom(take(), { in: 6, out: 8, rect: VIDEO })).toThrow(
      /a rect is fractions of the video, 0 to 1\. These look like px of the recording \(1280×720\): add --px/,
    )
    expect(() =>
      composeZoom(take(), {
        in: 6,
        out: 8,
        rect: { x: 0.9, y: 0.1, w: 0.3, h: 0.1 },
      }),
    ).toThrow(/the rect leaves the video/)
    expect(() =>
      composeZoom(take(), {
        in: 6,
        out: 8,
        rect: { x: 0.1, y: 0.1, w: 0, h: 0.1 },
      }),
    ).toThrow(/must be above 0/)
  })

  it('frames the element pressed at a source second', () => {
    const c = composeZoom(take(), { in: 6, out: 8, press: 3.8 })
    expect(c.target).toBe('the element pressed at 3.80s')
    expect(c.span.cx).toBeCloseTo(1200 / 1280, 4)
    expect(() => composeZoom(take(), { in: 6, out: 8, press: 1 })).toThrow(
      /no press with a measured element within half a second/,
    )
  })

  it('says so when nothing names an element', () => {
    expect(() => composeZoom(take(), { step: 'rest' })).toThrow(
      /measured no element to frame.*--on <step>, --press <s> or --rect/,
    )
    expect(() => composeZoom(take(), { span: 'z0' })).toThrow(
      /say what to frame/,
    )
    expect(() =>
      composeZoom(take(), { span: 'z0', on: 'video', press: 3.8 }),
    ).toThrow(/say what to frame ONCE/)
  })
})

describe('vos zoom: how', () => {
  it('fits inside the camera style’s range, and goes past it only when told', () => {
    // The button is small: fitting it to the style's fill is far past the
    // style's ceiling.
    const styled = composeZoom(take(), { step: 'press' })
    expect(styled.span.level).toBe(1.8)
    expect(styled.aim.held).toBe('max')
    expect(styled.notes.join('\n')).toMatch(
      /stops at 1\.8×, the default style’s ceiling.*--level or --fill goes past the style/,
    )
    expect(composeZoom(take(), { step: 'press', level: 3.2 }).span.level).toBe(
      3.2,
    )
    const filled = composeZoom(take(), {
      step: 'press',
      on: 'video',
      fill: 0.8,
    })
    expect(filled.aim.fill).toBeCloseTo(0.8, 2)
    expect(filled.span.level).toBeGreaterThan(1.8)
  })

  it('says where a target near a corner lands, and --screen places it', () => {
    const held = composeZoom(take(), { step: 'press', level: 2.5 })
    expect(held.aim.inFrame).toBe(true)
    expect(held.aim.off.x).toBeGreaterThan(0.05)
    expect(held.notes.join('\n')).toMatch(
      /stands off-centre.*padding line.*--screen 0\.5,0\.5/,
    )
    const placed = composeZoom(take(), {
      step: 'press',
      level: 2.5,
      screen: { x: 0.5, y: 0.5 },
    })
    expect(placed.aim.off).toEqual({ x: 0, y: 0 })
    expect(placed.span.screen).toEqual({ x: 0.5, y: 0.5 })
    expect(placed.notes.join('\n')).not.toMatch(/off-centre/)
  })

  it('refuses what cannot be said together, or to this camera', () => {
    expect(() =>
      composeZoom(take(), { step: 'press', level: 2, fill: 0.5 }),
    ).toThrow(/give one/)
    expect(() => composeZoom(take(), { step: 'press', level: 9 })).toThrow(
      /a level is 1 to 5/,
    )
    expect(() => composeZoom(take(), { step: 'press', fill: 1.2 })).toThrow(
      /above 0 and under 1/,
    )
    const magnifier = take({
      frame: { ...take().frame, camera: undefined } as ProjectDoc['frame'],
    })
    expect(() =>
      composeZoom(magnifier, { step: 'press', screen: { x: 0.5, y: 0.5 } }),
    ).toThrow(/this take’s is the magnifier/)
  })

  it('refuses a target that already fills the frame at rest', () => {
    expect(() =>
      composeZoom(take(), {
        in: 6,
        out: 8,
        rect: { x: 0, y: 0, w: 1, h: 1 },
        level: 1,
      }),
    ).toThrow(/there is nothing to zoom to/)
  })
})

describe('vos zoom: a joined take', () => {
  it('names a later input’s step three ways, and the span is that media’s', () => {
    for (const name of ['m1:ready', 'm1-ready', 'ready']) {
      const c = composeZoom(joined(), { step: name })
      expect(c.media).toBe('m1')
      expect(c.span.media).toBe('m1')
      // Its rect is read against its OWN recording's size.
      expect(c.span.cx).toBeCloseTo(200 / 1000, 4)
      expect(c.span.cy).toBeCloseTo(150 / 500, 4)
      // The first input's z0 covers these seconds of another recording.
      expect(c.was).toBeNull()
      expect(c.next.zoom!.map((z) => z.id)).toEqual(['z0', 'u0'])
    }
  })

  it('asks which input when two carry the id, and never frames one recording over another', () => {
    expect(() => composeZoom(joined(), { step: 'press' })).toThrow(
      /steps of several inputs carry it; say which: primary:press, m1:press/,
    )
    expect(composeZoom(joined(), { step: 'primary:press' }).media).toBe('')
    expect(() =>
      composeZoom(joined(), { step: 'm1:ready', on: 'video' }),
    ).toThrow(/that step is the first input’s and the zoom plays over m1/)
    expect(() => composeZoom(joined(), { step: 'm2:ready' })).toThrow(
      /no media m2 in this take/,
    )
    const byMedia = composeZoom(joined(), {
      in: 5,
      out: 7,
      media: 'm1',
      rect: { x: 100, y: 100, w: 200, h: 100 },
      px: true,
    })
    expect(byMedia.span.media).toBe('m1')
    expect(byMedia.span.cx).toBeCloseTo(0.2, 4)
  })
})

describe('vos zoom: what it says', () => {
  it('names the span, the level, the target and what the frame shows', () => {
    const c = composeZoom(take(), { step: 'press', on: 'video' })
    const line = zoomLine(c, '/t/doc.json')
    expect(line).toMatch(
      /^re-aimed zoom z0, 3\.60s to 5\.50s of the recording, at [\d.]+× on step video’s element \(#video\): the frame shows it \d+% wide and \d+% tall, centred at 0\.\d\d, 0\.\d\d of the frame; stored as cx 0\.3438, cy 0\.3958 \(fractions of the video, not of the frame\); written to \/t\/doc\.json/,
    )
    expect(zoomLine(c, null)).toMatch(/nothing written \(--dry-run\)/)
  })

  it('reads its flags’ numbers', () => {
    expect(parseRect('0.1, 0.2,0.3,0.4')).toEqual({
      x: 0.1,
      y: 0.2,
      w: 0.3,
      h: 0.4,
    })
    expect(() => parseRect('1,2,3')).toThrow(/x,y,w,h as four numbers/)
    expect(parsePoint('0.33,0.6', '--screen')).toEqual({ x: 0.33, y: 0.6 })
    expect(() => parsePoint('640,360', '--screen')).toThrow(
      /two fractions of the frame/,
    )
  })
})
