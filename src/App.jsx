import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Briefcase, Database, Euro, FolderKanban, GraduationCap, House, Plus } from 'lucide-react'
import AsciiDrift from './components/AsciiDrift.jsx'
import QuickAdd from './components/QuickAdd.jsx'
import DataSheet from './components/DataSheet.jsx'
import Home from './pages/Home.jsx'
import ListPage from './pages/ListPage.jsx'
import Projects from './pages/Projects.jsx'

const NAV = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'school', label: 'School', icon: GraduationCap },
  { id: 'werk', label: 'Werk', icon: Briefcase },
  { id: 'geld', label: 'Geld', icon: Euro },
  { id: 'projecten', label: 'Projecten', icon: FolderKanban },
]
const lees = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return NAV.some((n) => n.id === id) ? id : 'home'
}

export default function App() {
  const [page, setPage] = useState(lees)
  const [add, setAdd] = useState(false)
  const [dataOpen, setDataOpen] = useState(false)

  useEffect(() => {
    const on = () => { setPage(lees()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    const key = (e) => {
      if (e.key !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return
      e.preventDefault()
      setAdd(true)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const sluitAdd = useCallback(() => setAdd(false), [])
  const sluitData = useCallback(() => setDataOpen(false), [])

  const cat = page === 'home' ? 'privé' : page === 'projecten' ? 'project' : page

  return (
    <MotionConfig reducedMotion="user">
      <AsciiDrift />

      {/* Desktop: menu links */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col border-r border-line bg-[#050505]/85 backdrop-blur md:flex xl:w-52">
        <a href="#/home" className="flex h-16 items-center justify-center gap-2 border-b border-line text-sm font-bold tracking-widest xl:justify-start xl:px-5">
          <span>L<span className="text-flare">_</span></span><span className="hidden xl:inline">LEVI HQ</span>
        </a>
        <button onClick={() => setAdd(true)} aria-label="Snel toevoegen" title="Snel toevoegen (N)"
          className="mx-3 mt-4 flex h-11 items-center justify-center gap-2 rounded-[4px] bg-blood text-sm font-bold text-white shadow-[0_0_24px_-4px_rgba(225,6,0,.85)] transition-transform active:scale-95">
          <Plus size={18} strokeWidth={2.5} /><span className="hidden xl:inline">Nieuw</span><kbd className="ml-1 hidden rounded-sm border border-white/40 px-1 text-[10px] font-normal xl:inline">N</kbd>
        </button>
        <nav className="flex-1 py-3" aria-label="Hoofdmenu">
          {NAV.map(({ id, label, icon: Icon }) => {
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
        <button onClick={() => setDataOpen(true)} className="flex h-14 items-center justify-center gap-3 border-t border-line text-sm text-mute hover:text-white xl:justify-start xl:px-5">
          <Database size={18} strokeWidth={1.75} /><span className="hidden xl:inline">Data</span>
        </button>
      </aside>

      <div className="relative z-10 md:pl-[76px] xl:pl-52">
        {/* Telefoon: smalle kop */}
        <header className="flex h-12 items-center justify-between px-4 pt-[env(safe-area-inset-top)] md:hidden" style={{ height: 'calc(3rem + env(safe-area-inset-top))' }}>
          <a href="#/home" className="text-xs font-bold tracking-[0.2em]">LEVI HQ<span className="text-flare">_</span></a>
          <button onClick={() => setDataOpen(true)} aria-label="Data: exporteren en importeren" className="-mr-3 grid h-11 w-11 place-items-center text-mute"><Database size={17} strokeWidth={1.75} /></button>
        </header>

        <main className="mx-auto max-w-[1320px] px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-4 md:px-8 md:pb-16 md:pt-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={page} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
              {page === 'home' && <Home />}
              {page === 'school' && <ListPage cat="school" titel="school" />}
              {page === 'werk' && <ListPage cat="werk" titel="werk" />}
              {page === 'geld' && <ListPage cat="geld" titel="geld" />}
              {page === 'projecten' && <Projects />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Telefoon: menu onderin */}
      <nav aria-label="Hoofdmenu" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[repeat(5,1fr)_60px] border-t border-line bg-[#050505]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        {NAV.map(({ id, label, icon: Icon }) => {
          const on = page === id
          return (
            <a key={id} href={`#/${id}`} aria-current={on ? 'page' : undefined}
              className={`relative flex h-[60px] flex-col items-center justify-center gap-1 text-[10px] tracking-wide ${on ? 'glow-text font-bold' : 'text-mute'}`}>
              {on && <motion.span layoutId="nav-m" className="absolute inset-x-3 top-0 h-px bg-flare shadow-[0_0_12px_2px_rgba(255,45,45,.9)]" />}
              <Icon size={20} strokeWidth={1.75} />{label}
            </a>
          )
        })}
        <div className="grid place-items-center pr-2">
          <button onClick={() => setAdd(true)} aria-label="Snel toevoegen"
            className="grid h-11 w-11 place-items-center rounded-[5px] bg-blood text-white shadow-[0_0_22px_-2px_rgba(225,6,0,.9)] transition-transform active:scale-95">
            <Plus size={24} strokeWidth={2.25} />
          </button>
        </div>
      </nav>

      <QuickAdd open={add} onClose={sluitAdd} defaultCat={cat} />
      <DataSheet open={dataOpen} onClose={sluitData} />
    </MotionConfig>
  )
}
