// An image as a vos program: a two-ink print, painted with Canvas 2D.
// Everything the painting needs lives INSIDE createContent, because each
// function travels to the page as a string, without the module around it.
export default {
  version: 2,
  duration: 1,
  size: { width: 1200, height: 1500 },
  camera: { preset: 'fullscreen' },
  data: { paper: '#f1e8d6', ink: '#1f3a5f', accent: '#e4572e', seed: 7 },
  params: [
    { key: 'ink', label: 'Ink', kind: 'color', default: '#1f3a5f', hint: 'The dark plate: hills and sky lines' },
    { key: 'accent', label: 'Accent', kind: 'color', default: '#e4572e', hint: 'The second plate: the sun' },
    { key: 'seed', label: 'Seed', kind: 'number', min: 1, max: 99, step: 1, default: 7, hint: 'Redraws every hand-made wobble' },
  ],
  createContent: (ctx) => {
    const { THREE, scene } = ctx
    const d = ctx.data || {}

    const paint = () => {
      // Design units: the image is composed on a 1200 x 1500 sheet and
      // scaled to whatever frame it is rendered in, so a larger render is
      // sharper, never a blown-up small one.
      const DW = 1200
      const DH = 1500
      const W = ctx.resolution.drawingBufferWidth
      const H = ctx.resolution.drawingBufferHeight
      const k = W / DW
      const sheet = () => {
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        const g = c.getContext('2d')
        g.scale(k, k)
        return [c, g]
      }
      // A seeded generator: the same seed is the same image on every machine.
      let s = (d.seed || 7) * 2654435761
      const rnd = () => {
        s |= 0
        s = (s + 0x6d2b79f5) | 0
        let t = Math.imul(s ^ (s >>> 15), 1 | s)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
      }
      const between = (a, b) => a + (b - a) * rnd()

      // One plate per ink, each on its own sheet, as a print is made.
      const plate = (colour, draw) => {
        const [c, g] = sheet()
        g.fillStyle = colour
        g.strokeStyle = colour
        draw(g)
        // The ink is not solid: knock small specks out of it.
        g.globalCompositeOperation = 'destination-out'
        for (let i = 0; i < 9000; i++) {
          g.globalAlpha = between(0.05, 0.5)
          g.fillRect(between(0, DW), between(0, DH), between(0.6, 2.4), between(0.6, 2.4))
        }
        return c
      }
      // A ridge drawn by a hand: no two spans alike.
      const ridge = (g, y, rise, steps) => {
        g.beginPath()
        g.moveTo(-20, DH + 20)
        let x = -20
        let h = y
        g.lineTo(x, h)
        while (x < DW + 20) {
          const dx = between(DW / steps / 2, (DW / steps) * 1.7)
          const nh = y - between(0, rise)
          g.quadraticCurveTo(x + dx / 2, Math.min(h, nh) - between(0, rise / 3), x + dx, nh)
          x += dx
          h = nh
        }
        g.lineTo(DW + 20, DH + 20)
        g.closePath()
        g.fill()
      }

      const sun = plate(d.accent || '#e4572e', (g) => {
        g.beginPath()
        g.arc(DW * 0.62, DH * 0.36, 250, 0, Math.PI * 2)
        g.fill()
      })
      const hills = plate(d.ink || '#1f3a5f', (g) => {
        g.lineWidth = 5
        for (let i = 0; i < 9; i++) {
          const y = 120 + i * 62 + between(-10, 10)
          g.beginPath()
          g.moveTo(90 + between(-6, 6), y)
          g.lineTo(DW - 90 + between(-6, 6), y + between(-5, 5))
          g.stroke()
        }
        g.globalAlpha = 0.55
        ridge(g, DH * 0.62, 150, 5)
        g.globalAlpha = 1
        ridge(g, DH * 0.78, 110, 7)
      })

      const [out, g] = sheet()
      g.fillStyle = d.paper || '#f1e8d6'
      g.fillRect(0, 0, DW, DH)
      // Inks overprint: where two plates overlap the paper gets darker.
      g.globalCompositeOperation = 'multiply'
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.drawImage(sun, 0, 0)
      // The second plate never lands exactly on the first.
      g.drawImage(hills, 5 * k, -3 * k)
      // Paper tooth, in device pixels so a large render keeps a fine grain.
      g.globalCompositeOperation = 'source-over'
      const grain = g.getImageData(0, 0, W, H)
      const px = grain.data
      for (let i = 0; i < px.length; i += 4) {
        const n = (rnd() - 0.5) * 22
        px[i] += n
        px[i + 1] += n
        px[i + 2] += n
      }
      g.putImageData(grain, 0, 0)
      return out
    }

    const texture = new THREE.CanvasTexture(paint())
    // The painted bytes are already display colours: pass them through.
    texture.colorSpace = THREE.NoColorSpace
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }',
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    mesh.frustumCulled = false
    scene.add(mesh)
    return {
      objects: [mesh],
      refs: {},
      dispose: () => {
        mesh.geometry.dispose()
        material.dispose()
        texture.dispose()
      },
    }
  },
  createTimeline: (ctx) => ctx.gsap.timeline({ paused: true }),
}
