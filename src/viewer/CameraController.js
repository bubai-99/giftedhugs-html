/* CameraController — orbit camera for the apparel viewer.
   Drag to rotate, scroll or pinch to zoom (OrbitControls with damping), plus animated moves to the
   front / back / side views, button zoom, reset, and a slow turntable (auto-rotate). */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const VIEWS = { front: 0, side: Math.PI / 2, back: Math.PI }
const ease = (t) => 1 - (1 - t) ** 3

export class CameraController {
  constructor(camera, dom) {
    this.camera = camera
    this.controls = new OrbitControls(camera, dom)
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.08, enablePan: false, rotateSpeed: 0.7, zoomSpeed: 0.8,
      minPolarAngle: 0.45, maxPolarAngle: 1.85, autoRotateSpeed: 1.6,
    })
    this.home = { azimuth: 0, polar: 1.42, distance: 2 }
    this.tween = null
    // any drag or wheel stops a running camera move
    this.controls.addEventListener('start', () => { this.tween = null })
  }

  // frame a bounding box: target its centre, set a comfortable distance and zoom range
  fit(box) {
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3())
    const fov = THREE.MathUtils.degToRad(this.camera.fov), fit = Math.max(size.y, size.x / this.camera.aspect) / 2 / Math.tan(fov / 2)
    this.home.distance = fit * 1.38
    this.controls.target.copy(centre)
    this.controls.minDistance = this.home.distance * 0.45
    this.controls.maxDistance = this.home.distance * 1.8
    this.reset(false)
  }

  get spherical() {
    return new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
  }

  // animate to an azimuth / polar / distance (any left undefined stay as they are)
  moveTo({ azimuth, polar, distance }, animate = true) {
    const s = this.spherical, from = { azimuth: s.theta, polar: s.phi, distance: s.radius }
    const to = { azimuth: azimuth ?? s.theta, polar: polar ?? s.phi, distance: distance ?? s.radius }
    // take the short way round
    to.azimuth = from.azimuth + ((((to.azimuth - from.azimuth) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    if (!animate) { this.place(to); return }
    this.tween = { from, to, start: performance.now(), ms: 700 }
  }
  place({ azimuth, polar, distance }) {
    const t = this.controls.target
    this.camera.position.set(t.x + distance * Math.sin(polar) * Math.sin(azimuth), t.y + distance * Math.cos(polar), t.z + distance * Math.sin(polar) * Math.cos(azimuth))
    this.camera.lookAt(t)
  }

  view(name) { this.setAutoRotate(false); this.moveTo({ azimuth: VIEWS[name] ?? 0, polar: this.home.polar }) }
  zoom(factor) { const d = THREE.MathUtils.clamp(this.spherical.radius * factor, this.controls.minDistance, this.controls.maxDistance); this.moveTo({ distance: d }) }
  reset(animate = true) { this.setAutoRotate(false); this.moveTo({ ...this.home }, animate) }
  setAutoRotate(on) { this.controls.autoRotate = on }
  get autoRotate() { return this.controls.autoRotate }

  // the current view's name, if the camera is close to one
  get facing() {
    const a = ((this.spherical.theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    return Object.entries(VIEWS).find(([, v]) => Math.abs(Math.atan2(Math.sin(a - v), Math.cos(a - v))) < 0.3)?.[0] ?? null
  }

  // call every frame; returns true while something is moving
  update() {
    if (this.tween) {
      const { from, to, start, ms } = this.tween, k = Math.min(1, (performance.now() - start) / ms), e = ease(k)
      this.place({ azimuth: from.azimuth + (to.azimuth - from.azimuth) * e, polar: from.polar + (to.polar - from.polar) * e, distance: from.distance + (to.distance - from.distance) * e })
      if (k >= 1) this.tween = null
    }
    return this.controls.update() || !!this.tween || this.controls.autoRotate
  }

  dispose() { this.controls.dispose() }
}
