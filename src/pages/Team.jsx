import { useEffect, useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { PageHead } from './ListPage.jsx'
import { Panel } from '../components/ui.jsx'
import { useStore } from '../lib/store.jsx'
import { beslissingen } from '../lib/team.js'
import { euro, fmt } from '../lib/dates.js'

const hq = typeof window !== 'undefined' ? window.hq : null
const KLEUR = { ok: 'bg-white', 'let-op': 'bg-flare', fout: 'bg-flare shadow-[0_0_10px_rgba(255,45,45,.9)]', wacht: 'bg-dim' }
const WOORD = { ok: 'ok', 'let-op': 'let op', fout: 'fout', wacht: 'wacht' }
const CIJFER = { siteOnline: 'Site', klanten: 'Klanten', proef: 'Op proef', omzetMaand: 'Omzet maand' }
const knop = 'inline-flex h-9 items-center justify-center gap-2 rounded-[4px] border border-line px-3 text-[11px] uppercase tracking-widest text-white/85 hover:border-white/60'
// "3 u geleden", "gisteren", "12 dec"
const geleden = (iso) => {
  if (!iso) return 'nog niet'
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (min < 1) return 'net'
  if (min < 60) return `${min} min geleden`
  if (min < 24 * 60) return `${Math.round(min / 60)} u geleden`
  if (min < 48 * 60) return 'gisteren'
  return fmt(iso.slice(0, 10))
}

export default function Team() {
  const { data, actions } = useStore()
  const [map, setMap] = useState(null)
  useEffect(() => { hq?.teamGet?.().then(setMap).catch(() => {}) }, [])
  const kies = async () => { setMap(await hq.teamPick()); window.dispatchEvent(new Event('hq:team')) }
  const t = data.team, b = beslissingen(t, data.antwoorden)
  const naam = (id) => t?.agents.find((a) => a.id === id)?.naam || ''

  if (!t) return (
    <div className="space-y-4">
      <PageHead titel="team" />
      <Panel>
        <div className="space-y-3 p-4 text-sm leading-relaxed text-white/80">
          <p>Hier komt je agentteam te staan: wat elke agent deed en de beslissingen die alleen jij kunt nemen.</p>
          {hq?.teamPick
            ? <><p className="text-mute">Kies de map waar het team zijn bestand <span className="text-white">team.json</span> neerzet.{map ? ' In de gekozen map staat nog geen (geldig) team.json.' : ''}</p>
              <button type="button" onClick={kies} className={knop + ' !h-10 !border-flare !text-white'}><FolderOpen size={14} /> {map ? 'Andere map kiezen' : 'Map kiezen'}</button></>
            : <p className="text-mute">Koppelen doe je in de desktop-app. Daarna zie je het hier via de cloud.</p>}
        </div>
      </Panel>
    </div>
  )

  return (
    <div className="space-y-4">
      <PageHead titel="team">
        <div className={`num text-3xl md:text-4xl ${b.open.length ? 'glow-text' : ''}`}>{b.open.length}</div>
        <div className="label mt-1">{b.open.length === 1 ? 'beslissing' : 'beslissingen'}</div>
      </PageHead>

      {b.open.length > 0 && (
        <Panel i={0} title="Alleen jij" right={b.open.length} className="glow-box">
          <ul>
            {b.open.map((x) => (
              <li key={x.id} className="space-y-2 border-b border-line/60 px-4 py-3 last:border-b-0">
                <div className="text-sm font-bold text-white">{x.titel}</div>
                {x.toelichting && <p className="text-[13px] leading-relaxed text-white/75">{x.toelichting}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  {x.opties.map((o) => (
                    <button key={o} type="button" onClick={() => actions.teamAntwoord(x.id, o)}
                      className={`h-11 min-w-[5rem] rounded-[4px] px-4 text-xs font-bold uppercase tracking-widest ${o === x.advies ? 'bg-blood text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)]' : 'border border-line text-white/85 hover:border-white/60'}`}>{o}</button>
                  ))}
                  <span className="ml-auto text-[10px] uppercase tracking-widest text-dim">{x.advies ? `advies: ${x.advies}` : ''}{naam(x.agent) ? ` · ${naam(x.agent)}` : ''}{x.vervalt ? ` · vóór ${fmt(x.vervalt.slice(0, 10))}` : ''}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {b.open.length === 0 && <Panel><p className="px-4 py-6 text-center text-sm text-mute">Geen beslissingen. Het team werkt door.</p></Panel>}

      {b.wacht.length > 0 && (
        <Panel i={1} title="Beantwoord" right={b.wacht.length}>
          <ul>
            {b.wacht.map((x) => (
              <li key={x.id} className="flex min-h-11 items-center gap-3 border-b border-line/60 px-4 py-2 text-[13px] last:border-b-0">
                <span className="min-w-0 flex-1 truncate text-mute">{x.titel}</span>
                <span className="shrink-0 font-bold text-white">{x.antwoord.keuze}</span>
                <button type="button" onClick={() => actions.teamAntwoord(x.id, null)} className="h-9 shrink-0 px-2 text-[10px] uppercase tracking-widest text-dim hover:text-flare">wijzig</button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {Object.keys(t.cijfers).length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.entries(t.cijfers).map(([k, v]) => (
            <div key={k} className="panel p-4">
              <div className="label">{CIJFER[k] || k}</div>
              <div className={`num mt-2 text-2xl ${v === false ? 'glow-text' : 'text-white'}`}>{typeof v === 'boolean' ? (v ? 'online' : 'offline') : /omzet|bedrag|euro/i.test(k) ? euro(v) : v}</div>
            </div>
          ))}
        </div>
      )}

      <Panel i={2} title="Agents" right={t.bijgewerkt ? `bijgewerkt ${geleden(t.bijgewerkt)}` : ''}>
        <ul>
          {t.agents.map((a) => (
            <li key={a.id} className="flex items-start gap-3 border-b border-line/60 px-4 py-3 last:border-b-0">
              <span className={`mt-1.5 h-2 w-2 shrink-0 ${KLEUR[a.status]}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-white"><span className="font-bold">{a.naam}</span>{a.afdeling && <span className="ml-2 text-[10px] uppercase tracking-widest text-dim">{a.afdeling}</span>}</div>
                <div className="mt-0.5 text-[13px] leading-snug text-white/70">{a.regel || a.taak}</div>
              </div>
              <div className="shrink-0 text-right text-xs text-mute">
                <div className={a.status === 'fout' || a.status === 'let-op' ? 'glow-text' : ''}>{WOORD[a.status]}</div>
                <div className="tabular-nums text-dim">{geleden(a.laatsteRun)}</div>
              </div>
            </li>
          ))}
          {t.agents.length === 0 && <li className="px-4 py-6 text-center text-sm text-mute">Nog geen agents.</li>}
        </ul>
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {t.volgende.length > 0 && <Panel i={3} title="Volgende" right={t.volgende.length}><ul className="space-y-1.5 px-4 py-3 text-[13px] text-white/85">{t.volgende.slice(0, 10).map((v, i) => <li key={i} className="flex gap-2"><span className="text-flare">›</span><span className="min-w-0 flex-1">{v.tekst}</span><span className="shrink-0 text-dim">{naam(v.agent)}</span></li>)}</ul></Panel>}
        {t.gedaan.length > 0 && <Panel i={4} title="Gedaan" right={t.gedaan.length}><ul className="space-y-1.5 px-4 py-3 text-[13px] text-mute">{t.gedaan.slice(0, 10).map((v, i) => <li key={i} className="flex gap-2"><span className="w-12 shrink-0 tabular-nums text-dim">{v.datum ? fmt(v.datum) : ''}</span><span className="min-w-0 flex-1">{v.tekst}</span></li>)}</ul></Panel>}
      </div>

      {hq?.teamPick && <button type="button" onClick={kies} className={knop} title={map || ''}><FolderOpen size={13} /> Map van het team</button>}
    </div>
  )
}
