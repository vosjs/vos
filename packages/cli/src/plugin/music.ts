/**
 * The music catalog the platform publishes at `GET /api/music`: the
 * curated CC0 tracks (slug, mood, duration, an absolute URL on the assets
 * host) and the built-in sound effects. Read once per run when a
 * destination plays sound; a failed read is said and the cut stays silent.
 */
import { readPlatform } from './platform'
import type { MusicCatalog } from './motionPlan'

export async function fetchMusicCatalog(origin: string): Promise<MusicCatalog> {
  const res = await readPlatform(origin, '/api/music')
  const body = (await res.json()) as Partial<MusicCatalog>
  return {
    tracks: Array.isArray(body.tracks) ? body.tracks : [],
    sfx: Array.isArray(body.sfx) ? body.sfx : [],
  }
}
