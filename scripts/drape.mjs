/* Cloth simulation: sew a garment onto a "ghost mannequin" and bake it to public/assets/models/<garment>.glb
   Run:  node scripts/drape.mjs tee      (≈1 min)
         node scripts/drape.mjs hoodie   (≈2 min)
   How: the garment's real pattern pieces are meshed as flat fabric and placed around an invisible
   mannequin (torso, arms, neck, and a head for the hood). Seams are pulled together like stitching
   while gravity settles the cloth, using position-based dynamics with substeps (so the fabric
   doesn't stretch). The settled cloth — with its own folds and drape — is written as a glTF binary,
   with its open edges (collar, cuffs, hem, hood opening) stored in the node's extras so the viewer
   can add ribbed bands and stitching. Units are metres; y = 0 at the neck point; +z is the front. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const GARMENT = process.argv[2] || 'tee'
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/models')

/* ---------- garment specs ---------- */
// arm: shoulder joint, angle below horizontal (deg), length, radius · sleeve: half-width at the
// armhole and the cuff, where it ends along the arm, and where the underarm seam meets the side
const SPECS = {
  tee: {
    neckW: 0.088, frontNeck: 0.085, backNeck: 0.022, hem: -0.72, hemW: 0.268,
    arm: { at: [0.152, -0.09], angle: 45, len: 0.32, r: 0.046 },
    sleeve: { shoulderAt: 0.07, w0: 0.1, w1: 0.088, end: 0.25, armpitAt: 0.18 },
    frames: 520,
  },
  hoodie: {
    neckW: 0.095, frontNeck: 0.07, backNeck: 0.025, hem: -0.66, hemW: 0.285,
    arm: { at: [0.185, -0.09], angle: 64, len: 0.62, r: 0.045 },
    sleeve: { shoulderAt: 0.08, w0: 0.095, w1: 0.08, end: 0.58, armpitAt: 0.26 },
    hood: { L: 0.25, H: 0.3, neckY: -0.015, room: 0.03, head: { c: [0, 0.13, 0.0], r: 0.1 } },
    frames: 600,
  },
}
const S = SPECS[GARMENT]
if (!S) { console.error(`unknown garment "${GARMENT}" (tee | hoodie)`); process.exit(1) }

/* ---------- 1. patterns ---------- */
const add2 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
// sample a polyline segment (straight, gently bowed, or cubic) into labelled points, excluding its end
function segment(pts, lbl, a, b, n, { bend = 0, c1, c2 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = i / n
    if (c1) { const m = 1 - t; pts.push({ x: m ** 3 * a[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t ** 3 * b[0], y: m ** 3 * a[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t ** 3 * b[1], lbl }); continue }
    const bx = -(b[1] - a[1]), by = b[0] - a[0], k = bend * Math.sin(Math.PI * t)
    pts.push({ x: a[0] + (b[0] - a[0]) * t + bx * k, y: a[1] + (b[1] - a[1]) * t + by * k, lbl })
  }
}
// body panel (front or back): right half from the centre neck round to the centre hem, then mirrored
function bodyOutline(neckDepth) {
  const { arm, sleeve: sl } = S, a = (arm.angle * Math.PI) / 180, dir = [Math.cos(a), -Math.sin(a)], up = [Math.sin(a), Math.cos(a)]
  const A = arm.at, along = (t, w) => add2(add2(A, dir, t), up, w) // a point beside the arm: t along it, w above (+) / below (−) its axis
  const SP = along(sl.shoulderAt, sl.w0), CT = along(sl.end, sl.w1), CB = along(sl.end, -sl.w1), AP = along(sl.armpitAt, -sl.w0)
  const r = []
  for (let i = 0; i < 30; i++) { const t = (i / 30) * (Math.PI / 2); r.push({ x: S.neckW * Math.sin(t), y: -neckDepth * Math.cos(t), lbl: 'neck' }) }
  segment(r, 'top', [S.neckW, 0], SP, 22); segment(r, 'top', SP, CT, Math.ceil(sl.end * 90)); segment(r, 'cuff', CT, CB, 18)
  segment(r, 'side', CB, AP, Math.ceil((sl.end - sl.armpitAt) * 90), { bend: 0.02 }); segment(r, 'side', AP, [S.hemW, S.hem], 56)
  segment(r, 'hem', [S.hemW, S.hem], [0, S.hem], 30, { bend: -0.015 })
  return [...r, { x: 0, y: S.hem, lbl: 'hem' }, ...r.slice(1).reverse().map((p) => ({ ...p, x: -p.x }))]
}
// the armhole (shoulder point → armpit): which side of it a body-panel point lies on tells sleeve
// from body, and how far from it (for the sleeve-vs-body collision, which skips the seam itself)
const ARMHOLE = (() => {
  const { arm, sleeve: sl } = S, a = (arm.angle * Math.PI) / 180, dir = [Math.cos(a), -Math.sin(a)], up = [Math.sin(a), Math.cos(a)]
  const along = (t, w) => add2(add2(arm.at, dir, t), up, w)
  return { SP: along(sl.shoulderAt, sl.w0), AP: along(sl.armpitAt, -sl.w0), CT: along(sl.end, sl.w1) }
})()
function sleeveDepth(v) { // > 0: on the sleeve, this far past the armhole line; ≤ 0: on the body
  const { SP, AP, CT } = ARMHOLE, L = Math.hypot(SP[0] - AP[0], SP[1] - AP[1])
  const side = (q) => ((SP[0] - AP[0]) * (q[1] - AP[1]) - (SP[1] - AP[1]) * (q[0] - AP[0])) / L
  return side([Math.abs(v.x), v.y]) * Math.sign(side(CT))
}
// hood side panel, in its own (u = back→front, v = up) coordinates
function hoodOutline() {
  const { L, H: HH } = S.hood, r = []
  segment(r, 'hneck', [0, 0], [L, 0], 26)
  segment(r, 'hfront', [L, 0], [L - 0.015, HH], 34)
  segment(r, 'crown', [L - 0.015, HH], [0, 0], 48, { c1: [L * 0.5, HH + 0.07], c2: [-0.13, HH * 0.9] })
  return r
}

/* mesh a panel: an even grid of triangles; grid points on or just past the edge are pulled onto the
   exact outline (one shared vertex per outline point), so the edge is the true shape */
const H = 0.0125
function inside(poly, x, y) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c }
  return c
}
function meshPanel(coarse) {
  const poly = []
  for (let i = 0; i < coarse.length; i++) {
    const a = coarse[i], b = coarse[(i + 1) % coarse.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (H * 0.5)))
    for (let k = 0; k < n; k++) poly.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, lbl: a.lbl })
  }
  const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y)
  const x0 = Math.min(...xs) - H, y0 = Math.min(...ys) - H, nx = Math.ceil((Math.max(...xs) + H - x0) / H), ny = Math.ceil((Math.max(...ys) + H - y0) / H)
  const g = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * H, y = y0 + j * H
    let best = Infinity, bi = 0
    for (let k = 0; k < poly.length; k++) { const d = (poly[k].x - x) ** 2 + (poly[k].y - y) ** 2; if (d < best) { best = d; bi = k } }
    g.push({ x, y, d: inside(poly, x, y) ? Math.sqrt(best) : -Math.sqrt(best), near: bi })
  }
  const verts = [], map = new Map(), onEdge = new Map()
  const vert = (k) => {
    if (map.has(k)) return map.get(k)
    const p = g[k]; let v
    if (p.d > H * 0.5) { v = verts.length; verts.push({ x: p.x, y: p.y, lbl: null }) }
    else if (onEdge.has(p.near)) v = onEdge.get(p.near)
    else { const o = poly[p.near]; v = verts.length; verts.push({ x: o.x, y: o.y, lbl: o.lbl, oi: p.near }); onEdge.set(p.near, v) }
    map.set(k, v); return v
  }
  const gid = (i, j) => j * (nx + 1) + i, tris = []
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = gid(i, j), b = gid(i + 1, j), c = gid(i, j + 1), d = gid(i + 1, j + 1)
    for (const t of (i + j) % 2 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]]) {
      if (!(g[t[0]].d > H * 0.5 || g[t[1]].d > H * 0.5 || g[t[2]].d > H * 0.5)) continue
      const [A, B, C] = t.map(vert)
      if (A === B || B === C || A === C) continue
      if ((verts[B].x - verts[A].x) * (verts[C].y - verts[A].y) - (verts[B].y - verts[A].y) * (verts[C].x - verts[A].x) > 1e-9) tris.push([A, B, C])
    }
  }
  return { verts, tris, poly }
}

/* ---------- 2. panels in 3D, particles, constraints ---------- */
// each panel: its mesh, where each pattern point starts in 3D (must be an isometry, so rest
// lengths are the pattern's), whether its triangles must be flipped to face outwards, and its UVs
const Z0 = 0.2
const panels = [
  { name: 'front', mesh: meshPanel(bodyOutline(S.frontNeck)), at: (v) => [v.x, v.y, Z0], flip: false, uv: (v) => [0.25 + (v.x / 1.2) * 0.5, (v.y - (S.hem - 0.03)) / 0.78] },
  { name: 'back', mesh: meshPanel(bodyOutline(S.backNeck)), at: (v) => [v.x, v.y, -Z0], flip: true, uv: (v) => [0.75 - (v.x / 1.2) * 0.5, (v.y - (S.hem - 0.03)) / 0.78] },
]
if (S.hood) {
  const hm = meshPanel(hoodOutline()), { neckY } = S.hood, z0 = -0.11
  panels.push({ name: 'hoodR', mesh: hm, at: (v) => [0.13, neckY + v.y, z0 + v.x], flip: true, hood: true, uv: () => [0.5, 0.99] })
  panels.push({ name: 'hoodL', mesh: hm, at: (v) => [-0.13, neckY + v.y, z0 + v.x], flip: false, hood: true, uv: () => [0.5, 0.99] })
}
let N = 0
for (const p of panels) { p.off = N; N += p.mesh.verts.length }
const P = new Float64Array(N * 3), Q = new Float64Array(N * 3), THICK = new Float64Array(N), info = []
for (const p of panels) p.mesh.verts.forEach((v, i) => { P.set(p.at(v), (p.off + i) * 3); THICK[p.off + i] = p.hood ? 0.018 : 0.006; info[p.off + i] = { panel: p, v } })
Q.set(P)
const tris = panels.flatMap((p) => p.mesh.tris.map((t) => (p.flip ? [t[0], t[2], t[1]] : t).map((i) => i + p.off)))

const edges = new Map(), opp = new Map()
for (const [a, b, c] of tris) for (const [u, v, w] of [[a, b, c], [b, c, a], [c, a, b]]) {
  const k = u < v ? u * N + v : v * N + u; if (!edges.has(k)) edges.set(k, [u, v]); (opp.get(k) ?? opp.set(k, []).get(k)).push(w)
}
const dist = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])
const stretch = [...edges.values()].map(([a, b]) => [a, b, dist(a, b)])
const bend = [...opp.values()].filter((o) => o.length === 2).map(([a, b]) => [a, b, dist(a, b)])

// seams. (a) pieces cut from the same outline (front/back, left/right hood) meet point for point
const sew = []
const pairSame = (pa, pb, labels) => {
  const key = (v) => `${v.lbl}:${v.x.toFixed(5)}:${v.y.toFixed(5)}`, byKey = new Map(pb.mesh.verts.map((v, i) => [key(v), i]))
  pa.mesh.verts.forEach((v, i) => { if (v.lbl && labels.includes(v.lbl)) { const j = byKey.get(key(v)); if (j !== undefined) sew.push([pa.off + i, pb.off + j]) } })
}
pairSame(panels[0], panels[1], ['top', 'side'])
// (b) hood onto the neckline: matched by how far along each edge a point is
if (S.hood) {
  pairSame(panels[2], panels[3], ['crown'])
  const edge = (p, lbl, keep) => p.mesh.verts.map((v, i) => ({ v, i: p.off + i })).filter(({ v }) => v.lbl === lbl && keep(v))
  for (const [hood, side] of [[panels[2], 1], [panels[3], -1]]) {
    // the body neckline on this side, from the centre back, over the shoulder, to the centre front
    const backN = edge(panels[1], 'neck', (v) => v.x * side >= -1e-9).sort((a, b) => Math.abs(a.v.x) - Math.abs(b.v.x))
    const frontN = edge(panels[0], 'neck', (v) => v.x * side >= -1e-9).sort((a, b) => Math.abs(b.v.x) - Math.abs(a.v.x))
    const seq = [...backN, ...frontN], line = seq.map((e) => e.i)
    // measure along the neckline in the flat pattern: front and back meet at the shoulder seam with
    // no gap (in 3D they start 40 cm apart, which would skew the matching towards the back)
    const acc = [0]
    for (let k = 1; k < seq.length; k++) {
      const a = seq[k - 1].v, b = seq[k].v, samePanel = (k < backN.length) === (k - 1 < backN.length)
      acc.push(acc[k - 1] + (samePanel ? Math.hypot(a.x - b.x, a.y - b.y) : 0))
    }
    const total = acc[acc.length - 1]
    for (const { v, i } of edge(hood, 'hneck', () => true)) {
      const f = v.x / S.hood.L, target = f * total
      let k = 0; while (k < acc.length - 1 && acc[k + 1] < target) k++
      sew.push([i, line[k]])
    }
  }
}
console.log(`${GARMENT}: ${N} particles, ${tris.length} triangles, ${sew.length} seam pairs`)
if (process.env.DEBUG_SEW) { // DEBUG_SEW=1 node scripts/drape.mjs hoodie → where hood neck points are sewn, no simulation
  const desc = (i) => `${info[i].panel.name}:${info[i].v.lbl}(${info[i].v.x.toFixed(3)},${info[i].v.y.toFixed(3)}) @[${[0, 1, 2].map((c) => P[i * 3 + c].toFixed(2))}]`
  const hoodNeck = sew.filter(([a]) => info[a].v.lbl === 'hneck').sort((p, q) => info[p[0]].v.x - info[q[0]].v.x)
  for (const pr of [...hoodNeck.slice(0, 3), ...hoodNeck.slice(-3)]) console.log(desc(pr[0]), '→', desc(pr[1]))
  process.exit(0)
}

/* ---------- 3. the mannequin (signed distance: < 0 inside) ---------- */
const profile = (pts, y) => {
  if (y <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const t = (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), s = t * t * (3 - 2 * t); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * s }
  return pts[pts.length - 1][1]
}
const WIDTH = [[-0.85, 0.172], [-0.55, 0.152], [-0.32, 0.172], [-0.16, 0.182], [-0.07, 0.17]]
const DEPTH = [[-0.85, 0.112], [-0.55, 0.102], [-0.3, 0.122], [-0.12, 0.108], [-0.07, 0.09]]
function sdTorso(x, y, z) {
  if (y > -0.07) return (Math.hypot(x / 0.17, (y + 0.07) / 0.06, z / 0.09) - 1) * 0.06 // shoulders: a flattened dome
  const a = profile(WIDTH, y), b = profile(DEPTH, y)
  return Math.max((Math.hypot(x / a, z / b) - 1) * Math.min(a, b), -0.95 - y) // closed at the hips
}
const sdNeck = (x, y, z) => { const d = Math.hypot(x, z + 0.005) - 0.056; return Math.max(d, y - 0.08) }
const AR = (S.arm.angle * Math.PI) / 180, ADIR = [Math.cos(AR), -Math.sin(AR)]
function sdArm(x, y, z, side) {
  const ax = side * S.arm.at[0], ay = S.arm.at[1], dx = side * ADIR[0], dy = ADIR[1]
  const t = Math.max(0, Math.min(S.arm.len, (x - ax) * dx + (y - ay) * dy))
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t), z) - S.arm.r
}
const sdHead = S.hood ? (x, y, z) => { const h = S.hood.head; return Math.hypot(x - h.c[0], (y - h.c[1]) / 1.06, (z - h.c[2]) / 1.04) - h.r } : () => 1
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const sdf = (x, y, z) => Math.min(smin(smin(smin(sdTorso(x, y, z), sdNeck(x, y, z), 0.03), sdArm(x, y, z, 1), 0.012), sdArm(x, y, z, -1), 0.012), sdHead(x, y, z))

/* ---------- 4. simulate ---------- */
const FRAMES = +(process.env.FRAMES || S.frames), SUB = 8, ITERS = 3, DT = 1 / 60 / SUB, G = -9.8 * DT * DT
const project = (a, b, rest, k) => {
  const ia = a * 3, ib = b * 3, dx = P[ib] - P[ia], dy = P[ib + 1] - P[ia + 1], dz = P[ib + 2] - P[ia + 2]
  const d = Math.hypot(dx, dy, dz) || 1e-9, c = ((d - rest) / d) * 0.5 * k
  P[ia] += dx * c; P[ia + 1] += dy * c; P[ia + 2] += dz * c; P[ib] -= dx * c; P[ib + 1] -= dy * c; P[ib + 2] -= dz * c
}
const collide = () => {
  for (let i = 0; i < N; i++) {
    const o = i * 3, x = P[o], y = P[o + 1], z = P[o + 2], d = sdf(x, y, z), th = THICK[i]
    if (d >= th) continue
    const e = 1e-4, gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e)
    const gl = Math.hypot(gx, gy, gz) || 1, push = th - d
    P[o] += (gx / gl) * push; P[o + 1] += (gy / gl) * push; P[o + 2] += (gz / gl) * push
    for (let c = 0; c < 3; c++) Q[o + c] += (P[o + c] - Q[o + c]) * 0.7 // friction
  }
}
const t0 = Date.now()
/* sleeves vs body: the simulation has no general cloth-on-cloth collision, so where the arms hang
   close to the torso the sleeve fabric could pass through the body fabric. Keep each sleeve point
   (away from the armhole seam itself) just outside any nearby body point, measured out from the
   torso's axis. Uses a spatial hash, once per frame. */
const ROLE = new Int8Array(N) // 0 body · 1 sleeve (clear of the seam) · 2 other (hood, sleeve at the seam)
for (let i = 0; i < N; i++) { const { panel, v } = info[i]; ROLE[i] = panel.hood ? 2 : sleeveDepth(v) > 0.04 ? 1 : sleeveDepth(v) > 0 ? 2 : 0 }
const CELL = 0.03, GAP = 0.012, radial = (i) => Math.hypot(P[i * 3], P[i * 3 + 2] / 0.65)
function sleevesOutside() {
  const grid = new Map(), cell = (v) => Math.floor(v / CELL)
  for (let i = 0; i < N; i++) if (ROLE[i] === 0) { const k = `${cell(P[i * 3])},${cell(P[i * 3 + 1])},${cell(P[i * 3 + 2])}`; (grid.get(k) ?? grid.set(k, []).get(k)).push(i) }
  for (let s = 0; s < N; s++) {
    if (ROLE[s] !== 1) continue
    const cx = cell(P[s * 3]), cy = cell(P[s * 3 + 1]), cz = cell(P[s * 3 + 2])
    let need = 0
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const b of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) if (dist(s, b) < CELL) need = Math.max(need, radial(b) + GAP)
    }
    const rs = radial(s)
    if (need > rs && rs > 1e-6) { const k = need / rs; for (const c of [0, 2]) { const o = s * 3 + c, d = P[o] * (k - 1); P[o] += d; Q[o] += d } }
  }
}
for (let f = 0; f < FRAMES; f++) {
  if (f > 60) sleevesOutside()
  const sewK = Math.min(1, 0.05 + f / 200), damp = f < 200 ? 0.995 : 0.999
  for (let s = 0; s < SUB; s++) {
    for (let i = 0; i < N; i++) {
      const o = i * 3
      for (let c = 0; c < 3; c++) { const v = (P[o + c] - Q[o + c]) * damp; Q[o + c] = P[o + c]; P[o + c] += v }
      if (f >= 40) P[o + 1] += G
      // the hood is worn: it rests on a rounded shell a little bigger than the head (the room a real
      // hood keeps), so it holds a full, round shape instead of gathering into a point
      if (S.hood && THICK[i] > 0.01 && info[i].v.lbl !== 'hneck') {
        const h = S.hood.head.c, R = S.hood.head.r + S.hood.room
        const dx = P[o] - h[0], dy = P[o + 1] - h[1], dz = P[o + 2] - h[2], d = Math.hypot(dx, dy, dz)
        if (d > R) { const k = ((d - R) / d) * 0.02; P[o] -= dx * k; P[o + 1] -= dy * k; P[o + 2] -= dz * k }
      }
    }
    for (let it = 0; it < ITERS; it++) {
      for (const [a, b, r] of stretch) project(a, b, r, 1)
      if (it === 0) for (const [a, b, r] of bend) project(a, b, r, 0.03)
      for (const [a, b] of sew) project(a, b, 0, sewK)
    }
    for (const [a, b, r] of stretch) if (dist(a, b) > r * 1.03) project(a, b, r * 1.03, 1) // strain limit
    collide()
  }
  if (f % 100 === 0 || f === FRAMES - 1) {
    let gap = 0, minY = Infinity, ms = 0
    for (const [a, b] of sew) gap = Math.max(gap, dist(a, b))
    for (let i = 0; i < N; i++) minY = Math.min(minY, P[i * 3 + 1])
    for (const [a, b, r] of stretch) ms = Math.max(ms, dist(a, b) / r)
    console.log(`frame ${f}: seam gap ${(gap * 100).toFixed(1)} cm · max stretch ${((ms - 1) * 100).toFixed(0)}% · lowest y=${minY.toFixed(2)} · ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  }
}
{
  let minY = Infinity; for (let i = 0; i < N; i++) minY = Math.min(minY, P[i * 3 + 1])
  if (minY < S.hem - 0.15) { console.error(`✗ the ${GARMENT} slid down (lowest point ${minY.toFixed(2)} m) — not writing the model`); process.exit(1) }
  const open = sew.map(([a, b]) => [dist(a, b), a]).filter(([d]) => d > 0.012)
  if (open.length) console.log(`open seams (${open.length}): ` + open.slice(0, 6).map(([d, a]) => `${(d * 100).toFixed(1)}cm ${info[a].panel.name} ${info[a].v.lbl} (${info[a].v.x.toFixed(2)},${info[a].v.y.toFixed(2)})`).join(' | '))
}

/* ---------- 5. weld seams, smooth, normals, edge loops ---------- */
const weld = new Int32Array(N).map((_, i) => i)
const root = (i) => { while (weld[i] !== i) i = weld[i]; return i }
for (const [a, b] of sew) { const ra = root(a), rb = root(b); if (ra !== rb) weld[rb] = ra }
{ // put welded groups at their average position
  const sum = new Map()
  for (let i = 0; i < N; i++) { const r = root(i), s = sum.get(r) ?? [0, 0, 0, 0]; s[0] += P[i * 3]; s[1] += P[i * 3 + 1]; s[2] += P[i * 3 + 2]; s[3]++; sum.set(r, s) }
  for (const [r, s] of sum) for (let c = 0; c < 3; c++) P[r * 3 + c] = s[c] / s[3]
}
const used = new Map(), outP = [], outUV = []
const vOf = (i) => {
  const w = root(i); if (used.has(w)) return used.get(w)
  const n = outP.length / 3; used.set(w, n); outP.push(P[w * 3], P[w * 3 + 1], P[w * 3 + 2])
  outUV.push(...info[w].panel.uv(info[w].v)); return n
}
const outI = []
for (const t of tris) { const [a, b, c] = t.map(vOf); if (a !== b && b !== c && a !== c) outI.push(a, b, c) }
const V = outP.length / 3
for (let pass = 0; pass < 2; pass++) { // gentle smoothing: takes out simulation jitter, keeps the folds
  const acc = new Float64Array(V * 3), cnt = new Float64Array(V)
  for (let k = 0; k < outI.length; k += 3) for (let e = 0; e < 3; e++) {
    const a = outI[k + e], b = outI[k + ((e + 1) % 3)]
    for (let c = 0; c < 3; c++) { acc[a * 3 + c] += outP[b * 3 + c]; acc[b * 3 + c] += outP[a * 3 + c] }
    cnt[a]++; cnt[b]++
  }
  for (let i = 0; i < V; i++) for (let c = 0; c < 3; c++) outP[i * 3 + c] = outP[i * 3 + c] * 0.5 + (acc[i * 3 + c] / cnt[i]) * 0.5
}
{ // relax pinched spots (e.g. where an underarm seam closed late): smooth just the over-stretched
  // patches, and the ring around them, until they blend into the fabric around
  const rest = new Map(), key = (a, b) => (a < b ? a * V + b : b * V + a)
  for (const [a, b, r] of stretch) { const A = used.get(root(a)), B = used.get(root(b)); if (A !== undefined && B !== undefined && A !== B) rest.set(key(A, B), Math.min(rest.get(key(A, B)) ?? Infinity, r)) }
  const len = (a, b) => Math.hypot(outP[a * 3] - outP[b * 3], outP[a * 3 + 1] - outP[b * 3 + 1], outP[a * 3 + 2] - outP[b * 3 + 2])
  const hot = new Set()
  for (let k = 0; k < outI.length; k += 3) for (let e = 0; e < 3; e++) {
    const a = outI[k + e], b = outI[k + ((e + 1) % 3)], r = rest.get(key(a, b))
    if (r && len(a, b) > r * 1.3) for (let q = 0; q < 3; q++) hot.add(outI[k + q])
  }
  const nbr = Array.from({ length: V }, () => new Set())
  for (let k = 0; k < outI.length; k += 3) for (let e = 0; e < 3; e++) { const a = outI[k + e], b = outI[k + ((e + 1) % 3)]; nbr[a].add(b); nbr[b].add(a) }
  for (let ring = 0; ring < 1; ring++) for (const v of [...hot]) for (const n of nbr[v]) hot.add(n)
  for (let pass = 0; pass < 8; pass++) for (const v of hot) {
    const ns = [...nbr[v]]; if (!ns.length) continue
    for (let c = 0; c < 3; c++) outP[v * 3 + c] = outP[v * 3 + c] * 0.4 + (ns.reduce((s, n) => s + outP[n * 3 + c], 0) / ns.length) * 0.6
  }
  console.log(`relaxed ${hot.size} vertices around over-stretched spots`)
}
const nor = new Float32Array(V * 3)
for (let k = 0; k < outI.length; k += 3) {
  const [a, b, c] = [outI[k], outI[k + 1], outI[k + 2]], p = (i, j) => outP[i * 3 + j]
  const ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2), wx = p(c, 0) - p(a, 0), wy = p(c, 1) - p(a, 1), wz = p(c, 2) - p(a, 2)
  const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
  for (const i of [a, b, c]) { nor[i * 3] += nx; nor[i * 3 + 1] += ny; nor[i * 3 + 2] += nz }
}
for (let i = 0; i < V; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nor[i * 3 + c] /= l }

// open edges, as ordered point lists for the viewer's bands and stitching
const pick = (test) => [...new Set(info.map((x, i) => (test(x) ? used.get(root(i)) : undefined)).filter((n) => n !== undefined))].map((n) => [outP[n * 3], outP[n * 3 + 1], outP[n * 3 + 2]])
const ringOrder = (pts, axis) => { // order round the loop's centre, in the plane across `axis`
  const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length)
  const ref = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
  const u = [axis[1] * ref[2] - axis[2] * ref[1], axis[2] * ref[0] - axis[0] * ref[2], axis[0] * ref[1] - axis[1] * ref[0]], ul = Math.hypot(...u); u.forEach((_, k) => (u[k] /= ul))
  const w = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]]
  const ang = (p) => { const d = p.map((v, k) => v - c[k]); return Math.atan2(d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) }
  return pts.sort((a, b) => ang(a) - ang(b))
}
const r4 = (pts) => pts.map((p) => p.map((v) => +v.toFixed(4)))
/* trace an open edge of the mesh point to point (rather than sorting by angle, which can zigzag):
   start from the edge's own vertices, add their neighbours along the mesh border (the corners where
   the edge meets a seam), and walk the border edges in order */
const borderNext = (() => {
  const count = new Map(), key = (a, b) => (a < b ? a * V + b : b * V + a)
  for (let k = 0; k < outI.length; k += 3) for (let e = 0; e < 3; e++) { const a = outI[k + e], b = outI[k + ((e + 1) % 3)], kk = key(a, b); count.set(kk, (count.get(kk) ?? 0) + 1) }
  const adj = new Map()
  for (const [kk, c] of count) if (c === 1) { const a = Math.floor(kk / V), b = kk % V; (adj.get(a) ?? adj.set(a, []).get(a)).push(b); (adj.get(b) ?? adj.set(b, []).get(b)).push(a) }
  return adj
})()
function trace(test, fallbackAxis) {
  const ids = new Set(info.map((x, i) => (test(x) ? used.get(root(i)) : undefined)).filter((n) => n !== undefined))
  for (const v of [...ids]) for (const n of borderNext.get(v) ?? []) ids.add(n)
  const deg = (v) => (borderNext.get(v) ?? []).filter((n) => ids.has(n)).length
  let start = [...ids].find((v) => deg(v) === 1) ?? [...ids][0], prev = -1, cur = start
  const order = []
  while (cur !== undefined && order.length <= ids.size) {
    order.push(cur)
    const next = (borderNext.get(cur) ?? []).find((n) => ids.has(n) && n !== prev && !order.includes(n))
    prev = cur; cur = next
  }
  const pts = order.map((n) => [outP[n * 3], outP[n * 3 + 1], outP[n * 3 + 2]])
  // if the walk missed much of the edge, fall back to ordering round its centre
  return order.length >= ids.size * 0.8 ? pts : ringOrder([...ids].map((n) => [outP[n * 3], outP[n * 3 + 1], outP[n * 3 + 2]]), fallbackAxis)
}
const loops = {
  hem: r4(trace((x) => x.v.lbl === 'hem', [0, 1, 0])),
  cuffR: r4(trace((x) => x.v.lbl === 'cuff' && x.v.x > 0, [ADIR[0], ADIR[1], 0])),
  cuffL: r4(trace((x) => x.v.lbl === 'cuff' && x.v.x < 0, [-ADIR[0], ADIR[1], 0])),
}
const extras = { units: 'm', garment: GARMENT, armDir: ADIR }
if (!S.hood) loops.neck = r4(trace((x) => x.v.lbl === 'neck', [0, 1, 0]))
else { // the hood's face opening: left front edge down, then the right one back up (an open curve)
  // order each front edge by its place in the pattern (v = height up the edge), not by where it ended up
  const fr = (name, dir) => info.map((x, i) => ({ x, i })).filter(({ x }) => x.panel.name === name && x.v.lbl === 'hfront')
    .sort((a, b) => dir * (a.x.v.y - b.x.v.y)).map(({ i }) => used.get(root(i))).filter((n) => n !== undefined)
    .filter((n, k, arr) => arr.indexOf(n) === k).map((n) => [outP[n * 3], outP[n * 3 + 1], outP[n * 3 + 2]])
  const L = fr('hoodL', -1), R = fr('hoodR', 1) // left: top → neck, right: neck → top
  extras.hoodRim = r4([...L, ...R])
  extras.strings = r4([L[L.length - 1], R[0]]) // where the drawstrings come out: the hood's front corners at the neck
}
extras.loops = loops

/* ---------- 6. write the glTF binary ---------- */
const pos = new Float32Array(outP), uv = new Float32Array(outUV), idx = V > 65535 ? new Uint32Array(outI) : new Uint16Array(outI)
const min = [0, 1, 2].map((c) => Math.min(...Array.from({ length: V }, (_, i) => pos[i * 3 + c])))
const max = [0, 1, 2].map((c) => Math.max(...Array.from({ length: V }, (_, i) => pos[i * 3 + c])))
const views = []; let off = 0
const bin = Buffer.concat([pos, nor, uv, idx].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)).map((b) => { const pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length }); off += b.length + pad; return Buffer.concat([b, Buffer.alloc(pad)]) }))
const gltf = {
  asset: { version: '2.0', generator: 'GiftedHugs scripts/drape.mjs' }, scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name: GARMENT, mesh: 0, extras }], meshes: [{ name: GARMENT, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [{ ...views[0], target: 34962 }, { ...views[1], target: 34962 }, { ...views[2], target: 34962 }, { ...views[3], target: 34963 }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: V, type: 'VEC3', min, max }, { bufferView: 1, componentType: 5126, count: V, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: V, type: 'VEC2' }, { bufferView: 3, componentType: idx instanceof Uint32Array ? 5125 : 5123, count: idx.length, type: 'SCALAR' },
  ],
}
let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8)
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bin.length, 8)
jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4)
fs.mkdirSync(DIR, { recursive: true })
const OUT = path.join(DIR, `${GARMENT}.glb`)
fs.writeFileSync(OUT, Buffer.concat([head, jh, json, bh, bin]))
console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${V} vertices, ${outI.length / 3} triangles, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`)
