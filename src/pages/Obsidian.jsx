import { useCallback, useEffect, useState } from 'react'
import { FolderOpen, RotateCw } from 'lucide-react'
import { CountUp, Panel } from '../components/ui.jsx'
import { PageHead } from './ListPage.jsx'

// Je Obsidian-kluis: open taken afvinken, snel iets in de Inbox zetten, notities openen.
export default function Obsidian() {
  const hq = window.hq
  const [d, setD] = useState(undefined)
  const [tekst, setTekst] = useState('')
  const [alsTaak, setAlsTaak] = useState(true)
  const laad = useCallback(() => hq.vaultScan().then(setD), [hq])
  useEffect(() => {
    laad()
    window.addEventListener('focus', laad)
    return () => window.removeEventListener('focus', laad)
  }, [laad])

  const kies = async () => { await hq.vaultPick(); laad() }
  const vang = async (e) => {
    e.preventDefault()
    if (!tekst.trim()) return
    if (await hq.vaultCapture({ tekst, taak: alsTaak })) { setTekst(''); laad() }
  }
  const vink = async (t) => { if (await hq.vaultToggle(t)) laad() }

  if (d === undefined) return null
  if (d === null) return (
    <div className="space-y-4">
      <PageHead titel="obsidian" />
      <Panel>
        <div className="space-y-4 px-4 py-10 text-center">
          <p className="text-sm text-mute">Koppel de map van je Obsidian-kluis. Levi HQ leest en schrijft alleen in die map.</p>
          <button onClick={kies} className="inline-flex h-11 items-center gap-2 rounded-[4px] bg-blood px-5 text-sm font-bold text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)]"><FolderOpen size={16} /> Kies je kluis</button>
        </div>
      </Panel>
    </div>
  )
  return (
    <div className="space-y-4">
      <PageHead titel="obsidian">
        <div className="num text-3xl md:text-4xl"><CountUp value={d.taken.length} /></div>
        <div className="label mt-1">open taken</div>
      </PageHead>
      <form onSubmit={vang} className="panel flex items-center gap-2 p-2">
        <span className="glow-text pl-2">&gt;</span>
        <input value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder="Snel naar Inbox.md…" aria-label="Naar Obsidian Inbox"
          className="kaal h-10 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-dim" />
        <button type="button" onClick={() => setAlsTaak((v) => !v)} aria-pressed={alsTaak}
          className={`h-10 rounded-[4px] border px-3 text-xs ${alsTaak ? 'border-white text-white' : 'border-line text-mute'}`}>{alsTaak ? 'taak' : 'notitie'}</button>
        <button type="submit" disabled={!tekst.trim()} className="h-10 rounded-[4px] bg-blood px-4 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-30">Zet erin</button>
      </form>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel i={0} title="Open taken" right={d.taken.length}>
          {d.taken.length === 0 ? <p className="px-4 py-5 text-sm text-dim">Geen open taken in je kluis.</p> : (
            <ul className="px-1">
              {d.taken.map((t) => (
                <li key={t.pad + t.regel} className="group flex min-h-11 items-center gap-1 border-b border-line/60 pr-3 last:border-b-0 hover:bg-white/[0.035]">
                  <button onClick={() => vink(t)} role="checkbox" aria-checked="false" aria-label={`${t.tekst} afvinken`} className="grid h-11 w-11 shrink-0 place-items-center">
                    <span className="h-[18px] w-[18px] rounded-[3px] border border-white/50 group-hover:border-white" />
                  </button>
                  <span className="min-w-0 flex-1 py-2 text-[13px] leading-snug text-white/85">{t.tekst}</span>
                  <button onClick={() => hq.vaultOpen(t.pad)} className="max-w-[35%] shrink-0 truncate text-[11px] text-dim hover:text-flare">{t.noot}</button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel i={1} title="Recente notities" right={`${d.aantal} in ${d.kluis}`}>
          <ul className="px-1">
            {d.notities.map((n) => (
              <li key={n.pad} className="border-b border-line/60 last:border-b-0">
                <button onClick={() => hq.vaultOpen(n.pad)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left hover:bg-white/[0.035]">
                  <span className="min-w-0 truncate text-[13px] text-white/85">{n.naam}</span>
                  <span className="shrink-0 truncate text-[11px] text-dim">{n.map || 'hoofdmap'}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="flex gap-2">
        <button onClick={laad} className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-line px-3 text-xs text-mute hover:text-white"><RotateCw size={14} /> Vernieuwen</button>
        <button onClick={kies} className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-line px-3 text-xs text-mute hover:text-white"><FolderOpen size={14} /> Andere kluis</button>
      </div>
    </div>
  )
}
