import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { alles, status } from '../lib/items.js'
import { cloudLabel } from './CloudSheet.jsx'

const twee = (n) => String(n).padStart(2, '0')

// Bovenbalk in HUD-stijl: waar je bent, wat er openstaat, de cloud en de klok.
// In de desktop-app is dit ook de titelbalk waaraan je het venster versleept.
export default function Hud({ page }) {
  const { data, today, cloud } = useStore()
  const [nu, setNu] = useState(() => new Date())
  useEffect(() => { const iv = setInterval(() => setNu(new Date()), 1000); return () => clearInterval(iv) }, [])
  const m = useMemo(() => {
    const open = alles(data).filter((i) => !i.klaar)
    return { open: open.length, laat: open.filter((i) => status(i, today) === 'telaat').length, nu: open.filter((i) => i.datum === today).length }
  }, [data, today])
  const win = window.hq?.platform === 'win32' || window.hq?.platform === 'linux'
  const mis = cloud.status === 'fout' || cloud.status === 'offline'
  return (
    <div className="sleep sticky top-0 z-20 hidden h-9 select-none items-center gap-4 border-b border-line bg-[#050505]/92 pl-4 text-[10px] uppercase tracking-[0.18em] text-dim md:flex"
      style={{ paddingRight: win ? 150 : 16 }}>
      <span className="knipper text-flare">●</span>
      <span className="text-mute">hq://<span className="text-white">{page}</span></span>
      <span className="hud-lijn min-w-8 flex-1" />
      <span><span className="text-white">{m.open}</span> open</span>
      {m.nu > 0 && <span><span className="text-white">{m.nu}</span> vandaag</span>}
      {m.laat > 0 && <span className="glow-text">{m.laat} te laat</span>}
      <span className={mis ? 'glow-text' : ''}>cloud <span className={mis ? '' : 'text-white'}>{cloudLabel(cloud)}</span></span>
      <span className="num text-[12px] tracking-[0.08em] text-white">{twee(nu.getHours())}:{twee(nu.getMinutes())}<span className="text-flare">:{twee(nu.getSeconds())}</span></span>
    </div>
  )
}

// Rode lichtvlek die de muis volgt (alleen met een echte muis).
export function Vlek() {
  const ref = useRef(null)
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0, x = 0, y = 0
    const zet = () => { raf = 0; if (ref.current) { ref.current.style.transform = `translate3d(${x}px,${y}px,0)`; ref.current.style.opacity = '1' } }
    const beweeg = (e) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(zet) }
    const weg = () => { if (ref.current) ref.current.style.opacity = '0' }
    window.addEventListener('pointermove', beweeg, { passive: true })
    document.documentElement.addEventListener('pointerleave', weg)
    return () => { window.removeEventListener('pointermove', beweeg); document.documentElement.removeEventListener('pointerleave', weg); cancelAnimationFrame(raf) }
  }, [])
  return <div ref={ref} className="vlek" aria-hidden="true" />
}
