import { useEffect, useState } from 'react'
import { RefreshCw, Unplug } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { ververs } from '../lib/agenda.js'
import { Modal } from './ui.jsx'

const veld = 'h-11 w-full rounded-[4px] border border-line bg-black px-3 text-sm text-white outline-none placeholder:text-dim focus:border-white'
const rood = 'h-11 w-full rounded-[4px] bg-blood text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none'
const grijs = 'flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-line text-xs uppercase tracking-widest text-mute hover:border-white/60 hover:text-white disabled:opacity-30'

// Agenda koppelen. Apple-agenda (iCloud): lezen en schrijven. Deellink: alleen lezen.
// Koppelen gebeurt in de desktop-app; via de cloud staan de afspraken daarna op elk apparaat.
export default function AgendaSheet({ open, onClose }) {
  const { data, actions } = useStore()
  const hq = window.hq
  const [s, setS] = useState(null)
  const [gebruiker, setGebruiker] = useState('')
  const [ww, setWw] = useState('')
  const [links, setLinks] = useState('')
  const [msg, setMsg] = useState('')
  const [bezig, setBezig] = useState(false)
  const aantal = data.afspraken.filter((a) => a.bron === 'agenda').length

  const laad = async () => { const st = await hq.agendaStatus(); setS(st); setLinks(st.links.join('\n')); return st }
  useEffect(() => { if (open && hq?.agendaStatus) { setMsg(''); setWw(''); laad() } }, [open]) // eslint-disable-line
  const haal = async () => {
    setBezig(true)
    try { const r = await ververs(actions); setMsg(r.fout || (r.leeg ? '' : `${r.aantal} afspraken opgehaald.`)) } finally { setBezig(false) }
  }
  const koppel = async (e) => {
    e.preventDefault()
    setBezig(true); setMsg('')
    const r = await hq.agendaKoppel({ gebruiker, wachtwoord: ww })
    setWw('')
    if (r.fout) { setBezig(false); setMsg(r.fout); return }
    await laad(); await haal()
  }
  const ontkoppel = async () => { await hq.agendaOntkoppel(); await laad(); await ververs(actions); if (!(await hq.agendaStatus()).links.length) actions.zetAgenda([]); setMsg('Apple-agenda ontkoppeld.') }
  const bewaarLinks = async () => {
    const gevraagd = links.split(/\s+/).filter(Boolean)
    const bewaard = await hq.agendaSet(gevraagd)
    if (bewaard.length < gevraagd.length) { setMsg('Een link moet beginnen met webcal:// of https://'); return }
    const st = await laad()
    if (!st.caldav && !bewaard.length) { actions.zetAgenda([]); setMsg('Deellinks verwijderd.'); return }
    haal()
  }

  return (
    <Modal open={open} onClose={onClose} title="Agenda">
      <div className="space-y-3 p-4">
        {!hq?.agendaStatus ? (
          <p className="text-xs leading-relaxed text-mute">
            Koppelen doe je in de desktop-app (Data &gt; Agenda koppelen). Die houdt je agenda bij; via de cloud staan de afspraken daarna ook hier.
            {aantal > 0 && <span className="text-white"> Nu {aantal} afspraken uit je agenda.</span>}
          </p>
        ) : !s ? null : s.caldav ? (
          <>
            <dl className="divide-y divide-white/10 rounded-[4px] border border-line text-sm">
              <div className="flex items-center justify-between gap-3 px-3 py-2.5"><dt className="label">Apple-ID</dt><dd className="min-w-0 truncate text-white">{s.caldav.gebruiker}</dd></div>
              <div className="flex items-center justify-between gap-3 px-3 py-2.5"><dt className="label">Agenda's</dt><dd className="min-w-0 truncate text-white">{s.caldav.agendas.map((a) => a.naam).join(', ')}</dd></div>
              <div className="flex items-center justify-between gap-3 px-3 py-2.5"><dt className="label">Afspraken</dt><dd className="text-white">{aantal}</dd></div>
            </dl>
            <label className="block">
              <span className="label mb-2 block">Nieuwe afspraken komen in</span>
              <select value={s.caldav.schrijf} onChange={async (e) => { await hq.agendaKies(e.target.value); laad() }} className={veld}>
                {s.caldav.agendas.map((a) => <option key={a.url} value={a.url}>{a.naam}</option>)}
              </select>
            </label>
            <button onClick={haal} disabled={bezig} className={grijs}><RefreshCw size={14} className={bezig ? 'animate-spin' : ''} /> Nu ophalen</button>
            <button onClick={ontkoppel} disabled={bezig} className={grijs}><Unplug size={14} /> Ontkoppelen</button>
            <p className="text-[11px] leading-relaxed text-dim">Afspraken die je hier maakt, wijzigt of verwijdert, gaan ook naar je Apple-agenda. Herhalende afspraken wijzig je in de Agenda-app zelf.</p>
          </>
        ) : (
          <form onSubmit={koppel} className="space-y-3">
            <p className="text-xs leading-relaxed text-mute">
              Koppel je Apple-agenda om afspraken te zien én te wijzigen. Gebruik een <span className="text-white">app-specifiek wachtwoord</span> (maak je aan op account.apple.com), niet je gewone Apple-wachtwoord. Het wordt versleuteld bewaard, alleen op deze computer.
            </p>
            <input type="email" value={gebruiker} onChange={(e) => setGebruiker(e.target.value)} placeholder="Apple-ID (e-mailadres)" aria-label="Apple-ID" autoComplete="off" className={veld} />
            <input type="password" value={ww} onChange={(e) => setWw(e.target.value)} placeholder="xxxx-xxxx-xxxx-xxxx" aria-label="App-specifiek wachtwoord" autoComplete="off" className={veld} />
            <button type="submit" disabled={bezig || !gebruiker.trim() || ww.trim().length < 8 || !s.veilig} className={rood}>{bezig ? 'Bezig…' : 'Koppelen'}</button>
            {!s.veilig && <p className="text-xs text-flare">Deze computer kan het wachtwoord niet veilig bewaren.</p>}
          </form>
        )}
        {hq?.agendaStatus && s && (
          <details className="rounded-[4px] border border-line">
            <summary className="label cursor-pointer px-3 py-2.5">Deellink of Brightspace (alleen lezen){s.links.length ? ` · ${s.links.length}` : ''}</summary>
            <div className="space-y-2 border-t border-line p-3">
              <p className="text-[11px] leading-relaxed text-dim">Voor agenda's van anderen of een rooster: plak een link die begint met webcal:// of https://, één per regel. Een link van Brightspace komt vanzelf onder School.</p>
              <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={2} spellCheck={false} placeholder="webcal://…" aria-label="Deellink van een agenda" className={veld + ' !h-auto py-2 text-xs'} />
              <button type="button" onClick={bewaarLinks} disabled={bezig} className={grijs}>Bewaren</button>
            </div>
          </details>
        )}
        <p role="status" className="min-h-4 text-xs text-flare">{msg}</p>
      </div>
    </Modal>
  )
}
