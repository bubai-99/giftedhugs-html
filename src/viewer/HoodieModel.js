/* HoodieModel — pullover hoodie: hood with a rolled opening, drawstrings with tipped ends,
   kangaroo pocket, and ribbed cuffs and waistband. */
import * as THREE from 'three'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import { GarmentModel } from './GarmentModel.js'

export class HoodieModel extends GarmentModel {
  constructor(materials) { super('/assets/models/hoodie.glb', materials) }

  build({ loops = {}, armDir = [0.545, -0.839], hoodRim, strings }) {
    const down = new THREE.Vector3(0, -1, 0)
    // ribbed cuffs and waistband: 7 cm of rib, gathered in a little
    for (const [name, sx] of [['cuffR', 1], ['cuffL', -1]]) {
      if (!loops[name]) continue
      const c = this.band(loops[name], { dir: new THREE.Vector3(sx * armDir[0], armDir[1], 0), height: 0.07, thick: 0.012, taper: 0.12 })
      this.stitch(c.frames, -0.004)
    }
    if (loops.hem) { const w = this.band(loops.hem, { dir: down, height: 0.075, thick: 0.012, taper: 0.05 }); this.stitch(w.frames, -0.004) }

    // hood opening: a soft rolled edge with a line of stitching inside it
    if (hoodRim?.length > 4) {
      const rim = GarmentModel.curve(hoodRim, false)
      const curve = new THREE.CatmullRomCurve3(rim, false, 'centripetal')
      const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, rim.length * 2, 0.009, 10, false), this.materials.cloth)
      edge.castShadow = true; this.group.add(edge)
    }

    // drawstrings: out of two eyelets at the neck, hanging down with a slight sway, tipped ends
    if (strings?.length === 2) {
      for (const [i, a] of strings.entries()) {
        const s = i === 0 ? -1 : 1, p = new THREE.Vector3(...a)
        const path = new THREE.CatmullRomCurve3([
          p.clone().add(new THREE.Vector3(s * 0.012, -0.03, 0.02)), p.clone().add(new THREE.Vector3(s * 0.016, -0.09, 0.032)),
          p.clone().add(new THREE.Vector3(s * 0.012, -0.2, 0.03)), p.clone().add(new THREE.Vector3(s * 0.018, -0.3, 0.024)),
        ])
        const cord = new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.0042, 8, false), this.materials.cloth); cord.castShadow = true
        const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.007, 0.0022, 8, 24), this.materials.tip)
        eyelet.position.copy(path.getPoint(0)); eyelet.lookAt(eyelet.position.clone().add(new THREE.Vector3(0, 0.3, 1)))
        const end = path.getPoint(1), tangent = path.getTangent(1)
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.005, 0.03, 16), this.materials.tip)
        tip.position.copy(end).addScaledVector(tangent, 0.012); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent)
        this.group.add(cord, eyelet, tip)
      }
    }

    this.pocket()
  }

  // kangaroo pocket: a patch that follows the folds of the front (a decal on the body), with
  // stitched edges and the shadow of its two side openings
  pocket() {
    const W = 0.42, H = 0.22, ray = new THREE.Raycaster(new THREE.Vector3(0, -0.44, 1), new THREE.Vector3(0, 0, -1))
    const hit = ray.intersectObject(this.body)[0]
    if (!hit) return
    const c = Object.assign(document.createElement('canvas'), { width: 840, height: 440 }), g = c.getContext('2d')
    const shape = new Path2D() // trapezoid with curved side openings
    shape.moveTo(150, 10); shape.lineTo(690, 10); shape.quadraticCurveTo(760, 160, 820, 430); shape.lineTo(20, 430); shape.quadraticCurveTo(80, 160, 150, 10); shape.closePath()
    g.fillStyle = '#fff'; g.fill(shape)
    // shading: a soft shadow inside each opening, a lighter top fold
    const sh = (x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); return gr }
    g.save(); g.clip(shape)
    g.fillStyle = sh(40, 190); g.fillRect(0, 0, 200, 440); g.fillStyle = sh(800, 650); g.fillRect(640, 0, 200, 440)
    const top = g.createLinearGradient(0, 10, 0, 50); top.addColorStop(0, 'rgba(255,255,255,.5)'); top.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = top; g.fillRect(0, 0, 840, 60)
    g.restore()
    // stitching round the edge
    g.setLineDash([9, 7]); g.lineWidth = 2.2; g.strokeStyle = 'rgba(0,0,0,.35)'
    const st = new Path2D(); st.moveTo(158, 24); st.lineTo(682, 24); st.moveTo(150, 30); st.quadraticCurveTo(95, 165, 40, 416); st.lineTo(800, 416); st.quadraticCurveTo(745, 165, 690, 30)
    g.stroke(st)
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
    const mat = this.materials.cloth.clone(); mat.map = map; mat.transparent = true; mat.alphaTest = 0.5
    mat.polygonOffset = true; mat.polygonOffsetFactor = -4
    this.materials.all.push(mat); this.materials.textures.push(map)
    const orient = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.face.normal.clone().setY(0).normalize()))
    const decal = new THREE.Mesh(new DecalGeometry(this.body, hit.point, orient, new THREE.Vector3(W, H, 0.3)), mat)
    this.group.add(decal)
  }
}
