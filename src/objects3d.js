/* Hard-shape products for the name studio, modelled in three.js: drinkware, wall & desk decor,
   acrylics, paper goods and accessories. Each builder returns
     { group, paint(s, printName), floor, tilt }
   group  – the object, roughly 2 units tall and centred on the origin
   paint  – redraws the print (name, lettering, colours) onto the object's texture
   floor  – y of the soft floor shadow · tilt – extra forward tilt (radians) so flat goods read well
   Builders are only run when a product is first shown. */

export function objectBuilders(T, { maxAniso = 4 }) {
  /* ---------- helpers ---------- */
  const cnv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const texOf = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = maxAniso; return t }
  const std = (o) => new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...o })
  const phys = (o) => new T.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0, ...o })
  const mesh = (g, m, ...xf) => { const o = new T.Mesh(g, m); if (xf.length) o.position.set(...xf); return o }
  const CREAM = '#FBF6EF'

  // the print: background, then heart + name centred at (x, y), sized for a print area w wide (all in px)
  const art = (c, s, printName, o = {}) => {
    const g = c.getContext('2d'), W = c.width, H = c.height
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1
    g.fillStyle = o.bg ?? CREAM; g.fillRect(0, 0, W, H)
    if (o.halo) { // soft brand glow behind the name on wall & desk pieces
      const r = g.createRadialGradient(W * (o.x ?? 0.5), H * (o.y ?? 0.5), 0, W * (o.x ?? 0.5), H * (o.y ?? 0.5), Math.min(W, H) * 0.55)
      r.addColorStop(0, 'rgba(255,208,218,.75)'); r.addColorStop(1, 'rgba(255,208,218,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H)
    }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.min(W, H) * 0.012; const m = Math.min(W, H) * 0.06; g.strokeRect(m, m, W - 2 * m, H - 2 * m) }
    printName(g, { ...s, ink: o.ink ?? s.ink }, W * (o.x ?? 0.5), H * (o.y ?? 0.5), W * (o.w ?? 0.5))
  }

  // rounded-rectangle outline, centred
  const rrect = (w, h, r) => {
    const s = new T.Shape(), x = -w / 2, y = -h / 2
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r)
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s
  }
  /* extrude a shape to `depth` (centred on z = 0) and split it into three material groups:
     0 = front face (+z), 1 = back face, 2 = sides. Face UVs follow x/y over `box` (default: the
     shape's own bounds), so a texture lands on the front exactly once. */
  const slab = (shape, depth, { bevel = 0, box, curve = 24 } = {}) => {
    const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: curve })
    geo.translate(0, 0, -depth / 2)
    const pos = geo.attributes.position, uv = geo.attributes.uv
    geo.computeBoundingBox()
    const b = box ?? { minX: geo.boundingBox.min.x, minY: geo.boundingBox.min.y, w: geo.boundingBox.max.x - geo.boundingBox.min.x, h: geo.boundingBox.max.y - geo.boundingBox.min.y }
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - b.minX) / b.w, (pos.getY(i) - b.minY) / b.h)
    // re-group the caps by which way they face
    const cap = geo.groups[0], side = geo.groups[1], front = [], back = []
    for (let t = cap.start; t < cap.start + cap.count; t += 3) (pos.getZ(t) > 0 ? front : back).push(t)
    const order = [...front, ...back], P = pos.array.slice(), U = uv.array.slice(), N = geo.attributes.normal.array.slice()
    order.forEach((src, k) => {
      for (let v = 0; v < 3; v++) {
        const s = src + v, d = cap.start + k * 3 + v
        pos.array.set(P.subarray(s * 3, s * 3 + 3), d * 3); geo.attributes.normal.array.set(N.subarray(s * 3, s * 3 + 3), d * 3); uv.array.set(U.subarray(s * 2, s * 2 + 2), d * 2)
      }
    })
    geo.clearGroups(); geo.addGroup(cap.start, front.length * 3, 0); geo.addGroup(cap.start + front.length * 3, back.length * 3, 1); geo.addGroup(side.start, side.count, 2)
    pos.needsUpdate = uv.needsUpdate = true
    return geo
  }
  // turn a 2D profile (bottom → top) round the y axis; UVs: u round (0.5 = front), v = height
  const lathe = (pts, seg = 96) => {
    const geo = new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg, Math.PI, Math.PI * 2)
    const pos = geo.attributes.position, uv = geo.attributes.uv; geo.computeBoundingBox()
    const y0 = geo.boundingBox.min.y, h = geo.boundingBox.max.y - y0
    for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) - y0) / h)
    return geo
  }
  // print band round a cylinder: the canvas covers the full turn, name centred on the front
  const wrapCanvas = (r, h, wide = 2048) => cnv(wide, Math.round((wide * h) / (Math.PI * 2 * r)))

  /* ---------- drinkware ---------- */
  const mug = ({ outer = '#FBFAF7', inner = '#FBFAF7', handle = outer, rim = null, magic = false, enamel = false } = {}) => {
    const grp = new T.Group(), r = enamel ? 0.66 : 0.62, h = enamel ? 1.1 : 1.3
    const c = wrapCanvas(r, h), map = texOf(c)
    const glaze = (color, o = {}) => phys({ color, roughness: enamel ? 0.18 : 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, ...o })
    const bodyMat = glaze('#ffffff', { map })
    const body = mesh(new T.CylinderGeometry(r, r - 0.02, h, 128, 1, true, -Math.PI, Math.PI * 2), bodyMat)
    const innerM = mesh(new T.CylinderGeometry(r - 0.05, r - 0.07, h - 0.04, 96, 1, true), glaze(inner, { side: T.BackSide }))
    const lip = mesh(new T.TorusGeometry(r - 0.025, 0.028, 16, 128), glaze(rim ?? inner)); lip.rotation.x = Math.PI / 2; lip.position.y = h / 2
    const base = mesh(new T.CircleGeometry(r - 0.02, 96), glaze(outer)); base.rotation.x = Math.PI / 2; base.position.y = -h / 2
    const floorIn = mesh(new T.CircleGeometry(r - 0.07, 96), glaze(inner)); floorIn.rotation.x = -Math.PI / 2; floorIn.position.y = -h / 2 + 0.06
    const tea = mesh(new T.CircleGeometry(r - 0.06, 96), std({ color: 0x2a160c, roughness: 0.15 })); tea.rotation.x = -Math.PI / 2; tea.position.y = h * 0.32
    const hd = enamel
      ? mesh(new T.TorusGeometry(0.24, 0.035, 12, 48, Math.PI * 1.15), glaze(handle))
      : mesh(new T.TorusGeometry(0.3, 0.075, 24, 64, Math.PI), glaze(handle))
    hd.rotation.z = enamel ? -Math.PI / 1.75 : -Math.PI / 2; hd.position.x = r - 0.02; hd.scale.set(1, enamel ? 1 : 1.15, enamel ? 0.6 : 1)
    grp.add(body, innerM, lip, base, floorIn, tea, hd)
    let veil = null
    if (magic) { // heat-reveal mug: a black skin that fades away and comes back
      veil = mesh(new T.CylinderGeometry(r + 0.003, r - 0.017, h - 0.01, 128, 1, true, -Math.PI, Math.PI * 2), glaze('#111214', { transparent: true, opacity: 1 }))
      grp.add(veil)
    }
    grp.scale.setScalar(1.05)
    return {
      group: grp, floor: -h / 2 * 1.05 - 0.01, tilt: 0.12,
      paint(s, pn) { art(c, s, pn, { bg: outer, ink: outer === '#17181B' ? '#E9C46A' : '#E0063A', x: 0.5, y: 0.5, w: 0.2 }); map.needsUpdate = true },
      tick: magic ? (t) => { veil.material.opacity = 0.5 + 0.5 * Math.cos(t / 1400) } : null,
    }
  }

  const bottle = (kind) => {
    const grp = new T.Group()
    // profiles: [radius, y] from the bottom up
    const P = {
      steel: { body: [[0, -0.95], [0.26, -0.95], [0.3, -0.91], [0.31, -0.85], [0.31, 0.45], [0.29, 0.58], [0.22, 0.7], [0.17, 0.76], [0.17, 0.8]], coat: '#F4F4F2', band: [-0.6, 0.35] },
      sipper: { body: [[0, -1], [0.25, -1], [0.28, -0.97], [0.285, -0.9], [0.285, 0.5], [0.27, 0.62], [0.17, 0.74], [0.14, 0.78], [0.14, 0.82]], coat: '#F7F7F5', band: [-0.7, 0.4] },
      tumbler: { body: [[0, -0.85], [0.25, -0.85], [0.27, -0.82], [0.28, -0.76], [0.37, 0.6], [0.375, 0.66]], coat: '#F6F2EE', band: [-0.55, 0.45] },
    }[kind]
    const [b0, b1] = P.band, rMid = kind === 'tumbler' ? 0.33 : P.body[4][0]
    const c = wrapCanvas(rMid, b1 - b0), map = texOf(c)
    const geo = lathe(P.body, 128)
    // print only on the band: remap v so the band is 0…1 and clamp the rest to the canvas edge colour
    const pos = geo.attributes.position, uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setY(i, Math.min(1, Math.max(0, (pos.getY(i) - b0) / (b1 - b0))))
    map.wrapT = T.ClampToEdgeWrapping
    const coat = phys({ color: '#ffffff', map, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 })
    grp.add(mesh(geo, coat))
    const metal = std({ color: 0xd9dce1, metalness: 1, roughness: 0.28 })
    const blackPlastic = std({ color: 0x1b1c1f, roughness: 0.55 })
    if (kind === 'steel') {
      grp.add(mesh(new T.CylinderGeometry(0.2, 0.2, 0.26, 64), metal, 0, 0.93, 0)) // screw cap
      const ring = mesh(new T.TorusGeometry(0.13, 0.025, 12, 48), metal, 0, 1.12, 0); grp.add(ring)
    } else if (kind === 'sipper') {
      grp.add(mesh(new T.CylinderGeometry(0.17, 0.18, 0.16, 64), blackPlastic, 0, 0.9, 0))
      grp.add(mesh(new T.CylinderGeometry(0.05, 0.065, 0.16, 32), blackPlastic, 0.04, 1.05, 0.02)) // spout
      const loop = mesh(new T.TorusGeometry(0.11, 0.02, 12, 48, Math.PI * 1.3), blackPlastic, -0.06, 0.98, 0); loop.rotation.z = Math.PI * 0.1; grp.add(loop)
    } else {
      grp.add(mesh(new T.CylinderGeometry(0.39, 0.385, 0.1, 96), std({ color: 0xf2f2f2, roughness: 0.35 }), 0, 0.71, 0)) // lid
      const straw = mesh(new T.CylinderGeometry(0.03, 0.03, 0.9, 24), phys({ color: 0xd8f0ee, roughness: 0.1, transparent: true, opacity: 0.85 }), 0.1, 0.95, 0.04)
      straw.rotation.z = -0.12; grp.add(straw)
    }
    grp.scale.setScalar(0.86); grp.position.y = -0.08
    return { group: grp, floor: P.body[0][1] * 0.86 - 0.09, tilt: 0.08, paint(s, pn) { art(c, s, pn, { bg: P.coat, ink: '#E0063A', w: 0.25 }); map.needsUpdate = true } }
  }

  /* ---------- wall & desk ---------- */
  const framed = () => { // framed poster: moulding, white mount, print, glass
    const grp = new T.Group(), W = 1.3, H = 1.7, f = 0.09, d = 0.08
    const wood = std({ color: 0x1d1d1f, roughness: 0.55 })
    const frame = rrect(W, H, 0.004), hole = rrect(W - 2 * f, H - 2 * f, 0.002); frame.holes.push(hole)
    grp.add(mesh(new T.ExtrudeGeometry(frame, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }), wood, 0, 0, -d / 2))
    grp.add(mesh(new T.PlaneGeometry(W - 2 * f, H - 2 * f), std({ color: 0xf7f5f0, roughness: 0.9 }), 0, 0, -0.005)) // mount
    const c = cnv(900, 1200), map = texOf(c)
    grp.add(mesh(new T.PlaneGeometry(W - 2 * f - 0.18, H - 2 * f - 0.18), std({ map, roughness: 0.8 }), 0, 0, -0.002))
    grp.add(mesh(new T.PlaneGeometry(W - 2 * f, H - 2 * f), phys({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, clearcoat: 1 }), 0, 0, 0.02)) // glass
    const backing = mesh(new T.PlaneGeometry(W - 0.02, H - 0.02), std({ color: 0x8a6b4a, roughness: 0.95 }), 0, 0, -d / 2 - 0.001); backing.rotation.y = Math.PI; grp.add(backing)
    return { group: grp, floor: -H / 2 - 0.05, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.62 }); map.needsUpdate = true } }
  }

  const canvasPrint = () => { // gallery-wrapped canvas on a wooden stretcher
    const grp = new T.Group(), W = 1.5, H = 1.5, d = 0.14
    const c = cnv(1024, 1024), map = texOf(c)
    const linen = std({ color: 0xe9e1d2, roughness: 0.95 }), side = std({ color: 0xffffff, roughness: 0.85 })
    const front = std({ map, roughness: 0.85 })
    const box = new T.BoxGeometry(W, H, d, 1, 1, 1)
    // box faces: +x, -x, +y, -y, +z (front), -z (back); sides get the canvas colour
    grp.add(new T.Mesh(box, [side, side, side, side, front, linen]))
    return { group: grp, floor: -H / 2 - 0.05, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.6 }); side.color.set(CREAM); map.needsUpdate = true } }
  }

  const acrylicPoster = () => { // printed acrylic panel on four steel stand-offs
    const grp = new T.Group(), W = 1.3, H = 1.7, d = 0.05
    const c = cnv(900, 1200), map = texOf(c)
    const glassy = phys({ color: 0xffffff, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.25 })
    grp.add(new T.Mesh(slab(rrect(W, H, 0.03), d), [glassy, glassy, phys({ color: 0xdff3ef, roughness: 0.05, transparent: true, opacity: 0.6 })]))
    grp.add(mesh(new T.PlaneGeometry(W - 0.02, H - 0.02), std({ map, roughness: 0.3 }), 0, 0, -d / 2 + 0.002))
    const steel = std({ color: 0xd7dade, metalness: 1, roughness: 0.25 })
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const so = mesh(new T.CylinderGeometry(0.045, 0.045, 0.12, 32), steel, x * (W / 2 - 0.1), y * (H / 2 - 0.1), 0.0); so.rotation.x = Math.PI / 2; grp.add(so)
    }
    return { group: grp, floor: -H / 2 - 0.05, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.62 }); map.needsUpdate = true } }
  }

  const acrylicFrame = () => { // thick acrylic photo block with a slanted stand
    const grp = new T.Group(), W = 1.2, H = 1.55, d = 0.08
    const c = cnv(900, 1160), map = texOf(c)
    const clear = phys({ color: 0xf2fbf9, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.3 })
    const block = mesh(slab(rrect(W, H, 0.05), d, { bevel: 0.01 }), [clear, clear, phys({ color: 0xcfeee8, roughness: 0.05, transparent: true, opacity: 0.55 })])
    const photo = mesh(new T.PlaneGeometry(W - 0.12, H - 0.12), std({ map, roughness: 0.4 }), 0, 0, -d / 2 + 0.004)
    const panel = new T.Group(); panel.add(block, photo); panel.rotation.x = -0.12; panel.position.set(0, 0.04, 0.05)
    const stand = mesh(slab(rrect(0.5, 1.0, 0.04), 0.04), [clear, clear, clear], 0, -0.25, -0.32); stand.rotation.x = 0.45
    grp.add(panel, stand)
    return { group: grp, floor: -H / 2 - 0.02, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.62 }); map.needsUpdate = true } }
  }

  const standee = () => { // acrylic display stand: arched cut-out slotted into a base
    const grp = new T.Group(), W = 1.05, H = 1.5, d = 0.05
    const s = new T.Shape(); s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, H / 2 - W / 2); s.absarc(0, H / 2 - W / 2, W / 2, 0, Math.PI, false); s.lineTo(-W / 2, -H / 2)
    const c = cnv(700, 1000), map = texOf(c)
    const edge = phys({ color: 0xd2f0ea, roughness: 0.05, transparent: true, opacity: 0.6 })
    const face = phys({ map, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 })
    grp.add(new T.Mesh(slab(s, d, { curve: 48 }), [face, std({ color: 0xffffff, roughness: 0.6 }), edge]))
    const base = mesh(slab(rrect(0.9, 0.3, 0.06), 0.12), [edge, edge, edge], 0, -H / 2 - 0.02, 0); base.rotation.x = -Math.PI / 2
    grp.add(base)
    return { group: grp, floor: -H / 2 - 0.09, tilt: 0, paint(s2, pn) { art(c, s2, pn, { halo: true, y: 0.56, w: 0.7 }); map.needsUpdate = true } }
  }

  const coaster = () => { // MDF coaster: glossy printed top, cork base — a pair, one leaning
    const grp = new T.Group(), Sz = 1.0, d = 0.06
    const c = cnv(900, 900), map = texOf(c)
    const top = phys({ map, roughness: 0.18, clearcoat: 0.8 }), cork = std({ color: 0x9a7350, roughness: 1 }), edge = std({ color: 0x3b3b3d, roughness: 0.6 })
    const geo = slab(rrect(Sz, Sz, 0.09), d)
    const lie = mesh(geo, [top, cork, edge], -0.18, -0.55, 0.15); lie.rotation.x = -Math.PI / 2 + 0.02; lie.rotation.z = 0.2
    const lean = mesh(geo, [top, cork, edge], 0.12, -0.05, -0.32); lean.rotation.x = -0.32
    grp.add(lie, lean)
    return { group: grp, floor: -0.6, tilt: 0.05, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.62 }); map.needsUpdate = true } }
  }

  const magnet = () => { // small acrylic fridge magnet, shown on a sliver of fridge door
    const grp = new T.Group(), W = 0.95, H = 0.7, d = 0.05
    const c = cnv(950, 700), map = texOf(c)
    const face = phys({ map, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 })
    const clear = phys({ color: 0xe3f5f1, roughness: 0.05, transparent: true, opacity: 0.6 })
    grp.add(mesh(slab(rrect(W, H, 0.08), d, { bevel: 0.008 }), [face, std({ color: 0x111111 }), clear], 0, 0, 0.03))
    grp.scale.setScalar(1.45)
    return { group: grp, floor: -0.62, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.6 }); map.needsUpdate = true } }
  }

  const ornament = () => { // round acrylic Christmas ornament on a red ribbon
    const grp = new T.Group(), R = 0.62, d = 0.045
    const s = new T.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false)
    const hole = new T.Path(); hole.absarc(0, R - 0.1, 0.04, 0, Math.PI * 2, true); s.holes.push(hole)
    const c = cnv(900, 900), map = texOf(c)
    const face = phys({ map, roughness: 0.06, clearcoat: 1 }), edge = phys({ color: 0xd9f2ec, roughness: 0.05, transparent: true, opacity: 0.6 })
    const dy = -0.25, disc = mesh(slab(s, d, { curve: 64 }), [face, face, edge], 0, dy, 0)
    // ribbon: one loop threaded through the hole, rising to a small bow-less hanging point
    const hy = dy + R - 0.1, top = hy + 0.55
    const loop = [[0, hy - 0.02, 0.03], [0.07, hy + 0.12, 0.02], [0.03, top - 0.05, 0.005], [0, top, 0], [-0.03, top - 0.05, -0.005], [-0.07, hy + 0.12, -0.02], [0, hy - 0.02, -0.03]]
    const ribbon = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(loop.map((p) => new T.Vector3(...p)), true), 80, 0.011, 8, true), std({ color: 0xc1121f, roughness: 0.6 }))
    grp.add(disc, ribbon)
    return { group: grp, floor: dy - R - 0.05, tilt: 0, paint(s2, pn) { art(c, s2, pn, { halo: true, w: 0.55 }); map.needsUpdate = true } }
  }

  const puzzle = () => { // 4 × 3 jigsaw, one piece lifted out
    const grp = new T.Group(), cols = 4, rows = 3, W = 1.8, H = 1.35, d = 0.04, pw = W / cols, ph = H / rows
    const c = cnv(1200, 900), map = texOf(c)
    const face = std({ map, roughness: 0.6 }), backM = std({ color: 0x8f8a83, roughness: 1 }), edgeM = std({ color: 0xd8d2c8, roughness: 1 })
    // knob direction for each inner edge (seeded so it never changes)
    let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    const hK = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols }, () => (j === 0 || j === rows ? 0 : rnd() > 0.5 ? 1 : -1)))
    const vK = Array.from({ length: rows }, () => Array.from({ length: cols + 1 }, (_, i) => (i === 0 || i === cols ? 0 : rnd() > 0.5 ? 1 : -1)))
    const edge = (s, ax, ay, bx, by, k, nx, ny) => { // a, b corners; k = knob direction along normal (nx, ny)
      if (!k) return s.lineTo(bx, by)
      const L = Math.hypot(bx - ax, by - ay), p = (t, o) => [ax + (bx - ax) * t + nx * k * o * L, ay + (by - ay) * t + ny * k * o * L]
      s.lineTo(...p(0.36, 0)); s.bezierCurveTo(...p(0.42, 0), ...p(0.3, 0.22), ...p(0.5, 0.22)); s.bezierCurveTo(...p(0.7, 0.22), ...p(0.58, 0), ...p(0.64, 0)); s.lineTo(bx, by)
    }
    const box = { minX: -W / 2, minY: -H / 2, w: W, h: H }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x0 = -W / 2 + i * pw, y0 = H / 2 - (j + 1) * ph, x1 = x0 + pw, y1 = y0 + ph
      const s = new T.Shape(); s.moveTo(x0, y0)
      edge(s, x0, y0, x1, y0, hK[j + 1][i], 0, 1)       // bottom
      edge(s, x1, y0, x1, y1, vK[j][i + 1], 1, 0)       // right
      edge(s, x1, y1, x0, y1, hK[j][i], 0, 1)           // top
      edge(s, x0, y1, x0, y0, vK[j][i], 1, 0)           // left
      const piece = mesh(slab(s, d, { box, curve: 12 }), [face, backM, edgeM])
      const cx = x0 + pw / 2, cy = y0 + ph / 2
      piece.geometry.translate(-cx, -cy, 0); piece.position.set(cx, cy, 0); piece.scale.setScalar(0.985)
      if (i === 3 && j === 0) { piece.position.set(cx + 0.18, cy + 0.12, 0.12); piece.rotation.z = 0.2 } // the lifted piece
      grp.add(piece)
    }
    const board = new T.Group(); board.add(...grp.children.splice(0)); board.rotation.x = -0.95; grp.add(board)
    return { group: grp, floor: -0.62, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.5 }); map.needsUpdate = true } }
  }

  const planner = () => { // A5 hardback planner, standing, cover printed
    const grp = new T.Group(), W = 1.12, H = 1.58, d = 0.18, board = 0.025
    const c = cnv(800, 1130), map = texOf(c)
    const cover = std({ map, roughness: 0.55 }), cloth = std({ color: 0x0b1f3a, roughness: 0.8 })
    // pages: lined edge texture
    const pc = cnv(256, 64), pg = pc.getContext('2d'); pg.fillStyle = '#f6f2ea'; pg.fillRect(0, 0, 256, 64); pg.strokeStyle = 'rgba(0,0,0,.08)'
    for (let y = 2; y < 64; y += 3) { pg.beginPath(); pg.moveTo(0, y); pg.lineTo(256, y); pg.stroke() }
    const pages = std({ map: texOf(pc), roughness: 0.95 })
    grp.add(new T.Mesh(new T.BoxGeometry(W - 0.03, H - 0.05, d - 2 * board), [pages, cloth, pages, pages, pages, pages]))
    grp.add(new T.Mesh(new T.BoxGeometry(W, H, board), [cloth, cloth, cloth, cloth, cover, cloth]).translateZ(d / 2 - board / 2))
    grp.add(new T.Mesh(new T.BoxGeometry(W, H, board), cloth).translateZ(-d / 2 + board / 2))
    grp.add(mesh(new T.BoxGeometry(0.05, H, d), cloth, -W / 2 - 0.01, 0, 0)) // spine
    const band = mesh(new T.BoxGeometry(0.03, H + 0.004, d + 0.006), std({ color: 0xe0063a, roughness: 0.7 }), W / 2 - 0.16, 0, 0) // elastic
    grp.add(band)
    return { group: grp, floor: -H / 2 - 0.02, tilt: 0, paint(s, pn) { art(c, s, pn, { bg: '#F3EEE6', halo: true, w: 0.6, y: 0.42 }); map.needsUpdate = true } }
  }

  /* ---------- accessories ---------- */
  const phoneCase = () => { // printed back of a slim case with a camera cut-out
    const grp = new T.Group(), W = 0.82, H = 1.7, d = 0.1
    const outline = rrect(W, H, 0.13), cam = rrect(0.34, 0.34, 0.08)
    const camHole = new T.Path(); cam.getPoints(12).forEach((p, i) => (i ? camHole.lineTo(p.x - W / 2 + 0.24, p.y + H / 2 - 0.24) : camHole.moveTo(p.x - W / 2 + 0.24, p.y + H / 2 - 0.24)))
    outline.holes.push(camHole)
    const c = cnv(600, 1240), map = texOf(c)
    const back = phys({ map, roughness: 0.22, clearcoat: 0.7 }), rim = std({ color: 0x18191c, roughness: 0.45 })
    const shell = mesh(slab(outline, d, { bevel: 0.015, curve: 16 }), [back, rim, rim]); shell.rotation.y = 0
    grp.add(shell)
    const glass = std({ color: 0x0c0d10, roughness: 0.08, metalness: 0.4 })
    const bump = mesh(new T.BoxGeometry(0.3, 0.3, 0.06), std({ color: 0x2a2c31, roughness: 0.3 }), -W / 2 + 0.24, H / 2 - 0.24, d / 2 - 0.01)
    grp.add(bump)
    for (const [x, y] of [[-0.065, 0.065], [-0.065, -0.065], [0.07, 0]]) {
      const lens = mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 32), glass, -W / 2 + 0.24 + x, H / 2 - 0.24 + y, d / 2 + 0.03); lens.rotation.x = Math.PI / 2; grp.add(lens)
    }
    return { group: grp, floor: -H / 2 - 0.03, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.75, y: 0.56 }); map.needsUpdate = true } }
  }

  const mousePad = () => { // fabric-top mouse pad with stitched edge, lying at an angle
    const grp = new T.Group(), W = 1.9, H = 1.55, d = 0.04
    const c = cnv(1200, 980), map = texOf(c)
    const top = std({ map, roughness: 0.95 }), rubber = std({ color: 0x151515, roughness: 0.9 })
    const pad = mesh(slab(rrect(W, H, 0.12), d), [top, rubber, rubber])
    const stitch = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rrect(W - 0.01, H - 0.01, 0.12).getSpacedPoints(160).map((p) => new T.Vector3(p.x, p.y, d / 2)), true), 200, 0.012, 6, true), std({ color: 0x222222, roughness: 1 }))
    const g2 = new T.Group(); g2.add(pad, stitch); g2.rotation.x = -1.05; grp.add(g2)
    return { group: grp, floor: -0.72, tilt: 0, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.48 }); map.needsUpdate = true } }
  }

  const tote = () => { // canvas tote: soft panel with a little body, two webbing handles
    const grp = new T.Group(), W = 1.3, H = 1.35
    const c = cnv(960, 1000), map = texOf(c)
    const canvasMat = std({ map, roughness: 0.95 }), plain = std({ color: 0xefe6d6, roughness: 0.95 })
    // a gently puffed panel (front) and its back
    const geo = new T.PlaneGeometry(W, H, 40, 40), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (W / 2), y = p.getY(i) / (H / 2); p.setZ(i, 0.07 * (1 - x * x) * (1 - 0.6 * y * y) + 0.008 * Math.sin(9 * x + 3 * y)) }
    geo.computeVertexNormals()
    const front = mesh(geo, canvasMat), back = mesh(geo, plain); back.rotation.y = Math.PI
    grp.add(front, back)
    const sideG = new T.PlaneGeometry(0.06, H); const sideM = std({ color: 0xe4dac8, roughness: 0.95, side: T.DoubleSide })
    grp.add(mesh(sideG, sideM, -W / 2, 0, 0).rotateY(Math.PI / 2), mesh(sideG, sideM, W / 2, 0, 0).rotateY(Math.PI / 2))
    const webbing = std({ color: 0xe9dfcd, roughness: 0.9 })
    for (const z of [0.03, -0.03]) {
      const pts = [[-0.32, H / 2 - 0.02], [-0.33, H / 2 + 0.35], [-0.12, H / 2 + 0.62], [0.12, H / 2 + 0.62], [0.33, H / 2 + 0.35], [0.32, H / 2 - 0.02]].map(([x, y]) => new T.Vector3(x, y, z))
      grp.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.028, 8, false), webbing))
    }
    grp.position.y = -0.25
    return { group: grp, floor: -H / 2 - 0.28, tilt: 0, paint(s, pn) { art(c, s, pn, { bg: '#F1E8D8', w: 0.6, y: 0.52 }); map.needsUpdate = true } }
  }

  const badge = () => { // pin-back button badge: printed dome, metal rim
    const grp = new T.Group(), R = 0.7
    const c = cnv(900, 900), map = texOf(c)
    const dome = mesh(new T.SphereGeometry(R * 1.9, 96, 24, 0, Math.PI * 2, 0, 0.37), phys({ map, roughness: 0.12, clearcoat: 1 }))
    dome.rotation.x = Math.PI / 2; dome.position.z = -R * 1.9 * Math.cos(0.37) + 0.05
    // map the dome's texture flat from the front (a photo printed under a clear dome)
    const p = dome.geometry.attributes.position, uv = dome.geometry.attributes.uv, rMax = R * 1.9 * Math.sin(0.37)
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * rMax), 0.5 - p.getZ(i) / (2 * rMax))
    const rim = mesh(new T.TorusGeometry(rMax, 0.03, 16, 96), std({ color: 0xcfd2d6, metalness: 1, roughness: 0.3 }), 0, 0, -0.02)
    const backPlate = mesh(new T.CircleGeometry(rMax, 64), std({ color: 0xbfc3c8, metalness: 1, roughness: 0.35 }), 0, 0, -0.04); backPlate.rotation.y = Math.PI
    grp.add(dome, rim, backPlate); grp.scale.setScalar(1.45)
    return { group: grp, floor: -0.85, tilt: 0.1, paint(s, pn) { art(c, s, pn, { halo: true, w: 0.5 }); map.needsUpdate = true } }
  }

  /* ---------- clothing: a garment baked by cloth simulation (scripts/drape.mjs) ---------- */
  // knit: a tiny tiled normal map of interlocking "V" stitches, the texture of jersey fabric
  let knitTex = null
  const knit = () => {
    if (knitTex) return knitTex
    const n = 128, c = cnv(n, n), g = c.getContext('2d'), img = g.createImageData(n, n)
    const h = (x, y) => { const cx = (x / n) * 4, cy = (y / n) * 8, fx = cx - Math.floor(cx) - 0.5, fy = cy - Math.floor(cy), leg = Math.abs(Math.abs(fx) * 1.6 - (1 - fy) * 0.55); return Math.exp(-leg * leg * 30) }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (h((x + 1) % n, y) - h((x + n - 1) % n, y)) * 2.2, dy = (h(x, (y + n - 1) % n) - h(x, (y + 1) % n)) * 2.2, l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4
      img.data[o] = (-dx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255
    }
    g.putImageData(img, 0, 0)
    knitTex = new T.CanvasTexture(c); knitTex.wrapS = knitTex.wrapT = T.RepeatWrapping; knitTex.repeat.set(60, 52)
    return knitTex
  }
  const draped = (url, { height = 1.9, print = { u: 0.25, v: 0.32, w: 0.12 }, label = { u: 0.75, v: 0.19 } } = {}) => {
    const grp = new T.Group(), c = cnv(2048, 888), map = texOf(c)
    const fabric = (o) => new T.MeshPhysicalMaterial({ roughness: 0.92, metalness: 0, sheen: 1, sheenRoughness: 0.5, sheenColor: new T.Color(0x8d99b0), normalMap: knit(), normalScale: new T.Vector2(0.3, 0.3), ...o })
    const outer = fabric({ map }), rib = fabric({}), inner = std({ roughness: 1, side: T.BackSide })
    const tinted = [] // extra cloth parts (hoodie pocket) that follow the fabric colour
    const ud0 = { hood: url.includes('hoodie') } // hoodie: lighter inside, so underarm gaps don't read as holes
    let last = null
    const paint = (s, pn) => {
      last = [s, pn]
      art(c, s, pn, { bg: s.fab, x: print.u, y: print.v, w: print.w })
      const g = c.getContext('2d'); g.font = '700 15px Figtree, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(128,128,128,.7)'
      g.fillText('G I F T E D H U G S', label.u * c.width, label.v * c.height)
      map.needsUpdate = true
      rib.color.set(s.fab); inner.color.set(s.fab).multiplyScalar(ud0.hood ? 0.85 : 0.55)
      for (const m of tinted) m.color.set(s.fab)
    }
    import('three/examples/jsm/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
      .then((gltf) => {
        const node = gltf.scene.getObjectByProperty('isMesh', true), geo = node.geometry, model = new T.Group()
        model.add(new T.Mesh(geo, outer), new T.Mesh(geo, inner))
        // rib bands along the open edges: collar (thicker), cuffs and hem (rolled, stitched)
        const loops = node.userData.loops ?? {}
        for (const [name, r] of [['neck', 0.009], ['cuffL', 0.005], ['cuffR', 0.005], ['hem', 0.005]]) {
          let pts = (loops[name] ?? []).map((p) => new T.Vector3(...p)); if (pts.length < 4) continue
          // even out the simulated edge so the band runs smoothly (three passes of neighbour averaging)
          for (let pass = 0; pass < 3; pass++) pts = pts.map((p, i) => p.clone().multiplyScalar(0.5).addScaledVector(pts[(i + pts.length - 1) % pts.length], 0.25).addScaledVector(pts[(i + 1) % pts.length], 0.25))
          model.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true, 'centripetal'), pts.length * 2, r, 10, true), rib))
        }
        // hoodie extras, as on the apparel page: rolled hood edge, drawstrings with tips, kangaroo pocket
        const ud = node.userData
        // ribbed cuffs + waistband (hoodie): a short band of rib running on from each open edge, gathered in a little
        if (ud.hoodRim) {
          const ribBand = fabric({ side: T.DoubleSide, normalScale: new T.Vector2(0.9, 0.9) }); tinted.push(ribBand)
          const bandTex = knit().clone(); bandTex.repeat.set(90, 3); bandTex.needsUpdate = true; ribBand.normalMap = bandTex
          const ad = ud.armDir ?? [0.545, -0.839]
          for (const [name, dir, h, taper] of [['cuffR', [ad[0], ad[1], 0], 0.07, 0.12], ['cuffL', [-ad[0], ad[1], 0], 0.07, 0.12], ['hem', [0, -1, 0], 0.075, 0.05]]) {
            const ring = (loops[name] ?? []).map((p) => new T.Vector3(...p)); if (ring.length < 4) continue
            const c = ring.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / ring.length), d = new T.Vector3(...dir).normalize()
            const pos = [], uv = [], idx = [], n = ring.length
            ring.forEach((p, i) => {
              const q = p.clone().lerp(c, taper).addScaledVector(d, h)
              pos.push(p.x, p.y, p.z, q.x, q.y, q.z); uv.push(i / n, 0, i / n, 1)
              const j = (i + 1) % n; idx.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1)
            })
            const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); bg.computeVertexNormals()
            model.add(new T.Mesh(bg, ribBand))
          }
        }
        if (ud.hoodRim?.length > 4) {
          const rim = ud.hoodRim.map((p) => new T.Vector3(...p))
          model.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim, false, 'centripetal'), rim.length * 2, 0.009, 10, false), rib))
        }
        if (ud.strings?.length === 2) {
          const tipMat = std({ color: 0xd9d6d0, metalness: 0.6, roughness: 0.35 })
          ud.strings.forEach((a, i) => {
            const sx = i === 0 ? -1 : 1, p = new T.Vector3(...a), V = (x, y, z) => p.clone().add(new T.Vector3(x, y, z))
            const path = new T.CatmullRomCurve3([V(sx * 0.012, -0.03, 0.02), V(sx * 0.016, -0.09, 0.032), V(sx * 0.012, -0.2, 0.03), V(sx * 0.018, -0.3, 0.024)])
            const tip = new T.Mesh(new T.CylinderGeometry(0.0055, 0.005, 0.03, 16), tipMat), tg = path.getTangent(1)
            tip.position.copy(path.getPoint(1)).addScaledVector(tg, 0.012); tip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tg)
            model.add(new T.Mesh(new T.TubeGeometry(path, 60, 0.0042, 8, false), rib), tip)
          })
          // pocket: a patch on the front that follows its folds (decal), stitched round the edge
          import('three/examples/jsm/geometries/DecalGeometry.js').then(({ DecalGeometry }) => {
            const body = new T.Mesh(geo), hit = new T.Raycaster(new T.Vector3(0, -0.44, 1), new T.Vector3(0, 0, -1)).intersectObject(body)[0]
            if (!hit) return
            const pc = Object.assign(document.createElement('canvas'), { width: 840, height: 440 }), g = pc.getContext('2d'), shape = new Path2D()
            shape.moveTo(150, 10); shape.lineTo(690, 10); shape.quadraticCurveTo(760, 160, 820, 430); shape.lineTo(20, 430); shape.quadraticCurveTo(80, 160, 150, 10); shape.closePath()
            g.fillStyle = '#fff'; g.fill(shape); g.save(); g.clip(shape)
            const sh = (x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); return gr }
            g.fillStyle = sh(40, 190); g.fillRect(0, 0, 200, 440); g.fillStyle = sh(800, 650); g.fillRect(640, 0, 200, 440); g.restore()
            g.setLineDash([9, 7]); g.lineWidth = 2.2; g.strokeStyle = 'rgba(0,0,0,.35)'
            const st = new Path2D(); st.moveTo(158, 24); st.lineTo(682, 24); st.moveTo(150, 30); st.quadraticCurveTo(95, 165, 40, 416); st.lineTo(800, 416); st.quadraticCurveTo(745, 165, 690, 30); g.stroke(st)
            const pm = fabric({ map: texOf(pc), transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -4 })
            pm.color.set(rib.color); tinted.push(pm)
            const orient = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), hit.face.normal.clone().setY(0).normalize()))
            model.add(new T.Mesh(new DecalGeometry(body, hit.point, orient, new T.Vector3(0.42, 0.22, 0.3)), pm))
          }).catch(() => {})
        }
        geo.computeBoundingBox()
        const b = geo.boundingBox, k = height / (b.max.y - b.min.y)
        model.scale.setScalar(k); model.position.y = -((b.max.y + b.min.y) / 2) * k + 0.08
        grp.add(model)
        if (last) paint(...last)
      })
      .catch((e) => console.warn('[studio] garment model failed to load', url, e))
    return { group: grp, floor: -height / 2 + 0.02, tilt: 0, paint }
  }

  return {
    tee: () => draped('/assets/models/tee.glb'),
    hoodie: () => draped('/assets/models/hoodie.glb', { print: { u: 0.25, v: 0.4, w: 0.11 } }),
    'mug-white': () => mug(),
    'mug-black': () => mug({ outer: '#17181B', inner: '#17181B' }),
    'mug-colour': () => mug({ inner: '#E0063A', handle: '#E0063A', rim: '#E0063A' }),
    'mug-magic': () => mug({ outer: '#FBFAF7', inner: '#17181B', handle: '#17181B', rim: '#17181B', magic: true }),
    'mug-enamel': () => mug({ enamel: true, rim: '#1F3A6E', handle: '#FBFAF7' }),
    'bottle-steel': () => bottle('steel'),
    'bottle-sipper': () => bottle('sipper'),
    tumbler: () => bottle('tumbler'),
    'framed-poster': framed,
    canvas: canvasPrint,
    'acrylic-poster': acrylicPoster,
    'acrylic-frame': acrylicFrame,
    'acrylic-stand': standee,
    coaster,
    magnet,
    ornament,
    puzzle,
    planner,
    'phone-case': phoneCase,
    'mouse-pad': mousePad,
    tote,
    badge,
  }
}
