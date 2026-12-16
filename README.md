# GiftedHugs — storefront

A static, multi-page site built with **Vite**, **Tailwind CSS 3**, **Alpine.js 3** and **Swiper 11**.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # outputs static files to dist/
npm run preview   # serve the production build
```

Open the site from `npm run dev`. If you open the `.html` files directly from your file system, the header and footer won't load (they're included at build time) and Tailwind won't be compiled.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home: banner slider whose colour drives the header, floating-hearts background, product rails |
| `shop.html` | Shop, with departments and trending items |
| `category.html` | Category listing with live filters, sort, price slider and a filter sheet on mobile |
| `product.html` | Product page: Swiper gallery with thumbnails, variants, frequently bought together, reviews |
| `customise.html` | Product customiser with a live price |
| `cart.html` | Bag: quantities, promo code, free-delivery threshold |
| `checkout.html` | Checkout in three steps: delivery options and payment methods |
| `order-success.html` | Order confirmation |
| `track-order.html` | Order tracking timeline |
| `search.html` | Search results plus an AI assistant chat |
| `sale.html` | Sale page with countdown and discount filters |
| `live.html` | Live shopping: player, live chat, schedule |
| `login.html` | Sign in, create account and reset password |
| `account.html` | Account: overview, orders, saved gifts, addresses, settings |

## Structure

```
partials/        header.html, footer.html, rail.html, product-card.html
src/main.js      Alpine stores (cart, wish, toast) and all components
src/data.js      demo catalogue, menus, banner slides — replace with your API
src/styles.css   Tailwind layers + component classes (.btn, .card, .chip, .opt, .input…)
public/assets/   logos
tailwind.config.js  brand tokens (colours, fonts, shadows, animations)
vite.config.js   multi-page build + the include plugin
```

### Includes

A small plugin in `vite.config.js` replaces include comments with the matching file from `partials/`:

```html
<!-- @include header {"active":"women"} -->
<!-- @include rail {"key":"deals","title":"Today's best deals","eyebrow":"Ends Sunday"} -->
```

Each value in the JSON fills the matching `%%name%%` placeholder in the partial.

### Brand tokens

| Token | Value | Use |
| --- | --- | --- |
| `red-600` | `#E0063A` | Primary buttons and active states |
| `red-800` | `#B8002F` | Hover and pressed |
| `red-50` | `#FFE3E9` | Selected options, soft panels |
| `ink` | `#0B1F3A` | Text, secondary buttons |
| `sunny` | `#FFC83D` | Sale badges only |
| `paper` / `sunk` / `line` | `#FFFAF8` / `#F7EFEF` / `#EDE2E3` | Surfaces and borders |

Fonts: **Fredoka** for display headings, **Figtree** for UI and body text, **JetBrains Mono** for small uppercase labels.

### Images

Every image spot is a `.ph` placeholder. To use a real photo, replace the placeholder with:

```html
<img src="/assets/your-photo.jpg" alt="…" class="h-full w-full object-cover" />
```

### State

The bag and saved gifts are stored in `localStorage` (`gh-cart`, `gh-wish`), so they carry over between pages. To clear them, run `localStorage.clear()` in the browser console.
