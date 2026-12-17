// Demo catalogue + content. Replace with your API later.
const BADGE = {
  'NEW IN': 'bg-ink text-white',
  'RESTOCKED': 'bg-red-50 text-red-800',
  'BEST SELLER': 'bg-sunny text-ink',
  'LOW STOCK': 'bg-sunk text-ink-muted',
  'GIFT PICK': 'bg-red-600 text-white',
}
export const badgeCls = (b) => (!b ? '' : b.startsWith('−') ? 'bg-sunny text-ink' : BADGE[b] || 'bg-ink text-white')

const P = (id, dept, cat, name, price, was, rating, reviews, badge, material, colour) => ({
  id, dept, cat, name, price, was, rating, reviews, badge: badge || '', badgeCls: badgeCls(badge),
  material, colour, stars: rating >= 4.6 ? '★★★★★' : '★★★★☆',
  img: `/assets/photos/p${id}.webp`, // Unsplash photos, credits in public/assets/photos/CREDITS.md
})

export const products = [
  P(1, 'women', 'KNITWEAR', 'Merino crew knit, oat', 78, 98, 4.8, '1.2k', 'NEW IN', 'Merino', 'Oat'),
  P(2, 'home', 'BEDDING', 'Washed linen sheet set, king', 89, 119, 4.5, '860', 'NEW IN', 'Linen', 'Clay'),
  P(3, 'men', 'FOOTWEAR', 'Leather derby, chestnut', 145, 180, 4.7, '412', 'RESTOCKED', 'Leather', 'Brown'),
  P(4, 'men', 'ACCESSORIES', 'Full-grain leather belt, 35mm', 42, 55, 4.4, '1.9k', '−24%', 'Leather', 'Black'),
  P(5, 'beauty', 'SKINCARE', 'Daily ceramide cream, 50ml', 32, 40, 4.9, '3.6k', 'BEST SELLER', 'Vegan', 'White'),
  P(6, 'women', 'OUTERWEAR', 'Quilted field jacket', 168, 240, 4.6, '310', '−30%', 'Cotton', 'Forest'),
  P(7, 'men', 'OUTERWEAR', 'Wool overcoat, charcoal', 245, 350, 4.5, '188', '−30%', 'Wool', 'Black'),
  P(8, 'women', 'KNITWEAR', 'Lambswool half-zip, moss', 64, 95, 4.3, '540', '−32%', 'Lambswool', 'Forest'),
  P(9, 'women', 'ACCESSORIES', 'Cashmere scarf, oat', 48, 72, 4.8, '226', 'GIFT PICK', 'Cashmere', 'Oat'),
  P(10, 'women', 'FOOTWEAR', 'Shearling-lined boot', 132, 195, 4.4, '97', '−32%', 'Leather', 'Brown'),
  P(11, 'home', 'KITCHEN', 'Stoneware mug, set of 4', 38, 48, 4.7, '1.1k', 'LOW STOCK', 'Ceramic', 'Clay'),
  P(12, 'home', 'BEDDING', 'Brushed cotton duvet cover', 72, 90, 4.4, '620', '−20%', 'Cotton', 'Oat'),
  P(13, 'home', 'LIGHTING', 'Ceramic table lamp, sand', 96, 120, 4.8, '204', 'NEW IN', 'Ceramic', 'Oat'),
  P(14, 'home', 'STORAGE', 'Woven seagrass basket, large', 34, 45, 4.2, '388', '−24%', 'Seagrass', 'Oat'),
  P(15, 'home', 'DINING', 'Linen napkins, set of 6', 28, 36, 4.5, '142', 'RESTOCKED', 'Linen', 'Clay'),
  P(16, 'women', 'KNITWEAR', 'Fair isle yoke knit, oat', 92, 118, 4.6, '100', '', 'Merino', 'Oat'),
  P(17, 'women', 'KNITWEAR', 'Two-tone marl crew, moss', 68, 84, 4.4, '1.2k', '', 'Merino', 'Forest'),
  P(18, 'women', 'KNITWEAR', 'Geometric jacquard knit', 118, 140, 4.5, '88', '', 'Lambswool', 'Clay'),
  P(19, 'women', 'KNITWEAR', 'Brushed wool cardigan, ecru', 126, 155, 4.4, '24', '', 'Lambswool', 'Oat'),
  P(20, 'women', 'CASHMERE', 'Fine-gauge roll neck, black', 186, 220, 4.8, '157', 'BEST SELLER', 'Cashmere', 'Black'),
  P(21, 'women', 'KNITWEAR', 'Cable knit rollneck, clay', 96, 120, 4.2, '16', '', 'Lambswool', 'Clay'),
  P(22, 'women', 'KNITWEAR', 'Donegal flecked crew, slate', 84, 105, 4.5, '11k', '', 'Merino', 'Black'),
  P(23, 'women', 'KNITWEAR', 'Shetland patterned knit', 72, 90, 4.4, '64', 'RESTOCKED', 'Lambswool', 'Oat'),
  P(24, 'women', 'CASHMERE', 'Cashmere crew, camel', 210, 265, 4.9, '312', '−20%', 'Cashmere', 'Oat'),
  P(25, 'men', 'ACCESSORIES', 'Leather card holder', 45, 55, 4.6, '980', '', 'Leather', 'Brown'),
  P(26, 'beauty', 'FRAGRANCE', 'Fig & cedar candle, 220g', 36, 44, 4.7, '540', 'GIFT PICK', 'Soy wax', 'White'),
  // personalised, made from the name studio on the home page (illustrated, so .svg)
  { ...P(27, 'gifts', 'PERSONALISED', 'Custom name tee', 18, 0, 4.8, '2.1k', 'GIFT PICK', 'Cotton', 'White'), img: '/assets/photos/p27.svg' },
  { ...P(28, 'gifts', 'PERSONALISED', 'Custom name hoodie', 38, 0, 4.7, '640', '', 'Cotton', 'White'), img: '/assets/photos/p28.svg' },
  { ...P(29, 'gifts', 'PERSONALISED', 'Personalised name mug', 14, 0, 4.9, '1.4k', '', 'Ceramic', 'White'), img: '/assets/photos/p29.svg' },
  ...STUDIO_PRODUCTS(),
]

// the rest of the print-on-demand range (made in the name studio); ids 30+
function STUDIO_PRODUCTS() {
  const G = (id, name, price, material, img = 'p-custom') => ({ ...P(id, 'gifts', 'PERSONALISED', name, price, 0, 4.7, '120', '', material, 'White'), img: `/assets/photos/${img}.svg` })
  return [
    G(30, 'Black name mug', 15, 'Ceramic', 'p29'), G(31, 'Colour-inside name mug', 15, 'Ceramic', 'p29'), G(32, 'Magic reveal mug', 18, 'Ceramic', 'p29'),
    G(33, 'Enamel camping mug', 16, 'Enamel', 'p29'), G(34, 'Steel water bottle, 750ml', 22, 'Stainless steel'), G(35, 'Sipper bottle, 750ml', 20, 'Aluminium'),
    G(36, 'Steel tumbler with straw', 24, 'Stainless steel'), G(37, 'Framed name poster', 29, 'Paper'), G(38, 'Name canvas print', 35, 'Canvas'),
    G(39, 'Acrylic name poster', 32, 'Acrylic'), G(40, 'Acrylic photo frame', 19, 'Acrylic'), G(41, 'Acrylic display stand', 16, 'Acrylic'),
    G(42, 'Name coasters, set of 2', 12, 'MDF'), G(43, 'Acrylic fridge magnet', 8, 'Acrylic'), G(44, 'Christmas ornament', 9, 'Acrylic'),
    G(45, 'Name jigsaw puzzle', 18, 'Paper'), G(46, 'Personalised planner, A5', 16, 'Paper'), G(47, 'Name phone case', 17, 'Polycarbonate'),
    G(48, 'Name mouse pad', 12, 'Fabric'), G(49, 'Canvas tote bag', 16, 'Cotton canvas'), G(50, 'Button badge', 4, 'Metal'),
  ]
}
export const byId = (id) => products.find((p) => p.id === id)
// product page reads ?id=N; falls back to product 1 when it's missing or unknown
export const currentProduct = () => byId(Number(new URLSearchParams(location.search).get('id'))) || byId(1)

// valid promo codes → discount rate
export const promos = { WELCOME10: 0.1 }

export const rails = {
  deals: [1, 2, 3, 4, 5, 9, 13],
  outerwear: [6, 7, 8, 9, 10, 20],
  home: [11, 12, 13, 14, 15, 26],
  trending: [1, 2, 3, 6, 5, 26, 24],
  related: [8, 6, 16, 9, 3, 20],
  fbt: [1, 26, 9, 25, 4],
}

// icon = Tabler icon name (rendered as <i class="ti ti-{icon}">)
export const categories = [
  { name: 'Women', count: '1,240 items', tint: 'bg-red-50', href: '/category.html', img: '/assets/photos/c-women.webp', icon: 'woman' },
  { name: 'Men', count: '980 items', tint: 'bg-sunk', href: '/category.html', img: '/assets/photos/c-men.webp', icon: 'man' },
  { name: 'Home', count: '412 items', tint: 'bg-red-50', href: '/category.html', img: '/assets/photos/c-home.webp', icon: 'home-heart' },
  { name: 'Beauty', count: '365 items', tint: 'bg-sunk', href: '/category.html', img: '/assets/photos/c-beauty.webp', icon: 'perfume' },
  { name: 'Footwear', count: '298 items', tint: 'bg-red-50', href: '/category.html', img: '/assets/photos/c-footwear.webp', icon: 'shoe' },
  { name: 'Kids', count: '204 items', tint: 'bg-sunk', href: '/category.html', img: '/assets/photos/c-kids.webp', icon: 'mood-kid' },
  { name: 'Gifts', count: '186 items', tint: 'bg-red-50', href: '/category.html', img: '/assets/photos/c-gifts.webp', icon: 'gift' },
  { name: 'Sale', count: '412 items', tint: 'bg-sunk', href: '/sale.html', img: '/assets/photos/c-sale.webp', icon: 'tag', badge: '−30%' },
]

// "Shop by occasion" on the home page (reuses photos from /assets/photos)
const O = (name, note, img) => ({ name, note, img: `/assets/photos/${img}.webp`, href: '/category.html' })
export const occasions = [
  O('Birthday', 'Wrapped free', 'c-gifts'),
  O('Thank you', 'From £15', 'p26'),
  O('New home', 'Cosy finds', 'mega-home'),
  O('For her', 'Knits & scarves', 'c-women'),
  O('For him', 'Leather & wool', 'mega-men'),
  O('Self-care', 'Pamper boxes', 'mega-beauty'),
  O('New baby', 'Soft & gentle', 'c-kids'),
  O('Just because', 'Under £30', 'p11'),
]

export const menu = [
  { key: 'new', label: 'New in', href: '/shop.html', mega: false },
  { key: 'women', label: 'Women', href: '/category.html', mega: true },
  { key: 'men', label: 'Men', href: '/category.html', mega: true },
  { key: 'home', label: 'Home', href: '/category.html', mega: true },
  { key: 'beauty', label: 'Beauty', href: '/category.html', mega: true },
  { key: 'live', label: 'Live', href: '/live.html', mega: false },
  { key: 'sale', label: 'Sale', href: '/sale.html', mega: false },
]

const L = (arr) => arr.map((x) => (Array.isArray(x) ? { label: x[0], tag: x[1] } : { label: x, tag: '' }))
export const mega = {
  women: { cols: [
    { title: 'Clothing', links: L(['Knitwear', ['Dresses', 'New'], 'Coats & jackets', 'Tops & shirts', 'Trousers & denim']) },
    { title: 'Accessories', links: L(['Bags', 'Scarves & hats', ['Jewellery', 'Gift pick'], 'Belts', 'Socks & tights']) },
    { title: 'Shop by', links: L(['New arrivals', 'Best sellers', 'Under £50', 'Back in stock', 'Gift sets for her']) },
  ], tile: { img: '/assets/photos/mega-women.webp', bg: 'bg-red-50', sub: 'text-red-800', eyebrow: 'Autumn lookbook', title: 'Knitwear made to be hugged' } },
  men: { cols: [
    { title: 'Clothing', links: L(['Knitwear', 'Shirts', ['Outerwear', 'New'], 'T-shirts', 'Trousers & chinos']) },
    { title: 'Accessories', links: L(['Wallets & card holders', 'Belts', ['Watches', 'Gift pick'], 'Hats & scarves', 'Grooming']) },
    { title: 'Shop by', links: L(['New arrivals', 'Best sellers', 'Under £50', 'Gift sets for him', 'Personalised gifts']) },
  ], tile: { img: '/assets/photos/mega-men.webp', bg: 'bg-sunk', sub: 'text-ink', eyebrow: 'The gifting edit', title: "Gifts he'll actually use" } },
  home: { cols: [
    { title: 'Living', links: L(['Candles & scents', 'Cushions & throws', ['Ceramics', 'New'], 'Lighting', 'Frames & prints']) },
    { title: 'Kitchen & dining', links: L(['Mugs & cups', 'Serveware', 'Table linen', ['Hampers', 'Gift pick'], 'Glassware']) },
    { title: 'Bedroom & bath', links: L(['Bedding', 'Towels', 'Bath & body', 'Sleep', 'Storage']) },
  ], tile: { img: '/assets/photos/mega-home.webp', bg: 'bg-sunk', sub: 'text-ink', eyebrow: 'Housewarming', title: 'Cosy gifts for new homes' } },
  beauty: { cols: [
    { title: 'Skincare', links: L(['Moisturisers', 'Serums', ['Gift sets', 'Gift pick'], 'Cleansers', 'Lip care']) },
    { title: 'Fragrance', links: L(['For her', 'For him', ['Candles', 'New'], 'Minis & travel', 'Diffusers']) },
    { title: 'Shop by', links: L(['Best sellers', 'Vegan', 'Under £30', 'Spa at home', 'Pamper hampers']) },
  ], tile: { img: '/assets/photos/mega-beauty.webp', bg: 'bg-red-50', sub: 'text-red-800', eyebrow: 'Self-care', title: 'Pamper boxes, wrapped free' } },
}

// Banner slides: band = header/hero background, card = slide gradient
export const heroSlides = [
  {
    band: '#F1DB8C', bandInk: '#0B1F3A', pal: ['#E0063A', '#FFFFFF', '#0B1F3A', '#FFF1C7'],
    card: 'linear-gradient(100deg,#F5C518 0%,#F6DC7A 34%,#F3E38E 62%,#E6DE5B 100%)',
    scrim: 'linear-gradient(165deg,rgba(245,197,24,.94) 0%,rgba(245,197,24,.84) 48%,rgba(245,197,24,.5) 100%)', // phone: wash over the photo behind the text
    txt: 'text-ink', sub: 'text-ink-muted', hl: 'bg-ink text-sunny', cta: 'btn-dark',
    img: '/assets/photos/hero-1.webp',
    eyebrow: 'Lookbook show', h1: 'Fashion &', h2: 'Accessories',
    body: 'Considered pieces for the season ahead — knitwear, outerwear and the bags that carry it all.',
    label: 'Shop the edit', chips: ['New arrivals', 'Under £50', 'Best sellers'],
  },
  {
    band: '#132B50', bandInk: '#E3E9F2', pal: ['#FF1A4B', '#FFFFFF', '#FFC83D', '#8FB0E0'],
    card: 'linear-gradient(100deg,#123F6C 0%,#0A4C7C 50%,#005681 100%)',
    scrim: 'linear-gradient(165deg,rgba(31,62,107,.94) 0%,rgba(31,62,107,.84) 48%,rgba(31,62,107,.5) 100%)', // phone: wash over the photo behind the text
    txt: 'text-white', sub: 'text-white/80', hl: 'bg-sunny text-ink', cta: 'btn-sunny',
    img: '/assets/photos/hero-gift.webp',
    eyebrow: 'The gifting edit', h1: 'Gifts that', h2: 'hug back',
    body: 'Wrapped free with a handwritten note — for birthdays, thank-yous and just-becauses.',
    label: 'Find a gift', chips: ['For her', 'For him', 'Under £30'],
  },
  {
    band: '#D81B47', bandInk: '#FFF1F3', pal: ['#FFFFFF', '#FFC83D', '#0B1F3A', '#FFD0DA'],
    card: 'linear-gradient(100deg,#F04C6E 0%,#F58FA4 48%,#DDB4BC 76%,#BFCAC7 100%)',
    scrim: 'linear-gradient(165deg,rgba(240,76,110,.94) 0%,rgba(240,76,110,.84) 48%,rgba(240,76,110,.5) 100%)', // phone: wash over the photo behind the text
    txt: 'text-white', sub: 'text-white/90', hl: 'bg-ink text-white', cta: 'btn-dark',
    img: '/assets/photos/hero-3.webp',
    eyebrow: 'Up to 30% off', h1: 'Mid-season', h2: 'Sale',
    body: 'Ends Sunday. No code needed — prices already marked down across every department.',
    label: 'Shop the sale', chips: ['Knitwear', 'Home', 'Footwear'],
  },
]

// "See their name on it — live" studio on the home page
export const studio = {
  countdown: { date: '2026-12-25', label: 'days to Christmas', after: 'Personalised gifts, all year round' },
  defaultName: 'Riya',
  maxLength: 14,
  /* every product the studio can make. type = the 3D builder (studio.js / objects3d.js);
     flat = the drawing used when 3D isn't available; featured = shown on the home page */
  categories: [['apparel', 'Clothing'], ['drinkware', 'Mugs & bottles'], ['decor', 'Wall & desk'], ['accessories', 'Accessories']],
  items: [
    { type: 'tee', label: 'Tee', id: 27, cat: 'apparel', flat: 'tee', colours: true, sizes: true, featured: true, model3d: true },
    { type: 'hoodie', label: 'Hoodie', id: 28, cat: 'apparel', flat: 'hoodie', colours: true, sizes: true, featured: true, model3d: true },
    { type: 'mug-white', label: 'Mug', id: 29, cat: 'drinkware', flat: 'mug', featured: true },
    { type: 'mug-black', label: 'Black mug', id: 30, cat: 'drinkware', flat: 'mug' },
    { type: 'mug-colour', label: 'Colour-inside mug', id: 31, cat: 'drinkware', flat: 'mug' },
    { type: 'mug-magic', label: 'Magic mug', id: 32, cat: 'drinkware', flat: 'mug' },
    { type: 'mug-enamel', label: 'Enamel mug', id: 33, cat: 'drinkware', flat: 'mug' },
    { type: 'bottle-steel', label: 'Steel bottle', id: 34, cat: 'drinkware', flat: 'card', featured: true },
    { type: 'bottle-sipper', label: 'Sipper bottle', id: 35, cat: 'drinkware', flat: 'card' },
    { type: 'tumbler', label: 'Tumbler', id: 36, cat: 'drinkware', flat: 'card' },
    { type: 'framed-poster', label: 'Framed poster', id: 37, cat: 'decor', flat: 'card', featured: true },
    { type: 'canvas', label: 'Canvas', id: 38, cat: 'decor', flat: 'card' },
    { type: 'acrylic-poster', label: 'Acrylic poster', id: 39, cat: 'decor', flat: 'card' },
    { type: 'acrylic-frame', label: 'Acrylic frame', id: 40, cat: 'decor', flat: 'card' },
    { type: 'acrylic-stand', label: 'Acrylic stand', id: 41, cat: 'decor', flat: 'card' },
    { type: 'coaster', label: 'Coasters', id: 42, cat: 'decor', flat: 'card' },
    { type: 'magnet', label: 'Fridge magnet', id: 43, cat: 'decor', flat: 'card' },
    { type: 'ornament', label: 'Ornament', id: 44, cat: 'decor', flat: 'card' },
    { type: 'puzzle', label: 'Jigsaw', id: 45, cat: 'decor', flat: 'card' },
    { type: 'planner', label: 'Planner', id: 46, cat: 'accessories', flat: 'card' },
    { type: 'phone-case', label: 'Phone case', id: 47, cat: 'accessories', flat: 'card' },
    { type: 'mouse-pad', label: 'Mouse pad', id: 48, cat: 'accessories', flat: 'card' },
    { type: 'tote', label: 'Tote bag', id: 49, cat: 'accessories', flat: 'card' },
    { type: 'badge', label: 'Badge', id: 50, cat: 'accessories', flat: 'card' },
  ],
  fonts: [
    { label: 'Retro', family: 'Shrikhand, cursive', chip: 'font-family:Shrikhand,cursive' },
    { label: 'Handwritten', family: 'Caveat, cursive', chip: 'font-family:Caveat,cursive;font-size:17px;font-weight:700' },
    { label: 'Bold', family: 'Anton, sans-serif', chip: 'font-family:Anton,sans-serif;letter-spacing:.06em;text-transform:uppercase' },
  ],
  // fab = garment colour, ink = print colour on it
  colours: [
    { name: 'White', fab: '#F7F6F2', ink: '#E0063A' },
    { name: 'Black', fab: '#17181B', ink: '#E9C46A' },
    { name: 'Pink', fab: '#FFC9D6', ink: '#0B1F3A' },
    { name: 'Navy', fab: '#22385F', ink: '#FFFFFF' },
  ],
  sizes: ['S', 'M', 'L', 'XL', 'XXL'],
  names: ['Riya', 'Arjun', 'Mum', 'Dad', 'Nan', 'Grandad', 'Priya', 'Sam', 'Bestie', 'Love'],
  steps: [['01 · Type', 'Type the name & pick a style'], ['02 · Approve', 'Approve the proof on WhatsApp'], ['03 · Hug', 'Delivered across the UK']],
  tags: { proof: 'Free proof on WhatsApp', small: 'Printed in', big: '3–5 days' },
}

export const promises = [
  { title: 'Free delivery over £50', body: 'Carbon-neutral, 1–2 days' },
  { title: '30-day returns', body: 'Free collection from home' },
  { title: 'Secure payment', body: 'Visa, Mastercard, PayPal, Apple Pay' },
  { title: 'Real people', body: 'Mon–Sat, 8am–8pm' },
]

export const reviews = [
  { name: 'Hannah R.', meta: 'size M', stars: '★★★★★', date: '2 weeks ago', title: 'Softer than anything I own', body: 'No itch at the neck, holds shape after washing, and the oat is a proper warm oat rather than grey.' },
  { name: 'Daniel O.', meta: 'size L', stars: '★★★★★', date: '1 month ago', title: 'True to size, generous length', body: "I'm 188cm and the body is long enough to stay tucked. Take your normal size." },
  { name: 'Priya N.', meta: 'size S', stars: '★★★★☆', date: '1 month ago', title: 'Lovely, but pills slightly', body: 'Beautiful knit and the colour is accurate. A little pilling under the arms after six wears — a comb sorts it.' },
]

export const timeline = [
  { title: 'Order placed', detail: '12 Sep, 09:14 · payment confirmed', state: 'done' },
  { title: 'Packed at our Leeds warehouse', detail: '13 Sep, 16:02 · plastic-free packaging', state: 'done' },
  { title: 'In transit to London', detail: '14 Sep, 04:30 · left the depot', state: 'done' },
  { title: 'Out for delivery', detail: 'Today, 13:40 · 4 stops away', state: 'now' },
  { title: 'Delivered', detail: 'Expected today, 14:20–15:05', state: 'next' },
]
