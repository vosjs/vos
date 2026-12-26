/**
 * Where a render page on this machine loads the engine's dependencies
 * (three and its addons, gsap, the external packages, mediabunny, mp4box
 * and the mixer): vos.so's mirror of the npm packages' own files, when it
 * holds the versions this CLI pins, else esm.sh, the engine's default.
 *
 * The mirror is the one the site's own pages load from. Taking it here
 * means a render asks one fewer third party, and a machine that may reach
 * only the hosts a person allowed (a cloud session) needs vos.so's alone.
 *
 * A CLI can be released before the mirror holds a version it pins, and a
 * versioned key that is missing stays missing at the edge for minutes, so
 * the mirror is asked before it is used: one HEAD a package, once a
 * command, and any that is not there sends the whole page to esm.sh. A
 * page never mixes the two sources, since the mirror's files import each
 * other by the importmap's names.
 */
import { engineMirrorLayout, mirrorFileUrl } from '@vosjs/core/addons'
import { coreAudioUrl } from '@vosjs/render-core'

/** vos.so's mirror of the engine's dependencies, laid out by the engine. */
export const ENGINE_MIRROR = 'https://assets.vos.so/esm'

/** How long the mirror is given to answer before esm.sh is used. */
export const MIRROR_PROBE_MS = 4000

/**
 * One file a package of the mirror must hold, for every package a render
 * page may load: enough to know the mirror has this CLI's versions.
 */
export function mirrorProbes(base: string): string[] {
  const urls: string[] = []
  for (const pkg of engineMirrorLayout()) {
    const file = pkg.files[0] ?? pkg.build?.out
    if (file) urls.push(mirrorFileUrl(base, pkg.name, pkg.version, file))
  }
  urls.push(coreAudioUrl(base))
  return urls
}

export type MirrorChoice =
  /** Never ask: the person said esm.sh. */
  | { ask: false; base: null }
  /** A mirror the person named: used as it is. */
  | { ask: false; base: string }
  /** vos.so's, used when it answers for every package. */
  | { ask: true; base: string }

/**
 * `VOS_ENGINE_MODULES` decides: `esm.sh` (or `off`) keeps the engine's
 * default, an https address names another mirror, and unset is vos.so's.
 */
export function mirrorChoice(value: string | undefined): MirrorChoice {
  const v = value?.trim()
  if (!v) return { ask: true, base: ENGINE_MIRROR }
  if (v === 'esm.sh' || v === 'off') return { ask: false, base: null }
  if (/^https?:\/\//.test(v)) return { ask: false, base: v.replace(/\/+$/, '') }
  throw new Error(
    `VOS_ENGINE_MODULES must be "esm.sh" or the address of a mirror (got ${JSON.stringify(value)})`,
  )
}

/** True when `url` answers a HEAD in time. A refusal or a wait is a no. */
async function answers(
  url: string,
  ask: typeof fetch,
  timeoutMs: number,
): Promise<boolean> {
  try {
    const res = await ask(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(timeoutMs),
    })
    return res.ok
  } catch {
    return false
  }
}

/** The mirror to hand a render page, or null for esm.sh. */
export async function resolveEngineMirror(
  env: Record<string, string | undefined> = process.env,
  ask: typeof fetch = fetch,
  timeoutMs = MIRROR_PROBE_MS,
): Promise<string | null> {
  const choice = mirrorChoice(env.VOS_ENGINE_MODULES)
  if (!choice.ask) return choice.base
  const held = await Promise.all(
    mirrorProbes(choice.base).map((url) => answers(url, ask, timeoutMs)),
  )
  return held.every(Boolean) ? choice.base : null
}

let asked: Promise<string | null> | null = null

/** `resolveEngineMirror`, asked once a command. */
export function engineMirror(): Promise<string | null> {
  asked ??= resolveEngineMirror()
  return asked
}
