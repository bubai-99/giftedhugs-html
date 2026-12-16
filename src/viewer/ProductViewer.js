/* ProductViewer — the 3D apparel viewer: renderer, studio lighting, a soft floor shadow, the camera,
   and the garment on show. Switching garments frees the previous one's geometry and materials.
   It only renders while something changes (camera moving, model loading) and while on screen. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CameraController } from './CameraController.js'
import { MaterialManager } from './MaterialManager.js'
import { TshirtModel } from './TshirtModel.js'
import { HoodieModel } from './HoodieModel.js'

const MODELS = { tee: TshirtModel, hoodie: HoodieModel }

export class ProductViewer {
  constructor(container) {
    this.container = container
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }))
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    r.toneMapping = THREE.NeutralToneMapping // true product colours, soft highlights
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
    container.appendChild(r.domElement)

    const scene = (this.scene = new THREE.Scene())
    const pmrem = new THREE.PMREMGenerator(r)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5
    pmrem.dispose()
    // photo-studio light: a soft key from the upper left, a warm fill, a cool rim from behind
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-1.6, 3, 2.4)
    const fill = new THREE.DirectionalLight(0xfff4e8, 0.5); fill.position.set(2.5, 1, 2)
    const rim = new THREE.DirectionalLight(0xcfe0ff, 1.2); rim.position.set(0.5, 2, -3)
    scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x606060, 0.35))
    // floor: a soft contact shadow under the garment, as in a product photo (a ghost garment is
    // hollow, so a real shadow map would let light through the neck and hem and leave a hole)
    const sc = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), sg = sc.getContext('2d'), rg = sg.createRadialGradient(128, 128, 0, 128, 128, 128)
    rg.addColorStop(0, 'rgba(0,0,0,.42)'); rg.addColorStop(0.45, 'rgba(0,0,0,.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 256, 256)
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }))
    this.floor.rotation.x = -Math.PI / 2; scene.add(this.floor)

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30)
    this.cameraCtl = new CameraController(this.camera, r.domElement)
    this.cameraCtl.controls.addEventListener('change', () => this.invalidate())
    this.maxAnisotropy = r.capabilities.getMaxAnisotropy()

    this.visible = true; this.dirty = true
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this)
    this.ro = new ResizeObserver(this.resize); this.ro.observe(container)
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.invalidate() }); this.io.observe(container)
    this.resize()
    this.raf = requestAnimationFrame(this.frame)
  }

  invalidate() { this.dirty = true }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container
    if (!w || !h) return
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    if (this.box) this.cameraCtl.fit(this.box)
    this.invalidate()
  }

  frame() {
    this.raf = requestAnimationFrame(this.frame)
    if (!this.visible || document.hidden) return
    const moving = this.cameraCtl.update()
    if (moving || this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = false }
    this.onFrame?.()
  }

  // show a garment ('tee' | 'hoodie'); resolves once it is on screen
  async show(type, color) {
    const token = (this.token = Symbol())
    const materials = new MaterialManager({ maxAnisotropy: this.maxAnisotropy })
    materials.setColor(color ?? this.materials?.color ?? '#F4F4F2')
    const model = new MODELS[type](materials)
    const group = await model.load()
    if (token !== this.token) { model.dispose(); materials.dispose(); return } // a newer request won
    this.unload()
    this.model = model; this.materials = materials
    // stand it just above the floor, and frame it
    const box = new THREE.Box3().setFromObject(group)
    group.position.y = -box.min.y + 0.1
    this.scene.add(group)
    this.box = new THREE.Box3().setFromObject(group)
    const size = this.box.getSize(new THREE.Vector3()), c = this.box.getCenter(new THREE.Vector3())
    this.floor.scale.set(size.x * 1.15, size.z * 3.2, 1); this.floor.position.set(c.x, 0.002, c.z)
    this.cameraCtl.fit(this.box)
    this.invalidate()
  }

  setColor(hex) { this.materials?.setColor(hex); this.invalidate() }
  view(name) { this.cameraCtl.view(name) }
  zoom(factor) { this.cameraCtl.zoom(factor) }
  reset() { this.cameraCtl.reset() }
  setAutoRotate(on) { this.cameraCtl.setAutoRotate(on); this.invalidate() }

  unload() {
    this.model?.dispose(); this.materials?.dispose()
    this.model = this.materials = null
  }

  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect()
    this.unload(); this.cameraCtl.dispose(); this.floor.geometry.dispose(); this.floor.material.map.dispose(); this.floor.material.dispose()
    this.scene.environment?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
