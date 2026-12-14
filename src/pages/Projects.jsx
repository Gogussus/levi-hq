import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { CountUp, ItemList } from '../components/ui.jsx'
import { PageHead } from './ListPage.jsx'
import { useStore } from '../lib/store.jsx'
import { sorteer, vanTaak } from '../lib/items.js'
import { beslissingen } from '../lib/team.js'
import { chatsVoorProject } from '../lib/chats.js'
import { diff, fmt, over, parse, rel } from '../lib/dates.js'

const STATUS = ['loopt', 'wacht', 'klaar']

function Blok({ titel, n, children }) {
  return (
    <div className="bg-[#0a0a0a] p-4">
      <div className="label mb-2.5 flex justify-between"><span>{titel}</span>{n != null && <span>{n}</span>}</div>
      {children}
    </div>
  )
}

// Invoerregel onder een lijstje: typen en Enter.
function Toevoeg({ onAdd, plek, metDatum = false }) {
  const [t, setT] = useState('')
  const [d, setD] = useState('')
  const voegToe = (e) => {
    e.preventDefault()
    if (!t.trim()) return
    onAdd(t.trim(), d || null)
    setT(''); setD('')
  }
  return (
    <form onSubmit={voegToe} className="mt-2 flex flex-wrap items-center gap-x-2 border-t border-white/10 pt-2">
      <Plus size={13} className="shrink-0 text-dim" />
      <input value={t} onChange={(e) => setT(e.target.value)} placeholder={plek} aria-label={plek} autoComplete="off"
        className="kaal h-8 min-w-[8rem] flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-dim" />
      {metDatum && <input type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Uiterlijk op" className="ml-auto h-8 w-[8.5rem] shrink-0 rounded-[3px] border border-line bg-black px-1.5 text-[11px] text-mute outline-none focus:border-white" />}
      <button type="submit" disabled={!t.trim()} aria-label="Toevoegen" className="grid h-8 w-8 shrink-0 place-items-center rounded-[3px] border border-line text-mute hover:text-white disabled:hidden">↵</button>
    </form>
  )
}
const Weg = ({ onClick, wat }) => (
  <button onClick={onClick} aria-label={`${wat} verwijderen`} className="ml-auto grid h-6 w-6 shrink-0 place-items-center text-dim opacity-0 hover:text-flare focus-visible:opacity-100 group-hover/r:opacity-100 [@media(hover:none)]:opacity-60"><X size={13} /></button>
)

const AI = { claude: 'Claude', chatgpt: 'ChatGPT', beide: 'Claude + ChatGPT', idee: 'Idee' }
function Project({ p, taken, startOpen, i = 0, vanTeam = null, openChat }) {
  const { data, today, actions } = useStore()
  const ai = chatsVoorProject(p, data.chats)
  const [notitie, setNotitie] = useState(p.notitie || '')
  const zetChat = (c, patch) => actions.update('projecten', c.id, patch)
  const openAi = (c) => (c.url ? (window.hq && openChat ? openChat(c.bron, c.url) : window.open(c.url, '_blank', 'noopener')) : (window.location.hash = '#/aiwerk'))
  const [open, setOpen] = useState(startOpen)
  const [hernoem, setHernoem] = useState(null)
  const zet = (patch) => actions.update('projecten', p.id, patch)
  const gedaan = p.gedaan || [], volgende = p.volgende || []
  const nodig = (p.vanJouNodig || []).map((n, idx) => ({ ...n, idx })).sort((a, b) => (a.datum || '9').localeCompare(b.datum || '9'))
  const urgent = p.status !== 'klaar' && nodig.some((n) => n.datum && n.datum <= today)
  const dagen = p.klaarOp ? diff(p.klaarOp, today) : null
  const laat = dagen != null && dagen < 0 && p.status !== 'klaar'
  const zonder = (lijst, idx) => lijst.filter((_, j) => j !== idx)

  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.06 + i * 0.05 }} className={`panel overflow-hidden ${urgent || laat ? 'glow-box' : ''}`}>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left">
        <div className="min-w-0 flex-1">
          <div className={`truncate text-[15px] font-bold ${p.status === 'klaar' ? 'text-dim line-through' : ''}`}>{p.naam}</div>
          <div className="mt-1 text-[11px] uppercase tracking-widest text-mute">
            {p.status || 'loopt'}
            {gedaan.length + volgende.length > 0 && <> · {Math.round((gedaan.length / (gedaan.length + volgende.length)) * 100)}%</>}
            {ai.vast.length > 0 && <> · {ai.vast.length} AI</>}
            {volgende.length > 0 && <> · <span className="normal-case tracking-normal text-white/70">{volgende[0]}</span></>}
            {vanTeam?.open.length > 0 && <> · <span className="glow-text">{vanTeam.open.length} beslissing{vanTeam.open.length === 1 ? '' : 'en'}</span></>}
            {nodig.length > 0 && <> · <span className={urgent ? 'glow-text' : ''}>{nodig.length} van jou nodig</span></>}
          </div>
        </div>
        {p.klaarOp && (
          <div className={`shrink-0 text-right text-xs tabular-nums ${laat ? 'glow-text' : dagen === 0 ? 'font-bold text-white' : 'text-mute'}`}>
            <div className="text-sm text-white">{fmt(p.klaarOp)}</div>{p.status === 'klaar' ? 'klaar' : over(p.klaarOp, today)}
          </div>
        )}
        <ChevronDown size={16} className={`shrink-0 text-mute transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            {vanTeam && (
              <a href="#/team" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[13px] hover:bg-white/[0.035]">
                <span className="label !text-flare">Agentteam</span>
                <span className={vanTeam.open.length ? 'glow-text font-bold' : 'text-mute'}>{vanTeam.open.length} van jou nodig</span>
                {vanTeam.volgende[0] && <span className="min-w-0 truncate text-white/75">volgende: {vanTeam.volgende[0].tekst}</span>}
                {vanTeam.gedaan[0] && <span className="min-w-0 truncate text-mute">gedaan: {vanTeam.gedaan[0].tekst}</span>}
              </a>
            )}
            <div className="grid gap-px border-t border-line bg-white/[0.12] sm:grid-cols-2">
              <Blok titel="Volgende" n={volgende.length}>
                <ul className="space-y-1 text-[13px]">
                  {volgende.map((t, j) => (
                    <li key={j} className={`group/r flex items-start gap-2 ${j === 0 ? 'font-bold text-white' : 'text-white/75'}`}>
                      <button onClick={() => zet({ volgende: zonder(volgende, j), gedaan: [...gedaan, t] })} aria-label={`${t} afronden`} title="Afronden"
                        className="mt-0.5 grid h-[15px] w-[15px] shrink-0 place-items-center rounded-[3px] border border-white/40 text-transparent hover:border-flare hover:text-flare"><Check size={11} strokeWidth={3} /></button>
                      <span className="min-w-0 break-words">{t}</span><Weg wat={t} onClick={() => zet({ volgende: zonder(volgende, j) })} />
                    </li>
                  ))}
                </ul>
                <Toevoeg plek="Volgende stap…" onAdd={(t) => zet({ volgende: [...volgende, t] })} />
              </Blok>
              <Blok titel="Van jou nodig" n={nodig.length}>
                <ul className="space-y-1 text-[13px]">
                  {nodig.map((n) => {
                    const s = !n.datum ? 'text-white/85' : n.datum < today ? 'glow-text' : n.datum === today ? 'font-bold text-white' : 'text-white/85'
                    return (
                      <li key={n.idx} className={`group/r flex items-start gap-2 ${s}`}>
                        <ChevronRight size={14} className="mt-0.5 shrink-0 text-flare" />
                        <span className="min-w-0 break-words">{n.tekst}</span>
                        <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums opacity-80">{n.datum ? rel(n.datum, today) : ''}</span>
                        <Weg wat={n.tekst} onClick={() => zet({ vanJouNodig: zonder(p.vanJouNodig, n.idx) })} />
                      </li>
                    )
                  })}
                </ul>
                <Toevoeg plek="Wat moet jij aanleveren…" metDatum onAdd={(tekst, datum) => zet({ vanJouNodig: [...(p.vanJouNodig || []), { tekst, datum }] })} />
              </Blok>
              <Blok titel="Gedaan" n={gedaan.length}>
                <ul className="space-y-1 text-[13px] text-mute">
                  {gedaan.map((t, j) => (
                    <li key={j} className="group/r flex items-start gap-2"><Check size={14} className="mt-0.5 shrink-0 text-dim" /><span className="min-w-0 break-words">{t}</span><Weg wat={t} onClick={() => zet({ gedaan: zonder(gedaan, j) })} /></li>
                  ))}
                </ul>
                <Toevoeg plek="Afgerond…" onAdd={(t) => zet({ gedaan: [...gedaan, t] })} />
              </Blok>
              <Blok titel="Klaar op">
                <div className="flex items-end justify-between gap-3">
                  {p.klaarOp
                    ? <div className={`num text-3xl ${laat ? 'glow-text' : ''}`}>{fmt(p.klaarOp)}<span className="ml-2 text-sm tracking-normal text-mute">{parse(p.klaarOp).getFullYear()}</span></div>
                    : <div className="text-xs text-dim">Geen einddatum.</div>}
                  {p.klaarOp && p.status !== 'klaar' && (
                    <div className={`text-right text-xs ${laat ? 'glow-text' : 'text-mute'}`}>
                      <span className={`num block text-2xl ${laat ? '' : 'text-white'}`}><CountUp value={Math.abs(dagen)} /></span>
                      {dagen < 0 ? 'dagen te laat' : 'dagen'}
                    </div>
                  )}
                </div>
                <input type="date" value={p.klaarOp || ''} onChange={(e) => zet({ klaarOp: e.target.value || null })} aria-label="Einddatum"
                  className="mt-3 h-8 rounded-[3px] border border-line bg-black px-2 text-xs text-mute outline-none focus:border-white" />
              </Blok>
            </div>
            {gedaan.length + volgende.length > 0 && (
              <div className="flex h-1 gap-px bg-white/[0.12]" role="progressbar" aria-label="Voortgang" aria-valuemin={0} aria-valuemax={gedaan.length + volgende.length} aria-valuenow={gedaan.length}>
                <span className="bg-flare shadow-[0_0_10px_rgba(255,45,45,.7)]" style={{ flex: gedaan.length }} /><span className="bg-white/10" style={{ flex: volgende.length }} />
              </div>
            )}
            <div className="grid gap-px border-t border-line bg-white/[0.12] sm:grid-cols-2">
              <Blok titel="AI-gesprekken" n={ai.vast.length}>
                <ul className="space-y-1 text-[13px]">
                  {ai.vast.slice(0, 8).map((c) => (
                    <li key={c.id} className="group/r flex items-start gap-2">
                      <button type="button" onClick={() => openAi(c)} className={`min-w-0 flex-1 truncate text-left hover:text-white ${c.status === 'klaar' ? 'text-dim line-through' : 'text-white/85'}`} title={c.prompts?.[0] || c.naam}>{c.naam}</button>
                      <span className="shrink-0 text-[10px] uppercase tracking-widest text-dim">{AI[c.bron] || c.bron}</span>
                      <Weg wat={c.naam} onClick={() => zetChat(c, { project: null, nietBij: [...(c.nietBij || []), p.id] })} />
                    </li>
                  ))}
                  {ai.voorstel.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 text-mute">
                      <button type="button" onClick={() => zetChat(c, { project: p.id })} aria-label={`${c.naam} koppelen aan ${p.naam}`} title="Hoort bij dit project"
                        className="mt-0.5 grid h-[15px] w-[15px] shrink-0 place-items-center rounded-[3px] border border-dashed border-white/40 hover:border-flare hover:text-flare"><Plus size={10} /></button>
                      <span className="min-w-0 flex-1 truncate" title={c.prompts?.[0] || c.naam}>{c.naam}</span>
                      <button type="button" onClick={() => zetChat(c, { nietBij: [...(c.nietBij || []), p.id] })} aria-label={`${c.naam} hoort niet bij ${p.naam}`} title="Hoort hier niet bij" className="shrink-0 text-dim hover:text-flare"><X size={12} /></button>
                    </li>
                  ))}
                </ul>
                {ai.vast.length + ai.voorstel.length === 0 && <p className="text-xs text-dim">Nog geen gesprekken. Koppel ze op <a href="#/aiwerk" className="underline hover:text-white">AI-werk</a>.</p>}
                {ai.voorstel.length > 0 && <p className="mt-2 text-[10px] uppercase tracking-widest text-dim">+ = hoort erbij · × = niet</p>}
                {ai.vast.length > 8 && <a href="#/aiwerk" className="mt-2 block text-xs text-mute underline hover:text-white">alle {ai.vast.length} op AI-werk</a>}
              </Blok>
              <Blok titel="Notities">
                <textarea value={notitie} onChange={(e) => setNotitie(e.target.value)} onBlur={() => { if (notitie !== (p.notitie || '')) zet({ notitie }) }} rows={4} maxLength={4000}
                  placeholder="Ideeën, links, waar je gebleven was…" aria-label={`Notities bij ${p.naam}`}
                  className="w-full resize-y rounded-[3px] border border-line bg-black px-2 py-1.5 text-[13px] leading-relaxed text-white/85 outline-none placeholder:text-dim focus:border-white" />
              </Blok>
            </div>
            {taken.length > 0 && (
              <div className="border-t border-line">
                <div className="label px-4 pt-3">Taken</div>
                <ItemList items={taken} />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
              <span className="label mr-1">Status</span>
              {STATUS.map((s) => (
                <button key={s} onClick={() => zet({ status: s })} aria-pressed={(p.status || 'loopt') === s}
                  className={`h-8 rounded-[3px] border px-2.5 text-[11px] uppercase tracking-widest ${(p.status || 'loopt') === s ? 'border-white bg-white font-bold text-ink' : 'border-line text-mute hover:text-white'}`}>{s}</button>
              ))}
              {hernoem == null
                ? <button onClick={() => setHernoem(p.naam)} className="ml-auto h-8 px-2 text-[11px] text-mute hover:text-white">Naam wijzigen</button>
                : (
                  <form className="ml-auto flex min-w-0 flex-1 gap-2 sm:max-w-xs" onSubmit={(e) => { e.preventDefault(); if (hernoem.trim()) zet({ naam: hernoem.trim() }); setHernoem(null) }}>
                    <input autoFocus value={hernoem} onChange={(e) => setHernoem(e.target.value)} onBlur={() => setHernoem(null)} onKeyDown={(e) => e.key === 'Escape' && setHernoem(null)} aria-label="Naam van het project"
                      className="h-8 min-w-0 flex-1 rounded-[3px] border border-white bg-black px-2 text-xs text-white outline-none" />
                  </form>
                )}
              <button onClick={() => { if (confirm(`Project "${p.naam}" verwijderen? Taken van dit project blijven staan.`)) actions.remove({ lijst: 'projecten', id: p.id }) }}
                aria-label={`${p.naam} verwijderen`} className="grid h-8 w-8 place-items-center text-dim hover:text-flare"><Trash2 size={14} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
}

export default function Projects({ openChat }) {
  const { data, actions } = useStore()
  const [naam, setNaam] = useState('')
  const taken = data.taken.map(vanTaak).sort(sorteer)
  const ids = new Set(data.projecten.map((p) => p.id))
  const los = taken.filter((t) => t.categorie === 'project' && !ids.has(t.project))
  const nodig = data.projecten.reduce((s, p) => s + (p.status === 'klaar' ? 0 : p.vanJouNodig?.length || 0), 0)
  // Lopende projecten eerst, afgeronde onderaan.
  const projecten = [...data.projecten].sort((a, b) => (a.status === 'klaar') - (b.status === 'klaar'))
  // Het project waar het agentteam voor werkt krijgt een regel met de stand van het team (alleen tonen, niets overschrijven).
  const teamProject = (data.team?.project || '').toLowerCase()
  const teamInfo = data.team ? { open: beslissingen(data.team, data.antwoorden).open, volgende: data.team.volgende, gedaan: data.team.gedaan } : null
  const leegProject = (p) => !(p.gedaan?.length || p.volgende?.length || p.vanJouNodig?.length || p.klaarOp)
  const maak = (e) => {
    e.preventDefault()
    if (!naam.trim()) return
    actions.add('projecten', { naam: naam.trim(), status: 'loopt', gedaan: [], volgende: [], vanJouNodig: [], klaarOp: null })
    setNaam('')
  }

  return (
    <div className="space-y-4">
      <PageHead titel="projecten">
        <div className="num text-3xl md:text-4xl"><CountUp value={nodig} /></div>
        <div className="label mt-1">van jou nodig</div>
      </PageHead>
      {data.chats.some((c) => !c.weg) && (
        <a href="#/aiwerk" className="panel flex min-h-12 items-center justify-between gap-4 px-4 py-3 text-sm hover:border-white/40">
          <span><span className="text-flare">▸</span> <span className="font-bold text-white">AI-werk</span> <span className="text-mute">— je gesprekken, prompts en ideeën</span></span>
          <span className="num shrink-0 text-mute">{data.chats.filter((c) => !c.weg && c.status !== 'klaar').length} lopend</span>
        </a>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {projecten.map((p, i) => (
          <Project key={p.id} i={i} p={p} startOpen={!leegProject(p) && p.status !== 'klaar'} taken={taken.filter((t) => t.project === p.id)} vanTeam={teamProject && p.naam.toLowerCase().includes(teamProject) ? teamInfo : null} openChat={openChat} />
        ))}
      </div>
      <form onSubmit={maak} className="panel flex items-center gap-2 p-2">
        <span className="glow-text pl-2">+</span>
        <input value={naam} onChange={(e) => setNaam(e.target.value)} placeholder="Nieuw project…" aria-label="Nieuw project" autoComplete="off"
          className="kaal h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-dim" />
        <button type="submit" disabled={!naam.trim()} className="h-10 rounded-[4px] bg-blood px-4 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-30">Maak aan</button>
      </form>
      {los.length > 0 && (
        <section className="panel">
          <div className="label border-b border-line px-4 py-2.5">Losse projecttaken</div>
          <ItemList items={los} />
        </section>
      )}
    </div>
  )
}
