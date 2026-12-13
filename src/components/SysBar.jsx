import { useEffect, useState } from 'react'

// Live systeemstatus, alleen in de desktop-app.
const balk = (pct) => '█'.repeat(Math.round(pct / 10)).padEnd(10, '░')

export default function SysBar() {
  const hq = window.hq
  const [s, setS] = useState(null)
  const [bat, setBat] = useState(null)
  const [klok, setKlok] = useState(new Date())
  useEffect(() => {
    if (!hq) return
    let leeft = true
    const tik = () => { if (!document.hidden) hq.sys().then((v) => leeft && setS(v)); setKlok(new Date()) }
    tik()
    const iv = setInterval(tik, 2000)
    navigator.getBattery?.().then((b) => {
      // Een pc zonder accu meldt zich als 100% en opladend: dan niets tonen.
      const zet = () => leeft && setBat(b.charging && b.level === 1 && b.chargingTime === 0 ? null : { pct: Math.round(b.level * 100), laadt: b.charging })
      zet(); b.addEventListener('levelchange', zet); b.addEventListener('chargingchange', zet); b.addEventListener('chargingtimechange', zet)
    }).catch(() => {})
    return () => { leeft = false; clearInterval(iv) }
  }, []) // eslint-disable-line
  if (!hq || !s) return null
  const up = Math.floor(s.uptime / 3600)
  const cel = (label, pct, extra, rood = pct > 85) => (
    <div className="min-w-0 flex-1 px-4 py-2.5">
      <div className="label flex justify-between"><span>{label}</span><span className={rood ? 'glow-text' : 'text-white'}>{pct}%</span></div>
      <div className={`mt-1 truncate text-[11px] leading-none tracking-[0.12em] ${rood ? 'glow-text' : 'text-white/70'}`} aria-hidden="true">{balk(pct)}</div>
      <div className="mt-1 truncate text-[10px] text-dim">{extra}</div>
    </div>
  )
  return (
    <section className="panel flex divide-x divide-white/10" aria-label="Systeemstatus">
      {cel('CPU', s.cpu, `${s.kernen} kernen`)}
      {cel('Geheugen', s.mem, `${s.memGb} GB`)}
      {bat && cel('Batterij', bat.pct, bat.laadt ? 'laadt op' : 'op accu', bat.pct < 20 && !bat.laadt)}
      <div className="hidden min-w-0 flex-1 px-4 py-2.5 sm:block">
        <div className="label">{s.host}</div>
        <div className="num mt-1 text-lg tabular-nums">{klok.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
        <div className="mt-0.5 text-[10px] text-dim">aan sinds {up} u</div>
      </div>
    </section>
  )
}
