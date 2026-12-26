import { describe, expect, it } from 'vitest'
import {
  engineMirrorLayout,
  engineModules,
  esmShModules,
} from '@vosjs/core/addons'
import { CORE_AUDIO_VERSION } from '@vosjs/render-core'
import {
  ENGINE_MIRROR,
  mirrorChoice,
  mirrorProbes,
  resolveEngineMirror,
} from '../engineMirror'
import { encodePageHtml } from '../encode'
import { renderPageHtml } from '../renderAnimation'

const answering = (missing: (url: string) => boolean = () => false) => {
  const asked: { url: string; method?: string }[] = []
  const ask = ((url: string, init?: RequestInit) => {
    asked.push({ url, method: init?.method })
    return Promise.resolve(
      new Response(null, { status: missing(url) ? 404 : 200 }),
    )
  }) as unknown as typeof fetch
  return { ask, asked }
}

describe('where a render page loads the engine from', () => {
  it('asks the mirror for one file of every package a page may load', () => {
    const probes = mirrorProbes(ENGINE_MIRROR)
    for (const pkg of engineMirrorLayout()) {
      expect(
        probes.some((u) =>
          u.startsWith(`${ENGINE_MIRROR}/${pkg.name}@${pkg.version}/`),
        ),
      ).toBe(true)
    }
    expect(probes).toContain(
      `${ENGINE_MIRROR}/@vosjs/core@${CORE_AUDIO_VERSION}/audio.js`,
    )
    // The page loads three first: the mirror is asked for that very file.
    expect(probes).toContain(engineModules(ENGINE_MIRROR).three)
  })

  it('takes the mirror when it holds every package, asked by HEAD', async () => {
    const { ask, asked } = answering()
    expect(await resolveEngineMirror({}, ask)).toBe(ENGINE_MIRROR)
    expect(asked).toHaveLength(mirrorProbes(ENGINE_MIRROR).length)
    expect(asked.every((a) => a.method === 'HEAD')).toBe(true)
  })

  it('takes esm.sh whole when the mirror lacks one package', async () => {
    const { ask } = answering((url) => url.includes('/mediabunny@'))
    expect(await resolveEngineMirror({}, ask)).toBe(null)
  })

  it('takes esm.sh when the mirror cannot be reached', async () => {
    const ask = (() =>
      Promise.reject(new Error('blocked'))) as unknown as typeof fetch
    expect(await resolveEngineMirror({}, ask)).toBe(null)
  })

  it('never asks when the person names a source', async () => {
    const { ask, asked } = answering()
    expect(
      await resolveEngineMirror({ VOS_ENGINE_MODULES: 'esm.sh' }, ask),
    ).toBe(null)
    expect(
      await resolveEngineMirror(
        { VOS_ENGINE_MODULES: 'https://mirror.example/esm/' },
        ask,
      ),
    ).toBe('https://mirror.example/esm')
    expect(asked).toHaveLength(0)
  })

  it('refuses a source that is neither', () => {
    expect(() => mirrorChoice('jsdelivr')).toThrow(/VOS_ENGINE_MODULES/)
  })
})

describe('the pages the CLI builds itself follow the source', () => {
  it('maps every name the engine maps, and says where modules load', () => {
    const mirrored = engineModules(ENGINE_MIRROR)
    const page = renderPageHtml(mirrored)
    expect(page).toContain(JSON.stringify({ imports: mirrored.imports }))
    // What code that imports by itself reads. The bundled elements keep an
    // esm.sh address as their own fallback for a page that says nothing.
    expect(page).toContain(`"source":"mirror"`)
    expect(page).toContain(`"mediabunny":"${mirrored.mediabunny}"`)
    expect(page).toContain(`"mp4box":"${mirrored.mp4box}"`)
    expect(Object.values(mirrored.imports).join(' ')).not.toContain('esm.sh')
  })

  it("is on esm.sh when handed the engine's default", () => {
    expect(renderPageHtml(esmShModules())).toContain(esmShModules().three)
  })

  it('loads the encoder from the mirror, and from esm.sh when it cannot', () => {
    // The mirror first, esm.sh when it cannot be loaded: the page finds
    // out, since a recording asks the platform nothing from the CLI.
    const page = encodePageHtml(ENGINE_MIRROR)
    const mirror = JSON.stringify(engineModules(ENGINE_MIRROR).mediabunny)
    const esmSh = JSON.stringify(esmShModules().mediabunny)
    expect(page).toContain(
      `await import(${mirror}).catch(() => import(${esmSh}))`,
    )
    expect(encodePageHtml(null)).toContain(`await import(${esmSh})\n`)
    expect(encodePageHtml(null)).not.toContain('.catch(() => import(')
  })
})
