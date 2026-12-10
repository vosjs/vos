import { describe, expect, it } from 'vitest'
import { zoomCoversRect } from '../digest/framing'
import { projectFromArtifact } from '../ingest'
import {
  FRAME_MIN_LEVEL,
  frameFocus,
  groupTrack,
  planAutoZoom,
  planView,
  stepFrameAt,
} from '../planner/autoZoom'
import { resolveZoomStyle } from '../zoomStyle'
import type { PlanView } from '../planner/autoZoom'
import type {
  CursorTrack,
  ProjectDoc,
  Rect,
  StepSpan,
  WindowSample,
} from '../types'

// A step may name what the camera should frame while it plays (the
// script's `frame`, measured by the recorder into `meta.steps[].frame`):
// the zoom the planner proposes over that step holds that subject, in place
// of the control that was pressed.

const W = 1920
const H = 1080

// A Play button under the video it starts.
const PLAY: Rect = { x: 300, y: 700, w: 60, h: 40 }
const VIDEO: Rect = { x: 240, y: 180, w: 800, h: 450 }

const press = (t: number, rect: Rect): CursorTrack => [
  {
    t,
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    type: 'down',
    rect,
  },
  {
    t: t + 90,
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2,
    type: 'up',
    rect,
  },
]

const step = (over: Partial<StepSpan> = {}): StepSpan => ({
  step: 0,
  id: 'play',
  do: 'click',
  tStart: 0.8,
  tEnd: 1.4,
  rect: PLAY,
  ...over,
})

describe('a step names what the camera frames', () => {
  it('aims the span over the step at its subject, not at the control that was pressed', () => {
    const track = press(1000, PLAY)
    const [plain] = planAutoZoom(track, {
      width: W,
      height: H,
      steps: [step()],
    })
    // Unmarked, the default style frames the button and follows the cursor.
    expect(plain.cx).toBeCloseTo(330 / W, 3)
    expect(plain.cy).toBeCloseTo(720 / H, 3)
    expect(plain.focusMode).toBe('auto')

    const spans = planAutoZoom(track, {
      width: W,
      height: H,
      steps: [step({ frame: VIDEO })],
    })
    expect(spans).toHaveLength(1)
    const [z] = spans
    expect(z.id).toBe('z0')
    expect(z.source).toBe('auto')
    // The video's centre, held and not followed: the cursor is on Play.
    expect(z.cx).toBeCloseTo(640 / W, 3)
    expect(z.cy).toBeCloseTo(405 / H, 3)
    expect(z.focusMode).toBeUndefined()
    // The same window in time as the press would have had.
    expect([z.in, z.out]).toEqual([plain.in, plain.out])
    // It would fit at 2.04x; the style's ceiling holds it.
    expect(z.level).toBe(resolveZoomStyle().maxLevel)
  })

  it('stands as far back as holding the whole subject takes, below the level a pressed control gets', () => {
    const wide: Rect = { x: 200, y: 100, w: 1400, h: 800 }
    const [z] = planAutoZoom(press(1000, PLAY), {
      width: W,
      height: H,
      steps: [step({ frame: wide })],
    })
    // 85% of the window on the tighter axis: 0.85 x 1080 / 800 = 1.15.
    expect(z.level).toBe(1.15)
    expect(z.level).toBeLessThan(resolveZoomStyle().minLevel)
    expect(z.cx).toBeCloseTo(900 / W, 3)
    expect(z.cy).toBeCloseTo(500 / H, 3)
  })

  it('proposes nothing where the subject already fills the frame: never a zoom onto the control instead', () => {
    const page: Rect = { x: 0, y: 0, w: 1800, h: 1000 }
    expect(frameFocus(page, W, H, 2)).toBeNull()
    const track: CursorTrack = [
      { t: 0, x: 330, y: 720, type: 'move' },
      ...press(1000, PLAY),
      // The pointer then rests where it pressed: no dwell zoom either.
      { t: 4000, x: 331, y: 720, type: 'move' },
    ]
    expect(
      planAutoZoom(track, {
        width: W,
        height: H,
        steps: [step({ frame: page, tEnd: 4 })],
      }),
    ).toEqual([])
  })

  it('keeps the presses of one framed step together, and a press in the next step to itself', () => {
    const MUTE: Rect = { x: 380, y: 700, w: 60, h: 40 }
    const NEXT: Rect = { x: 1500, y: 900, w: 120, h: 40 }
    const track = [
      ...press(1000, MUTE),
      ...press(1400, PLAY),
      ...press(2000, NEXT),
    ]
    const steps: StepSpan[] = [
      step({ tStart: 0.8, tEnd: 1.6, frame: VIDEO }),
      { step: 1, id: 'next', do: 'click', tStart: 1.8, tEnd: 2.3, rect: NEXT },
    ]
    const style = resolveZoomStyle()
    const { clusters } = groupTrack(track, {
      width: W,
      height: H,
      clusterGap: style.clusterGap,
      typingGap: style.typingGap,
      typingZoom: style.typingZoom,
      targetFill: style.targetFill,
      steps,
    })
    // Within the cluster gap, yet two beats: the subject's and the button's.
    expect(clusters.map((c) => c.map((k) => k.t))).toEqual([[1, 1.4], [2]])
    expect(clusters[0].every((k) => k.framed)).toBe(true)
    expect(clusters[1][0].framed).toBeUndefined()
    const spans = planAutoZoom(track, { width: W, height: H, steps })
    expect(spans).toHaveLength(2)
    expect(spans[0].cx).toBeCloseTo(640 / W, 3)
    expect(spans[0].focusMode).toBeUndefined()
    expect(spans[1].cx).toBeCloseTo(1560 / W, 3)
    expect(spans[1].focusMode).toBe('auto')
    // The earlier span ends where the later one enters: never an overlap.
    expect(spans[0].out).toBeLessThanOrEqual(spans[1].in)
  })

  it('frames the subject while a step types, not the field alone', () => {
    const FIELD: Rect = { x: 1300, y: 500, w: 320, h: 40 }
    const PREVIEW: Rect = { x: 200, y: 300, w: 700, h: 400 }
    const ping = (t: number): CursorTrack[number] => ({
      t,
      x: FIELD.x + FIELD.w / 2,
      y: FIELD.y + FIELD.h / 2,
      type: 'key',
      rect: FIELD,
    })
    const track: CursorTrack = [
      ...press(1000, FIELD),
      ping(1300),
      ping(1700),
      ping(2100),
      ping(2600),
    ]
    const spans = planAutoZoom(track, {
      width: W,
      height: H,
      steps: [
        {
          step: 0,
          id: 'name',
          do: 'type',
          tStart: 0.9,
          tEnd: 2.8,
          rect: FIELD,
          frame: PREVIEW,
        },
      ],
    })
    expect(spans).toHaveLength(1)
    expect(spans[0].cx).toBeCloseTo(550 / W, 3)
    expect(spans[0].cy).toBeCloseTo(500 / H, 3)
    expect(spans[0].focusMode).toBeUndefined()
    expect(spans[0].in).toBeLessThanOrEqual(1)
    expect(spans[0].out).toBeGreaterThan(2.6)
  })

  it('holds the subject through a drag instead of following the pointer', () => {
    const HANDLE: Rect = { x: 892, y: 412, w: 16, h: 16 }
    const BOARD: Rect = { x: 700, y: 250, w: 800, h: 400 }
    const track: CursorTrack = [
      { t: 2000, x: 900, y: 420, type: 'down', rect: HANDLE },
    ]
    for (let i = 1; i <= 10; i++)
      track.push({ t: 2000 + 80 * i, x: 900 + 35 * i, y: 420, type: 'move' })
    track.push({ t: 2800, x: 1250, y: 420, type: 'up' })
    const steps: StepSpan[] = [
      { step: 0, id: 'drag', do: 'drag', tStart: 1.9, tEnd: 2.9 },
    ]
    const [followed] = planAutoZoom(track, { width: W, height: H, steps })
    expect(followed.id).toBe('g0')
    expect(followed.focusMode).toBe('auto')
    const [held] = planAutoZoom(track, {
      width: W,
      height: H,
      steps: [{ ...steps[0], frame: BOARD }],
    })
    expect(held.id).toBe('g0')
    expect(held.focusMode).toBeUndefined()
    expect(held.cx).toBeCloseTo(1100 / W, 3)
    expect(held.cy).toBeCloseTo(450 / H, 3)
    expect([held.in, held.out]).toEqual([followed.in, followed.out])
  })

  it('reads a subject only off a step that ran, and only while it plays', () => {
    const steps = [step({ frame: VIDEO })]
    expect(stepFrameAt(steps, 1)).toEqual(VIDEO)
    expect(stepFrameAt(steps, 0.5)).toBeNull()
    expect(stepFrameAt(steps, 1.5)).toBeNull()
    expect(stepFrameAt([step({ frame: VIDEO, skipped: true })], 1)).toBeNull()
    expect(
      stepFrameAt([step({ frame: { x: 0, y: 0, w: 0, h: 10 } })], 1),
    ).toBeNull()
    expect(stepFrameAt(null, 1)).toBeNull()
    // A skipped step's subject changes nothing: the press is the button's.
    const [z] = planAutoZoom(press(1000, PLAY), {
      width: W,
      height: H,
      steps: [step({ frame: VIDEO, skipped: true })],
    })
    expect(z.cx).toBeCloseTo(330 / W, 3)
    expect(z.focusMode).toBe('auto')
  })

  it('fits the level so the subject fills 85% of the window, up to the ceiling', () => {
    expect(frameFocus(VIDEO, W, H, 3)).toEqual({
      cx: 640 / W,
      cy: 405 / H,
      level: (0.85 * W) / 800,
    })
    expect(frameFocus(VIDEO, W, H, 1.8)?.level).toBe(1.8)
    // Just holdable, and just not.
    const at = (w: number) => frameFocus({ x: 0, y: 0, w, h: 10 }, W, H, 3)
    expect(at((0.85 * W) / FRAME_MIN_LEVEL - 1)?.level).toBeGreaterThanOrEqual(
      FRAME_MIN_LEVEL,
    )
    expect(at((0.85 * W) / FRAME_MIN_LEVEL + 1)).toBeNull()
  })

  describe('in the frame the take plays in', () => {
    // A take's document: the video inside its padding, under each camera.
    const docOf = (camera: 'card' | 'stage'): ProjectDoc => {
      const { doc } = projectFromArtifact(
        {
          videoKey: 'r.webm',
          cursor: [],
          meta: {
            dpr: 1,
            zoom: 1,
            t0: 0,
            durationMs: 6000,
            width: W,
            height: H,
            fps: 30,
          },
        },
        'r.webm',
      )
      return {
        ...doc,
        frame: { ...doc.frame, padding: 90, camera },
      } as ProjectDoc
    }
    const norm = (r: Rect) => ({
      x: r.x / W,
      y: r.y / H,
      w: r.w / W,
      h: r.h / H,
    })
    const holds = (
      z: { level: number; cx: number; cy: number },
      r: Rect,
      view: PlanView,
    ) => zoomCoversRect(z, norm(r), view.layout, 0.001, view.camera)

    // A wide panel hard against the video's top left corner.
    const CORNER: Rect = { x: 0, y: 0, w: 1100, h: 500 }

    it.each(['card', 'stage'] as const)(
      'the %s camera holds the whole of a subject at the edge of the video',
      (camera) => {
        const view = planView(docOf(camera))!
        expect(view.camera).toBe(camera)
        const [z] = planAutoZoom(press(1000, PLAY), {
          width: W,
          height: H,
          steps: [step({ frame: CORNER })],
          view,
        })
        expect(z.level).toBeGreaterThanOrEqual(FRAME_MIN_LEVEL)
        expect(z.focusMode).toBeUndefined()
        expect(holds(z, CORNER, view)).toBe(true)
      },
    )

    it('comes down from the level the size alone gives, where a camera that zooms about its focus would cut the subject', () => {
      const view = planView(docOf('card'))!
      // Read in the video's own space the panel fits at 1.48, and at that
      // level the magnifier pushes its top left corner out of the frame.
      const bySize = frameFocus(CORNER, W, H, 1.8)!
      expect(bySize.level).toBeCloseTo((0.85 * W) / 1100, 4)
      expect(holds(bySize, CORNER, view)).toBe(false)
      const inFrame = frameFocus(CORNER, W, H, 1.8, view)!
      expect(inFrame.level).toBeLessThan(bySize.level)
      expect(holds(inFrame, CORNER, view)).toBe(true)
    })

    it('proposes nothing where no level of at least 1.1 holds the subject', () => {
      const view = planView(docOf('card'))!
      // The whole page: nothing to gain by moving the camera.
      const most: Rect = { x: 0, y: 0, w: W, h: H }
      expect(frameFocus(most, W, H, 1.8, view)).toBeNull()
      expect(
        planAutoZoom(press(1000, PLAY), {
          width: W,
          height: H,
          steps: [step({ frame: most })],
          view,
        }),
      ).toEqual([])
    })
  })

  it('on a stage, reads the subject in its window, as a take of that window alone would', () => {
    const SW = 1728
    const SH = 1084
    const win = { id: 7, app: 'Player', x: 100, y: 40, w: 1500, h: 1000 }
    const windows: WindowSample[] = [{ t: 0, windows: [win] }]
    // Stage points: a control low in the window, the picture in its middle.
    const control: Rect = { x: 1400, y: 900, w: 60, h: 40 }
    const picture: Rect = { x: 500, y: 300, w: 500, h: 300 }
    const steps = [step({ rect: control })]
    const track = press(1000, control)
    const zoomOf = (s: StepSpan[]) =>
      planAutoZoom(track, {
        width: SW,
        height: SH,
        steps: s,
        windows,
      }).find((z) => z.id.startsWith('z'))!
    const plain = zoomOf(steps)
    const framed = zoomOf([{ ...steps[0], frame: picture }])
    expect(plain.cx).toBeGreaterThan(0.6)
    expect(framed.cx).toBeCloseTo(750 / SW, 2)
    expect(framed.cy).toBeCloseTo(450 / SH, 2)
    expect(framed.focusMode).toBeUndefined()
    // A subject in another window is none of this visit's: the press stands.
    const elsewhere = zoomOf([
      { ...steps[0], frame: { x: 1650, y: 20, w: 60, h: 15 } },
    ])
    expect(elsewhere.cx).toBeCloseTo(plain.cx, 3)
  })
})
