import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'

const root = fileURLToPath(new URL('.', import.meta.url))

// <!-- @include header {"active":"women"} -->  →  partials/header.html with %%active%% replaced
function htmlIncludes() {
  const render = (html, depth = 0) =>
    html.replace(/<!--\s*@include\s+([\w-]+)\s*(\{.*?\})?\s*-->/g, (_, name, json) => {
      let out = fs.readFileSync(resolve(root, 'partials', name + '.html'), 'utf8')
      const vars = json ? JSON.parse(json) : {}
      out = out.replace(/%%(\w+)%%/g, (_, k) => vars[k] ?? '')
      return depth < 6 ? render(out, depth + 1) : out
    })
  return {
    name: 'gh-html-includes',
    transformIndexHtml: { order: 'pre', handler: (html) => render(html) },
    handleHotUpdate({ file, server }) {
      if (file.includes('/partials/')) { server.ws.send({ type: 'full-reload' }); return [] }
    },
  }
}

const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'))

export default defineConfig({
  plugins: [htmlIncludes()],
  build: {
    rollupOptions: { input: Object.fromEntries(pages.map((f) => [f.replace('.html', ''), resolve(root, f)])) },
  },
})
