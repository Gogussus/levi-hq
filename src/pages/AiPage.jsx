import { useEffect, useRef, useState } from 'react'
import { ArrowUp, RotateCw } from 'lucide-react'
import { aiUrl } from '../components/Command.jsx'

// Claude en ChatGPT ingebouwd, met je eigen login en abonnement. Alleen in de desktop-app.
const TABS = [['claude', 'Claude', 'https://claude.ai/new'], ['chatgpt', 'ChatGPT', 'https://chatgpt.com/']]

export default function AiPage({ zichtbaar, prompt }) {
  const [tab, setTab] = useState('claude')
  const [tekst, setTekst] = useState('')
  const refs = { claude: useRef(null), chatgpt: useRef(null) }

  const stuur = (doel, t) => {
    if (!t.trim()) return
    for (const d of doel === 'beide' ? ['claude', 'chatgpt'] : [doel]) refs[d].current?.loadURL(aiUrl(d, t.trim()))
    if (doel !== 'beide') setTab(doel)
  }
  useEffect(() => {
    if (!prompt) return
    setTab(prompt.doel)
    // Bij de eerste keer is het venster nog niet klaar: even wachten.
    const wv = refs[prompt.doel].current
    const go = () => wv?.loadURL(aiUrl(prompt.doel, prompt.tekst))
    try { go() } catch { wv?.addEventListener('dom-ready', go, { once: true }) }
  }, [prompt]) // eslint-disable-line

  return (
    <div className={zichtbaar ? 'flex h-[calc(100dvh-5.5rem)] flex-col gap-3' : 'hidden'}>
      <form onSubmit={(e) => { e.preventDefault(); stuur(tab, tekst); setTekst('') }} className="panel flex items-center gap-2 p-2">
        <span className="glow-text pl-2">&gt;</span>
        <input value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder="Prompt…" aria-label="Prompt"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-dim" />
        <button type="button" onClick={() => { stuur('beide', tekst); setTekst('') }} disabled={!tekst.trim()}
          className="h-10 rounded-[4px] border border-line px-3 text-xs text-mute hover:text-white disabled:opacity-30">naar beide</button>
        <button type="submit" disabled={!tekst.trim()} aria-label="Versturen" className="grid h-10 w-10 place-items-center rounded-[4px] bg-blood text-white disabled:opacity-30"><ArrowUp size={18} /></button>
      </form>
      <div className="flex items-center gap-2" role="tablist">
        {TABS.map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`h-9 rounded-[4px] border px-4 text-xs uppercase tracking-widest ${tab === id ? 'glow-box glow-text font-bold' : 'border-line text-mute hover:text-white'}`}>{l}</button>
        ))}
        <button onClick={() => refs[tab].current?.reload()} aria-label="Vernieuwen" className="ml-auto grid h-9 w-9 place-items-center text-mute hover:text-white"><RotateCw size={15} /></button>
      </div>
      <div className="panel relative min-h-0 flex-1 overflow-hidden">
        {TABS.map(([id, , url]) => (
          <webview key={id} ref={refs[id]} src={url} partition="persist:ai" allowpopups="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', visibility: tab === id ? 'visible' : 'hidden', background: '#050505' }} />
        ))}
      </div>
    </div>
  )
}
