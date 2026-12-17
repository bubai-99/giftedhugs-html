import Alpine from 'alpinejs'
import collapse from '@alpinejs/collapse'
import Swiper from 'swiper'
import { Navigation, Pagination, Autoplay, FreeMode, Thumbs, A11y } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
import 'swiper/css/navigation'
import 'swiper/css/free-mode'
import 'swiper/css/thumbs'
import '@tabler/icons-webfont/dist/tabler-icons.min.css'
import './styles.css'
import * as D from './data.js'
import nameStudio from './studio.js'
import apparel from './viewer/apparel.js'

window.Alpine = Alpine
Alpine.plugin(collapse)

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const money = (v) => '£' + Number(v).toFixed(2)
Alpine.magic('money', () => money)

/* ---------- stores ---------- */
const saved = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

Alpine.store('cart', {
  items: saved('gh-cart', [
    { id: 1, variant: 'Oat · M', qty: 1 },
    { id: 2, variant: 'King · Clay', qty: 1 },
    { id: 3, variant: 'UK 8', qty: 1 },
  ]),
  // only codes listed in D.promos are accepted; the applied code is kept so checkout sees it too
  promo: D.promos[saved('gh-promo', '')] ? saved('gh-promo', '') : '',
  promoError: '',
  persist() { localStorage.setItem('gh-cart', JSON.stringify(this.items)) },
  applyPromo(raw) {
    const code = String(raw ?? '').trim().toUpperCase()
    if (!code) return
    if (!D.promos[code]) { this.promoError = `“${code}” isn’t a valid code`; return }
    this.promo = code; this.promoError = ''
    localStorage.setItem('gh-promo', JSON.stringify(code))
  },
  removePromo() { this.promo = ''; this.promoError = ''; localStorage.removeItem('gh-promo') },
  get promoRate() { return D.promos[this.promo] || 0 },
  get lines() { return this.items.map((i) => ({ ...i, p: D.byId(i.id) })).filter((l) => l.p) },
  get count() { return this.items.reduce((n, i) => n + i.qty, 0) },
  get subtotal() { return this.lines.reduce((n, l) => n + l.p.price * l.qty, 0) },
  get discount() { return this.subtotal * this.promoRate },
  get delivery() { return this.subtotal >= 50 || !this.subtotal ? 0 : 4.95 },
  get total() { return this.subtotal - this.discount + this.delivery },
  add(id, variant = 'One size', qty = 1) {
    const hit = this.items.find((i) => i.id === id && i.variant === variant)
    hit ? (hit.qty += qty) : this.items.push({ id, variant, qty })
    this.persist(); Alpine.store('toast').show('Added to bag')
  },
  inc(l) { const i = this.items.find((x) => x.id === l.id && x.variant === l.variant); i.qty++; this.persist() },
  dec(l) { const i = this.items.find((x) => x.id === l.id && x.variant === l.variant); i.qty > 1 ? i.qty-- : this.remove(l); this.persist() },
  remove(l) { this.items = this.items.filter((x) => !(x.id === l.id && x.variant === l.variant)); this.persist() },
})

Alpine.store('wish', {
  ids: saved('gh-wish', [9, 13, 16, 11, 25, 5]),
  has(id) { return this.ids.includes(id) },
  toggle(id) { this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id]; localStorage.setItem('gh-wish', JSON.stringify(this.ids)) },
})

Alpine.store('toast', {
  msg: '', on: false, t: 0,
  show(m) { this.msg = m; this.on = true; clearTimeout(this.t); this.t = setTimeout(() => (this.on = false), 2600) },
})

/* ---------- global search modal (opened from the header search button, every page) ---------- */
Alpine.store('search', {
  on: false, q: '',
  all: D.products,
  recent: saved('gh-recent', []),
  popular: ['Knitwear', 'Cashmere jumper', 'Candles', 'Personalised mug', 'Gifts under £30', 'Christmas', 'Leather belt', 'Bedding'],
  categories: [['Women', '/category.html'], ['Men', '/category.html'], ['Home & living', '/category.html'], ['Beauty', '/category.html'], ['Personalise', '/personalise.html'], ['Sale', '/sale.html']],
  trending: D.rails.trending.map(D.byId).filter(Boolean).slice(0, 6),
  open() {
    this.on = true
    // prefill with what was last searched: the ?q= on the results page, else the last saved query
    if (!this.q) this.q = new URLSearchParams(location.search).get('q') || saved('gh-lastq', '') || ''
  },
  close() { this.on = false; this.q = '' },
  // live product matches as you type (name / category / material / colour)
  get results() {
    const q = this.q.trim().toLowerCase()
    if (!q) return []
    return this.all.filter((p) => `${p.name} ${p.cat} ${p.material || ''} ${p.colour || ''}`.toLowerCase().includes(q)).slice(0, 8)
  },
  get matchCount() {
    const q = this.q.trim().toLowerCase()
    if (!q) return 0
    return this.all.filter((p) => `${p.name} ${p.cat} ${p.material || ''} ${p.colour || ''}`.toLowerCase().includes(q)).length
  },
  // category suggestions that match the query
  get suggestions() {
    const q = this.q.trim().toLowerCase()
    if (!q) return []
    return [...new Set(this.all.map((p) => p.cat))].filter((c) => c.toLowerCase().includes(q)).slice(0, 3)
  },
  remember(t) {
    t = (t || '').trim(); if (!t) return
    this.recent = [t, ...this.recent.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6)
    localStorage.setItem('gh-recent', JSON.stringify(this.recent))
  },
  forget(t) { this.recent = this.recent.filter((x) => x !== t); localStorage.setItem('gh-recent', JSON.stringify(this.recent)) },
  clearRecent() { this.recent = []; localStorage.removeItem('gh-recent') },
  go(term) { const q = (term ?? this.q).trim(); if (q) { this.remember(q); localStorage.setItem('gh-lastq', JSON.stringify(q)) } window.location.href = '/search.html' + (q ? '?q=' + encodeURIComponent(q) : '') },
})

/* ---------- header: mega menu + compact sticky bar ---------- */
Alpine.data('siteHeader', (active) => ({
  active, menu: D.menu, megaData: D.mega, mega: null, stuck: false, drawer: false, drawerOpen: null, panelH: 0,
  init() {
    const onScroll = () => { this.stuck = window.scrollY > 180 }
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true })
    // the header sheet grows to this height, so header + panel read as one surface
    this.$nextTick(() => new ResizeObserver(() => { this.panelH = this.$refs.panel.offsetHeight }).observe(this.$refs.panel))
  },
  // swap = switching between menus while the panel is open: quick fade instead of the full staggered entrance
  swap: false,
  open(k) { if (this.mega === k) return; this.swap = !!this.mega; this.mega = k },
  close() { this.mega = null; this.swap = false },
  get panel() { return this.mega ? this.megaData[this.mega] : null },
}))

/* ---------- hero: Swiper + band colour ---------- */
Alpine.data('hero', () => ({
  slides: D.heroSlides, i: 0,
  get cur() { return this.slides[this.i] },
  slideHTML(s, i) {
    const eager = i ? 'lazy' : 'eager'
    const chips = (s.chips || []).slice(0, 2).map(c => `<a href="/category.html" class="hidden rounded-full bg-white/25 px-4 py-2.5 text-xs font-medium ring-1 ring-inset ring-white/50 backdrop-blur-md transition hover:bg-white/45 sm:inline-flex ${s.txt}">${c}</a>`).join('')
    return `<div class="swiper-slide">
      <div class="relative isolate flex min-h-[400px] flex-col overflow-hidden rounded-3xl shadow-[0_18px_40px_-24px_rgba(11,31,58,.45)] ring-1 ring-inset ring-white/25 md:grid md:min-h-[320px] md:grid-cols-[.82fr_1.18fr] lg:min-h-[360px]" style="background:${s.card}">
        <!-- phone: product emerges from the top-right corner and melts into the card background -->
        <img src="${s.img}" alt="" loading="${eager}" class="pointer-events-none absolute right-0 top-0 h-[82%] w-full object-cover object-[65%_22%] [mask-image:radial-gradient(130%_118%_at_82%_4%,#000_42%,transparent_74%)] md:hidden" />
        <div class="hero-copy relative z-[1] mt-auto grid gap-2 px-6 pb-5 pt-6 sm:px-8 md:mt-0 md:content-center md:gap-3 md:py-8 lg:py-9">
          <div class="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[.24em] sm:text-xs ${s.sub}"><span class="h-px w-7 bg-current opacity-60"></span>${s.eyebrow}</div>
          <h1 class="font-display text-[30px] font-semibold leading-[1.03] tracking-tight sm:text-[36px] lg:text-[42px] ${s.txt}">
            <span class="block">${s.h1}</span><span class="block font-normal italic opacity-90">${s.h2}</span>
          </h1>
          <p class="max-w-[36ch] text-[13.5px] leading-relaxed sm:text-[14px] ${s.sub}">${s.body}</p>
          <div class="flex flex-wrap items-center gap-3 pt-1">
            <a href="/shop.html" class="group/cta btn btn-md gap-2 ${s.cta}">${s.label}<i class="ti ti-arrow-right text-base transition-transform group-hover/cta:translate-x-1" aria-hidden="true"></i></a>${chips}
          </div>
        </div>
        <div class="ph hidden ![background:none] md:grid"><img src="${s.img}" alt="" loading="${eager}" class="ph-img [mask-image:linear-gradient(to_right,transparent,#000_30%)]" /></div>
      </div>
    </div>`
  },
  sw: null,
  init() {
    this.paint()
    // Swiper's loop needs more slides than slidesPerView*2; with only 3 real slides it disables the loop,
    // so render each slide twice (plain DOM, no Alpine x-for) to give the loop enough to rotate smoothly.
    const n = this.slides.length
    const loopSlides = [...this.slides, ...this.slides]
    this.$refs.swiper.querySelector('.swiper-wrapper').innerHTML = loopSlides.map((s, i) => this.slideHTML(s, i)).join('')
    this.$nextTick(() => {
      this.sw = new Swiper(this.$refs.swiper, {
        modules: [Autoplay, Navigation, A11y],
        // phones: one full slide, no peeks (side margin comes from .hero-swiper padding in styles.css);
        // sm+: one centred slide with neighbours peeking in on both edges
        slidesPerView: 1, spaceBetween: 16, centeredSlides: true, speed: 600, loop: true,
        breakpoints: {
          640: { slidesPerView: 1.1, spaceBetween: 16 },
          768: { slidesPerView: 1.12, spaceBetween: 20 },
          1024: { slidesPerView: 1.3, spaceBetween: 24 },
          // large desktops: smaller side peeks so the centre card stays dominant
          1440: { slidesPerView: 1.26, spaceBetween: 26 },
          1760: { slidesPerView: 1.22, spaceBetween: 28 },
        },
        autoplay: reduceMotion ? false : { delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true },
        navigation: { prevEl: this.$refs.prev, nextEl: this.$refs.next },
        // realIndex runs 0..5 across the duplicated slides — fold it back to the 3 unique slides
        on: { slideChange: (s) => { this.i = s.realIndex % n; this.paint() } },
      })
    })
  },
  goTo(n) { this.sw && this.sw.slideToLoop(n) },
  paint() {
    document.body.style.setProperty('--band', this.cur.band)
    document.body.style.setProperty('--band-ink', this.cur.bandInk)
    window.dispatchEvent(new CustomEvent('gh:palette', { detail: this.cur.pal }))
  },
}))

/* ---------- ambient seasonal background ----------
   One canvas over the hero band. Swap the look per season by pointing
   ACTIVE_SEASON at another key in SEASON_FX (or map it from the date).
   Each effect is { seed(W,H) -> particles, step(ctx,W,H,particles,pal,reduced) }. */
const _rnd = (a, b) => a + Math.random() * (b - a)

// six-armed snowflake sprite, built once and reused by the snow effect
let _flakeSprite
const flakeSprite = () => {
  if (_flakeSprite) return _flakeSprite
  const SS = 48, s = document.createElement('canvas'); s.width = s.height = SS
  const g = s.getContext('2d'), c = SS / 2, R = SS / 2 - 5
  g.translate(c, c)
  g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'
  g.shadowColor = 'rgba(255,255,255,.85)'; g.shadowBlur = 2.5
  for (let i = 0; i < 6; i++) {
    g.save(); g.rotate(i * Math.PI / 3)
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke()               // arm
    g.lineWidth = 1.9
    g.beginPath(); g.moveTo(0, -R * 0.5); g.lineTo(-R * 0.3, -R * 0.68); g.moveTo(0, -R * 0.5); g.lineTo(R * 0.3, -R * 0.68); g.stroke() // lower branches
    g.beginPath(); g.moveTo(0, -R * 0.8); g.lineTo(-R * 0.22, -R * 0.95); g.moveTo(0, -R * 0.8); g.lineTo(R * 0.22, -R * 0.95); g.stroke() // upper branches
    g.restore()
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 1.8, 0, 6.28); g.fill()
  return (_flakeSprite = s)
}

const SEASON_FX = {
  // Christmas / winter — gentle falling snow with parallax depth + twinkle
  winter: {
    seed(W, H) {
      const L = [{ r: [1.8, 2.8], a: [.18, .3], v: [.26, .46], sw: [.3, .7] }, { r: [2.8, 4], a: [.42, .58], v: [.46, .72], sw: [.5, 1] }, { r: [4, 5.6], a: [.58, .8], v: [.72, 1.1], sw: [.8, 1.5] }]
      const n = Math.round(Math.min(50, Math.max(16, (W * H) / 25000)))
      return Array.from({ length: n }, (_, i) => { const l = L[i % 3]; return { x: _rnd(0, W), y: _rnd(0, H), r: _rnd(...l.r), a: _rnd(...l.a), v: _rnd(...l.v), sw: _rnd(...l.sw), ph: _rnd(0, 6.28), tw: _rnd(.5, 1), rot: _rnd(0, 6.28), vr: _rnd(-.012, .012) } }).sort((a, b) => a.r - b.r)
    },
    step(ctx, W, H, flakes, _pal, reduced) {
      const sp = flakeSprite()
      for (const f of flakes) {
        if (!reduced) { f.ph += .01; f.y += f.v; f.x += Math.sin(f.ph) * f.sw * .5; f.rot += f.vr }
        if (f.y > H + 8) { f.y = -8; f.x = _rnd(0, W) }
        if (f.x < -8) f.x = W + 8; else if (f.x > W + 8) f.x = -8
        const tw = .78 + Math.sin(f.ph * 1.6) * .22 * f.tw
        const melt = Math.min(1, Math.max(0, (H - f.y) / (H * .32))) // fade into the page near the bottom
        const s = f.r * 2.6
        ctx.globalAlpha = f.a * tw * melt
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(sp, -s / 2, -s / 2, s, s); ctx.restore()
      }
      ctx.globalAlpha = 1
    },
  },
  // default (non-seasonal) — understated palette motes drifting gently up
  default: {
    seed(W, H) {
      const L = [{ r: [2, 3.2], a: [.1, .18], v: [.15, .26] }, { r: [3, 4.5], a: [.14, .22], v: [.26, .4] }, { r: [4.5, 6.5], a: [.18, .28], v: [.4, .6] }]
      const n = Math.round(Math.min(40, Math.max(14, (W * H) / 32000)))
      return Array.from({ length: n }, (_, i) => { const l = L[i % 3]; return { x: _rnd(0, W), y: _rnd(0, H), r: _rnd(...l.r), a: _rnd(...l.a), v: _rnd(...l.v), sw: _rnd(.2, .5), ph: _rnd(0, 6.28), ci: i % 4 } }).sort((a, b) => a.r - b.r)
    },
    step(ctx, W, H, parts, pal, reduced) {
      for (const p of parts) {
        if (!reduced) { p.ph += .012; p.y -= p.v; p.x += Math.sin(p.ph) * p.sw }
        if (p.y < -20) { p.y = H + 20; p.x = _rnd(0, W) }
        const fade = Math.min(1, Math.max(0, (H - p.y) / (H * .3)))
        ctx.globalAlpha = p.a * fade
        ctx.fillStyle = pal[p.ci]
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * .5, 0, 6.28); ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  },
}
const ACTIVE_SEASON = 'winter' // ← change per season; unknown keys fall back to `default`

Alpine.data('ambient', () => ({
  init() {
    const c = this.$el, ctx = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1)
    const fx = SEASON_FX[ACTIVE_SEASON] || SEASON_FX.default
    let W = 0, H = 0, raf, visible = true, state = [], pal = D.heroSlides[0].pal
    const size = () => { const r = c.getBoundingClientRect(); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); state = fx.seed(W, H) }
    size(); new ResizeObserver(size).observe(c)
    window.addEventListener('gh:palette', (e) => (pal = e.detail))
    // only animate while the hero is on screen and the tab is visible
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; run() }).observe(c)
    document.addEventListener('visibilitychange', () => run())
    const run = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(tick) }
    const tick = () => { ctx.clearRect(0, 0, W, H); fx.step(ctx, W, H, state, pal, reduceMotion); raf = requestAnimationFrame(tick) }
    run()
  },
}))

/* ---------- product rails ---------- */
Alpine.data('rail', (key) => {
  let sw
  return {
    items: (D.rails[key] || []).map(D.byId),
    init() {
      this.$nextTick(() => {
        sw = new Swiper(this.$refs.swiper, {
          modules: [Navigation, FreeMode, A11y], freeMode: { enabled: true, sticky: true },
          slidesPerView: 1.6, spaceBetween: 14,
          // <360px keeps the 1.6 peek; normal phones show 2 cards + a peek of the next
          breakpoints: { 360: { slidesPerView: 2.2, spaceBetween: 12 }, 640: { slidesPerView: 2.5 }, 900: { slidesPerView: 3.5, spaceBetween: 18 }, 1200: { slidesPerView: 5, spaceBetween: 18 } },
        })
      })
    },
    prev() { sw?.slidePrev() },
    next() { sw?.slideNext() },
  }
})
Alpine.data('list', (ids) => ({ items: ids ? ids.map(D.byId) : D.products }))
Alpine.data('site', () => ({ categories: D.categories, occasions: D.occasions, promises: D.promises, reviews: D.reviews, timeline: D.timeline }))

/* ---------- footer: phone-only auto-rotating promise carousel ---------- */
Alpine.data('footerCarousel', (len) => ({
  i: 0, t: null,
  init() { this.start() },
  go(n) { this.i = n; this.start() },
  start() { this.stop(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.t = setInterval(() => { this.i = (this.i + 1) % len }, 3500) },
  stop() { clearInterval(this.t) },
  destroy() { this.stop() },
}))

/* ---------- home: soft "collection" cards (a tinted card holding a 2×2 product grid) ---------- */
Alpine.data('collections', () => ({
  sets: [
    { title: 'Mid-season deals', sub: 'Up to 30% off', href: '/sale.html',
      bg: 'linear-gradient(160deg,#FFE3E9 0%,#FFF2F5 70%)', ink: 'text-ink', ei: 'text-red-800',
      items: [6, 7, 10, 8].map(D.byId) },
    { title: 'Under £30, wrapped free', sub: 'Little treats', href: '/shop.html',
      bg: 'linear-gradient(160deg,#FFF1C7 0%,#FFF9E9 70%)', ink: 'text-ink', ei: 'text-sunny-700',
      items: [9, 5, 11, 14].map(D.byId) },
    { title: 'Personalise it', sub: 'Made in 3–5 days', href: '/personalise.html',
      bg: 'linear-gradient(160deg,#E7EEFA 0%,#F4F8FF 70%)', ink: 'text-ink', ei: 'text-ink-muted',
      items: [27, 28, 37, 29].map(D.byId) },
  ],
}))

/* ---------- category: filters ---------- */
Alpine.data('catalogue', () => ({
  all: D.products.filter((p) => p.dept === 'women'), sort: 'rec', limit: 12, max: 260, mobile: false,
  f: { material: ['Merino'], colour: [], cat: [] },
  groups: [
    { key: 'material', name: 'Material', opts: ['Merino', 'Lambswool', 'Cashmere', 'Cotton', 'Leather'] },
    { key: 'colour', name: 'Colour', opts: ['Oat', 'Forest', 'Clay', 'Black', 'Brown'] },
    { key: 'cat', name: 'Type', opts: ['KNITWEAR', 'CASHMERE', 'OUTERWEAR', 'ACCESSORIES', 'FOOTWEAR'] },
  ],
  toggle(k, v) { this.f[k] = this.f[k].includes(v) ? this.f[k].filter((x) => x !== v) : [...this.f[k], v]; this.limit = 12 },
  count(k, v) { return this.all.filter((p) => p[k] === v).length },
  clear() { this.f = { material: [], colour: [], cat: [] }; this.max = 260 },
  get active() { return Object.entries(this.f).flatMap(([k, vs]) => vs.map((v) => ({ k, v }))) },
  get results() {
    let r = this.all.filter((p) => Object.entries(this.f).every(([k, vs]) => !vs.length || vs.includes(p[k])) && p.price <= this.max)
    if (this.sort === 'low') r = [...r].sort((a, b) => a.price - b.price)
    if (this.sort === 'high') r = [...r].sort((a, b) => b.price - a.price)
    if (this.sort === 'rated') r = [...r].sort((a, b) => b.rating - a.rating)
    return r
  },
  get shown() { return this.results.slice(0, this.limit) },
}))

/* ---------- product detail ---------- */
const WOOLS = ['Merino', 'Lambswool', 'Cashmere', 'Wool']
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
Alpine.data('crumb', () => ({ p: D.currentProduct(), title }))
Alpine.data('pdp', () => ({
  p: D.currentProduct(), pack: 'Single', colour: 'Oat', size: 'M', qty: 1, open: 0, delivery: 'ship', care: null,
  colours: [{ n: 'Oat', c: '#E6DECF' }, { n: 'Forest', c: '#1E4535' }, { n: 'Clay', c: '#B4593A' }, { n: 'Sky', c: '#BFD6DC' }, { n: 'Black', c: '#17150F' }],
  sizes: [{ s: 'XS', ok: true }, { s: 'S', ok: true }, { s: 'M', ok: true }, { s: 'L', ok: false }, { s: 'XL', ok: true }],
  // product 1 has its own photo set; other products show their catalogue photo
  get gallery() {
    return this.p.id === 1
      ? [['g-front', 'front'], ['p1', 'worn'], ['g-detail', 'detail'], ['g-worn', 'worn'], ['g-fabric', 'yarn']].map(([f, a]) => ({ src: `/assets/photos/${f}.webp`, alt: `${this.p.name}, ${a}` }))
      : [{ src: this.p.img, alt: this.p.name }]
  },
  get wool() { return WOOLS.includes(this.p.material) },
  get twoPack() { return Math.round(this.p.price * 2 * 0.89) }, // two-pack ≈ 11% off two singles
  get packPrice() { return this.pack === 'Two-pack' ? this.twoPack : this.p.price },
  get price() { return this.packPrice * this.qty + (this.care === 2 ? 18 : this.care === 4 ? 30 : 0) },
  add() { Alpine.store('cart').add(this.p.id, `${this.colour} · ${this.size}`, this.qty) },
  init() {
    document.title = `${this.p.name} · GiftedHugs`
    this.$nextTick(() => {
      const thumbs = new Swiper(this.$refs.thumbs, { modules: [FreeMode, Thumbs], slidesPerView: 5, spaceBetween: 10, freeMode: true, watchSlidesProgress: true })
      new Swiper(this.$refs.gallery, { modules: [Thumbs, Pagination, A11y], spaceBetween: 10, thumbs: { swiper: thumbs }, pagination: { el: this.$refs.gdots, clickable: true } })
    })
  },
}))
Alpine.data('fbt', () => ({
  items: D.rails.fbt.map((id, i) => ({ ...D.byId(id), on: i < 2 })),
  get picked() { return this.items.filter((i) => i.on) },
  get total() { return this.picked.reduce((n, i) => n + i.price, 0) },
  addAll() { this.picked.forEach((i) => Alpine.store('cart').add(i.id)) },
}))

/* ---------- customise ---------- */
Alpine.data('customise', () => ({
  steps: [
    { key: 'body', title: 'Body colour', hint: 'Five undyed and plant-dyed yarns', opts: [['Oat', '#E6DECF', 0], ['Forest', '#1E4535', 0], ['Clay', '#B4593A', 0], ['Sky', '#BFD6DC', 0], ['Black', '#17150F', 0]] },
    { key: 'cuff', title: 'Contrast cuffs & collar', hint: 'Optional second yarn', opts: [['None', '', 0], ['Forest', '#1E4535', 8], ['Clay', '#B4593A', 8], ['Ecru', '#EFE9DF', 8]] },
    { key: 'fit', title: 'Fit', hint: 'Same yarn, different block', opts: [['Regular', '', 0], ['Relaxed', '', 0], ['Cropped', '', 0]] },
    { key: 'size', title: 'Size', hint: 'Model is 178cm, wearing M', opts: [['XS', '', 0], ['S', '', 0], ['M', '', 0], ['L', '', 0], ['XL', '', 0]] },
  ],
  pick: { body: 'Oat', cuff: 'Forest', fit: 'Regular', size: 'M' }, mono: 'E M', font: 'Serif',
  extra(k) { const s = this.steps.find((x) => x.key === k); return s.opts.find((o) => o[0] === this.pick[k])[2] },
  get monoPrice() { return this.mono.trim() ? 12 : 0 },
  get total() { return 78 + this.extra('cuff') + this.monoPrice },
  get summary() { return `${this.pick.body} body · ${this.pick.cuff === 'None' ? 'no' : this.pick.cuff.toLowerCase()} cuffs · ${this.mono.trim() ? `monogram “${this.mono.trim()}”` : 'no monogram'} · size ${this.pick.size}` },
  add() { Alpine.store('cart').add(1, `Custom · ${this.pick.body} · ${this.pick.size}`) },
}))

/* ---------- checkout ---------- */
Alpine.data('checkout', () => ({
  step: 2, ship: 'standard', pay: 'card', billingSame: true,
  options: [
    { key: 'standard', title: 'Standard delivery', detail: 'Arrives Thu 17 Sep · carbon-neutral', price: 0 },
    { key: 'next', title: 'Next day, before 1pm', detail: 'Order in the next 6 hrs 20 min', price: 5.95 },
    { key: 'collect', title: 'Collect from store', detail: 'Ready tomorrow · 240 stores', price: 0 },
  ],
  init() {
    // standard delivery follows the bag's free-delivery threshold (£4.95 under £50)
    this.$watch('$store.cart.delivery', (v) => (this.options[0].price = v))
    this.options[0].price = Alpine.store('cart').delivery
  },
  get shipPrice() { return this.options.find((o) => o.key === this.ship).price },
  // checkout's own total: the delivery chosen here replaces the bag's delivery line, so it is never charged twice
  get total() { const c = Alpine.store('cart'); return c.subtotal - c.discount + this.shipPrice },
}))

/* ---------- AI search chat ---------- */
Alpine.data('aiChat', () => ({
  q: '', busy: false,
  msgs: [
    { me: true, t: 'Warm patterned knitwear for a rainy commute' },
    { me: false, t: 'Happy to help. For a rainy commute I’d stay with wool — it keeps warmth when damp. Do you want the pattern subtle, like a marl, or something graphic?' },
    { me: true, t: 'Something with pattern but still wearable to work.' },
    { me: false, t: 'Then fair isle yokes and two-tone marls are your best bet. I’ve narrowed it to 248 pieces in merino or lambswool, all rated 4+ and in stock in your size.' },
  ],
  suggestions: ['Fair isle', 'Waterproof shell', 'Under £120'],
  send(t) {
    t = (t ?? this.q).trim(); if (!t || this.busy) return
    this.msgs.push({ me: true, t }); this.q = ''; this.busy = true
    this.$nextTick(() => this.$refs.log.scrollTo({ top: 1e6, behavior: 'smooth' }))
    setTimeout(() => {
      this.msgs.push({ me: false, t: `Good call — I’ve filtered the results to “${t}”. Tap any card to see sizes and delivery.` })
      this.busy = false; this.$nextTick(() => this.$refs.log.scrollTo({ top: 1e6, behavior: 'smooth' }))
    }, 900)
  },
}))

/* ---------- live ---------- */
Alpine.data('live', () => ({
  watching: 45600, msg: '',
  chat: [
    { n: 'Kathryn M.', t: 'Is the oat closer to cream or beige?' },
    { n: 'Kristin W.', t: 'Bought this last year — still perfect.' },
    { n: 'Robert F.', t: 'Does it come in a tall fit?' },
    { n: 'Elin M. · host', t: 'Closer to cream, Kathryn — holding it to the light now.', host: true },
  ],
  pool: ['How warm is it at 0°C?', 'Watching from Manchester!', 'Scarf please 🙌', 'What’s the return window on live deals?', 'Love the clay colour'],
  init() {
    if (reduceMotion) return
    setInterval(() => {
      this.watching += Math.round((Math.random() - 0.4) * 120)
      this.chat.push({ n: ['Ralph E.', 'Theresa W.', 'Marvin M.', 'Jenny W.'][Math.floor(Math.random() * 4)], t: this.pool[Math.floor(Math.random() * this.pool.length)] })
      if (this.chat.length > 30) this.chat.shift()
      this.$nextTick(() => this.$refs.log?.scrollTo({ top: 1e6, behavior: 'smooth' }))
    }, 3200)
  },
  send() { if (!this.msg.trim()) return; this.chat.push({ n: 'You', t: this.msg.trim(), me: true }); this.msg = ''; this.$nextTick(() => this.$refs.log.scrollTo({ top: 1e6, behavior: 'smooth' })) },
}))

/* ---------- sale countdown ---------- */
Alpine.data('countdown', (iso) => ({
  d: '00', h: '00', m: '00', s: '00',
  init() {
    const end = new Date(iso).getTime(), pad = (n) => String(n).padStart(2, '0')
    const tick = () => { let t = Math.max(0, end - Date.now()) / 1000; this.d = pad(Math.floor(t / 86400)); this.h = pad(Math.floor((t % 86400) / 3600)); this.m = pad(Math.floor((t % 3600) / 60)); this.s = pad(Math.floor(t % 60)) }
    tick(); setInterval(tick, 1000)
  },
}))
Alpine.data('sale', () => ({
  tier: 'all', dept: 'all',
  get items() {
    return D.products.filter((p) => p.was).map((p) => ({ ...p, off: Math.round((1 - p.price / p.was) * 100) }))
      .filter((p) => (this.tier === 'all' || p.off >= +this.tier) && (this.dept === 'all' || p.dept === this.dept))
  },
}))

/* ---------- account ---------- */
Alpine.data('account', () => ({
  section: new URLSearchParams(location.search).get('s') || 'overview',
  prefs: { sms: true, reminders: true, news: false, recs: true },
  nav: [
    { key: 'overview', label: 'Overview', count: '' },
    { key: 'orders', label: 'Orders', count: '12' },
    { key: 'saved', label: 'Saved gifts', count: '' },
    { key: 'addresses', label: 'Addresses & payment', count: '' },
    { key: 'settings', label: 'Profile & settings', count: '' },
  ],
  orders: [
    { id: 'GH-84120', imgs: [D.byId(1).img, D.byId(3).img], date: '12 Sep 2026', total: 215.1, status: 'Out for delivery', detail: 'Arriving today, 14:20–15:05', dot: 'bg-sunny', action: 'Track order', href: '/track-order.html' },
    { id: 'GH-83977', imgs: [D.byId(9).img, D.byId(26).img], date: '24 Aug 2026', total: 48, status: 'Delivered', detail: 'Delivered 28 Aug · left with neighbour at no. 12', dot: 'bg-success', action: 'Write a review', href: '#' },
    { id: 'GH-83510', imgs: [D.byId(2).img, D.byId(12).img], date: '2 Aug 2026', total: 89, status: 'Return in progress', detail: 'Refund of £89.00 expected by 18 Sep', dot: 'bg-red-600', action: 'View return', href: '#' },
  ],
  get savedItems() { return Alpine.store('wish').ids.map(D.byId).filter(Boolean) },
}))

nameStudio(Alpine)
apparel(Alpine)

Alpine.start()
