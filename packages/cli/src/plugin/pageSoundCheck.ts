/**
 * `vos validate`'s read of the sound a page played: is each clip still where
 * the cut plays the moment it was heard?
 *
 * An audio clip is placed in OUTPUT seconds. A page's sound is placed when
 * the take is planned, at the output time its footage moment has then; a
 * later edit to the cut (a speed span, a trim, a segment moved) moves that
 * moment and leaves the clip where it was, so the sound lands early or late
 * and nothing says so. `vos plan` places it again. This is the warning that
 * sends a person there, in the seconds they would otherwise work out by
 * hand.
 */
import { stalePageSound } from '@vosjs/render-core/record'
import type { ProjectDoc, RecordingMeta } from '@vosjs/studio-core'

/**
 * One warning per page-sound clip that is out of place, each naming where
 * it is, where its moment now plays, and the command that places it again.
 * `take` is how the take was named on the command line.
 */
export function stalePageSoundWarnings(
  doc: ProjectDoc,
  played: RecordingMeta['media'],
  take: string,
): string[] {
  const stale = stalePageSound(doc, played)
  if (!stale.length) return []
  const s = (v: number) => `${v.toFixed(2)}s`
  const lines = stale.map((c) =>
    c.want === null
      ? `page sound ${c.id} starts at ${s(c.start)}, but the cut no longer holds the footage moment it was heard at`
      : `page sound ${c.id} starts at ${s(c.start)}, but the cut now plays the moment it was heard at ${s(c.want)}: it is ${s(Math.abs(c.start - c.want))} ${c.start > c.want ? 'late' : 'early'}`,
  )
  return [
    ...lines,
    `the cut changed after ${stale.length === 1 ? 'that clip was' : 'those clips were'} placed (a speed span, a trim, a segment moved). Audio is placed in output seconds and does not follow an edit to the cut: vos plan ${take} places a page's sound again, and keeps every clip you added`,
  ]
}
