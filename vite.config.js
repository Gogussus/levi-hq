import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' = werkt op elke host en in elke submap (GitHub Pages, Netlify, ...)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
