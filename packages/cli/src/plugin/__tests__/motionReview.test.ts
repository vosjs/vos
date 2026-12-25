import { it, expect } from 'vitest'
import {
  copyStyle,
  DEFAULT_CAM_STYLE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_FRAME_STYLE,
  lowerToComposition,
  type ProjectDoc,
} from '@vosjs/studio-core'
import { motionReview } from '../motionReview'
import { lintDoc } from '../validateDoc'
const takeA = (): ProjectDoc => ({
  source: {
    videoKey: 'recording.webm',
    cursor: [],
    meta: {
      dpr: 1,
      zoom: 1,
      t0: 0,
      durationMs: 10000,
      width: 1280,
      height: 720,
      fps: 30,
      steps: [
        { step: 0, id: 'open', do: 'click', tStart: 2, tEnd: 2.5 },
        { step: 1, id: 'save', do: 'click', tStart: 6, tEnd: 6.5 },
      ],
    },
  },
  segments: [{ in: 0, out: 10 }],
  zoom: [],
  audio: [],
  cursor: DEFAULT_CURSOR_STYLE,
  cam: DEFAULT_CAM_STYLE,
  frame: DEFAULT_FRAME_STYLE,
  export: { resolution: '720p', fps: 30, format: 'mp4' },
})

function sample() {
  const doc = takeA()
  doc.cursor = { ...doc.cursor, visible: true, contact: true }
  for (let i = 0; i < 3; i++) {
    const t = 500 + 3000 * i,
      x = i % 2 ? 0 : 300
    for (let k = 0; k <= 20; k++)
      doc.source.cursor.push({
        type: 'move',
        t: t + k * 15,
        x: 300 - x + ((2 * x - 300) * k) / 20,
        y: 10,
      })
    doc.source.cursor.push(
      { type: 'down', x, y: 10, t: t + 1100 },
      { type: 'up', x, y: 10, t: t + 1200 },
    )
  }
  return doc
}
it('reviews final rates and respects explicit visibility', () => {
  const doc = sample()
  expect(motionReview(doc).join()).toContain('600 ms')
  doc.speed = [{ in: 0, out: 10, id: 'speed', rate: 5 }]
  expect(motionReview(doc).join()).toContain('120 ms')
  doc.cursor.off = [{ in: 0, out: 3 }]
  expect(motionReview(doc)).toEqual([])
})
it('rejects invalid contact and out-of-source precision ranges', () => {
  const doc = sample()
  doc.cursor.precision = [{ in: 3, out: 10.5 }]
  expect(lintDoc(doc).problems.join()).toContain('cursor.precision')
  doc.cursor.precision = [{ in: 2, out: 3 }]
  expect(lintDoc(doc).problems).toEqual([])
  Object.assign(doc.cursor, { contact: 'yes' })
  expect(lintDoc(doc).problems).toEqual([
    'cursor.contact must be true or false',
  ])
})
it('keeps the take’s own timing mode through style copies and checks its type', () => {
  const old = sample(),
    fresh = sample()
  fresh.cursor.preserveTiming = true
  expect(copyStyle(old, fresh).cursor.preserveTiming).toBe(true)
  expect(copyStyle(fresh, old).cursor).not.toHaveProperty('preserveTiming')
  expect(lowerToComposition(fresh).data.cursor).not.toEqual(
    lowerToComposition(old).data.cursor,
  )
  expect(lintDoc(fresh).problems).toEqual([])
  Object.assign(fresh.cursor, { preserveTiming: 'no' })
  expect(lintDoc(fresh).problems.join()).toContain('cursor.preserveTiming')
})
it('keeps the path fixed when styling changes and opts older documents out', () => {
  const doc = sample()
  const base = lowerToComposition(doc).data
  expect(base.clickFx).toMatchObject({ contact: true })
  doc.cursor.clickFx = { ...doc.cursor.clickFx, style: 'none', press: false }
  expect(lowerToComposition(doc).data.cursor).toEqual(base.cursor)
  delete doc.cursor.contact
  expect(lowerToComposition(doc).data.clickFx).not.toHaveProperty('contact')
})
