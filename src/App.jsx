import { useCallback, useEffect, useState } from 'react'
import { MotionConfig, motion } from 'framer-motion'
import { Bot, Briefcase, Cloud, CloudOff, Database, Euro, FolderKanban, GraduationCap, House, ListChecks, MessagesSquare, NotebookPen, Plus, TerminalSquare, User, Users } from 'lucide-react'
import AsciiDrift from './components/AsciiDrift.jsx'
import QuickAdd from './components/QuickAdd.jsx'
import DataSheet from './components/DataSheet.jsx'
import CloudSheet, { cloudLabel } from './components/CloudSheet.jsx'
import { useStore } from './lib/store.jsx'
import Boot from './components/Boot.jsx'
import Command from './components/Command.jsx'
import Update from './components/Update.jsx'
import AgendaSheet from './components/AgendaSheet.jsx'
import { ververs as agendaVervers } from './lib/agenda.js'
import Hud, { Vlek } from './components/Hud.jsx'
import AiPage from './pages/AiPage.jsx'
import Obsidian from './pages/Obsidian.jsx'
import Home from './pages/Home.jsx'
import ListPage from './pages/ListPage.jsx'
import Projects from './pages/Projects.jsx'
import Inrichten from './pages/Inrichten.jsx'
import AiWerk from './pages/AiWerk.jsx'
import Team from './pages/Team.jsx'
import { alsBestand, leesTeam } from './lib/team.js'

const NAV = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'school', label: 'School', icon: GraduationCap },
  { id: 'werk', label: 'Werk', icon: Briefcase },
  { id: 'geld', label: 'Geld', icon: Euro },
  { id: 'prive', label: 'Privé', icon: User },
  { id: 'projecten', label: 'Projecten', icon: FolderKanban },
]
// Alleen in de desktop-app: ingebouwde AI en de Obsidian-kluis.
const hq = typeof window !== 'undefined' ? window.hq : null
const EXTRA = hq ? [{ id: 'ai', label: 'AI', icon: Bot }, { id: 'obsidian', label: 'Obsidian', icon: NotebookPen }] : []
// De inrichtgids staat op de pc in het menu; op de telefoon open je hem vanaf Home.
const ALLES = [...NAV, ...EXTRA, { id: 'aiwerk', label: 'AI-werk', icon: MessagesSquare }, { id: 'team', label: 'Team', icon: Users }, { id: 'inrichten', label: 'Inrichten', icon: ListChecks }]
const lees = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return ALLES.some((n) => n.id === id) ? id : 'home'
}

export default function App() {
  const [page, setPage] = useState(lees)
  const [add, setAdd] = useState(false)
  const [dataOpen, setDataOpen] = useState(false)
  const [cmd, setCmd] = useState(false)
  const [cloudOpen, setCloudOpen] = useState(false)
  const [bewerk, setBewerk] = useState(null)
  const [agendaOpen, setAgendaOpen] = useState(false)
  const { cloud, actions, data } = useStore()
  const [melding, setMelding] = useState('')
  // Korte melding onderin (bijvoorbeeld als iets in je agenda niet lukt).
  useEffect(() => {
    let t = 0
    const on = (e) => { setMelding(String(e.detail || '')); clearTimeout(t); t = setTimeout(() => setMelding(''), 4500) }
    window.addEventListener('hq:melding', on)
    return () => { window.removeEventListener('hq:melding', on); clearTimeout(t) }
  }, [])
  // Agenda ophalen: kort na het starten, elke 5 minuten en als je terugkomt in de app.
  useEffect(() => {
    if (!hq?.agendaHaal) return
    const haal = () => { if (!document.hidden) agendaVervers(actions).catch(() => {}) }
    const eerst = setTimeout(haal, 2500), iv = setInterval(haal, 5 * 60000)
    window.addEventListener('focus', haal)
    return () => { clearTimeout(eerst); clearInterval(iv); window.removeEventListener('focus', haal) }
  }, []) // eslint-disable-line
  // Agentteam (desktop): team.json inlezen bij starten, elke minuut en bij terugkomen in de app.
  useEffect(() => {
    if (!hq?.teamLees) return
    const lees = () => { if (!document.hidden) hq.teamLees().then((j) => { const t = leesTeam(j); if (t) actions.teamZet(t) }).catch(() => {}) }
    const eerst = setTimeout(lees, 3000), iv = setInterval(lees, 60000)
    window.addEventListener('focus', lees); window.addEventListener('hq:team', lees)
    return () => { clearTimeout(eerst); clearInterval(iv); window.removeEventListener('focus', lees); window.removeEventListener('hq:team', lees) }
  }, []) // eslint-disable-line
  // Jouw antwoorden (ook die je op je telefoon gaf en via de cloud binnenkomen) naar antwoorden.json.
  useEffect(() => { if (hq?.teamSchrijf && data.team) hq.teamSchrijf(alsBestand(data.antwoorden)).catch(() => {}) }, [data.antwoorden, data.team])
  const [aiOoit, setAiOoit] = useState(false)
  const [prompt, setPrompt] = useState(null)
  useEffect(() => { if (page === 'ai') setAiOoit(true) }, [page])
  // De AI-vensters starten kort na het opstarten op de achtergrond, zodat AI-werk vanzelf bijwerkt.
  useEffect(() => { if (!hq) return; const t = setTimeout(() => setAiOoit(true), 6000); return () => clearTimeout(t) }, [])
  const openChat = useCallback((doel, url) => { setPrompt({ doel, url, tekst: '', n: Date.now() }); window.location.hash = '#/ai' }, [])

  useEffect(() => {
    const on = () => { setPage(lees()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    const key = (e) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setCmd((v) => !v); return }
      if (e.key !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return
      if (document.querySelector('[role=dialog]')) return
      e.preventDefault()
      setBewerk(null); setAdd(true)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  // Een regel aanklikken opent hetzelfde formulier om te bewerken.
  useEffect(() => {
    const on = (e) => { setBewerk(e.detail); setAdd(true) }
    window.addEventListener('hq:bewerk', on)
    return () => window.removeEventListener('hq:bewerk', on)
  }, [])
  // Knoppen in de inrichtgids openen de bijbehorende vensters.
  useEffect(() => {
    const on = (e) => ({ cloud: () => setCloudOpen(true), agenda: () => setAgendaOpen(true), data: () => setDataOpen(true), opdracht: () => setCmd(true) })[e.detail]?.()
    window.addEventListener('hq:open', on)
    return () => window.removeEventListener('hq:open', on)
  }, [])
  // Ctrl+Shift+Spatie (overal op de computer) opent meteen de opdrachtbalk.
  useEffect(() => hq?.opOpdracht(() => { setAdd(false); setDataOpen(false); setCloudOpen(false); setCmd(true) }), [])
  const nieuw = useCallback(() => { setBewerk(null); setAdd(true) }, [])
  const sluitAdd = useCallback(() => setAdd(false), [])
  const sluitCloud = useCallback(() => setCloudOpen(false), [])
  const sluitAgenda = useCallback(() => setAgendaOpen(false), [])
  const openAgenda = useCallback(() => { setDataOpen(false); setAgendaOpen(true) }, [])
  const openCloud = useCallback(() => { setDataOpen(false); setCloudOpen(true) }, [])
  const sluitData = useCallback(() => setDataOpen(false), [])
  const sluitCmd = useCallback(() => setCmd(false), [])
  // Elke vraag die je via HQ stelt wordt bewaard bij AI-werk (stil = niet bewaren, voor de vaste AI-opdrachten).
  const stuurAi = useCallback((doel, tekst, stil) => { if (!stil) actions.logPrompt(doel, tekst); setPrompt({ doel, tekst, n: Date.now() }); window.location.hash = '#/ai' }, []) // eslint-disable-line

  const CloudIcoon = cloud.email && cloud.status !== 'offline' && cloud.status !== 'fout' ? Cloud : CloudOff
  const cat = ['school', 'werk', 'geld'].includes(page) ? page : page === 'projecten' ? 'project' : 'privé'

  return (
    <MotionConfig reducedMotion="user">
      <AsciiDrift />
      <div className="raster" aria-hidden="true" />
      <Vlek />
      {/* Scanlijnen niet over de ingebouwde AI-vensters: die moeten gewoon leesbaar zijn. */}
      {page !== 'ai' && <div className="crt" aria-hidden="true" />}
      <Boot />

      {/* Desktop: menu links */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col border-r border-line bg-[#050505]/92 md:flex xl:w-52">
        <a href="#/home" className={`sleep flex h-16 shrink-0 items-center justify-center gap-2 border-b border-line text-sm font-bold tracking-widest xl:justify-start xl:px-5 ${hq?.platform === 'darwin' ? 'pt-6 !h-[5.5rem]' : ''}`}>
          <span>L<span className="text-flare">_</span></span><span className="hidden xl:inline">LEVI HQ</span>
        </a>
        <button onClick={nieuw} aria-label="Snel toevoegen" title="Snel toevoegen (N)"
          className="heet mx-3 mt-4 flex h-11 shrink-0 items-center justify-center gap-2 rounded-[4px] bg-blood text-sm font-bold text-white shadow-[0_0_24px_-4px_rgba(225,6,0,.85)] transition-transform active:scale-95">
          <Plus size={18} strokeWidth={2.5} /><span className="hidden xl:inline">Nieuw</span><kbd className="ml-1 hidden rounded-sm border border-white/40 px-1 text-[10px] font-normal xl:inline">N</kbd>
        </button>
        <nav className="flex-1 py-3" aria-label="Hoofdmenu">
          {ALLES.map(({ id, label, icon: Icon }) => {
            const on = page === id
            return (
              <a key={id} href={`#/${id}`} aria-current={on ? 'page' : undefined}
                className={`relative flex h-12 items-center justify-center gap-3 text-sm transition-colors xl:justify-start xl:px-5 ${on ? 'glow-text font-bold' : 'text-mute hover:text-white'}`}>
                {on && <motion.span layoutId="nav-d" className="absolute inset-y-2 left-0 w-px bg-flare shadow-[0_0_12px_2px_rgba(255,45,45,.9)]" />}
                <Icon size={18} strokeWidth={1.75} /><span className="hidden xl:inline">{label}</span>
              </a>
            )
          })}
        </nav>
        <button onClick={() => setCmd(true)} title="Opdracht (Ctrl+K)" className="flex h-12 items-center justify-center gap-3 border-t border-line text-sm text-mute hover:text-white xl:justify-start xl:px-5">
          <TerminalSquare size={18} strokeWidth={1.75} /><span className="hidden xl:inline">Opdracht</span><kbd className="ml-auto hidden rounded-sm border border-line px-1 text-[10px] xl:inline">Ctrl K</kbd>
        </button>
        <button onClick={() => setCloudOpen(true)} title={`Cloud: ${cloudLabel(cloud)}`} className="flex h-12 items-center justify-center gap-3 border-t border-line text-sm text-mute hover:text-white xl:justify-start xl:px-5">
          <CloudIcoon size={18} strokeWidth={1.75} className={cloud.status === 'fout' || cloud.status === 'offline' ? 'text-flare' : cloud.email ? 'text-white' : ''} />
          <span className="hidden xl:inline">Cloud</span><span className={`ml-auto hidden max-w-[5.5rem] truncate text-[10px] xl:inline ${cloud.status === 'fout' || cloud.status === 'offline' ? 'text-flare' : 'text-dim'}`}>{cloudLabel(cloud)}</span>
        </button>
        <button onClick={() => setDataOpen(true)} className="flex h-12 items-center justify-center gap-3 border-t border-line text-sm text-mute hover:text-white xl:justify-start xl:px-5">
          <Database size={18} strokeWidth={1.75} /><span className="hidden xl:inline">Data</span>
        </button>
      </aside>

      <div className="relative z-10 md:pl-[76px] xl:pl-52">
        <Hud page={page} />
        {/* Telefoon: smalle kop */}
        <header className="flex h-12 items-center justify-between px-4 pt-[env(safe-area-inset-top)] md:hidden" style={{ height: 'calc(3rem + env(safe-area-inset-top))' }}>
          <a href="#/home" className="text-xs font-bold tracking-[0.2em]">LEVI HQ<span className="text-flare">_</span></a>
          <div className="-mr-3 flex">
            <button onClick={() => setCmd(true)} aria-label="Opdracht geven" className="grid h-11 w-11 place-items-center text-mute"><TerminalSquare size={18} strokeWidth={1.75} /></button>
            <button onClick={() => setCloudOpen(true)} aria-label={`Cloud: ${cloudLabel(cloud)}`} className={`grid h-11 w-11 place-items-center ${cloud.status === 'fout' || cloud.status === 'offline' ? 'text-flare' : cloud.email ? 'text-white' : 'text-mute'}`}><CloudIcoon size={18} strokeWidth={1.75} /></button>
            <button onClick={() => setDataOpen(true)} aria-label="Data: exporteren en importeren" className="grid h-11 w-11 place-items-center text-mute"><Database size={17} strokeWidth={1.75} /></button>
          </div>
        </header>

        <main className="mx-auto max-w-[1320px] px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-4 md:px-8 md:pb-16 md:pt-6">
          <div key={page} className="glitch-in">
            {page === 'home' && <Home />}
            {page === 'school' && <ListPage cat="school" titel="school" />}
            {page === 'werk' && <ListPage cat="werk" titel="werk" />}
            {page === 'geld' && <ListPage cat="geld" titel="geld" />}
            {page === 'prive' && <ListPage cat="privé" titel="privé" />}
            {page === 'projecten' && <Projects openChat={openChat} />}
            {page === 'obsidian' && <Obsidian />}
            {page === 'inrichten' && <Inrichten />}
            {page === 'team' && <Team />}
            {page === 'aiwerk' && <AiWerk stuurAi={stuurAi} openChat={openChat} />}
          </div>
          {aiOoit && <AiPage zichtbaar={page === 'ai'} prompt={prompt} />}
        </main>
      </div>

      {/* Telefoon: menu onderin */}
      <nav aria-label="Hoofdmenu" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[repeat(6,1fr)_54px] border-t border-line bg-[#050505]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        {NAV.map(({ id, label, icon: Icon }) => {
          const on = page === id
          return (
            <a key={id} href={`#/${id}`} aria-current={on ? 'page' : undefined}
              className={`relative flex h-[60px] flex-col items-center justify-center gap-1 text-[9.5px] ${on ? 'glow-text font-bold' : 'text-mute'}`}>
              {on && <motion.span layoutId="nav-m" className="absolute inset-x-3 top-0 h-px bg-flare shadow-[0_0_12px_2px_rgba(255,45,45,.9)]" />}
              <Icon size={20} strokeWidth={1.75} />{label === 'Projecten' ? 'Project' : label}
            </a>
          )
        })}
        <div className="grid place-items-center pr-2">
          <button onClick={nieuw} aria-label="Snel toevoegen"
            className="grid h-11 w-11 place-items-center rounded-[5px] bg-blood text-white shadow-[0_0_22px_-2px_rgba(225,6,0,.9)] transition-transform active:scale-95">
            <Plus size={24} strokeWidth={2.25} />
          </button>
        </div>
      </nav>

      <QuickAdd open={add} onClose={sluitAdd} defaultCat={cat} bewerk={bewerk} />
      <DataSheet open={dataOpen} onClose={sluitData} openCloud={openCloud} openAgenda={openAgenda} />
      <AgendaSheet open={agendaOpen} onClose={sluitAgenda} />
      <CloudSheet open={cloudOpen} onClose={sluitCloud} />
      <Update />
      {melding && <div role="status" className="glow-box fixed bottom-20 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 rounded-[5px] border bg-[#0a0a0a] px-4 py-3 text-xs text-white md:bottom-6">{melding}</div>}
      <Command open={cmd} onClose={sluitCmd} stuurAi={stuurAi} paginas={ALLES} nieuw={nieuw} />
    </MotionConfig>
  )
}
