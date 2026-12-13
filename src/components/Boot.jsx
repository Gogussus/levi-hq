import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../lib/store.jsx'

// Korte opstartreeks, één keer per sessie. Tik of toets = overslaan.
export default function Boot() {
  const { data } = useStore()
  const [aan, setAan] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return !sessionStorage.getItem('levi-hq:boot')
    } catch { return false }
  })
  const [n, setN] = useState(0)
  const regels = [
    'kern starten .................. OK',
    'geheugen laden ................ OK',
    `taken ${data.taken.length} · betalingen ${data.betalingen.length} · projecten ${data.projecten.length}`,
    'cloud koppelen ................ OK',
    'signaal kalibreren ............ OK',
    'welkom terug, Levi',
  ]
  const STAP = 170
  useEffect(() => {
    if (!aan) return
    try { sessionStorage.setItem('levi-hq:boot', '1') } catch {}
    const iv = setInterval(() => setN((v) => v + 1), STAP)
    const uit = setTimeout(() => setAan(false), STAP * regels.length + 520)
    const sla = () => setAan(false)
    window.addEventListener('keydown', sla)
    return () => { clearInterval(iv); clearTimeout(uit); window.removeEventListener('keydown', sla) }
  }, [aan]) // eslint-disable-line

  return (
    <AnimatePresence>
      {aan && (
        <motion.div onClick={() => setAan(false)} className="fixed inset-0 z-[70] flex items-center justify-center bg-[#050505] p-6"
          exit={{ scaleY: 0.004, opacity: [1, 1, 0], filter: 'brightness(4)' }} transition={{ duration: 0.32, ease: 'easeIn' }}>
          <div className="w-full max-w-md">
            <div className="glitch glow-text text-4xl font-bold tracking-[0.3em] md:text-6xl" data-tekst="LEVI HQ">LEVI HQ</div>
            <div className="label mt-2 flex justify-between"><span>bedieningscentrum // v1.2</span><span className="text-white">{Math.min(100, Math.round(((n + 1) / regels.length) * 100))}%</span></div>
            <div className="mt-2 h-[3px] bg-white/10"><div className="h-full origin-left bg-flare shadow-[0_0_12px_1px_rgba(255,45,45,.9)]" style={{ animation: `laad ${STAP * regels.length}ms linear both` }} /></div>
            <div className="mt-5 min-h-[11rem] text-[12px] leading-7 md:text-sm">
              {regels.slice(0, n + 1).map((r, i) => (
                <div key={i} className={i === regels.length - 1 ? 'font-bold text-white' : 'text-mute'}>
                  <span className="text-flare">&gt;</span> {r}{i === Math.min(n, regels.length - 1) && <span className="glow-text animate-pulse">_</span>}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
