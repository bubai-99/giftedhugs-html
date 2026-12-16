/* TshirtModel — crew-neck tee: ribbed collar, folded and stitched sleeve and bottom hems. */
import * as THREE from 'three'
import { GarmentModel } from './GarmentModel.js'

export class TshirtModel extends GarmentModel {
  constructor(materials) { super('/assets/models/tee.glb', materials) }

  build({ loops = {}, armDir = [0.7071, -0.7071] }) {
    const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0)
    // crew collar: a 2 cm rib standing up from the neckline, stitched just below it
    if (loops.neck) { const c = this.band(loops.neck, { dir: up, height: 0.022, thick: 0.008 }); this.stitch(c.frames, 0.008) }
    // sleeve hems: the cloth folded back, a line of stitching above the fold
    for (const [name, sx] of [['cuffR', 1], ['cuffL', -1]]) {
      if (!loops[name]) continue
      const h = this.band(loops[name], { dir: new THREE.Vector3(sx * armDir[0], armDir[1], 0), height: 0.016, thick: 0.006, material: this.materials.cloth })
      this.stitch(h.frames, 0.006)
    }
    if (loops.hem) { const h = this.band(loops.hem, { dir: down, height: 0.018, thick: 0.006, material: this.materials.cloth }); this.stitch(h.frames, 0.01) }
  }
}
