import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, ExternalLink, RotateCcw, Trash2, Upload } from 'lucide-react'
import { PageHead } from './ListPage.jsx'
import { Panel } from '../components/ui.jsx'
import { useStore } from '../lib/store.jsx'
import { alsNotitie, groepeer, kort, leesExport, MAX_CHATS } from '../lib/chats.js'
import { fmt } from '../lib/dates.js'

const hq = typeof window !== 'undefined' ? window.hq : null
const BRON = { claude: 'Claude', chatgpt: 'ChatGPT', beide: 'Claude + ChatGPT', idee: 'Idee' }
const knop = 'inline-flex h-9 items-center justify-center gap-2 rounded-[4px] border border-line px-3 text-[11px] uppercase tracking-widest text-white/85 hover:border-white/60 disabled:opacity-30'
const rood = 'inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-blood px-4 text-xs font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none'
const veld = 'w-full rounded-[4px] border border-line bg-black px-3 text-sm text-white outline-none placeholder:text-dim focus:border-white'
const datum = (c) => { const d = (c.gewijzigd || c.gemaakt || c.gezien || '').slice(0, 10); return d ? fmt(d) + (d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + d.slice(0, 4) : '') : '' }

// Een zip van Claude of ChatGPT (of een los conversations.json) lezen. Alleen de gesprekken worden uitgepakt.
async function leesBestand(file) {
  if (/\.json$/i.test(file.name)) return [JSON.parse(await file.text())]
  const { unzip, strFromU8 } = await import('fflate')
  const buf = new Uint8Array(await file.arrayBuffer())
  const uit = await new Promise((ok, fout) => unzip(buf, { filter: (f) => /(^|\/)conversations[^/]*\.json$/i.test(f.name) }, (e, d) => (e ? fout(e) : ok(d))))
  return Object.values(uit).map((u) => JSON.parse(strFromU8(u)))
}

function Rij({ c, projecten, stuurAi, openChat: openIn }) {
  const { actions } = useStore()
  const [open, setOpen] = useState(false)
  const [gekopieerd, setGekopieerd] = useState(false)
  const zet = (patch) => actions.update('projecten', c.id, patch)
  const eigen = !c.url // via HQ verstuurd of een los idee
  const weg = () => {
    if (!confirm(`"${c.naam}" uit je overzicht halen?${eigen ? ' De tekst wordt verwijderd.' : ' Het gesprek zelf blijft bij ' + (BRON[c.bron] || 'de AI') + ' staan.'}`)) return
    // Geïmporteerd gesprek: een lege markering blijft achter, zodat het bij een volgende import niet terugkomt.
    eigen ? actions.remove({ lijst: 'projecten', id: c.id }) : zet({ weg: true, prompts: [], project: null })
  }
  const kopieer = async () => { try { await navigator.clipboard.writeText(c.prompts?.[0] || ''); setGekopieerd(true); setTimeout(() => setGekopieerd(false), 1500) } catch { /* geen klembord */ } }
  // In de app opent het gesprek in het ingebouwde venster (dan leest HQ ook mee); op de website in een tabblad.
  const openChat = () => (hq && openIn ? openIn(c.bron, c.url) : window.open(c.url, '_blank', 'noopener'))
  const project = projecten.find((p) => p.id === c.project)
  return (
    <li className="border-b border-line/60 last:border-b-0">
      <div className="flex min-h-12 items-center gap-1 pr-2">
        <button type="button" role="checkbox" aria-checked={c.status === 'klaar'} aria-label={`${c.naam} ${c.status === 'klaar' ? 'terugzetten' : 'afronden'}`}
          onClick={() => zet({ status: c.status === 'klaar' ? 'bezig' : 'klaar' })} className="grid h-11 w-11 shrink-0 place-items-center">
          <span className={`grid h-[18px] w-[18px] place-items-center rounded-[3px] border ${c.status === 'klaar' ? 'border-dim bg-dim text-ink' : 'border-white/50'}`}>{c.status === 'klaar' && <Check size={13} strokeWidth={3} />}</span>
        </button>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-w-0 flex-1 py-2 text-left">
          <span className={`line-clamp-1 text-sm ${c.status === 'klaar' ? 'text-mute line-through' : 'text-white'}`}>{c.naam}</span>
          <span className="mt-0.5 block truncate text-[10px] uppercase tracking-widest text-dim">
            <span className={c.bron === 'idee' ? 'text-flare' : ''}>{BRON[c.bron] || c.bron}</span>{eigen && c.bron !== 'idee' ? ' · via HQ' : ''}{project ? ` · ${project.naam}` : ''}{c.aantal > 1 ? ` · ${c.aantal} vragen` : ''}
          </span>
        </button>
        <span className="shrink-0 text-xs tabular-nums text-mute">{datum(c)}</span>
        <ChevronDown size={15} className={`shrink-0 text-dim transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && (
        <div className="space-y-3 border-t border-line/60 bg-white/[0.02] px-4 py-3">
          <ol className="space-y-2 text-[13px] leading-relaxed text-white/85">
            {(c.prompts || []).map((p, i) => <li key={i} className="whitespace-pre-wrap break-words border-l border-line pl-3">{p}</li>)}
            {c.aantal > (c.prompts?.length || 0) && <li className="pl-3 text-xs text-dim">… en nog {c.aantal - c.prompts.length} vragen in het gesprek zelf.</li>}
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            {c.url && <button type="button" onClick={openChat} className={knop}><ExternalLink size={13} /> Open gesprek</button>}
            {eigen && stuurAi && hq && <button type="button" onClick={() => stuurAi(c.bron === 'chatgpt' ? 'chatgpt' : 'claude', c.prompts?.[0] || '', true)} className={knop}>Opnieuw vragen</button>}
            <button type="button" onClick={kopieer} className={knop}><Copy size={13} /> {gekopieerd ? 'Gekopieerd' : 'Kopieer prompt'}</button>
            <select value={c.project || ''} onChange={(e) => zet({ project: e.target.value || null })} aria-label={`Project voor ${c.naam}`} className="h-9 max-w-[14rem] rounded-[4px] border border-line bg-black px-2 text-xs text-white">
              <option value="">Geen project</option>
              {projecten.map((p) => <option key={p.id} value={p.id}>{p.naam}</option>)}
            </select>
            <button type="button" onClick={weg} className={knop + ' ml-auto hover:!border-flare hover:!text-flare'}><Trash2 size={13} /> Weghalen</button>
          </div>
        </div>
      )}
    </li>
  )
}

export default function AiWerk({ stuurAi, openChat }) {
  const { data, actions } = useStore()
  const [idee, setIdee] = useState('')
  const [zoek, setZoek] = useState('')
  const [bron, setBron] = useState('alles')
  const [proj, setProj] = useState('')
  const [toonKlaar, setToonKlaar] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [bezig, setBezig] = useState(false)
  const [msg, setMsg] = useState('')
  const [kluis, setKluis] = useState(false)
  const [naarKluis, setNaarKluis] = useState(true)
  const file = useRef(null)
  useEffect(() => { hq?.vaultGet?.().then((v) => setKluis(!!v)).catch(() => {}) }, [])

  const zichtbaar = data.chats.filter((c) => !c.weg)
  const gefilterd = useMemo(() => {
    const termen = zoek.toLowerCase().split(/\s+/).filter(Boolean)
    return zichtbaar.filter((c) => (bron === 'alles' || (bron === 'hq' ? !c.url : c.bron === bron && c.url))
      && (!proj || c.project === proj)
      && termen.every((t) => (c.naam + ' ' + (c.prompts || []).join(' ')).toLowerCase().includes(t)))
  }, [data.chats, zoek, bron, proj]) // eslint-disable-line
  const g = useMemo(() => groepeer(gefilterd), [gefilterd])
  const open = zichtbaar.filter((c) => c.status !== 'klaar').length

  const importeer = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBezig(true); setImportOpen(true); setMsg('Bezig met lezen…')
    try {
      const gelezen = (await leesBestand(f)).map(leesExport).filter(Boolean)
      if (!gelezen.length) { setMsg('Hier staan geen gesprekken van Claude of ChatGPT in. Kies de zip uit de export-mail.'); return }
      const chats = gelezen.flatMap((x) => x.chats)
      const r = actions.chatsImport(chats.map(kort))
      let extra = ''
      if (hq && kluis && naarKluis) {
        let n = 0
        for (let i = 0; i < chats.length; i += 40) { const a = await hq.vaultArchief(chats.slice(i, i + 40).map(alsNotitie)); n += a?.aantal || 0 }
        extra = ` ${n} volledige gesprekken staan in je Obsidian-kluis (Levi HQ/AI-archief).`
      }
      setImportOpen(false)
      setMsg(`${chats.length} gesprekken gelezen (${gelezen.map((x) => BRON[x.bron]).join(' en ')}): ${r.erbij} nieuw, ${r.bijgewerkt} bijgewerkt.${r.overgeslagen > 0 ? ` De ${r.overgeslagen} oudste staan niet in het overzicht (maximum ${MAX_CHATS}).` : ''}${extra}`)
    } catch {
      setMsg('Dit bestand kon niet gelezen worden. Is het de zip uit de export-mail? Erg grote exports: pak de zip uit en kies conversations.json.')
    } finally { setBezig(false) }
  }
  const bewaarIdee = (e) => { e.preventDefault(); if (!idee.trim()) return; actions.logPrompt('idee', idee); setIdee('') }

  // Gewone functies (geen losse componenten), anders klapt een open rij dicht bij elke wijziging.
  const groep = (titel, lijst, i) => lijst.length > 0 && (
    <Panel key={titel} i={i} title={titel} right={lijst.length}><ul>{lijst.map((c) => <Rij key={c.id} c={c} projecten={data.projecten} stuurAi={stuurAi} openChat={openChat} />)}</ul></Panel>
  )
  const chip = (id, tekst) => (
    <button key={id} type="button" onClick={() => setBron(id)} aria-pressed={bron === id} className={`h-9 shrink-0 rounded-[4px] border px-3 text-xs ${bron === id ? 'glow-box glow-text font-bold' : 'border-line text-mute hover:text-white'}`}>{tekst}</button>
  )

  return (
    <div className="space-y-4">
      <PageHead titel="ai-werk">
        <div className="num text-3xl md:text-4xl">{open}</div>
        <div className="label mt-1">lopend</div>
      </PageHead>

      <Panel>
        <form onSubmit={bewaarIdee} className="flex items-start gap-2 p-3">
          <textarea value={idee} onChange={(e) => setIdee(e.target.value)} rows={2} placeholder="Idee of prompt die je niet kwijt wilt…" aria-label="Idee of prompt bewaren"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) bewaarIdee(e) }} className={veld + ' min-h-[2.75rem] flex-1 py-2'} />
          <button type="submit" disabled={!idee.trim()} className={rood + ' !h-11'}>Bewaar</button>
        </form>
      </Panel>

      <Panel>
        <p className="px-4 py-3 text-xs leading-relaxed text-mute">
          {hq
            ? <><span className="text-flare">● LIVE</span> Dit werkt vanzelf bij met de gesprekken in je Claude- en ChatGPT-venster hier in Levi HQ. Log één keer in op de pagina <a href="#/ai" className="text-white underline">AI</a>. Je vragen komen erbij zodra je een gesprek hier opent of voert.</>
            : <>Live bijwerken gebeurt in de desktop-app; via de cloud zie je het daarna ook hier.</>}
        </p>
      </Panel>

      <section className="panel">
        <h2>
          <button type="button" onClick={() => setImportOpen((v) => !v)} aria-expanded={importOpen} className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm">
            <Upload size={16} className="text-flare" /><span className="flex-1 font-bold text-white">Oude gesprekken in één keer binnenhalen (export)</span>
            <ChevronDown size={16} className={`text-mute transition-transform ${importOpen ? 'rotate-180' : ''}`} />
          </button>
        </h2>
        {importOpen && (
          <div className="space-y-3 border-t border-line px-4 py-4 text-sm leading-relaxed text-white/80 [&_b]:text-white">
            <p>Niet nodig voor dagelijks gebruik. Alleen handig als je in één keer je hele geschiedenis wilt, met alle vragen en (in Obsidian) de antwoorden.</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li><b>Claude</b>: claude.ai → je naam linksonder → Settings → Privacy → <b>Export data</b>.</li>
              <li><b>ChatGPT</b>: chatgpt.com → je naam → Settings → Data controls → <b>Export data</b>.</li>
              <li>Je krijgt van allebei een mail met een downloadlink (kan even duren). Download de zip.</li>
              <li>Kies hieronder de zip. Doe dat voor elk van de twee.</li>
            </ol>
            {hq && (kluis
              ? <label className="flex min-h-11 cursor-pointer items-center gap-3 text-xs text-mute"><input type="checkbox" checked={naarKluis} onChange={(e) => setNaarKluis(e.target.checked)} className="h-4 w-4 accent-[#E10600]" /> Ook de volledige gesprekken (met antwoorden) als notities in mijn Obsidian-kluis zetten</label>
              : <p className="text-xs text-dim">Tip: kies eerst je kluis op de pagina Obsidian, dan worden ook de volledige gesprekken met antwoorden daar bewaard.</p>)}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => file.current.click()} disabled={bezig} className={rood}><Upload size={15} /> {bezig ? 'Bezig…' : 'Kies export (zip)'}</button>
            </div>
            <p className="text-xs text-dim">Het bestand wordt op deze computer gelezen. In HQ komen alleen titels en je eigen vragen (ingekort), geen antwoorden.</p>
          </div>
        )}
        <input ref={file} type="file" accept=".zip,.json,application/zip,application/json" onChange={importeer} className="hidden" aria-label="Exportbestand kiezen" />
        <p role="status" className={`px-4 text-xs text-flare ${msg ? 'pb-3 pt-1' : ''}`}>{msg}</p>
      </section>

      {zichtbaar.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek in titels en prompts…" aria-label="Zoeken in AI-werk" className={veld + ' h-9 min-w-[12rem] flex-1 !text-xs'} />
          {chip('alles', 'Alles')}{chip('claude', 'Claude')}{chip('chatgpt', 'ChatGPT')}{chip('hq', 'Via HQ + ideeën')}
          <select value={proj} onChange={(e) => setProj(e.target.value)} aria-label="Filter op project" className="h-9 rounded-[4px] border border-line bg-black px-2 text-xs text-white">
            <option value="">Alle projecten</option>
            {data.projecten.map((p) => <option key={p.id} value={p.id}>{p.naam}</option>)}
          </select>
        </div>
      )}

      {groep('Deze week', g.week, 0)}
      {groep('Deze maand', g.maand, 1)}
      {groep('Eerder', g.eerder, 2)}
      {zichtbaar.length > 0 && gefilterd.length === 0 && <Panel><p className="px-4 py-8 text-center text-sm text-mute">Niets gevonden.</p></Panel>}

      {g.klaar.length > 0 && (
        <div>
          <button type="button" onClick={() => setToonKlaar((v) => !v)} aria-expanded={toonKlaar} className="flex h-11 items-center gap-2 text-xs uppercase tracking-widest text-mute hover:text-white">
            <RotateCcw size={13} /> Afgerond ({g.klaar.length}) <ChevronDown size={14} className={toonKlaar ? 'rotate-180' : ''} />
          </button>
          {toonKlaar && <Panel><ul>{g.klaar.map((c) => <Rij key={c.id} c={c} projecten={data.projecten} stuurAi={stuurAi} openChat={openChat} />)}</ul></Panel>}
        </div>
      )}
    </div>
  )
}
