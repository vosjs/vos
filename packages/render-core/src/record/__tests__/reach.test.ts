import { describe, expect, it } from 'vitest'
import { clockMotion, planReach } from '../pace'

describe('pointer acquisition', () => {
  it('uses the target along the axis of motion and budgets extra care for pickup', () => {
    const rect = { w: 128, h: 16 }
    const row = planReach(400, 0, rect)
    const across = planReach(0, 400, rect)
    expect(across.ms).toBeGreaterThan(row.ms)
    expect(across.lead).toBeGreaterThan(row.lead)
    expect(planReach(400, 0, rect, true).lead).toBeGreaterThan(row.lead)
    expect(planReach(64, 0).ms).toBeLessThan(planReach(210, 0).ms)
  })
  it('is repeatable, monotone and precise for tiny, wide and distant reaches', () => {
    for (const r of [
      planReach(0, 0),
      planReach(50, 23, { w: 0, h: 5 }),
      planReach(2000, -600),
    ]) {
      expect(r.progress(0)).toBe(0)
      expect(r.progress(1)).toBe(1)
      expect(r.progress(0.5)).toBeGreaterThan(0.5)
      for (let i = 1; i <= 100; i++)
        expect(r.progress(i / 100)).toBeGreaterThan(r.progress((i - 1) / 100))
    }
  })
  it('dispatches just the endpoint on zero travel and does not pay another lead', async () => {
    const r = planReach(0, 0)
    expect(r.lead).toBe(0)
    const positions: number[] = []
    await clockMotion(
      r.ms,
      async (t) => {
        positions.push(t)
      },
      {
        now: () => 0,
        sleep: async () => {
          throw Error('unexpected wait')
        },
      },
      r.progress,
    )
    expect(positions).toEqual([1])
  })
})
