/* apparel.html — the product panel for the 3D apparel viewer (Alpine component).
   The 3D code (three.js + the viewer) is loaded only on this page, after the panel is on screen. */
import * as D from '../data.js'

export const APPAREL = {
  products: [
    { type: 'tee', id: 27, label: 'T-shirt', name: 'Classic crew T-shirt', blurb: '180 GSM combed cotton, regular fit, ribbed crew neck.', details: ['100% combed cotton, 180 GSM', 'Ribbed crew neck, taped shoulders', 'Double-stitched sleeve and bottom hems', 'Pre-shrunk, machine wash 30°'] },
    { type: 'hoodie', id: 28, label: 'Hoodie', name: 'Pullover hoodie', blurb: '320 GSM brushed fleece with a lined hood and kangaroo pocket.', details: ['80% cotton / 20% polyester fleece, 320 GSM', 'Lined hood with flat drawstrings', 'Kangaroo pocket', 'Ribbed cuffs and waistband'] },
  ],
  colours: [
    { name: 'White', hex: '#F4F4F2' }, { name: 'Black', hex: '#1C1C1E' }, { name: 'Heather grey', hex: '#A3A6AB' },
    { name: 'Navy', hex: '#1F2C46' }, { name: 'Maroon', hex: '#6B1E2C' }, { name: 'Bottle green', hex: '#1F4D3A' },
    { name: 'Royal blue', hex: '#2B56B8' }, { name: 'Mustard', hex: '#D9A43B' }, { name: 'Baby pink', hex: '#F2C7D1' },
  ],
  sizes: ['S', 'M', 'L', 'XL', 'XXL'],
  views: [['front', 'Front'], ['back', 'Back'], ['side', 'Side']],
}

export default (Alpine) => {
  Alpine.data('apparel', () => {
    const q = new URLSearchParams(location.search)
    const start = APPAREL.products.find((p) => p.type === q.get('product')) ?? APPAREL.products[0]
    let viewer = null // kept outside Alpine's reactivity: three.js objects must not be proxied
    return {
      A: APPAREL, type: start.type, colour: 0, size: 'M', view: 'front', spinning: false, loading: true, failed: false,
      get product() { return APPAREL.products.find((p) => p.type === this.type) },
      get item() { return D.byId(this.product.id) },

      async init() {
        try {
          const c = document.createElement('canvas')
          if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('WebGL not available')
          const { ProductViewer } = await import('./ProductViewer.js')
          viewer = new ProductViewer(this.$refs.stage)
          viewer.onFrame = () => { const f = viewer.cameraCtl.facing; if (f !== this.view) this.view = f }
          await this.load()
        } catch (e) { console.warn('[apparel] 3D viewer unavailable', e); this.failed = true; this.loading = false }
        this.$watch('type', () => this.load())
        this.$watch('colour', (i) => viewer?.setColor(APPAREL.colours[i].hex))
      },
      async load() {
        this.loading = true
        history.replaceState(null, '', `?product=${this.type}`)
        try { await viewer.show(this.type, APPAREL.colours[this.colour].hex); this.spinning = false }
        catch (e) { console.warn('[apparel] model failed to load', e); this.failed = true }
        this.loading = false
      },
      setView(v) { viewer?.view(v); this.spinning = false },
      zoom(f) { viewer?.zoom(f) },
      reset() { viewer?.reset(); this.spinning = false },
      spin() { this.spinning = !this.spinning; viewer?.setAutoRotate(this.spinning) },
      add() { Alpine.store('cart').add(this.product.id, `${APPAREL.colours[this.colour].name} · ${this.size}`) },
      destroy() { viewer?.dispose(); viewer = null },
    }
  })
}
