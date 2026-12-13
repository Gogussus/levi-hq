import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

// Melding in de desktop-app zodra een update is binnengehaald.
export default function Update() {
  const hq = window.hq
  const [s, setS] = useState(null)
  useEffect(() => {
    if (!hq?.onUpdate) return
    hq.updateStatus().then(setS)
    hq.onUpdate(setS)
  }, []) // eslint-disable-line
  return (
    <AnimatePresence>
      {s?.klaar && (
        <motion.button initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} onClick={() => hq.updateHerstart()}
          className="glow-box fixed bottom-5 right-5 z-[48] rounded-[5px] border bg-[#0a0a0a] px-4 py-3 text-left text-xs">
          <span className="glow-text block font-bold uppercase tracking-widest">Update klaar</span>
          <span className="text-mute">Klik om te herstarten{s.kb ? ` · ${s.kb} KB opgehaald` : ''}</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
