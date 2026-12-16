/* MaterialManager — the fabric materials for the apparel viewer.
   One set per garment: the cloth (cotton jersey: matte, soft sheen, knit micro-texture), the
   inside of the cloth (darker, seen through the neck and cuffs), ribbed trims (collar, cuffs,
   waistband), stitching thread, and small hardware (drawstring tips). Colour changes update all
   of them together. Procedural textures are made once and shared; dispose() frees the rest. */
import * as THREE from 'three'

// tiny tiled normal maps, generated once
function normalMapFromHeight(size, height, strength) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d'), img = g.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (height((x + 1) % size, y) - height((x + size - 1) % size, y)) * strength
    const dy = (height(x, (y + size - 1) % size) - height(x, (y + 1) % size)) * strength
    const l = Math.hypot(dx, dy, 1), o = (y * size + x) * 4
    img.data[o] = (-dx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255
  }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
let shared = null
function sharedTextures() {
  if (shared) return shared
  const n = 128
  // jersey: rows of interlocking "V" loops
  const knit = normalMapFromHeight(n, (x, y) => {
    const cx = (x / n) * 4, cy = (y / n) * 8, fx = cx - Math.floor(cx) - 0.5, fy = cy - Math.floor(cy)
    const leg = Math.abs(Math.abs(fx) * 1.6 - (1 - fy) * 0.55); return Math.exp(-leg * leg * 30)
  }, 2.2)
  // rib: raised vertical ridges (u runs along the band, so ridges repeat along u)
  const rib = normalMapFromHeight(n, (x) => 0.5 + 0.5 * Math.cos(((x / n) * 8) * Math.PI * 2), 3.2)
  // stitch: dashes along u, as an alpha map (white = thread)
  const sc = Object.assign(document.createElement('canvas'), { width: 64, height: 4 }), sg = sc.getContext('2d')
  sg.fillStyle = '#000'; sg.fillRect(0, 0, 64, 4); sg.fillStyle = '#fff'; sg.fillRect(4, 0, 40, 4)
  const stitch = new THREE.CanvasTexture(sc); stitch.wrapS = stitch.wrapT = THREE.RepeatWrapping
  return (shared = { knit, rib, stitch })
}

export class MaterialManager {
  constructor({ maxAnisotropy = 4 } = {}) {
    const tex = sharedTextures()
    this.textures = []
    const repeat = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.anisotropy = maxAnisotropy; c.needsUpdate = true; this.textures.push(c); return c }
    const cotton = { roughness: 0.93, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xb8c0cc) }
    this.cloth = new THREE.MeshPhysicalMaterial({ ...cotton, normalMap: repeat(tex.knit, 170, 150), normalScale: new THREE.Vector2(0.16, 0.16) })
    this.inside = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.BackSide })
    this.rib = new THREE.MeshPhysicalMaterial({ ...cotton, normalMap: repeat(tex.rib, 1, 1), normalScale: new THREE.Vector2(0.45, 0.45) })
    this.thread = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, alphaMap: repeat(tex.stitch, 1, 1), transparent: true, alphaTest: 0.5 })
    this.tip = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.35, metalness: 0.2 })
    this.all = [this.cloth, this.inside, this.rib, this.thread, this.tip]
  }

  // a band or stitch line needs its own texture repeat (it depends on the band's length)
  ribFor(length, ridgesPerMetre = 180) {
    const m = this.rib.clone(); m.normalMap = this.rib.normalMap.clone(); m.normalMap.repeat.set(Math.max(1, Math.round((length * ridgesPerMetre) / 8)), 1); m.normalMap.needsUpdate = true
    this.textures.push(m.normalMap); this.all.push(m); return m
  }
  threadFor(length, stitchesPerMetre = 160) {
    const m = this.thread.clone(); m.alphaMap = this.thread.alphaMap.clone(); m.alphaMap.repeat.set(Math.max(1, Math.round(length * stitchesPerMetre)), 1); m.alphaMap.needsUpdate = true
    this.textures.push(m.alphaMap); this.all.push(m); return m
  }

  setColor(hex) {
    const c = new THREE.Color(hex), dark = c.getHSL({}).l < 0.25
    for (const m of this.all) {
      if (m === this.tip) continue
      if (m === this.inside) m.color.copy(c).multiplyScalar(0.55)
      else if (m.alphaMap) m.color.copy(c).offsetHSL(0, -0.05, dark ? 0.08 : -0.1) // thread: a touch off the fabric
      else m.color.copy(c)
      // a lighter sheen keeps dark fabrics readable; light fabrics get a subtler one
      if (m.sheenColor) m.sheenColor.set(dark ? 0x7d8794 : 0xc9d0da)
    }
    this.color = hex
  }

  dispose() {
    for (const m of this.all) m.dispose()
    for (const t of this.textures) t.dispose()
    this.all = []; this.textures = []
  }
}
