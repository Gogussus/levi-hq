import { useEffect, useState } from 'react'
import { LogOut, RefreshCw, Unplug } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Modal } from './ui.jsx'

const veld = 'h-11 w-full rounded-[4px] border border-line bg-black px-3 text-sm text-white outline-none placeholder:text-dim focus:border-white'
const rood = 'h-11 w-full rounded-[4px] bg-blood text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none'
const grijs = 'flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-line text-xs uppercase tracking-widest text-mute hover:border-white/60 hover:text-white disabled:opacity-30'

export const cloudLabel = (c) =>
  !c.ingesteld ? 'uit' : !c.email ? 'log in' : c.status === 'bezig' ? 'bezig…' : c.status === 'offline' ? `offline${c.wacht ? ` · ${c.wacht} wacht` : ''}` : c.status === 'fout' ? 'fout' : c.wacht ? `${c.wacht} wacht` : 'gelijk'

// Cloud: zelfde data op pc, MacBook en iPhone via je eigen Supabase-project.
export default function CloudSheet({ open, onClose }) {
  const { cloud, cloudActions } = useStore()
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [email, setEmail] = useState('')
  const [ww, setWw] = useState('')
  const [msg, setMsg] = useState('')
  const [bezig, setBezig] = useState(false)
  useEffect(() => { if (open) { setMsg(''); setWw('') } }, [open])

  const doe = async (fn) => { setBezig(true); setMsg(''); try { setMsg((await fn()) || '') } finally { setBezig(false) } }
  const tijd = cloud.laatst ? new Date(cloud.laatst).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : 'nog niet'

  return (
    <Modal open={open} onClose={onClose} title="Cloud">
      <div className="space-y-3 p-4">
        {!cloud.ingesteld && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); doe(() => cloudActions.stelIn(url, key)) }}>
            <p className="text-xs leading-relaxed text-mute">
              Koppel je eigen Supabase-project om pc, MacBook en iPhone gelijk te houden. Plak hier de <span className="text-white">Project URL</span> en de <span className="text-white">anon public key</span> (Project Settings &gt; API). Nooit de service_role key.
            </p>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://abcdefgh.supabase.co" aria-label="Project URL" autoComplete="off" spellCheck={false} className={veld} />
            <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="anon public key" aria-label="Anon public key" autoComplete="off" spellCheck={false} className={veld} />
            <button type="submit" disabled={bezig || !url.trim() || !key.trim()} className={rood}>Verbinden</button>
          </form>
        )}

        {cloud.ingesteld && !cloud.email && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); doe(() => cloudActions.login(email, ww)) }}>
            <p className="text-xs leading-relaxed text-mute">Log in met hetzelfde account op elk apparaat. Wat al op dit apparaat staat, wordt samengevoegd met de cloud.</p>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mailadres" aria-label="E-mailadres" autoComplete="username" className={veld} />
            <input type="password" value={ww} onChange={(e) => setWw(e.target.value)} placeholder="Wachtwoord" aria-label="Wachtwoord" autoComplete="current-password" className={veld} />
            <button type="submit" disabled={bezig || !email.trim() || ww.length < 6} className={rood}>Inloggen</button>
            <button type="button" disabled={bezig || !email.trim() || ww.length < 6} onClick={() => doe(() => cloudActions.registreer(email, ww))} className={grijs}>Nieuw account maken</button>
            {!cloud.vast && <button type="button" onClick={() => doe(() => cloudActions.ontkoppel())} className={grijs + ' !border-transparent'}><Unplug size={14} /> Ander project koppelen</button>}
          </form>
        )}

        {cloud.ingesteld && cloud.email && (
          <>
            <dl className="divide-y divide-white/10 rounded-[4px] border border-line text-sm">
              {[['Account', cloud.email], ['Status', cloudLabel(cloud)], ['Laatst gelijk', tijd], ['Wacht op upload', cloud.wacht]].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <dt className="label">{k}</dt>
                  <dd className={`min-w-0 truncate ${k === 'Status' && (cloud.status === 'fout' || cloud.status === 'offline') ? 'glow-text' : 'text-white'}`}>{v}</dd>
                </div>
              ))}
            </dl>
            {cloud.fout && <p className="text-xs text-flare">{cloud.fout}</p>}
            <button onClick={() => cloudActions.syncNu()} disabled={cloud.status === 'bezig'} className={grijs}><RefreshCw size={14} className={cloud.status === 'bezig' ? 'animate-spin' : ''} /> Nu synchroniseren</button>
            <button onClick={() => doe(() => cloudActions.logout())} className={grijs}><LogOut size={14} /> Uitloggen</button>
            <p className="text-[11px] leading-relaxed text-dim">Zonder internet werkt alles gewoon door. Wijzigingen gaan mee zodra er weer verbinding is; per regel wint de nieuwste wijziging.</p>
          </>
        )}
        <p role="status" className="min-h-4 text-xs text-flare">{msg}</p>
      </div>
    </Modal>
  )
}
