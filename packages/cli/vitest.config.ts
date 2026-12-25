import { defineConfig } from 'vitest/config'

/**
 * Most of this suite's time is browser tests that wait on real pages, not
 * the processor. A CI runner has four cores, which vitest answers with
 * three workers that mostly sit idle, so there it runs six. A workstation
 * keeps vitest's own count, which is already higher.
 */
export default defineConfig({
  test: process.env.CI ? { maxWorkers: 6, minWorkers: 1 } : {},
})
