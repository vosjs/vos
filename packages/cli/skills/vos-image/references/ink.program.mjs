// An image as a vos program: one fragment shader paints the whole frame.
// At time 0 it is a still; the same file is a loop, because the only thing
// that reads time is the slow drift of the ink.
export default {
  version: 2,
  duration: 8,
  size: { width: 1200, height: 1500 },
  camera: { preset: 'fullscreen' },
  data: { paper: '#efe6d2', ink: '#14213d', seed: 3 },
  params: [
    { key: 'ink', label: 'Ink', kind: 'color', default: '#14213d', hint: 'The colour floated on the bath' },
    { key: 'seed', label: 'Seed', kind: 'number', min: 1, max: 99, step: 1, default: 3, hint: 'A different pull of the same bath' },
  ],
  createContent: (ctx) => {
    const { THREE, scene } = ctx
    const d = ctx.data || {}
    const fragment = [
      'precision highp float;',
      'uniform vec2 uRes; uniform float uT; uniform float uSeed; uniform vec3 uPaper; uniform vec3 uInk;',
      'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
      'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
      'float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }',
      // The image, as a function of a point on the sheet (y up, 0..1 across the short side).
      'vec3 paint(vec2 uv){',
      '  float loop = 6.2831853 * uT / 8.0;',
      '  vec2 drift = 0.08 * vec2(cos(loop), sin(loop));',
      '  vec2 p = uv * 2.6 + uSeed * 9.7;',
      '  vec2 warp = vec2(fbm(p + drift), fbm(p + 5.2 - drift));',
      '  float bands = sin((p.y + 2.4 * fbm(p + 3.0 * warp)) * 9.0);',
      '  float inked = smoothstep(-0.15, 0.25, bands) * (0.78 + 0.22 * fbm(p * 6.0));',
      '  return mix(uPaper, uInk, inked);',
      '}',
      'void main(){',
      // Four samples a pixel: an edge that is a rule, not a staircase.
      '  vec3 c = vec3(0.0);',
      '  for (int i = 0; i < 4; i++){',
      '    vec2 o = vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) * 0.5 + 0.25;',
      '    c += paint((gl_FragCoord.xy + o - 0.5) / uRes.x);',
      '  }',
      '  c *= 0.25;',
      // Grain per device pixel, still: it belongs to the paper, not the ink.
      '  c += (hash(gl_FragCoord.xy + uSeed) - 0.5) * 0.045;',
      '  gl_FragColor = vec4(c, 1.0);',
      '}',
    ].join('\n')
    const uniforms = {
      uT: { value: 0 },
      uSeed: { value: d.seed || 3 },
      uRes: { value: new THREE.Vector2(ctx.resolution.drawingBufferWidth, ctx.resolution.drawingBufferHeight) },
      uPaper: { value: new THREE.Color(d.paper || '#efe6d2').convertLinearToSRGB() },
      uInk: { value: new THREE.Color(d.ink || '#14213d').convertLinearToSRGB() },
    }
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    mesh.frustumCulled = false
    scene.add(mesh)
    return {
      objects: [mesh],
      refs: { uniforms },
      dispose: () => {
        mesh.geometry.dispose()
        material.dispose()
      },
    }
  },
  createTimeline: (ctx, content, duration) => {
    const tl = ctx.gsap.timeline({ paused: true })
    tl.to(content.refs.uniforms.uT, { value: duration, duration, ease: 'none' }, 0)
    return tl
  },
}
