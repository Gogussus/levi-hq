import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { CountUp, ItemList, Panel, Scramble } from '../components/ui.jsx'
import { useStore } from '../lib/store.jsx'
import { alles, sorteer, status } from '../lib/items.js'
import { addDays, euro } from '../lib/dates.js'

export function PageHead({ titel, children }) {
  return (
    <header className="flex items-end justify-between gap-4 pb-1 pt-2">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl"><span className="glow-text">/</span><Scramble text={titel} /></h1>
      <div className="text-right">{children}</div>
    </header>
  )
}

export default function ListPage({ cat, titel }) {
  const { data, today } = useStore()
  const [toonKlaar, setToonKlaar] = useState(false)
  const g = useMemo(() => {
    const items = alles(data).filter((i) => i.categorie === cat).sort(sorteer)
    const eind = addDays(today, 6)
    const open = items.filter((i) => !i.klaar && status(i, today) !== 'geweest')
    return {
      open,
      teLaat: open.filter((i) => status(i, today) === 'telaat'),
      nu: open.filter((i) => i.datum === today),
      week: open.filter((i) => i.datum > today && i.datum <= eind),
      later: open.filter((i) => !i.datum || i.datum > eind),
      klaar: items.filter((i) => i.klaar).reverse(),
      bedrag: open.filter((i) => i.soort === 'betaling').reduce((s, i) => s + (i.bedrag || 0), 0),
    }
  }, [data, today, cat])

  return (
    <div className="space-y-4">
      <PageHead titel={titel}>
        {cat === 'geld' ? (
          <>
            <div className={`num text-3xl md:text-4xl ${g.teLaat.length ? 'glow-text' : ''}`}><CountUp value={g.bedrag} format={euro} /></div>
            <div className="label mt-1">te betalen</div>
          </>
        ) : (
          <>
            <div className={`num text-3xl md:text-4xl ${g.teLaat.length ? 'glow-text' : ''}`}><CountUp value={g.open.length} /></div>
            <div className="label mt-1">open</div>
          </>
        )}
      </PageHead>

      {g.open.length === 0 && <Panel><p className="px-4 py-8 text-center text-sm text-mute">Alles klaar. Voeg iets toe met <span className="text-flare">+</span></p></Panel>}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {g.teLaat.length > 0 && <Panel i={0} title="Te laat" right={g.teLaat.length} className="glow-box"><ItemList items={g.teLaat} /></Panel>}
        {g.nu.length > 0 && <Panel i={1} title="Vandaag" right={g.nu.length}><ItemList items={g.nu} /></Panel>}
        {g.week.length > 0 && <Panel i={2} title="Deze week" right={g.week.length}><ItemList items={g.week} /></Panel>}
        {g.later.length > 0 && <Panel i={3} title="Later" right={g.later.length}><ItemList items={g.later} /></Panel>}
      </div>

      {g.klaar.length > 0 && (
        <section className="panel">
          <button onClick={() => setToonKlaar((v) => !v)} aria-expanded={toonKlaar} className="flex h-11 w-full items-center justify-between px-4">
            <span className="label">Klaar · {g.klaar.length}</span>
            <ChevronDown size={16} className={`text-mute transition-transform ${toonKlaar ? 'rotate-180' : ''}`} />
          </button>
          {toonKlaar && <div className="border-t border-line"><ItemList items={g.klaar} /></div>}
        </section>
      )}
    </div>
  )
}
