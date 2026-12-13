import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { addDays } from '../lib/dates.js'
import { Chip, Modal } from './ui.jsx'

const CATS = ['school', 'werk', 'geld', 'project', 'privé']
const SOORTEN = [['taak', 'taak'], ['afspraak', 'afspraak'], ['betaling', 'betaling']]
const veld = 'h-11 w-full rounded-[4px] border border-line bg-black px-3 text-base text-white outline-none focus:border-white'

export default function QuickAdd({ open, onClose, defaultCat }) {
  const { data, today, actions } = useStore()
  const [titel, setTitel] = useState('')
  const [soort, setSoort] = useState('taak')
  const [cat, setCat] = useState('privé')
  const [datum, setDatum] = useState(today)
  const [project, setProject] = useState('')
  const [tijd, setTijd] = useState('')
  const [bedrag, setBedrag] = useState('')
  const [herhaling, setHerhaling] = useState('geen')

  useEffect(() => {
    if (!open) return
    setTitel(''); setSoort('taak'); setCat(defaultCat); setDatum(today)
    setProject(''); setTijd(''); setBedrag(''); setHerhaling('geen')
  }, [open]) // eslint-disable-line

  const opslaan = (e) => {
    e.preventDefault()
    const t = titel.trim()
    if (!t) return
    if (soort === 'betaling') {
      actions.add('betalingen', { titel: t, bedrag: parseFloat(bedrag.replace(',', '.')) || 0, vervaldatum: datum || null, betaald: false, herhaling })
    } else if (soort === 'afspraak') {
      actions.add('afspraken', { titel: t, categorie: cat, datum: datum || today, tijd, klaar: false })
    } else {
      actions.add('taken', { titel: t, categorie: cat, datum: datum || null, klaar: false, project: project || null })
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Snel toevoegen">
      <form onSubmit={opslaan} className="space-y-4 p-4">
        <input autoFocus value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Wat moet er gebeuren?"
          aria-label="Titel" enterKeyHint="done" autoComplete="off" className={veld + ' h-12'} />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Soort">
          {SOORTEN.map(([id, l]) => <Chip key={id} active={soort === id} onClick={() => setSoort(id)}>{l}</Chip>)}
        </div>

        {soort !== 'betaling' && (
          <div>
            <div className="label mb-2">Categorie</div>
            <div className="flex flex-wrap gap-2">
              {CATS.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}
            </div>
          </div>
        )}

        {soort === 'taak' && (cat === 'project' || cat === 'school') && (
          <select value={project} onChange={(e) => setProject(e.target.value)} aria-label="Project" className={veld}>
            <option value="">Geen project</option>
            {data.projecten.map((p) => <option key={p.id} value={p.id}>{p.naam}</option>)}
          </select>
        )}

        <div>
          <div className="label mb-2">Datum</div>
          <div className="flex flex-wrap gap-2">
            <Chip active={datum === today} onClick={() => setDatum(today)}>vandaag</Chip>
            <Chip active={datum === addDays(today, 1)} onClick={() => setDatum(addDays(today, 1))}>morgen</Chip>
            <Chip active={datum === addDays(today, 7)} onClick={() => setDatum(addDays(today, 7))}>+1 week</Chip>
            <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} aria-label="Datum kiezen"
              className={veld + ' !h-10 !w-auto min-w-[9.5rem] flex-1 !text-sm'} />
          </div>
        </div>

        {soort === 'afspraak' && (
          <input type="time" value={tijd} onChange={(e) => setTijd(e.target.value)} aria-label="Tijd" className={veld} />
        )}
        {soort === 'betaling' && (
          <div className="grid grid-cols-2 gap-2">
            <input inputMode="decimal" value={bedrag} onChange={(e) => setBedrag(e.target.value)} placeholder="Bedrag €" aria-label="Bedrag in euro" className={veld} />
            <select value={herhaling} onChange={(e) => setHerhaling(e.target.value)} aria-label="Herhaling" className={veld}>
              {['geen', 'wekelijks', 'maandelijks', 'jaarlijks'].map((h) => <option key={h} value={h}>{h === 'geen' ? 'eenmalig' : h}</option>)}
            </select>
          </div>
        )}

        <button type="submit" disabled={!titel.trim()}
          className="h-12 w-full rounded-[4px] bg-blood text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] transition-opacity disabled:opacity-30 disabled:shadow-none">
          Toevoegen
        </button>
      </form>
    </Modal>
  )
}
