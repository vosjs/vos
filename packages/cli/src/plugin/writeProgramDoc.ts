import { join } from 'node:path'
import { writeFileSafe } from './safeWrite'

// Restore the author's program separately from its composed playback config.
export async function writeProgramDoc(
  dir: string,
  hosted: Record<string, unknown>,
): Promise<{ config: Record<string, unknown> | null }> {
  const program =
    hosted.program && typeof hosted.program === 'object'
      ? (hosted.program as Record<string, unknown>)
      : {}
  const { config, ...rest } = program
  const onDisk = { ...hosted, program: rest }
  await writeFileSafe(join(dir, 'doc.json'), JSON.stringify(onDisk, null, 2))
  return {
    config:
      config && typeof config === 'object'
        ? (config as Record<string, unknown>)
        : null,
  }
}
