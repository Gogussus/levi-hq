import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { addDays } from '../lib/dates.js'
import { Chip, Modal } from './ui.jsx'
import * as agenda from '../lib/agenda.js'

const CATS = ['school', 'werk', 'geld', 'project', 'privé']
const SOORTEN = [['taak', 'taak'], ['afspraak', 'afspraak'], ['betaling', 'betaling']]
const veld = 'h-11 w-full rounded-[4px] border border-line bg-black px-3 text-base text-white outline-none focus:border-white'

export default function QuickAdd({ open, onClose, defaultCat, bewerk = null }) {
  const { data, today, actions } = useStore()
  const [titel, setTitel] = useState('')
  const [soort, setSoort] = useState('taak')
  const [cat, setCat] = useState('privé')
  const [datum, setDatum] = useState(today)
  const [project, setProject] = useState('')
  const [tijd, setTijd] = useState('')
  const [bedrag, setBedrag] = useState('')
  const [herhaling, setHerhaling] = useState('geen')
  const [inAgenda, setInAgenda] = useState(true)
  const uitAgenda = bewerk?.bron === 'agenda'
  const opSlot = uitAgenda && !agenda.kanWijzigen(bewerk.id)

  useEffect(() => {
    if (!open) return
    const b = bewerk
    setTitel(b?.titel || ''); setSoort(b?.soort || 'taak'); setCat(b ? (b.soort === 'betaling' ? 'privé' : b.categorie || 'privé') : defaultCat); setDatum(b ? b.datum || '' : today)
    setProject(b?.project || ''); setTijd(b?.tijd || ''); setBedrag(b?.bedrag != null ? String(b.bedrag).replace('.', ',') : ''); setHerhaling(b?.herhaling || 'geen')
  }, [open, bewerk]) // eslint-disable-line

  const opslaan = (e) => {
    e.preventDefault()
    const t = titel.trim()
    if (!t) return
    const [lijst, item] = soort === 'betaling'
      ? ['betalingen', { titel: t, bedrag: parseFloat(bedrag.replace(',', '.')) || 0, vervaldatum: datum || null, herhaling }]
      : soort === 'afspraak'
        ? ['afspraken', { titel: t, categorie: cat, datum: datum || today, tijd }]
        : ['taken', { titel: t, categorie: cat, datum: datum || null, project: cat === 'project' || cat === 'school' ? project || null : null, herhaling: datum ? herhaling : 'geen' }]
    const af = soort === 'betaling' ? { betaald: !!bewerk?.klaar } : { klaar: !!bewerk?.klaar }
    // Nieuwe afspraak: staat je Apple-agenda gekoppeld, dan komt hij daar te staan (en zo ook hier).
    if (!bewerk && soort === 'afspraak' && inAgenda && agenda.agendaStaat().schrijf) {
      const tijdelijk = actions.add(lijst, { ...item, ...af })
      agenda.maak({ titel: t, datum: item.datum, tijd }).then(async (ok) => {
        if (!ok) { agenda.meld('In je agenda zetten is mislukt. De afspraak staat alleen in Levi HQ.'); return }
        actions.remove({ lijst, id: tijdelijk })
        await agenda.ververs(actions)
      })
    }
    else if (!bewerk) actions.add(lijst, { ...item, ...af })
    else if (bewerk.lijst === lijst) actions.update(lijst, bewerk.id, item)
    else actions.verplaats(bewerk.lijst, bewerk.id, lijst, { ...item, ...af })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={bewerk ? 'Bewerken' : 'Snel toevoegen'}>
      <form onSubmit={opslaan} className="space-y-4 p-4">
        <input autoFocus value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Wat moet er gebeuren?"
          aria-label="Titel" enterKeyHint="done" autoComplete="off" className={veld + ' h-12'} />

        {uitAgenda
          ? <p className={`text-xs ${opSlot ? 'text-flare' : 'text-mute'}`}>{opSlot ? agenda.waaromNiet(bewerk) : 'Uit je agenda. Wijzigingen gaan ook naar je agenda.'}</p>
          : (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Soort">
              {SOORTEN.map(([id, l]) => <Chip key={id} active={soort === id} onClick={() => setSoort(id)}>{l}</Chip>)}
            </div>
          )}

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
            {soort === 'taak' && <Chip active={!datum} onClick={() => setDatum('')}>geen</Chip>}
            <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} aria-label="Datum kiezen"
              className={veld + ' !h-10 !w-auto min-w-[9.5rem] flex-1 !text-sm'} />
          </div>
        </div>

        {soort === 'afspraak' && (
          <input type="time" value={tijd} onChange={(e) => setTijd(e.target.value)} aria-label="Tijd" className={veld} />
        )}
        {soort === 'afspraak' && !bewerk && agenda.agendaStaat().schrijf && (
          <button type="button" role="switch" aria-checked={inAgenda} onClick={() => setInAgenda((v) => !v)} className="flex h-10 w-full items-center justify-between rounded-[4px] border border-line px-3 text-xs text-mute">
            Ook in mijn Apple-agenda zetten <span className={inAgenda ? 'glow-text' : 'text-dim'}>{inAgenda ? 'AAN' : 'UIT'}</span>
          </button>
        )}
        {soort === 'taak' && datum && (
          <select value={herhaling} onChange={(e) => setHerhaling(e.target.value)} aria-label="Herhaling" className={veld}>
            {['geen', 'dagelijks', 'wekelijks', 'maandelijks', 'jaarlijks'].map((h) => <option key={h} value={h}>{h === 'geen' ? 'eenmalig' : 'komt terug: ' + h}</option>)}
          </select>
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
          {bewerk ? 'Opslaan' : 'Toevoegen'}
        </button>
        {bewerk && (
          <button type="button" onClick={() => { actions.remove(bewerk); onClose() }} className="h-10 w-full rounded-[4px] border border-line text-xs uppercase tracking-widest text-mute hover:border-flare hover:text-flare">
            Verwijderen
          </button>
        )}
      </form>
    </Modal>
  )
}
