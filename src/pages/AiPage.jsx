import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ExternalLink, RotateCw } from 'lucide-react'
import { aiUrl } from '../components/Command.jsx'
import { useStore } from '../lib/store.jsx'
import { BRIEFINGS, briefing } from '../lib/briefing.js'
import { LEES_DOM } from '../lib/chats.js'

// Claude en ChatGPT ingebouwd, met je eigen login en abonnement. Alleen in de desktop-app.
const TABS = [['claude', 'Claude', 'https://claude.ai/new'], ['chatgpt', 'ChatGPT', 'https://chatgpt.com/']]

export default function AiPage({ zichtbaar, prompt }) {
  const [tab, setTab] = useState('claude')
  const [tekst, setTekst] = useState('')
  const { data, today, actions } = useStore()
  const refs = { claude: useRef(null), chatgpt: useRef(null) }

  const stuur = (doel, t) => {
    if (!t.trim()) return
    for (const d of doel === 'beide' ? ['claude', 'chatgpt'] : [doel]) refs[d].current?.loadURL(aiUrl(d, t.trim())).catch(() => {})
    if (doel !== 'beide') setTab(doel)
  }
  useEffect(() => {
    if (!prompt) return
    const doelen = prompt.doel === 'beide' ? ['claude', 'chatgpt'] : [prompt.doel]
    setTab(doelen[0])
    for (const d of doelen) {
      // Bij de eerste keer is het venster nog niet klaar: even wachten.
      const wv = refs[d].current
      // Een bestaand gesprek openen (alleen op de site zelf), of een nieuwe vraag stellen.
      const doel = prompt.url && new RegExp('^https://(claude\\.ai|chatgpt\\.com)/').test(prompt.url) ? prompt.url : aiUrl(d, prompt.tekst)
      const go = () => wv?.loadURL(doel).catch(() => {})
      try { go() } catch { wv?.addEventListener('dom-ready', go, { once: true }) }
    }
  }, [prompt]) // eslint-disable-line

  // Live meelezen: bij elke paginawissel, en elke 15 seconden zolang de app in beeld is, kijken wat er
  // in het venster staat (lijst met gesprekken en je eigen vragen). Alleen lezen wat al geladen is.
  useEffect(() => {
    const stop = []
    for (const [id] of TABS) {
      const wv = refs[id].current
      if (!wv) continue
      let t = 0, klaar = false
      const lees = () => { if (!klaar || document.hidden) return; wv.executeJavaScript(LEES_DOM).then((snap) => actions.chatsLive(id, snap)).catch(() => {}) }
      const straks = () => { clearTimeout(t); t = setTimeout(lees, 1500) }
      const gereed = () => { klaar = true; straks() }
      const evs = [['dom-ready', gereed], ['did-navigate', straks], ['did-navigate-in-page', straks], ['page-title-updated', straks], ['did-stop-loading', straks]]
      evs.forEach(([e, f]) => wv.addEventListener(e, f))
      const iv = setInterval(lees, 15000)
      stop.push(() => { clearTimeout(t); clearInterval(iv); evs.forEach(([e, f]) => wv.removeEventListener(e, f)) })
    }
    return () => stop.forEach((f) => f())
  }, []) // eslint-disable-line

  // Niet in beeld: buiten het scherm parkeren (niet verbergen), zodat de vensters op de achtergrond blijven meelezen.
  return (
    <div inert={!zichtbaar} aria-hidden={!zichtbaar} className={zichtbaar ? 'flex h-[calc(100dvh-7.75rem)] flex-col gap-3' : 'pointer-events-none fixed left-[-200vw] top-0 flex h-[720px] w-[1100px] flex-col gap-3 opacity-0'}>
      <form onSubmit={(e) => { e.preventDefault(); actions.logPrompt(tab, tekst); stuur(tab, tekst); setTekst('') }} className="panel flex items-center gap-2 p-2">
        <span className="glow-text pl-2">&gt;</span>
        <input value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder="Prompt…" aria-label="Prompt"
          className="kaal h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-dim" />
        <button type="button" onClick={() => { actions.logPrompt('beide', tekst); stuur('beide', tekst); setTekst('') }} disabled={!tekst.trim()}
          className="h-10 rounded-[4px] border border-line px-3 text-xs text-mute hover:text-white disabled:opacity-30">naar beide</button>
        <button type="submit" disabled={!tekst.trim()} aria-label="Versturen" className="grid h-10 w-10 place-items-center rounded-[4px] bg-blood text-white disabled:opacity-30"><ArrowUp size={18} /></button>
      </form>
      {/* AI-opdrachten: sturen een overzicht uit je HQ mee naar het gekozen tabblad. */}
      <div className="-my-1 flex gap-2 overflow-x-auto py-1" role="group" aria-label="AI-opdrachten">
        {BRIEFINGS.map((b) => (
          <button key={b.id} type="button" onClick={() => stuur(tab, briefing(b.id, data, today))} title={`${b.sub} (naar ${tab === 'claude' ? 'Claude' : 'ChatGPT'})`}
            className="h-9 shrink-0 rounded-[4px] border border-line px-3 text-xs text-white/85 hover:border-flare hover:text-white">{b.naam}</button>
        ))}
      </div>
      <div className="flex items-center gap-2" role="tablist">
        {TABS.map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`h-9 rounded-[4px] border px-4 text-xs uppercase tracking-widest ${tab === id ? 'glow-box glow-text font-bold' : 'border-line text-mute hover:text-white'}`}>{l}</button>
        ))}
        <span className="ml-auto hidden text-[11px] text-dim lg:inline">Lukt inloggen hier niet? Log in met e-mail en code, of open in je browser.</span>
        <button onClick={() => window.hq?.web(refs[tab].current?.getURL?.() || TABS.find((t) => t[0] === tab)[2])} title="Open in je browser" aria-label="Open in je browser" className="ml-auto grid h-9 w-9 place-items-center text-mute hover:text-white lg:ml-0"><ExternalLink size={15} /></button>
        <button onClick={() => refs[tab].current?.reload()} title="Vernieuwen" aria-label="Vernieuwen" className="grid h-9 w-9 place-items-center text-mute hover:text-white"><RotateCw size={15} /></button>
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
