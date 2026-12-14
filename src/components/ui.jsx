import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, X } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { status } from '../lib/items.js'
import { euro, rel } from '../lib/dates.js'

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Teller die oploopt bij laden en bij wijziging.
export function CountUp({ value, format = (v) => Math.round(v), ms = 900 }) {
  const [v, setV] = useState(reduce() ? value : 0)
  const van = useRef(0)
  useEffect(() => {
    if (reduce()) { setV(value); van.current = value; return }
    const s = performance.now(), a = van.current
    let raf
    const tik = (t) => {
      const p = Math.min(1, (t - s) / ms)
      const nu = a + (value - a) * (1 - Math.pow(1 - p, 3))
      van.current = nu
      setV(nu)
      if (p < 1) raf = requestAnimationFrame(tik)
    }
    raf = requestAnimationFrame(tik)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return <>{format(v)}</>
}

// Tekst die zichzelf "ontcijfert" bij verschijnen.
const RUIS = '!<>-_/[]{}=+*^?#01'
export function Scramble({ text, ms = 750 }) {
  const [uit, setUit] = useState(reduce() ? text : '')
  useEffect(() => {
    if (reduce()) { setUit(text); return }
    const s = performance.now()
    let raf
    const tik = (t) => {
      const p = Math.min(1, (t - s) / ms), n = Math.floor(p * text.length)
      let o = text.slice(0, n)
      for (let i = n; i < Math.min(text.length, n + 5); i++) o += text[i] === ' ' ? ' ' : RUIS[(Math.random() * RUIS.length) | 0]
      setUit(o)
      if (p < 1) raf = requestAnimationFrame(tik)
    }
    raf = requestAnimationFrame(tik)
    return () => cancelAnimationFrame(raf)
  }, [text, ms])
  return <span aria-label={text}><span aria-hidden="true">{uit || '\u00a0'}</span></span>
}

export function Panel({ title, right, children, className = '', i = 0 }) {
  return (
    <motion.section className={`panel ${className}`}
      initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.35, delay: 0.08 + i * 0.07, ease: [0.2, 0.8, 0.2, 1] }}>
      <span className="veeg" aria-hidden="true" />
      {(title || right) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h2 className="label"><span className="text-flare">▸</span> <Scramble text={title} ms={500} /></h2>
          <div className="label">{right}</div>
        </header>
      )}
      {children}
    </motion.section>
  )
}

export function Vb() {
  return <span title="Voorbeeld" className="ml-2 rounded-sm border border-line px-1 align-middle text-[9px] font-normal tracking-widest text-dim no-underline">VB</span>
}

// Eén regel: te laat = rood met gloed, vandaag = wit en vet, klaar = doorgestreept en grijs.
export function ItemRow({ it, showCat = false }) {
  const { today, actions } = useStore()
  const st = status(it, today)
  const eerste = useRef(true)
  useEffect(() => { eerste.current = false }, [])
  const titel =
    st === 'klaar' ? 'text-dim line-through' :
    st === 'telaat' ? 'glow-text font-medium' :
    st === 'vandaag' ? 'text-white font-bold' :
    st === 'geweest' ? 'text-dim' : 'text-white/80'
  const meta = st === 'telaat' ? 'glow-text' : st === 'vandaag' ? 'text-white' : 'text-mute'
  const wanneer = it.soort === 'afspraak' && it.tijd
    ? (st === 'vandaag' ? it.tijd : `${rel(it.datum, today)} ${it.tijd}`)
    : rel(it.datum, today)

  return (
    <motion.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }} className="group relative flex min-h-11 items-center gap-1 border-b border-line/60 pr-1 transition-colors last:border-b-0 hover:bg-white/[0.035]">
      {!eerste.current && (
        <motion.span key={String(it.klaar)} aria-hidden="true" className="pointer-events-none absolute inset-0 origin-left bg-flare"
          initial={{ opacity: 0.5, scaleX: 0 }} animate={{ opacity: 0, scaleX: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} />
      )}
      <button onClick={() => actions.toggle(it)} role="checkbox" aria-checked={it.klaar}
        aria-label={`${it.titel} ${it.klaar ? 'terugzetten' : 'afvinken'}`}
        className="grid h-11 w-11 shrink-0 place-items-center">
        <span className={`grid h-[18px] w-[18px] place-items-center rounded-[3px] border transition-colors ${
          it.klaar ? 'border-dim bg-dim text-ink' : st === 'telaat' ? 'border-flare shadow-[0_0_10px_rgba(255,45,45,.5)]' : 'border-white/50 group-hover:border-white'}`}>
          {it.klaar && <Check size={13} strokeWidth={3} />}
        </span>
      </button>
      <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('hq:bewerk', { detail: it }))} title="Bewerken"
        className={`min-w-0 flex-1 cursor-text py-2 text-left text-[13px] leading-snug sm:text-sm ${titel}`}>
        <span className="line-clamp-2">
          {it.titel}
          {it.voorbeeld && <Vb />}
        </span>
        {(showCat || it.soort === 'betaling' || (it.herhaling && it.herhaling !== 'geen')) && (
          <span className="mt-0.5 block text-[10px] font-normal uppercase tracking-widest text-dim no-underline [text-shadow:none]">
            {it.soort === 'betaling' ? `betaling${it.herhaling && it.herhaling !== 'geen' ? ' · ' + it.herhaling : ''}` : it.soort === 'afspraak' ? (it.bron === 'agenda' ? 'agenda' : `afspraak · ${it.categorie}`) : `${showCat ? it.categorie : ''}${it.herhaling && it.herhaling !== 'geen' ? (showCat ? ' · ' : '') + it.herhaling : ''}`}
          </span>
        )}
      </button>
      <div className={`shrink-0 pl-2 text-right text-xs tabular-nums ${it.klaar ? 'text-dim' : meta}`}>
        {it.soort === 'betaling' && <div className="text-[13px] font-medium">{euro(it.bedrag)}</div>}
        <div>{st === 'klaar' ? (it.soort === 'betaling' ? 'betaald' : 'klaar') : st === 'geweest' ? 'geweest' : wanneer}</div>
      </div>
      <button onClick={() => actions.remove(it)} aria-label={`${it.titel} verwijderen`}
        className="grid h-11 w-8 shrink-0 place-items-center text-dim opacity-0 transition-opacity hover:text-flare focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60">
        <X size={14} />
      </button>
    </motion.li>
  )
}

export function ItemList({ items, showCat, leeg = 'Niets.' }) {
  if (!items.length) return <p className="px-4 py-5 text-sm text-dim">{leeg}</p>
  return (
    <ul className="px-1">
      <AnimatePresence initial={false}>
        {items.map((it) => <ItemRow key={it.key} it={it} showCat={showCat} />)}
      </AnimatePresence>
    </ul>
  )
}

export function Modal({ open, onClose, title, children, breed = false }) {
  useEffect(() => {
    if (!open) return
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-sm md:pt-[12vh]"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div role="dialog" aria-modal="true" aria-label={title}
            className={`panel w-full ${breed ? 'max-w-2xl' : 'max-w-lg'} max-h-[calc(100dvh-24px)] overflow-y-auto !bg-[#0a0a0a] shadow-[0_0_60px_-20px_rgba(225,6,0,.5)] md:max-h-[84vh]`}
            initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.18 }}>
            <header className="flex items-center justify-between border-b border-line py-1 pl-4 pr-1">
              <h2 className="label"><span className="text-flare">&gt;</span> {title}</h2>
              <button onClick={onClose} aria-label="Sluiten" className="grid h-11 w-11 place-items-center text-mute hover:text-white"><X size={18} /></button>
            </header>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Chip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`h-10 rounded-[4px] border px-3 text-xs lowercase transition-colors ${active ? 'border-white bg-white font-bold text-ink' : 'border-line text-mute hover:border-white/50 hover:text-white'}`}>
      {children}
    </button>
  )
}
