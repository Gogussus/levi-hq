import { useEffect, useMemo, useRef, useState } from 'react'
import { AppWindow, ArrowRight, Bot, Calculator, Cog, File, Folder, Globe, NotebookPen, Plus } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Modal } from './ui.jsx'

// Opdrachtbalk (Ctrl+K, of overal Ctrl+Shift+Spatie): één regel voor alles.
// Programma's en mappen starten, bestanden en notities zoeken, naar een pagina springen,
// of de tekst doorsturen naar Claude, ChatGPT, Obsidian of je takenlijst.
export const aiUrl = (doel, tekst) =>
  doel === 'claude' ? `https://claude.ai/new?q=${encodeURIComponent(tekst)}` : `https://chatgpt.com/?q=${encodeURIComponent(tekst)}`

import { BRIEFINGS, briefing } from '../lib/briefing.js'

const VOORVOEGSEL = { t: 'taak', c: 'claude', g: 'chatgpt', b: 'beide', o: 'obsidian', w: 'web' }
const past = (label, q) => { const l = label.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => l.includes(t)) }
// Rekenen zonder eval: alleen cijfers en + - * / ( ) % ^
const reken = (q) => {
  const s = q.replace(/,/g, '.').replace(/\s+/g, '').replace(/x/gi, '*').replace(/\^/g, '**')
  if (!/^[\d.+\-*/()%]+$/.test(s) || !/[+\-*/%]/.test(s.slice(1)) || /\*\*\*|\/\//.test(s)) return null
  try {
    const v = Function(`"use strict";return (${s})`)()
    return typeof v === 'number' && isFinite(v) ? String(Math.round(v * 1e8) / 1e8).replace('.', ',') : null
  } catch { return null }
}

export default function Command({ open, onClose, stuurAi, paginas, nieuw }) {
  const { data, today, actions } = useStore()
  const hq = window.hq
  const [tekst, setTekst] = useState('')
  const [sel, setSel] = useState(0)
  const [msg, setMsg] = useState('')
  const [pc, setPc] = useState({ q: '', apps: [], files: [], notes: [], totaal: 0, klaar: true })
  const [vast, setVast] = useState({ mappen: [], systeem: [] })
  const lijst = useRef(null)
  const beurt = useRef(0)

  useEffect(() => {
    // Leegmaken bij sluiten, zodat er bij openen nooit oude tekst in het veld staat.
    if (!open) { setTekst(''); setMsg(''); setSel(0); return }
    if (hq) Promise.all([hq.mappen(), hq.systeem()]).then(([mappen, systeem]) => setVast({ mappen, systeem })).catch(() => {})
  }, [open]) // eslint-disable-line

  const m = tekst.match(/^([tcgbow]) (.+)$/i)
  const dwing = m ? VOORVOEGSEL[m[1].toLowerCase()] : null
  const q = (m ? m[2] : tekst).trim()

  // Programma's, bestanden en notities zoeken op de computer (alleen desktop-app).
  useEffect(() => {
    if (!open || !hq || dwing || q.length < 2) { setPc((p) => (p.q ? { ...p, q: '', apps: [], files: [], notes: [] } : p)); return }
    const n = ++beurt.current
    const t = setTimeout(async () => {
      try {
        const [apps, f, notes] = await Promise.all([hq.apps(q), hq.zoek(q), hq.vaultZoek(q)])
        if (n === beurt.current) setPc({ q, apps, files: f.items, notes, totaal: f.totaal, klaar: f.klaar })
      } catch {}
    }, 110)
    return () => clearTimeout(t)
  }, [q, open, dwing]) // eslint-disable-line

  const items = useMemo(() => {
    const uit = []
    const zet = (groep, label, sub, Icon, run, extra) => uit.push({ groep, label, sub, Icon, run, ...extra })
    const open_ = (doel) => async () => ((await hq.open(doel)) ? true : 'Openen is mislukt.')
    // AI-opdracht: in de app naar Claude (op de AI-pagina kies je zelf); op de website in een nieuw tabblad.
    const vraagAi = (b) => () => { const t = briefing(b.id, data, today); hq ? stuurAi('claude', t, true) : window.open(aiUrl('claude', t), '_blank', 'noopener'); return true }
    const acties = () => {
      const a = {
        taak: () => zet('Actie', `Taak toevoegen: ${q}`, 'vandaag', Plus, () => { actions.add('taken', { titel: q, categorie: 'privé', datum: today, klaar: false, project: null }); return true }),
        claude: () => zet('Actie', `Vraag Claude: ${q}`, '', Bot, () => { hq ? stuurAi('claude', q) : (actions.logPrompt('claude', q), window.open(aiUrl('claude', q), '_blank', 'noopener')); return true }),
        chatgpt: () => zet('Actie', `Vraag ChatGPT: ${q}`, '', Bot, () => { hq ? stuurAi('chatgpt', q) : (actions.logPrompt('chatgpt', q), window.open(aiUrl('chatgpt', q), '_blank', 'noopener')); return true }),
        beide: () => hq && zet('Actie', `Vraag Claude en ChatGPT: ${q}`, 'tegelijk', Bot, () => { stuurAi('beide', q); return true }),
        obsidian: () => zet('Actie', `Naar Obsidian Inbox: ${q}`, '', NotebookPen, async () => {
          if (!hq) { window.location.href = `obsidian://new?file=Inbox&append=true&content=${encodeURIComponent('- ' + q)}`; return true }
          if (!(await hq.vaultGet())) return 'Kies eerst je Obsidian-kluis op de pagina Obsidian.'
          return (await hq.vaultCapture({ tekst: q, taak: false })) ? true : 'Opslaan in Obsidian is mislukt.'
        }),
        web: () => zet('Actie', `Zoek op internet: ${q}`, '', Globe, () => { const u = `https://www.google.com/search?q=${encodeURIComponent(q)}`; hq ? hq.web(u) : window.open(u, '_blank', 'noopener'); return true }),
      }
      const volgorde = ['claude', 'chatgpt', 'beide', 'taak', 'obsidian', 'web']
      if (dwing) { a[dwing]?.(); return }
      volgorde.forEach((k) => a[k]())
    }

    if (!q) {
      zet('Actie', 'Nieuw toevoegen', 'taak, afspraak of betaling', Plus, () => { nieuw(); return true })
      paginas.forEach((p) => zet('Ga naar', p.label, '', ArrowRight, () => { window.location.hash = '#/' + p.id; return true }))
      vast.mappen.forEach((f) => zet('Map', f.naam, '', Folder, open_(f.doel)))
      vast.systeem.forEach((s) => zet('Systeem', s.naam, '', Cog, async () => ((await hq.doe(s.id)) ? true : 'Dat lukte niet.')))
      BRIEFINGS.forEach((b) => zet('AI', b.naam, b.sub, Bot, vraagAi(b)))
      if (hq) zet('Obsidian', 'Obsidian openen', '', NotebookPen, async () => ((await hq.vaultApp()) ? true : 'Kies eerst je Obsidian-kluis op de pagina Obsidian.'))
      return uit
    }
    if (dwing) { acties(); return uit }

    const som = reken(q)
    if (som != null) zet('Rekenen', `= ${som}`, 'Enter kopieert', Calculator, async () => { try { await navigator.clipboard.writeText(som) } catch {} return 'Gekopieerd: ' + som })
    if (/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(q)) {
      const u = /^https?:/i.test(q) ? q : 'https://' + q
      zet('Web', `Open ${q}`, 'in je browser', Globe, () => { hq ? hq.web(u) : window.open(u, '_blank', 'noopener'); return true })
    }
    BRIEFINGS.filter((b) => past(b.naam + ' ai', q)).forEach((b) => zet('AI', b.naam, b.sub, Bot, vraagAi(b)))
    paginas.filter((p) => past(p.label, q)).forEach((p) => zet('Ga naar', p.label, '', ArrowRight, () => { window.location.hash = '#/' + p.id; return true }))
    if (pc.q === q) pc.apps.forEach((a) => zet('Programma', a.naam, '', AppWindow, open_(a.doel)))
    vast.mappen.filter((f) => past(f.naam, q)).forEach((f) => zet('Map', f.naam, '', Folder, open_(f.doel)))
    vast.systeem.filter((s) => past(s.naam, q)).forEach((s) => zet('Systeem', s.naam, '', Cog, async () => ((await hq.doe(s.id)) ? true : 'Dat lukte niet.')))
    if (pc.q === q) {
      pc.files.forEach((f) => zet(f.map ? 'Map' : 'Bestand', f.naam, f.waar, f.map ? Folder : File, open_(f.doel), { toon: () => hq.toon(f.doel) }))
      pc.notes.forEach((n) => zet('Notitie', n.naam, n.map || 'hoofdmap', NotebookPen, async () => ((await hq.vaultOpen(n.pad)) ? true : 'Openen is mislukt.')))
    }
    acties()
    return uit
  }, [q, dwing, pc, vast, paginas, today, data]) // eslint-disable-line

  useEffect(() => { setSel(0) }, [q, dwing])
  useEffect(() => { lijst.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [sel])

  const voer = async (it, toon) => {
    if (!it) return
    const r = toon && it.toon ? await it.toon() : await it.run()
    if (r === true) onClose()
    else if (typeof r === 'string') setMsg(r)
  }
  const toets = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); voer(items[sel], e.shiftKey) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Opdracht" breed>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <span className="glow-text text-lg">&gt;</span>
        <input autoFocus value={tekst} onChange={(e) => { setTekst(e.target.value); setMsg('') }} onKeyDown={toets}
          placeholder={hq ? 'Programma, bestand, pagina of vraag…' : 'Pagina, taak of vraag…'} aria-label="Opdracht"
          role="combobox" aria-expanded="true" aria-controls="opdracht-lijst" aria-activedescendant={items[sel] ? `opdracht-${sel}` : undefined}
          autoComplete="off" spellCheck={false} enterKeyHint="go"
          className="kaal h-14 w-full bg-transparent text-base text-white outline-none placeholder:text-dim" />
      </div>
      <ul ref={lijst} id="opdracht-lijst" role="listbox" aria-label="Resultaten" className="max-h-[min(52vh,420px)] overflow-y-auto py-1">
        {items.map((it, i) => (
          <li key={it.groep + it.label + i} id={`opdracht-${i}`} role="option" aria-selected={i === sel}
            onMouseMove={() => i !== sel && setSel(i)} onClick={() => voer(it)}
            className={`relative flex h-11 cursor-pointer items-center gap-3 px-4 text-sm ${i === sel ? 'bg-white/[0.07] text-white' : 'text-white/75'}`}>
            {i === sel && <span className="absolute inset-y-1.5 left-0 w-px bg-flare shadow-[0_0_10px_1px_rgba(255,45,45,.9)]" />}
            <it.Icon size={16} strokeWidth={1.75} className={`shrink-0 ${i === sel ? 'text-flare' : 'text-mute'}`} />
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.sub && <span className="hidden max-w-[40%] shrink-0 truncate text-[11px] text-dim sm:block">{it.sub}</span>}
            <span className="label w-[5.5rem] shrink-0 text-right !text-[10px]">{it.groep}</span>
          </li>
        ))}
        {items.length === 0 && <li className="px-4 py-5 text-sm text-dim">Niets gevonden.</li>}
      </ul>
      <footer className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11px] text-dim">
        {msg ? <span role="status" className="text-flare">{msg}</span> : (
          <>
            <span>↑↓ kiezen</span><span>Enter uitvoeren</span>
            {hq && <span>Shift+Enter toon in map</span>}
            <span className="hidden sm:inline">Begin met <b className="text-mute">t</b> taak · <b className="text-mute">c</b> Claude · <b className="text-mute">g</b> ChatGPT · <b className="text-mute">o</b> Obsidian · <b className="text-mute">w</b> web</span>
            {hq && pc.q && !pc.klaar && <span className="ml-auto text-mute">bestanden indexeren…</span>}
            {hq && pc.q && pc.klaar && <span className="ml-auto">{pc.totaal.toLocaleString('nl-NL')} bestanden doorzocht</span>}
          </>
        )}
      </footer>
    </Modal>
  )
}
