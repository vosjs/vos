import { describe, expect, it } from 'vitest'
import {
  buttonLanding,
  landingPoint,
  planLanding,
  ReachHistory,
} from '../landing'
import { planReach } from '../pace'

describe('selector landing', () => {
  const box = { x: 500, y: 150, w: 80, h: 36 }
  it('keeps tiny or ambiguous targets exact and retains an existing aim', () => {
    const from = { x: 20, y: 40 }
    expect(landingPoint(from, { ...box, h: 12 })).toBeUndefined()
    expect(landingPoint(from, { ...box, w: 400 })).toBeUndefined()
    const landed = landingPoint(from, box)!
    expect(landed).toEqual(landingPoint(from, box))
    expect(landingPoint(landed, box)).toEqual(landed)
    const stationary = planLanding(landed, landed, box)
    expect(stationary.ms).toBe(0)
    expect(stationary.lead).toBe(0)
    expect(stationary.point(1)).toEqual(landed)
  })
  it('keeps shallow reaches beside viewport edges in frame', () => {
    const bottom = planLanding({ x: 700, y: 488 }, { x: 20, y: 488 }, box, {
      width: 800,
      height: 500,
    })
    expect(bottom.point(0.5).y).toBe(488)
  })
  it('approaches from every direction without reversing through contact', () => {
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16
      const from = {
        x: Math.round(540 + 475 * Math.cos(a)),
        y: Math.round(168 + 475 * Math.sin(a)),
      }
      const to = landingPoint(from, box)!
      expect(Math.abs(to.x - 540)).toBeLessThanOrEqual(box.w / 6)
      expect(Math.abs(to.y - 168)).toBeLessThanOrEqual(box.h / 6)
      const path = planLanding(from, to, box)
      const old = planReach(to.x - from.x, to.y - from.y, box)
      expect(path.lead).toBeGreaterThan(old.lead)
      expect(path.progress(0.3)).toBeGreaterThan(old.progress(0.3))
      expect(path.point(path.progress(0))).toEqual(from)
      expect(path.point(path.progress(1))).toEqual(to)
      let prev = 0
      for (let j = 1; j <= 100; j++) {
        const u = path.progress(j / 100)
        expect(u).toBeGreaterThanOrEqual(prev)
        expect(u).toBeLessThanOrEqual(1)
        prev = u
      }
    }
  })
})

describe('directed approaches use only recent successful gestures', () => {
  const box = { x: 450, y: 150, w: 84, h: 48 }
  const from = { x: 396, y: 174 }
  const to = { x: 492, y: 174 }
  const reach = (history: ReachHistory) =>
    planLanding(from, to, box, undefined, history, true)
  it('recognizes a neighboring choice and leaves other performers untouched', () => {
    const memory = new ReachHistory()
    const first = reach(memory)
    const next = reach(memory)
    expect(next.before).toBe(first.before)
    expect(first.before).toBeGreaterThan(0)
    memory.remember({ x: 112, y: 80 }, from, { ...box, x: 354 }, true)
    const known = reach(memory)
    expect(known.before).toBe(0)
    expect(known.lead).toBeLessThan(first.lead)
    expect(known.ms).toBeLessThan(first.ms)
    expect(known.progress(0.25)).toBeLessThan(first.progress(0.25))
    expect(reach(new ReachHistory()).before).toBe(first.before)
    for (let i = 0; i < 6; i++)
      memory.remember(from, { x: 50, y: i * 40 }, box, false)
    expect(reach(memory).before).toBe(first.before)
    const still = planLanding(to, to, box, undefined, memory, true)
    expect([still.before, still.ms, still.lead]).toEqual([0, 0, 0])
  })
  it('turns in opposite directions while preserving arrival and monotone progress', () => {
    const turns = [84, 264].map((y) => {
      const memory = new ReachHistory()
      memory.remember({ x: 100, y: 20 }, { x: from.x, y }, box, false)
      return reach(memory)
    })
    expect(
      (turns[0].point(0.5).y - from.y) * (turns[1].point(0.5).y - from.y),
    ).toBeLessThan(0)
    for (const path of turns) {
      expect(path.point(path.progress(0))).toEqual(from)
      expect(path.point(path.progress(1))).toEqual(to)
      for (let i = 1; i <= 240; i++)
        expect(path.progress(i / 240)).toBeGreaterThanOrEqual(
          path.progress((i - 1) / 240),
        )
    }
  })
  it('does not carry context from a covered or rejected click', async () => {
    const history = new ReachHistory()
    const fake = { evaluate: async () => null } as unknown as Parameters<
      typeof buttonLanding
    >[0]
    expect(await buttonLanding(fake, from, box, history)).toBeNull()
    expect(reach(history).before).toBeGreaterThan(0)
  })
})
