import { describe, expect, it } from 'vitest'
import { compileVosConfig } from '../compiler/compileVosConfig'
import type { VosConfigJson } from '../types'

// The smallest programs that reach each loader path: what a setup names is
// what the compiler imports and wires.
const program: VosConfigJson = {
  version: 2,
  duration: 3,
  camera: { preset: 'perspective' },
  createContent: '(ctx) => ({ objects: [] })',
  createTimeline: '(ctx) => ctx.gsap.timeline({ paused: true })',
}
const modelDracoAuto: VosConfigJson = {
  ...program,
  setup:
    "async (ctx) => { const gltf = await ctx.loaders.gltf.loadAsync('model.glb'); return { model: gltf.scene }; }",
}
const exrEnvironment: VosConfigJson = {
  ...program,
  setup:
    "async (ctx) => { const env = await new ctx.loaders.EXRLoader().loadAsync('studio.exr'); return { env }; }",
}
const hdrEnvironment: VosConfigJson = {
  ...program,
  setup:
    "async (ctx) => { const env = await new ctx.loaders.HDRLoader().loadAsync('studio.hdr'); return { env }; }",
}
const combinedModelHdr: VosConfigJson = {
  ...program,
  setup:
    "async (ctx) => { const env = await new ctx.loaders.HDRLoader().loadAsync('studio.hdr'); const gltf = await ctx.loaders.gltf.loadAsync('model.glb'); return { env, model: gltf.scene }; }",
}
const modelWithAnimations: VosConfigJson = {
  ...program,
  setup:
    "async (ctx) => { const gltf = await ctx.loaders.gltf.loadAsync('model.glb'); return { gltf }; }",
  createContent:
    '(ctx, setupData) => { const mixer = new ctx.THREE.AnimationMixer(setupData.gltf.scene); return { objects: [setupData.gltf.scene], mixer }; }',
  onFrame: '(ctx, content, deltaTime) => { content.mixer.update(deltaTime); }',
}

describe('compileVosConfig', () => {
  describe('DRACO auto-config', () => {
    it('includes DRACOLoader import when config has setup', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain(
        "import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';",
      )
    })

    it('creates DRACO loader and sets decoder path', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain('const _dracoLoader = new DRACOLoader()')
      expect(output).toContain('_dracoLoader.setDecoderPath(')
      expect(output).toContain('window.__THREE_DRACO_PATH__')
    })

    it('attaches DRACO loader to GLTFLoader', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain('const _gltfLoader = new GLTFLoader()')
      expect(output).toContain('_gltfLoader.setDRACOLoader(_dracoLoader)')
    })

    it('provides loaders registry with gltf and draco instances', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain('gltf: _gltfLoader')
      expect(output).toContain('draco: _dracoLoader')
    })
  })

  describe('EXRLoader support', () => {
    it('includes EXRLoader import when config has setup', () => {
      const config = exrEnvironment
      const output = compileVosConfig(config)
      expect(output).toContain(
        "import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';",
      )
    })

    it('includes HDRLoader import for HDR config', () => {
      const config = hdrEnvironment
      const output = compileVosConfig(config)
      expect(output).toContain(
        "import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';",
      )
    })
  })

  describe('setup vs no-setup', () => {
    it('includes loaders registry when setup is present', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain('const loaders = {')
      expect(output).toContain('const utils = {')
      expect(output).toContain('const setupContext = {')
    })

    it('omits loaders registry when setup is absent', () => {
      const config: VosConfigJson = {
        version: 2,
        duration: 3,
        camera: { preset: 'perspective' },
        createContent:
          '(ctx) => { const { THREE, scene } = ctx; const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); scene.add(mesh); return { mesh }; }',
        createTimeline:
          '(ctx, content, duration) => { const { gsap } = ctx; return gsap.timeline().to(content.mesh.rotation, { y: Math.PI, duration }); }',
      }
      const output = compileVosConfig(config)
      expect(output).not.toContain('const loaders = {')
      expect(output).not.toContain('const _dracoLoader')
      expect(output).not.toContain('DRACOLoader')
    })
  })

  describe('combined config', () => {
    it('compiles model + HDR combined config with detected loader imports', () => {
      const config = combinedModelHdr
      const output = compileVosConfig(config)
      // Config uses loaders.HDRLoader() and loaders.gltf → detects these
      expect(output).toContain('GLTFLoader')
      expect(output).toContain('HDRLoader')
      expect(output).toContain('DRACOLoader')
      expect(output).toContain('initVos')
      // EXRLoader not referenced in this config → not included
      expect(output).not.toContain('EXRLoader')
    })
  })

  describe('selective addon detection', () => {
    it('only includes detected loaders when setup is present', () => {
      const config = modelDracoAuto
      const output = compileVosConfig(config)
      expect(output).toContain('GLTFLoader')
      expect(output).toContain('DRACOLoader')
      // The setup names none of these
      expect(output).not.toContain('FontLoader')
      expect(output).not.toContain('EXRLoader')
      expect(output).not.toContain('HDRLoader')
    })
  })

  describe('animation config', () => {
    it('compiles config with onFrame hook', () => {
      const config = modelWithAnimations
      const output = compileVosConfig(config)
      expect(output).toContain('const onFrame =')
      expect(output).toContain('mixer')
    })
  })

  describe('validation', () => {
    it('throws on invalid config (missing createContent)', () => {
      const config = {
        version: 2,
        duration: 5,
        camera: { preset: 'perspective' },
        createTimeline: '() => gsap.timeline()',
      } as unknown as VosConfigJson

      expect(() => compileVosConfig(config)).toThrow('Invalid VosConfigJson')
    })

    it('throws on invalid config (negative duration)', () => {
      const config = {
        version: 2,
        duration: -1,
        camera: { preset: 'perspective' },
        createContent: '() => ({})',
        createTimeline: '() => gsap.timeline()',
      } as unknown as VosConfigJson

      expect(() => compileVosConfig(config)).toThrow('Invalid VosConfigJson')
    })
  })
})

describe('the empty-timeline carrier pad', () => {
  it('runs every timeline, first and rebuilt, through __asCarrierIfEmpty', () => {
    const output = compileVosConfig({
      version: 2,
      duration: 4,
      camera: { preset: 'fullscreen' },
      createContent: '(ctx) => ({ objects: [] })',
      createTimeline: '(ctx) => ctx.gsap.timeline({ paused: true })',
    })
    expect(output).toContain('const __asCarrierIfEmpty = (t) => {')
    expect(output).toContain(
      "t.to({}, { duration: DURATION, ease: 'none' }, 0);",
    )
    expect(
      output.match(
        /__asCarrierIfEmpty\(createTimeline\(context, content, DURATION\)\)/g,
      ),
    ).toHaveLength(2)
  })
})
