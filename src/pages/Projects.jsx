import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { CountUp, ItemList, Scramble, Vb } from '../components/ui.jsx'
import { PageHead } from './ListPage.jsx'
import { useStore } from '../lib/store.jsx'
import { sorteer, vanTaak } from '../lib/items.js'
import { diff, fmt, over, parse, rel } from '../lib/dates.js'

function Blok({ titel, n, children, className = '' }) {
  return (
    <div className={`bg-[#0a0a0a] p-4 ${className}`}>
      <div className="label mb-2.5 flex justify-between"><span>{titel}</span>{n != null && <span>{n}</span>}</div>
      {children}
    </div>
  )
}
const leeg = <p className="text-xs text-dim">–</p>

function Project({ p, taken, startOpen, i = 0 }) {
  const { today } = useStore()
  const [open, setOpen] = useState(startOpen)
  const nodig = [...(p.vanJouNodig || [])].sort((a, b) => (a.datum || '9').localeCompare(b.datum || '9'))
  const urgent = nodig.some((n) => n.datum && n.datum <= today)
  const dagen = p.klaarOp ? diff(p.klaarOp, today) : null
  const laat = dagen != null && dagen < 0 && p.status !== 'klaar'

  return (
    <motion.section initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.35, delay: 0.08 + i * 0.06 }} className={`panel overflow-hidden ${urgent || laat ? 'glow-box' : ''}`}>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold">{p.naam}{p.voorbeeld && <Vb />}</div>
          <div className="mt-1 text-[11px] uppercase tracking-widest text-mute">
            {p.status || 'loopt'}
            {nodig.length > 0 && <> · <span className={urgent ? 'glow-text' : ''}>{nodig.length} van jou nodig</span></>}
          </div>
        </div>
        {p.klaarOp && (
          <div className={`shrink-0 text-right text-xs tabular-nums ${laat ? 'glow-text' : dagen === 0 ? 'font-bold text-white' : 'text-mute'}`}>
            <div className="text-sm text-white">{fmt(p.klaarOp)}</div>{over(p.klaarOp, today)}
          </div>
        )}
        <ChevronDown size={16} className={`shrink-0 text-mute transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="grid gap-px border-t border-line bg-white/[0.12] sm:grid-cols-2">
              <Blok titel="Gedaan" n={p.gedaan?.length || 0}>
                {p.gedaan?.length ? <ul className="space-y-1.5 text-[13px] text-mute">{p.gedaan.map((t, i) => <li key={i} className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-dim" />{t}</li>)}</ul> : leeg}
              </Blok>
              <Blok titel="Volgende" n={p.volgende?.length || 0}>
                {p.volgende?.length ? <ul className="space-y-1.5 text-[13px]">{p.volgende.map((t, i) => <li key={i} className={`flex gap-2 ${i === 0 ? 'font-bold text-white' : 'text-white/75'}`}><ChevronRight size={14} className="mt-0.5 shrink-0 text-flare" />{t}</li>)}</ul> : leeg}
              </Blok>
              <Blok titel="Van jou nodig" n={nodig.length}>
                {nodig.length ? (
                  <ul className="space-y-2 text-[13px]">
                    {nodig.map((n, i) => {
                      const s = !n.datum ? '' : n.datum < today ? 'glow-text' : n.datum === today ? 'font-bold text-white' : 'text-white/85'
                      return <li key={i} className={`flex items-baseline justify-between gap-3 ${s}`}><span>{n.tekst}</span><span className={`shrink-0 text-xs tabular-nums ${s || 'text-mute'}`}>{n.datum ? rel(n.datum, today) : ''}</span></li>
                    })}
                  </ul>
                ) : leeg}
              </Blok>
              <Blok titel="Klaar op">
                {p.klaarOp ? (
                  <div className="flex items-end justify-between gap-3">
                    <div className={`num text-3xl ${laat ? 'glow-text' : ''}`}>{fmt(p.klaarOp)}<span className="ml-2 text-sm tracking-normal text-mute">{parse(p.klaarOp).getFullYear()}</span></div>
                    <div className={`text-right text-xs ${laat ? 'glow-text' : 'text-mute'}`}>
                      <span className={`num block text-2xl ${laat ? '' : 'text-white'}`}><CountUp value={Math.abs(dagen)} /></span>
                      {dagen < 0 ? 'dagen te laat' : 'dagen'}
                    </div>
                  </div>
                ) : leeg}
              </Blok>
            </div>
            {taken.length > 0 && (
              <div className="border-t border-line">
                <div className="label px-4 pt-3">Taken</div>
                <ItemList items={taken} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}

export default function Projects() {
  const { data } = useStore()
  const breed = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  const taken = data.taken.map(vanTaak).sort(sorteer)
  const ids = new Set(data.projecten.map((p) => p.id))
  const los = taken.filter((t) => t.categorie === 'project' && !ids.has(t.project))
  const nodig = data.projecten.reduce((s, p) => s + (p.vanJouNodig?.length || 0), 0)

  return (
    <div className="space-y-4">
      <PageHead titel="projecten">
        <div className="num text-3xl md:text-4xl"><CountUp value={nodig} /></div>
        <div className="label mt-1">van jou nodig</div>
      </PageHead>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {data.projecten.map((p, i) => (
          <Project key={p.id} i={i} p={p} startOpen={breed || i === 0} taken={taken.filter((t) => t.project === p.id)} />
        ))}
      </div>
      {los.length > 0 && (
        <section className="panel">
          <div className="label border-b border-line px-4 py-2.5">Losse projecttaken</div>
          <ItemList items={los} />
        </section>
      )}
    </div>
  )
}
