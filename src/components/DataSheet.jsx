import { useEffect, useRef, useState } from 'react'
import { Download, Eraser, Maximize, Power, RefreshCw, RotateCcw, Upload } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Modal } from './ui.jsx'

export default function DataSheet({ open, onClose }) {
  const { data, today, actions } = useStore()
  const file = useRef(null)
  const [msg, setMsg] = useState('')
  const hq = window.hq
  const [auto, setAuto] = useState(false)
  useEffect(() => { if (open && hq) hq.autostartGet().then(setAuto) }, [open]) // eslint-disable-line
  const aantal = data.taken.length + data.betalingen.length + data.afspraken.length
  const vb = [...data.taken, ...data.betalingen, ...data.afspraken, ...data.projecten].filter((x) => x.voorbeeld).length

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
          {aantal} regels, {data.projecten.length} projecten. Bewaard op dit apparaat. Exporteer af en toe als back-up, of om over te zetten naar een ander apparaat.
        </p>
        <button className={knop} onClick={exporteer}><Download size={16} /> Exporteren als JSON</button>
        <button className={knop} onClick={() => file.current.click()}><Upload size={16} /> Importeren uit JSON</button>
        <input ref={file} type="file" accept="application/json,.json" onChange={importeer} className="hidden" />
        {vb > 0 && (
          <button className={knop} onClick={() => { if (confirm('Alle voorbeelden wissen? Je eigen regels en de projectnamen blijven staan.')) { actions.wisVoorbeelden(); setMsg('Voorbeelden gewist.') } }}>
            <Eraser size={16} /> Voorbeelden wissen <span className="ml-auto text-xs text-dim">{vb}</span>
          </button>
        )}
        <button className={knop + ' !text-flare'} onClick={() => { if (confirm('Alles terugzetten naar de startdata? Je wijzigingen gaan verloren.')) { actions.reset(); setMsg('Teruggezet naar startdata.') } }}>
          <RotateCcw size={16} /> Terug naar startdata
        </button>
        {hq && (
          <>
            <button className={knop} onClick={async () => setAuto(await hq.autostartSet(!auto))} role="switch" aria-checked={auto}>
              <Power size={16} /> Starten met de computer <span className={`ml-auto text-xs ${auto ? 'glow-text' : 'text-dim'}`}>{auto ? 'AAN' : 'UIT'}</span>
            </button>
            <button className={knop} onClick={() => hq.fullscreen()}><Maximize size={16} /> Volledig scherm <span className="ml-auto text-xs text-dim">F11</span></button>
            <button className={knop} onClick={async () => { setMsg('Zoeken naar update…'); const u = await hq.updateZoek(); setMsg(u.fout ? 'Update mislukt: ' + u.fout : u.klaar ? 'Update klaar. Herstart om hem te gebruiken.' : 'Je hebt de nieuwste versie.') }}>
              <RefreshCw size={16} /> Zoek update
            </button>
            <p className="px-1 text-[11px] text-dim">Ctrl+Shift+Spatie haalt Levi HQ overal naar voren.</p>
          </>
        )}
        <p role="status" className="min-h-5 pt-1 text-xs text-white">{msg}</p>
        <p className="border-t border-line pt-3 text-[11px] leading-relaxed text-dim">Zet hier geen wachtwoorden, rekeningnummers of BSN in.</p>
      </div>
    </Modal>
  )
}
