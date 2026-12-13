import { useEffect, useState } from 'react'

const twee = (n) => String(n).padStart(2, '0')
const SEG = 24

function Meter({ label, pct, rechts, onder }) {
  const vol = Math.min(SEG, Math.floor(pct * SEG))
  return (
    <div className="min-w-0 flex-1 px-4 py-3">
      <div className="label flex justify-between gap-2"><span>{label}</span><span className="text-white">{rechts}</span></div>
      <div className="mt-2 flex h-3 gap-[2px]" role="img" aria-label={`${label}: ${Math.round(pct * 100)} procent voorbij`}>
        {Array.from({ length: SEG }, (_, i) => (
          <i key={i} className={`block h-full flex-1 ${i < vol ? 'bg-white/80' : i === vol ? 'knipper bg-flare shadow-[0_0_8px_1px_rgba(255,45,45,.8)]' : 'bg-white/[0.09]'}`} />
        ))}
      </div>
      <div className="mt-1.5 truncate text-[10px] text-dim">{onder}</div>
    </div>
  )
}

// Hoeveel van de dag, de week en het jaar al voorbij is, en hoe lang vandaag nog duurt.
export default function Tijd() {
  const [nu, setNu] = useState(() => new Date())
  useEffect(() => { const iv = setInterval(() => { if (!document.hidden) setNu(new Date()) }, 1000); return () => clearInterval(iv) }, [])
  const sec = nu.getHours() * 3600 + nu.getMinutes() * 60 + nu.getSeconds()
  const dag = sec / 86400
  const weekdag = (nu.getDay() + 6) % 7 // maandag = 0
  const week = (weekdag + dag) / 7
  const begin = new Date(nu.getFullYear(), 0, 1), eind = new Date(nu.getFullYear() + 1, 0, 1)
  const jaar = (nu - begin) / (eind - begin)
  const dagNr = Math.floor((nu - begin) / 864e5) + 1, dagen = Math.round((eind - begin) / 864e5)
  // ISO-weeknummer
  const d = new Date(Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate()))
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const weekNr = Math.ceil(((d - new Date(Date.UTC(d.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7)
  const rest = 86400 - sec
  return (
    <section className="panel flex flex-wrap divide-white/10 sm:flex-nowrap sm:divide-x" aria-label="Tijd">
      <span className="veeg" aria-hidden="true" />
      <Meter label="Dag" pct={dag} rechts={`${Math.round(dag * 100)}%`} onder={`nog ${Math.floor(rest / 3600)} u ${twee(Math.floor((rest % 3600) / 60))} m`} />
      <Meter label={`Week ${weekNr}`} pct={week} rechts={`${Math.round(week * 100)}%`} onder={`dag ${weekdag + 1} van 7`} />
      <Meter label={String(nu.getFullYear())} pct={jaar} rechts={`${Math.round(jaar * 100)}%`} onder={`dag ${dagNr} van ${dagen}`} />
      <div className="hidden min-w-[9.5rem] px-4 py-3 lg:block">
        <div className="label">Tot middernacht</div>
        <div className="num mt-1.5 text-2xl tabular-nums">{twee(Math.floor(rest / 3600))}:{twee(Math.floor((rest % 3600) / 60))}<span className="glow-text">:{twee(rest % 60)}</span></div>
      </div>
    </section>
  )
}
