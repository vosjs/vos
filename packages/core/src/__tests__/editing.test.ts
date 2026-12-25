import { describe, expect, it } from 'vitest'
import gsap from 'gsap'
import { compileVosConfig } from '../compiler/compileVosConfig'
import { VOS_BRIDGE_PROTOCOL } from '../runtime/bridge'
import { generateRenderTemplate } from '../runtime/renderTemplate'

const base = {
  version: 2,
  duration: 5,
  camera: { preset: 'perspective' as const },
  createContent: '() => ({ objects: [] })',
  createTimeline: '(ctx, content, duration) => ctx.gsap.timeline()',
}

// ---------------------------------------------------------------------------
// Compiler: clock feed + duration capability + editor introspection handles
// ---------------------------------------------------------------------------

describe('master clock feed (ctx.time / ctx.progress)', () => {
  it('publishes the timeline position into the context getters every frame', () => {
    const code = compileVosConfig(base)
    // getters exist (pre-existing) …
    expect(code).toContain('get time() { return currentTime; }')
    expect(code).toContain('get progress() { return currentProgress; }')
    // … and are now actually fed by the per-frame tick (renderFrame — the
    // body the rAF loop calls, also exposed for capture harnesses)
    expect(code).toContain('currentTime = tl.time();')
    expect(code).toContain('currentProgress = tl.progress();')
    const loop = code.slice(code.indexOf('const renderFrame = () => {'))
    const feed = loop.indexOf('currentTime = tl.time()')
    expect(feed).toBeGreaterThan(-1)
    // The tick is exposed on the result for capture harnesses
    expect(code).toContain('renderFrame,')
  })

  it('feeds the clock before onFrame so per-frame code reads the rendered position', () => {
    const code = compileVosConfig({
      ...base,
      onFrame: '(ctx, content, dt) => {}',
    })
    const loop = code.slice(code.indexOf('const renderFrame = () => {'))
    expect(loop.indexOf('currentTime = tl.time()')).toBeLessThan(
      loop.indexOf('onFrame(context, content, deltaTime)'),
    )
  })
})

/**
 * The carrier code of a compiled program, lifted out and run: the generated
 * statements themselves, so a change to them is a change to what runs here.
 */
function generated(duration: number) {
  const code = compileVosConfig({ ...base, duration })
  const between = (from: string, to: string) => {
    const start = code.indexOf(from)
    const end = code.indexOf(to, start)
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    return code.slice(start, end + to.length)
  }
  const pad = between('const __asCarrierIfEmpty = (t) => {', 'return t;\n  };')
  const set = between(
    'let __setDuration;',
    '__carrier.seek(t, false);\n    };\n  }',
  )
  return {
    asCarrierIfEmpty: new Function(
      'DURATION',
      `${pad}\nreturn __asCarrierIfEmpty;`,
    )(duration) as (t: gsap.core.Timeline) => gsap.core.Timeline,
    setDurationOf: (tl: gsap.core.Timeline) =>
      new Function('tl', `${set}\nreturn __setDuration;`)(tl) as
        | ((seconds: number) => void)
        | undefined,
  }
}

describe('setDuration capability (T2.5)', () => {
  it('is emitted behind the vosCarrier opt-in and exposed on the result', () => {
    const code = compileVosConfig(base)
    expect(code).toContain('let __setDuration;')
    expect(code).toContain('tl.data && tl.data.vosCarrier === true')
    expect(code).toContain('setDuration: __setDuration,')
  })

  it('rebuilds an opted-in carrier at the new duration (real gsap)', () => {
    // The generated __setDuration itself, run against a real timeline.
    const tl = gsap.timeline()
    tl.to({}, { duration: 5, ease: 'none' })
    tl.data = { vosCarrier: true }
    tl.repeat(-1)
    tl.pause()
    tl.seek(4, false)
    const setDuration = generated(5).setDurationOf(tl)!

    setDuration(2) // shrink below the playhead — must clamp
    expect(tl.duration()).toBe(2)
    expect(tl.time()).toBe(2)
    expect(tl.paused()).toBe(true)

    // growing works too, and the playhead survives: the time snapshot is
    // taken BEFORE clear(), which zeroes the playhead.
    setDuration(10)
    expect(tl.duration()).toBe(10)
    expect(tl.time()).toBe(2)
    tl.kill()
  })

  it('pads an EMPTY timeline to the declared duration and marks it a carrier', () => {
    // The generated __asCarrierIfEmpty itself, run against real gsap. A
    // program whose createTimeline returns a bare timeline has a 0 s
    // timeline; the play driver has no end to wrap at, so the transport
    // counted past the duration forever.
    const { asCarrierIfEmpty } = generated(4)
    const empty = asCarrierIfEmpty(gsap.timeline({ paused: true }))
    expect(empty.duration()).toBe(4)
    expect(empty.data?.vosCarrier).toBe(true)
    empty.seek(10, false)
    expect(empty.time()).toBe(4)

    // A timeline with tweens of its own is left exactly as written.
    const own = gsap.timeline()
    own.to({}, { duration: 2 })
    asCarrierIfEmpty(own)
    expect(own.duration()).toBe(2)
    expect(own.data?.vosCarrier).toBeUndefined()
    empty.kill()
    own.kill()
  })

  it('freeform timelines (no opt-in) get no setDuration', () => {
    // The gate in the generated code — nothing sets tl.data.vosCarrier.
    const tl = gsap.timeline()
    tl.to({}, { duration: 2 })
    tl.to({}, { duration: 3 })
    expect(generated(5).setDurationOf(tl)).toBeUndefined()
    tl.kill()
  })
})

describe('editor introspection handles on VosResult', () => {
  it('exposes elements and overlayCamera on the compiled result', () => {
    const code = compileVosConfig(base)
    const ret = code.slice(code.indexOf('return {'))
    expect(ret).toContain('elements,')
    expect(ret).toContain('overlayCamera,')
  })
})

describe('cleanup is warm-swap safe', () => {
  it('never deletes the document-scoped __vos__ namespace', () => {
    // Regression: cleanup used to `delete window.__vos__`, killing the
    // elements factory installed once by the render template — the SECOND
    // warm LOAD of an element config then failed at renderElements.
    const withElements = compileVosConfig({
      ...base,
      elements: [
        { id: 'title', type: 'text', content: 'Hi', position: 'center' },
      ],
    })
    expect(withElements).not.toContain('delete window.__vos__')
    expect(withElements).toContain('videoCallbacks?.clear()')
    expect(compileVosConfig(base)).not.toContain('delete window.__vos__')
  })
})

// ---------------------------------------------------------------------------
// Playback bridge: seconds transport + protocol version + editor mode
// ---------------------------------------------------------------------------

describe('playback bridge v2', () => {
  const html = generateRenderTemplate('', { mode: 'playback' })

  it('advertises the protocol version and editor flag in BRIDGE_READY', () => {
    expect(html).toContain(
      `{ type: 'BRIDGE_READY', protocol: ${VOS_BRIDGE_PROTOCOL}, editor: false }`,
    )
  })

  it('speaks seconds: SEEK_TIME clamps to [0, duration]', () => {
    expect(html).toContain("case 'SEEK_TIME':")
    expect(html).toContain('Math.max(0, Math.min(Number(msg.value) || 0, dur))')
    // legacy progress seek retained
    expect(html).toContain("case 'SEEK':")
  })

  it('UPDATE carries time and duration alongside legacy progress', () => {
    expect(html).toContain(
      "__post({ type: 'UPDATE', progress: tl.progress(), time: tl.time(), duration: __finiteDuration(tl) })",
    )
  })

  it('READY advertises canSetDuration and SET_DURATION is wired', () => {
    expect(html).toContain('canSetDuration: !!result.setDuration')
    expect(html).toContain("case 'SET_DURATION':")
    expect(html).toContain('__current.setDuration(msg.value)')
  })

  it('ships no editor machinery unless requested', () => {
    expect(html).not.toContain('__editorApi')
    expect(html).not.toContain('HIT_TEST')
    expect(html).not.toContain('SET_ELEMENT_PROPS')
  })
})

describe('playback bridge editor mode', () => {
  const html = generateRenderTemplate('', { mode: 'playback', editor: true })

  it('advertises editor mode in BRIDGE_READY', () => {
    expect(html).toContain(
      `{ type: 'BRIDGE_READY', protocol: ${VOS_BRIDGE_PROTOCOL}, editor: true }`,
    )
  })

  it('handles GET_ELEMENT_RECTS / HIT_TEST / SET_ELEMENT_PROPS', () => {
    expect(html).toContain("case 'GET_ELEMENT_RECTS':")
    expect(html).toContain("case 'HIT_TEST':")
    expect(html).toContain("case 'SET_ELEMENT_PROPS':")
    expect(html).toContain("__post({ type: 'ELEMENT_RECTS'")
    expect(html).toContain("__post({ type: 'HIT_RESULT'")
  })

  it('picks topmost by (zIndex, config order), not ray distance', () => {
    expect(html).toContain(
      'm.z > best.z || (m.z === best.z && m.order > best.order)',
    )
  })

  it('pushes rects on resize for host selection chrome', () => {
    expect(html).toContain("window.addEventListener('resize'")
  })

  it('editor mode only applies to playback (capture stays lean)', () => {
    const capture = generateRenderTemplate('export const initVos = () => {}', {
      mode: 'capture-thumbnail',
      editor: true,
      capture: { width: 100, height: 100, duration: 1, fps: 30 },
    })
    expect(capture).not.toContain('__editorApi')
  })
})
