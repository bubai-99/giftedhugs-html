/* "See their name on it — live": the name studio.
   Used twice: on the home page (mode 'featured': a few products as tabs) and on personalise.html
   (mode 'all': every product, grouped by category). A flat SVG preview (drag to rotate) always
   works; the Three.js view loads on top when the section nears the screen and WebGL is available.
   3D objects (objects3d.js) are built the first time each product is shown. Clothing has no 3D
   object yet and stays on the flat drawing until real garment model files are in. */
import * as D from './data.js'

const HEART = 'M12 21C6 17 2 13.5 2 8.8 2 5.6 4.4 3.5 7.2 3.5c2 0 3.6 1.1 4.8 2.7 1.2-1.6 2.8-2.7 4.8-2.7 2.8 0 5.2 2.1 5.2 5.3C22 13.5 18 17 12 21z'
// flat preview: where the name prints on each drawing, as a share of the 1000 board
const AREA = { tee: { x: 0.5, y: 0.45, w: 0.38 }, hoodie: { x: 0.5, y: 0.53, w: 0.34 }, mug: { x: 0.44, y: 0.56, w: 0.34 }, card: { x: 0.5, y: 0.5, w: 0.5 } }

// viewer angles, as on the apparel page, plus top and bottom: [key, label, turn°, tilt°] (negative tilt = looking down on it)
const VIEWS = [['front', 'Front', 0, 0], ['back', 'Back', 180, 0], ['side', 'Side', 90, 0], ['top', 'Top', 0, -62], ['bottom', 'Bottom', 0, 55]]
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// name size for a print area `w` wide: big for short names, shrinks to fit long ones
const nameSize = (w, name) => Math.max(14, Math.min(w * 0.42, (w * 1.15) / Math.max(name.length, 1)))
// heart above the name, sized from the name so the two never overlap
const heartSize = (w, fs) => Math.min(w * 0.16, fs * 0.55, 62)

export default (Alpine) => {
  const S = D.studio
  const all = S.items.map((it) => ({ ...it, p: D.byId(it.id) }))
  // a link can open the studio on a product: personalise.html?product=bottle-steel
  const linked = all.find((i) => i.type === new URLSearchParams(location.search).get('product'))

  Alpine.data('nameStudio', (mode = 'featured') => {
    const start = linked ?? (mode === 'all' ? all[0] : all.find((i) => i.featured))
    return {
      S, mode, all,
      type: start.type, cat: start.cat, name: S.defaultName, font: 0, colour: 0, size: 'M',
      days: null, glReady: false, hint: true, fs: 40, hs: 22,
      views: VIEWS, view: 'front', spinning: false, zm: 1,
      setView(v) { this.view = v; this.spinning = false; this.hint = false; this.kick?.() },
      toggleSpin() { this.spinning = !this.spinning; this.hint = false; if (!this.spinning) this.kick?.() },
      zoom(f) { this.zm = Math.min(1.6, Math.max(0.75, +(this.zm * f).toFixed(3))) },
      resetView() { this.view = 'front'; this.spinning = false; this.zm = 1; this.kick?.() },
      // 3D view on? Clothing without a draped model yet (model3d) stays on the flat drawing
      get gl() { return this.glReady && (this.item.cat !== 'apparel' || !!this.item.model3d) },

      // the products on offer right now: the featured few, or the chosen category
      get items() { return mode === 'all' ? all.filter((i) => i.cat === this.cat) : all.filter((i) => i.featured) },
      get item() { return all.find((i) => i.type === this.type) },
      setCat(c) { this.cat = c; if (this.item.cat !== c) this.type = this.items[0].type },
      get shown() { return this.name.trim() || S.defaultName },
      get fab() { return this.item.colours ? S.colours[this.colour].fab : '#FBFAF7' },
      get ink() { return this.item.colours ? S.colours[this.colour].ink : '#E0063A' },
      get family() { return S.fonts[this.font].family },
      get variant() {
        const parts = [`“${this.shown}”`, S.fonts[this.font].label]
        if (this.item.colours) parts.push(S.colours[this.colour].name)
        if (this.item.sizes) parts.push(this.size)
        return parts.join(' · ')
      },
      get area() { const a = AREA[this.item.flat]; return `left:${(a.x - a.w / 2) * 100}%;width:${a.w * 100}%;top:${(a.y - 0.17) * 100}%;height:34%` },

      add() { Alpine.store('cart').add(this.item.id, this.variant) },

      init() {
        this.countdown()
        this.$watch('name', (v) => { if (v.length > S.maxLength) this.name = v.slice(0, S.maxLength) })
        this.$nextTick(() => {
          this.fit()
          new ResizeObserver(() => this.fit()).observe(this.$refs.print)
          document.fonts?.ready.then(() => this.fit())
          this.spin()
        })
      },

      // x-effect: runs whenever the name, product, lettering or colour changes
      sync() {
        const s = { type: this.type, name: this.shown, family: this.family, ink: this.ink, fab: this.fab }
        this.$nextTick(() => { this.fit(); this.redraw3d?.(s) })
      },
      fit() {
        const w = this.$refs.print?.clientWidth || 140
        this.fs = nameSize(w, this.shown); this.hs = heartSize(w, this.fs)
      },

      countdown() {
        const end = new Date(S.countdown.date + 'T00:00:00')
        const d = Math.ceil((end - new Date()) / 864e5)
        this.days = isNaN(d) || d < 0 ? null : d
      },

      /* ---------- rotation: one loop drives the flat preview or the 3D scene ---------- */
      spin() {
        const stage = this.$refs.stage, flat = this.$refs.flat, RM = reduceMotion()
        let ang = 0, vel = 0, drag = false, lx = 0, ly = 0, pitch = 0, last = Date.now(), tilt = 0, tl = 0, raf = 0, visible = false
        this.rot = () => ({ ang, tl })
        this.kick = () => { vel = 0; last = 0 } // a view button: head straight for that angle
        this.$watch('type', () => { last = 0 }) // switching product: settle back to the front straight away

        const up = () => { if (drag) { drag = false; last = Date.now() } }
        stage.addEventListener('pointerdown', (e) => {
          drag = true; lx = e.clientX; ly = e.clientY; vel = 0; this.hint = false
          try { stage.setPointerCapture(e.pointerId) } catch {}
        })
        stage.addEventListener('pointermove', (e) => {
          // a mouse with no button held means the release was missed (e.g. it happened outside the window)
          if (drag && e.pointerType === 'mouse' && !e.buttons) up()
          if (drag) {
            const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; ang += dx * 0.6; vel = dx * 0.6; last = Date.now()
            if (e.pointerType === 'mouse') pitch = Math.max(-75, Math.min(75, pitch - dy * 0.45)) // drag down to look from above, up to look from below
          }
          else if (e.pointerType === 'mouse') { const b = stage.getBoundingClientRect(); tilt = ((e.clientY - b.top) / b.height - 0.5) * -12 }
        })
        // any way the pointer can let go ends the drag, so it can never get stuck spinning
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, up)
        window.addEventListener('blur', up)
        stage.addEventListener('pointerleave', () => { tilt = 0 })
        stage.addEventListener('keydown', (e) => { // keyboard: left/right turn it 30°, up/down tilt it 20°
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault(); this.hint = false; last = Date.now()
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ang += e.key === 'ArrowLeft' ? -30 : 30
          else pitch = Math.max(-75, Math.min(75, pitch + (e.key === 'ArrowDown' ? -20 : 20)))
        })

        const tick = (t) => {
          if (!drag && this.spinning) ang += RM ? 0 : 0.5 // "turn it round": a slow continuous turn
          else if (!drag) {
            ang += vel; vel *= 0.94; if (Math.abs(vel) < 0.05) vel = 0
            // idle: settle on the chosen view (front gets a gentle sway)
            const [, , base, tiltTo] = VIEWS.find((v) => v[0] === this.view)
            if (vel === 0 && Date.now() - last > 2500) {
              const tgt = Math.round((ang - base) / 360) * 360 + base + (RM || this.view !== 'front' ? 0 : Math.sin(t / 1500) * 16)
              ang += (tgt - ang) * 0.06; pitch += (tiltTo - pitch) * 0.06
            }
          }
          this.$refs.prod.style.scale = this.zm
          tl += (pitch + tilt - tl) * 0.1
          if (this.gl) this.render3d?.(ang, tl, t)
          else {
            flat.style.transform = `rotateX(${tl.toFixed(2)}deg) rotateY(${ang.toFixed(2)}deg)`
            flat.style.setProperty('--lum', (0.78 + 0.22 * Math.abs(Math.cos((ang * Math.PI) / 180))).toFixed(3))
          }
          raf = requestAnimationFrame(tick)
        }
        const run = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(tick) }
        new IntersectionObserver(([en]) => { visible = en.isIntersecting; run(); if (visible) this.boot3d() }, { rootMargin: '300px' }).observe(this.$root)
        document.addEventListener('visibilitychange', run)
      },

      /* ---------- Three.js view ---------- */
      async boot3d() {
        if (this.booted) return
        this.booted = true
        try {
          const c = document.createElement('canvas')
          if (!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))) return
          const [T, { RoomEnvironment }, objects] = await Promise.all([
            import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'), import('./objects3d.js'),
          ])
          build3d(T, this, RoomEnvironment, objects)
        } catch (e) { console.warn('[studio] 3D view unavailable, using the flat preview', e) }
      },
    }
  })
}

/* ---------- 3D scene ---------- */
function build3d(T, vm, RoomEnvironment, objects) {
  const prod = vm.$refs.prod
  const cv = document.createElement('canvas'); cv.className = 'studio-gl'; cv.setAttribute('aria-hidden', 'true'); prod.appendChild(cv)
  const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' })
  ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  ren.toneMapping = T.NeutralToneMapping // keeps product colours true while softening highlights
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.15, 4.45); cam.lookAt(0, -0.02, 0)
  // studio light: a soft room for even, photo-like fill, a key light from the upper left, a warm gold rim
  const pmrem = new T.PMREMGenerator(ren)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38
  scene.add(new T.HemisphereLight(0xffffff, 0x2a3a5c, 0.45))
  const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(-2.6, 3.2, 3.4); scene.add(key)
  const rim = new T.DirectionalLight(0xe9c46a, 1.1); rim.position.set(-3.5, 1.5, -3); scene.add(rim)
  const fill = new T.DirectionalLight(0x9fc4ff, 0.3); fill.position.set(3, 0, 2.5); scene.add(fill)

  const root = new T.Group(); scene.add(root)
  const maxAniso = ren.capabilities.getMaxAnisotropy()

  // every product's builder; each runs once, the first time that product is shown.
  // Clothing has none yet: it uses the flat drawing until real garment model files are in.
  const builders = objects.objectBuilders(T, { maxAniso })
  const built = {}
  const get = (type) => {
    if (!builders[type]) return null
    if (!built[type]) { const b = builders[type](); b.group.visible = false; root.add(b.group); built[type] = b }
    return built[type]
  }

  // soft floor shadow
  const shc = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), sg = shc.getContext('2d'), rg = sg.createRadialGradient(128, 128, 4, 128, 128, 128)
  rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 256, 256)
  const shadow = new T.Mesh(new T.PlaneGeometry(2.4, 0.7), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shc), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.scale.x = 0.9; scene.add(shadow)

  let cur = null
  const fontsTried = {}
  const redraw = (s) => {
    const next = get(s.type)
    if (!next) return // no 3D for this product (clothing): the flat drawing shows instead
    if (next !== cur) { if (cur) cur.group.visible = false; cur = next; cur.group.visible = true; shadow.position.y = cur.floor }
    cur.paint(s, printName)
    // canvas text needs the web font loaded first; redraw once it is
    const f = s.family.split(',')[0].trim()
    if (document.fonts && !fontsTried[f]) { fontsTried[f] = 1; document.fonts.load(`80px "${f}"`).then(() => redraw(s)).catch(() => {}) }
  }
  vm.redraw3d = redraw
  redraw({ type: vm.type, name: vm.shown, family: vm.family, ink: vm.ink, fab: vm.fab })
  if (import.meta.env.DEV) window.__studio3d = { built, root, scene } // dev-only handle for debugging

  const size = () => { const w = prod.clientWidth * 1.12; if (w > 0) ren.setSize(w, w, false) }
  size(); new ResizeObserver(size).observe(prod)

  const RM = reduceMotion()
  vm.render3d = (angDeg, tiltDeg, t) => {
    if (!cur) return
    // the flat preview's tilt is in CSS degrees (positive = top away); the scene's x axis turns the other way
    root.rotation.set((-tiltDeg * Math.PI) / 180 + cur.tilt, (angDeg * Math.PI) / 180, 0)
    root.position.y = RM ? 0 : Math.sin(t / 1300) * 0.03
    cur.tick?.(t)
    ren.render(scene, cam)
  }
  vm.glReady = true
}

// heart, then the name under it, centred on (cx, cy) in a print area w wide; measured so they never overlap
function printName(g, s, cx, cy, w) {
  const fs = nameSize(w, s.name), hs = heartSize(w, fs), gap = fs * 0.12
  g.font = `${fs}px ${s.family}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = s.ink
  const m = g.measureText(s.name), asc = m.actualBoundingBoxAscent || fs * 0.75, desc = m.actualBoundingBoxDescent || fs * 0.2
  const top = cy - (hs + gap + asc + desc) / 2
  g.save(); g.translate(cx - hs / 2, top); g.scale(hs / 24, hs / 24); g.fill(new Path2D(HEART)); g.restore()
  g.fillText(s.name, cx, top + hs + gap + asc)
}
