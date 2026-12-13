import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Zet de stylesheet in index.html zelf, zodat de opmaak nooit kan ontbreken
// als een los CSS-bestand niet laadt (cache, extensie, haperende verbinding).
const inlineCss = () => ({
  name: 'inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = Object.values(bundle).find((f) => f.fileName === 'index.html')
    for (const [naam, f] of Object.entries(bundle)) {
      if (!naam.endsWith('.css') || !html) continue
      const css = String(f.source).replace(/url\((["']?)\.\//g, 'url($1./assets/')
      const tag = new RegExp(`<link[^>]*href="[^"]*${naam.split('/').pop()}"[^>]*>`)
      if (!tag.test(html.source)) continue
      html.source = html.source.replace(tag, () => `<style>${css}</style>`)
      delete bundle[naam]
    }
  },
})

// base './' = werkt op elke host en in elke submap (GitHub Pages, Netlify, ...)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), inlineCss()],
})
