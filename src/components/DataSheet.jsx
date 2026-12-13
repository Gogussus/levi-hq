import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Cloud, Download, Maximize, Power, RefreshCw, RotateCcw, Upload } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Modal } from './ui.jsx'
import { cloudLabel } from './CloudSheet.jsx'

export default function DataSheet({ open, onClose, openCloud, openAgenda }) {
  const { data, today, actions, cloud } = useStore()
  const file = useRef(null)
  const [msg, setMsg] = useState('')
  const hq = window.hq
  const [auto, setAuto] = useState({ kan: false, aan: false })
  const [info, setInfo] = useState(null)
  useEffect(() => { if (open) setMsg(''); if (open && hq) { hq.autostartGet().then(setAuto); hq.info().then(setInfo) } }, [open]) // eslint-disable-line
  const aantal = data.taken.length + data.betalingen.length + data.afspraken.length

  const exporteer = async () => {
    const json = JSON.stringify(data, null, 2)
    const naam = `levi-${today}.json`
    try {
      // Op iPhone (beginscherm) werkt delen betrouwbaarder dan downloaden.
      const f = new File([json], naam, { type: 'application/json' })
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Levi HQ data' })
        setMsg('Gedeeld.')
        return
      }
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = naam
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    setMsg(`Opgeslagen als ${naam}.`)
  }
  const importeer = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const ok = actions.importeer(JSON.parse(await f.text()))
      setMsg(ok ? 'Geïmporteerd.' : 'Dit bestand heeft niet de juiste opbouw.')
    } catch {
      setMsg('Kan dit bestand niet lezen. Is het JSON?')
    }
  }
  const knop = 'flex h-12 w-full items-center gap-3 rounded-[4px] border border-line px-4 text-left text-sm text-white/90 hover:border-white/60'

  return (
    <Modal open={open} onClose={onClose} title="Data">
      <div className="space-y-2 p-4">
        <p className="pb-2 text-xs leading-relaxed text-mute">
          {aantal} regels, {data.projecten.length} projecten. {cloud.email ? 'Bewaard op dit apparaat en in je cloud.' : 'Bewaard op dit apparaat. Koppel de cloud om al je apparaten gelijk te houden.'}
        </p>
        <button className={knop} onClick={openCloud}><Cloud size={16} /> Cloud <span className={`ml-auto text-xs ${cloud.email && cloud.status !== 'fout' ? 'text-white' : 'text-dim'}`}>{cloudLabel(cloud)}</span></button>
        <button className={knop} onClick={openAgenda}><CalendarDays size={16} /> Agenda koppelen</button>
        <button className={knop} onClick={exporteer}><Download size={16} /> Exporteren als JSON</button>
        <button className={knop} onClick={() => file.current.click()}><Upload size={16} /> Importeren uit JSON</button>
        <input ref={file} type="file" accept="application/json,.json" onChange={importeer} className="hidden" />
        <button className={knop + ' !text-flare'} onClick={() => { if (confirm(cloud.email ? 'Alles terugzetten naar de startdata? Je wijzigingen gaan verloren, ook in de cloud en op je andere apparaten.' : 'Alles terugzetten naar de startdata? Je wijzigingen gaan verloren.')) { actions.reset(); setMsg('Teruggezet naar startdata.') } }}>
          <RotateCcw size={16} /> Terug naar startdata
        </button>
        {hq && (
          <>
            <button className={knop} disabled={!auto.kan} onClick={async () => setAuto(await hq.autostartSet(!auto.aan))} role="switch" aria-checked={auto.aan}>
              <Power size={16} /> Starten met de computer <span className={`ml-auto text-xs ${auto.aan ? 'glow-text' : 'text-dim'}`}>{!auto.kan ? 'ALLEEN GEÏNSTALLEERD' : auto.aan ? 'AAN' : 'UIT'}</span>
            </button>
            <button className={knop} onClick={() => hq.fullscreen()}><Maximize size={16} /> Volledig scherm <span className="ml-auto text-xs text-dim">F11</span></button>
            <button className={knop} onClick={async () => { setMsg('Zoeken naar update…'); const u = await hq.updateZoek(); setMsg(u.fout ? 'Update mislukt: ' + u.fout : u.klaar ? 'Update klaar. Herstart om hem te gebruiken.' : 'Je hebt de nieuwste versie.') }}>
              <RefreshCw size={16} /> Zoek update
            </button>
            <p className="px-1 text-[11px] leading-relaxed text-dim">
              {info && !info.sneltoets
                ? <span className="text-flare">Ctrl+Shift+Spatie is al in gebruik door een ander programma en werkt daardoor niet.</span>
                : 'Ctrl+Shift+Spatie opent overal de opdrachtbalk.'}
              {info?.vak && ' Sluiten verbergt Levi HQ in het systeemvak; echt stoppen kan met Ctrl+Q.'}
              {info && ` Versie ${info.versie}.`}
            </p>
          </>
        )}
        <p role="status" className="min-h-5 pt-1 text-xs text-white">{msg}</p>
        <p className="border-t border-line pt-3 text-[11px] leading-relaxed text-dim">Zet hier geen wachtwoorden, rekeningnummers of BSN in.</p>
      </div>
    </Modal>
  )
}
