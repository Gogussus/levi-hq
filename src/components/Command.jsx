import { useEffect, useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { Chip, Modal } from './ui.jsx'

// Opdrachtbalk (Ctrl+K): één regel typen en kiezen waar die heen gaat.
const DOELEN = [['claude', 'Claude'], ['chatgpt', 'ChatGPT'], ['obsidian', 'Obsidian'], ['taak', 'Taak']]
export const aiUrl = (doel, tekst) =>
  doel === 'claude' ? `https://claude.ai/new?q=${encodeURIComponent(tekst)}` : `https://chatgpt.com/?q=${encodeURIComponent(tekst)}`

export default function Command({ open, onClose, stuurAi }) {
  const { today, actions } = useStore()
  const hq = window.hq
  const [tekst, setTekst] = useState('')
  const [doel, setDoel] = useState('claude')
  const [msg, setMsg] = useState('')
  useEffect(() => { if (open) { setTekst(''); setMsg('') } }, [open])

  const voerUit = async (e) => {
    e.preventDefault()
    const t = tekst.trim()
    if (!t) return
    if (doel === 'taak') actions.add('taken', { titel: t, categorie: 'privé', datum: today, klaar: false, project: null })
    else if (doel === 'obsidian') {
      if (hq) {
        if (!(await hq.vaultGet())) { setMsg('Kies eerst je Obsidian-kluis op de pagina Obsidian.'); return }
        if (!(await hq.vaultCapture({ tekst: t, taak: false }))) { setMsg('Opslaan in Obsidian is mislukt.'); return }
      } else window.location.href = `obsidian://new?file=Inbox&append=true&content=${encodeURIComponent('- ' + t)}`
    } else if (hq) stuurAi(doel, t)
    else window.open(aiUrl(doel, t), '_blank', 'noopener')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Opdracht">
      <form onSubmit={voerUit} className="space-y-4 p-4">
        <input autoFocus value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder="Typ een prompt, notitie of taak…" aria-label="Opdracht"
          autoComplete="off" enterKeyHint="send"
          className="h-12 w-full rounded-[4px] border border-line bg-black px-3 text-base text-white outline-none focus:border-white" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stuur naar">
          {DOELEN.map(([id, l]) => <Chip key={id} active={doel === id} onClick={() => setDoel(id)}>{l}</Chip>)}
        </div>
        <p role="status" className="min-h-4 text-xs text-flare">{msg}</p>
        <button type="submit" disabled={!tekst.trim()}
          className="h-12 w-full rounded-[4px] bg-blood text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none">
          Uitvoeren
        </button>
      </form>
    </Modal>
  )
}
