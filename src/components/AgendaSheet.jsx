import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { addDays } from '../lib/dates.js'
import { agendaItems } from '../lib/ical.js'
import { Modal } from './ui.jsx'

const veld = 'w-full rounded-[4px] border border-line bg-black p-3 text-xs leading-relaxed text-white outline-none placeholder:text-dim focus:border-white'
const rood = 'h-11 w-full rounded-[4px] bg-blood text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none'
const grijs = 'flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-line text-xs uppercase tracking-widest text-mute hover:border-white/60 hover:text-white disabled:opacity-30'

// Agenda (Apple/iCloud, Google, Outlook) via een deellink: alleen lezen.
// De desktop-app haalt de agenda op; via de cloud staan de afspraken daarna op elk apparaat.
export default function AgendaSheet({ open, onClose }) {
  const { today, data, actions } = useStore()
  const hq = window.hq
  const [links, setLinks] = useState('')
  const [gekoppeld, setGekoppeld] = useState(0)
  const [msg, setMsg] = useState('')
  const [bezig, setBezig] = useState(false)
  const aantal = data.afspraken.filter((a) => a.bron === 'agenda').length

  // Ophalen: twee weken terug tot een half jaar vooruit.
  const ververs = useCallback(async (stil) => {
    if (!hq?.agendaHaal) return
    const ingesteld = await hq.agendaGet()
    setGekoppeld(ingesteld.length)
    if (!ingesteld.length) return
    if (!stil) { setBezig(true); setMsg('') }
    try {
      const r = await hq.agendaHaal()
      const goed = r.filter((x) => x.ok)
      // Lukt er één niet (geen internet), dan niets weggooien.
      if (goed.length !== r.length) { if (!stil) setMsg('Agenda ophalen is mislukt. Klopt de link en is er internet?'); return }
      const t = new Date(), nu = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
      const items = new Map()
      for (const x of goed) for (const it of agendaItems(x.tekst, addDays(nu, -14), addDays(nu, 183))) items.set(it.id, it)
      actions.zetAgenda([...items.values()])
      if (!stil) setMsg(`${items.size} afspraken opgehaald.`)
    } finally { if (!stil) setBezig(false) }
  }, []) // eslint-disable-line

  // Bij het starten en daarna elk kwartier.
  useEffect(() => {
    if (!hq?.agendaHaal) return
    const eerst = setTimeout(() => ververs(true), 5000)
    const iv = setInterval(() => ververs(true), 15 * 60000)
    return () => { clearTimeout(eerst); clearInterval(iv) }
  }, [ververs]) // eslint-disable-line
  useEffect(() => { if (open && hq?.agendaGet) { setMsg(''); hq.agendaGet().then((l) => { setLinks(l.join('\n')); setGekoppeld(l.length) }) } }, [open]) // eslint-disable-line

  const koppel = async (e) => {
    e.preventDefault()
    const gevraagd = links.split(/\s+/).filter(Boolean)
    const bewaard = await hq.agendaSet(gevraagd)
    setLinks(bewaard.join('\n')); setGekoppeld(bewaard.length)
    if (bewaard.length < gevraagd.length) { setMsg('Een link moet beginnen met webcal:// of https://'); return }
    if (!bewaard.length) { actions.zetAgenda([]); setMsg('Agenda ontkoppeld.'); return }
    ververs(false)
  }

  return (
    <Modal open={open} onClose={onClose} title="Agenda">
      <div className="space-y-3 p-4">
        {!hq?.agendaHaal ? (
          <p className="text-xs leading-relaxed text-mute">
            Koppelen doe je in de desktop-app (Data &gt; Agenda koppelen). Die haalt je agenda op; via de cloud staan de afspraken daarna ook hier.
            {aantal > 0 && <span className="text-white"> Nu {aantal} afspraken uit je agenda.</span>}
          </p>
        ) : (
          <form onSubmit={koppel} className="space-y-3">
            <p className="text-xs leading-relaxed text-mute">
              Plak de deellink van je agenda (begint met <span className="text-white">webcal://</span>). Meerdere agenda's: één link per regel. Levi HQ leest alleen; wijzigen doe je in je agenda-app. De link blijft op deze computer.
            </p>
            <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={3} spellCheck={false} placeholder="webcal://p00-caldav.icloud.com/published/2/…" aria-label="Deellink van je agenda" className={veld} />
            <button type="submit" disabled={bezig} className={rood}>{gekoppeld && !links.trim() ? 'Ontkoppelen' : 'Koppelen'}</button>
            {gekoppeld > 0 && <button type="button" onClick={() => ververs(false)} disabled={bezig} className={grijs}><RefreshCw size={14} className={bezig ? 'animate-spin' : ''} /> Nu ophalen <span className="text-dim">· {aantal} afspraken</span></button>}
          </form>
        )}
        <p role="status" className="min-h-4 text-xs text-flare">{msg}</p>
      </div>
    </Modal>
  )
}
