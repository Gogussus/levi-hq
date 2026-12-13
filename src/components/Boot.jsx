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
    'LEVI HQ // v1.0',
    'geheugen laden ................ OK',
    `taken ${data.taken.length} · betalingen ${data.betalingen.length} · projecten ${data.projecten.length}`,
    'signaal kalibreren ............ OK',
    'welkom terug, Levi',
  ]
  useEffect(() => {
    if (!aan) return
    try { sessionStorage.setItem('levi-hq:boot', '1') } catch {}
    const iv = setInterval(() => setN((v) => v + 1), 230)
    const uit = setTimeout(() => setAan(false), 230 * regels.length + 420)
    const sla = () => setAan(false)
    window.addEventListener('keydown', sla)
    return () => { clearInterval(iv); clearTimeout(uit); window.removeEventListener('keydown', sla) }
  }, [aan]) // eslint-disable-line

  return (
    <AnimatePresence>
      {aan && (
        <motion.div onClick={() => setAan(false)} className="fixed inset-0 z-[70] flex items-center justify-center bg-[#050505] p-6"
          exit={{ scaleY: 0.004, opacity: [1, 1, 0], filter: 'brightness(4)' }} transition={{ duration: 0.32, ease: 'easeIn' }}>
          <div className="w-full max-w-md text-[12px] leading-7 md:text-sm">
            {regels.slice(0, n + 1).map((r, i) => (
              <div key={i} className={i === 0 ? 'glow-text font-bold tracking-[0.25em]' : i === regels.length - 1 ? 'font-bold text-white' : 'text-mute'}>
                <span className="text-flare">&gt;</span> {r}{i === Math.min(n, regels.length - 1) && <span className="glow-text animate-pulse">_</span>}
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
