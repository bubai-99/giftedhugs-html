/* GarmentModel — base class for a garment in the apparel viewer.
   Loads a garment baked by the cloth simulation (scripts/drape.mjs → /assets/models/*.glb), shows
   it inside and out, and builds the trims along its open edges: ribbed bands (collar, cuffs,
   waistband), folded hems, and dashed stitching. Subclasses (TshirtModel, HoodieModel) decide
   which trims go where. Units are metres. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const loader = new GLTFLoader()

export class GarmentModel {
  constructor(url, materials) {
    this.url = url
    this.materials = materials
    this.group = new THREE.Group()
  }

  async load() {
    const gltf = await loader.loadAsync(this.url)
    const node = gltf.scene.getObjectByProperty('isMesh', true)
    this.body = new THREE.Mesh(node.geometry, this.materials.cloth)
    this.body.castShadow = true
    const inside = new THREE.Mesh(node.geometry, this.materials.inside)
    this.group.add(this.body, inside)
    this.extras = node.userData ?? {}
    this.build(this.extras)
    return this.group
  }

  /* subclasses add their trims here */
  build() {}

  // smooth a list of [x, y, z] and resample it evenly
  static curve(points, closed, count) {
    const pts = points.map((p) => new THREE.Vector3(...p))
    const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal')
    const out = c.getSpacedPoints(count ?? Math.max(24, Math.round(c.getLength() * 140)))
    if (closed) out.pop()
    // eight passes of neighbour averaging take out the simulation's small wobbles
    let p = out
    for (let k = 0; k < 8; k++) {
      p = p.map((v, i) => {
        if (!closed && (i === 0 || i === p.length - 1)) return v.clone()
        const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]
        return v.clone().multiplyScalar(0.5).addScaledVector(a, 0.25).addScaledVector(b, 0.25)
      })
    }
    return p
  }

  /* a band along an edge: a rounded strip `height` long in direction `dir` (a vector, or a
     function of the point) and `thick` deep. `taper` gathers the far side inwards (cuffs,
     waistbands). Returns the mesh; also returns the path a stitch line should follow. */
  band(points, { dir, height, thick, taper = 0, closed = true, material, inset = 0.004 }) {
    const P = GarmentModel.curve(points, closed), n = P.length, M = 18
    const centre = P.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / n)
    const pos = [], uv = [], idx = []
    let len = 0
    const frames = P.map((p, i) => {
      const prev = P[(i + n - 1) % n], next = P[(i + 1) % n]
      const T = (closed || (i > 0 && i < n - 1) ? next.clone().sub(prev) : i === 0 ? next.clone().sub(p) : p.clone().sub(prev)).normalize()
      const d0 = typeof dir === 'function' ? dir(p) : dir.clone()
      const D = d0.addScaledVector(T, -d0.dot(T)).normalize()
      const N = new THREE.Vector3().crossVectors(T, D).normalize()
      if (N.dot(p.clone().sub(centre)) < 0) N.negate() // outwards
      if (i) len += p.distanceTo(P[i - 1])
      return { p, D, N, u: len }
    })
    if (closed) len += P[n - 1].distanceTo(P[0])
    const rings = closed ? n + 1 : n
    for (let r = 0; r < rings; r++) {
      const { p, D, N, u } = frames[r % n], radial = p.clone().sub(centre).addScaledVector(D, -p.clone().sub(centre).dot(D))
      for (let k = 0; k < M; k++) {
        const a = (k / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
        // a squared-off ellipse: flat faces, rounded edges
        const sx = Math.sign(ca) * Math.abs(ca) ** 0.4, sy = Math.sign(sa) * Math.abs(sa) ** 0.4
        const along = (sx * 0.5 + 0.5) * height - inset, w = (sx * 0.5 + 0.5)
        const q = p.clone().addScaledVector(D, along).addScaledVector(N, sy * thick * 0.5 + thick * 0.15).addScaledVector(radial, -taper * w)
        pos.push(q.x, q.y, q.z); uv.push((r === n ? len : u) / len, k / M)
      }
    }
    for (let r = 0; r < rings - 1; r++) for (let k = 0; k < M; k++) {
      const a = r * M + k, b = r * M + ((k + 1) % M), c = (r + 1) * M + k, d = (r + 1) * M + ((k + 1) % M)
      idx.push(a, c, b, b, c, d)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, material ?? this.materials.ribFor(len)); mesh.castShadow = true
    this.group.add(mesh)
    return { mesh, frames, length: len }
  }

  // dashed stitching `gap` away from an edge (towards -dir, i.e. on the garment), just proud of the cloth
  stitch(frames, gap, lift = 0.003, closed = true) {
    const pts = frames.map(({ p, D, N }) => p.clone().addScaledVector(D, -gap).addScaledVector(N, lift))
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), len = curve.getLength()
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.round(len * 500), 0.0009, 4, closed), this.materials.threadFor(len))
    this.group.add(mesh)
    return mesh
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose() })
    this.group.removeFromParent()
  }
}
