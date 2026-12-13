import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import App from './App.jsx'
import { StoreProvider } from './lib/store.jsx'

if (window.hq) document.documentElement.classList.add('desktop', 'os-' + window.hq.platform)

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </React.StrictMode>
)

if ('serviceWorker' in navigator && import.meta.env.PROD && !window.hq) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}

// Website: nieuwe versie vanzelf laden, zonder zelf te hoeven verversen.
if (import.meta.env.PROD && !window.hq) {
  const mijn = [...document.scripts].map((x) => x.src.split('/').pop()).find((n) => /^index-.*\.js$/.test(n))
  const kijk = async () => {
    if (!mijn || document.hidden || document.querySelector('[role=dialog]')) return
    try {
      const html = await (await fetch('./index.html?t=' + Date.now(), { cache: 'no-store' })).text()
      const nieuw = html.match(/assets\/(index-[^"']+\.js)/)?.[1]
      if (nieuw && nieuw !== mijn) window.location.reload()
    } catch {}
  }
  document.addEventListener('visibilitychange', kijk)
  setInterval(kijk, 5 * 60000)
  setTimeout(kijk, 3000)
}
