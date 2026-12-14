import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import AsciiStage from '../components/AsciiStage.jsx'
import SysBar from '../components/SysBar.jsx'
import Tijd from '../components/Tijd.jsx'
import { CountUp, ItemList, Panel, Scramble } from '../components/ui.jsx'
import { useStore } from '../lib/store.jsx'
import { gidsStand } from './Inrichten.jsx'
import { beslissingen } from '../lib/team.js'
import { alles, sorteer, status } from '../lib/items.js'
import { addDays, dagKort, euro, fmtLang, parse, rel } from '../lib/dates.js'

const groet = () => {
  const u = new Date().getHours()
  return u < 6 ? 'Goedenacht' : u < 12 ? 'Goedemorgen' : u < 18 ? 'Goedemiddag' : 'Goedenavond'
}

function Tegel({ label, value, sub, alarm, href, format, i = 0 }) {
  const Tag = href ? motion.a : motion.div
  return (
    <Tag href={href} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ y: -3 }}
      transition={{ duration: 0.3, delay: 0.18 + i * 0.07 }} className={`tegel panel flex min-h-[112px] flex-col justify-between p-4 transition-colors ${alarm ? 'glow-box' : ''} ${href ? 'hover:border-white/40' : ''}`}>
      <span className="veeg" aria-hidden="true" />
      <div className="label flex justify-between"><span>{label}</span><span className="text-dim">0{i + 1}</span></div>
      <div>
        <div className={`num text-[44px] xl:text-[56px] ${alarm ? 'glow-text' : ''}`}><CountUp value={value} format={format} /></div>
        <div className={`mt-1.5 min-h-4 text-xs ${alarm ? 'text-flare' : 'text-mute'}`}>{sub}</div>
      </div>
    </Tag>
  )
}

export default function Home() {
  const { data, today, cloud } = useStore()
  const gids = useMemo(() => gidsStand(data, cloud), [data, cloud])
  const teOpen = useMemo(() => beslissingen(data.team, data.antwoorden).open, [data.team, data.antwoorden])
  const [dag, setDag] = useState(null)
  const eind = addDays(today, 6)
  const gekozen = dag && dag >= today && dag <= eind ? dag : today

  const m = useMemo(() => {
    const items = alles(data).sort(sorteer)
    const open = items.filter((i) => !i.klaar)
    const teLaat = open.filter((i) => status(i, today) === 'telaat')
    const nu = items.filter((i) => i.datum === today)
    const taken = open.filter((i) => i.soort === 'taak')
    const week = (i) => i.datum && i.datum >= today && i.datum <= eind
    const betalen = open.filter((i) => i.soort === 'betaling')
    return {
      items, teLaat, nu, taken, betalen,
      vandaag: [...teLaat, ...nu],
      takenLaat: taken.filter((i) => i.datum && i.datum < today).length,
      deadlines: taken.filter(week),
      deadlinesNu: taken.filter((i) => i.datum === today).length,
      bedrag: betalen.reduce((s, i) => s + (i.bedrag || 0), 0),
      betalenLaat: betalen.filter((i) => i.datum && i.datum < today).length,
      afspraken: open.filter((i) => i.soort === 'afspraak' && week(i)),
      volgende: open.find((i) => i.datum && i.datum > today),
    }
  }, [data, today, eind])

  const nuOpen = m.nu.filter((i) => !i.klaar)
  const focus = m.teLaat.length
    ? <><span className="glow-text">{m.teLaat.length} te laat.</span> Begin met: {m.teLaat[0].titel}.</>
    : nuOpen.length
      ? <>Eerst: <span className="font-bold text-white">{nuOpen[0].titel}</span>{nuOpen.length > 1 ? `, daarna nog ${nuOpen.length - 1}.` : '.'}</>
      : m.volgende
        ? <>Vandaag vrij. Volgende: {m.volgende.titel} ({rel(m.volgende.datum, today)}).</>
        : <>Niets open. Rust.</>

  const dagen = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const perDag = (d) => m.items.filter((i) => i.datum === d)

  return (
    <div className="space-y-4">
      <section className="panel relative h-[300px] overflow-hidden md:h-[420px]">
        <AsciiStage className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#050505] via-[#050505]/85 to-transparent px-4 pb-4 pt-12 md:px-6 md:pb-5">
          <div className="label mb-1.5">{fmtLang(today)}</div>
          <h1 className="glitch text-2xl font-bold tracking-tight md:text-4xl" data-tekst={`${groet()}, Levi`}><Scramble text={`${groet()}, Levi`} /><span className="glow-text animate-pulse">_</span></h1>
          <p className="mt-1.5 line-clamp-2 text-[13px] text-mute md:text-sm">{focus}</p>
        </div>
      </section>

      {teOpen.length > 0 && (
        <a href="#/team" className="panel glow-box flex min-h-14 items-center justify-between gap-4 px-4 py-3 text-sm hover:border-white/40">
          <span className="min-w-0"><span className="text-flare">▸</span> <span className="font-bold text-white">{teOpen.length} {teOpen.length === 1 ? 'beslissing' : 'beslissingen'}</span> <span className="text-mute">— {teOpen[0].titel}</span></span>
          <span className="shrink-0 text-xs uppercase tracking-widest text-flare">beslis</span>
        </a>
      )}

      {gids.gedaan < gids.totaal && (
        <a href="#/inrichten" className="panel glow-box flex min-h-14 items-center justify-between gap-4 px-4 py-3 text-sm hover:border-white/40">
          <span><span className="text-flare">▸</span> <span className="font-bold text-white">Richt je HQ in</span> <span className="text-mute">— stap voor stap je hele leven erin</span></span>
          <span className="num shrink-0 text-flare">{gids.gedaan}/{gids.totaal}</span>
        </a>
      )}

      <Tijd />
      <SysBar />

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel i={1} title="Vandaag" right={`${m.vandaag.filter((i) => i.klaar).length}/${m.vandaag.length}`}
          className={`lg:col-span-7 ${m.teLaat.length ? 'glow-box' : ''}`}>
          <ItemList items={m.vandaag} showCat leeg="Niets voor vandaag." />
        </Panel>

        <div className="grid grid-cols-2 gap-3 self-start lg:col-span-5 lg:gap-4">
          <Tegel i={0} label="Open taken" value={m.taken.length} alarm={m.takenLaat > 0} sub={m.takenLaat ? `${m.takenLaat} te laat` : 'op schema'} />
          <Tegel i={1} label="Deadlines week" value={m.deadlines.length} sub={m.deadlinesNu ? `${m.deadlinesNu} vandaag` : 'komende 7 dagen'} />
          <Tegel i={2} label="Te betalen" value={m.betalen.length} alarm={m.betalenLaat > 0} href="#/geld"
            sub={<CountUp value={m.bedrag} format={euro} />} />
          <Tegel i={3} label="Afspraken week" value={m.afspraken.length}
            sub={m.afspraken[0] ? `${rel(m.afspraken[0].datum, today)} ${m.afspraken[0].tijd}` : 'geen'} />
        </div>
      </div>

      <Panel i={4} title="Komende 7 dagen" right={gekozen === today ? 'vandaag' : fmtLang(gekozen)}>
        <div className="grid grid-cols-7 border-b border-line">
          {dagen.map((d) => {
            const its = perDag(d), openN = its.filter((i) => !i.klaar).length
            const isNu = d === today, sel = d === gekozen
            return (
              <button key={d} onClick={() => setDag(d)} aria-pressed={sel} aria-label={`${fmtLang(d)}, ${openN} open`}
                className={`relative flex min-h-[84px] flex-col items-center gap-1 border-r border-line/60 px-0.5 py-3 transition-colors last:border-r-0 ${sel ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'}`}>
                <span className={`text-[10px] uppercase tracking-widest ${isNu ? 'text-flare' : 'text-mute'}`}>{dagKort(d)}</span>
                <span className={`num text-xl md:text-2xl ${isNu ? 'font-bold text-white' : openN ? 'text-white/85' : 'text-dim'}`}>{parse(d).getDate()}</span>
                <span className="flex h-2 items-center gap-[3px]">
                  {its.slice(0, 4).map((i) => (
                    <i key={i.key} className={`block h-[5px] w-[5px] ${i.klaar ? 'bg-dim' : i.soort === 'afspraak' ? 'border border-white' : 'bg-white'}`} />
                  ))}
                  {its.length > 4 && <span className="text-[9px] leading-none text-mute">+</span>}
                </span>
                {sel && <span className="absolute inset-x-0 bottom-0 h-px bg-flare shadow-[0_0_10px_1px_rgba(255,45,45,.9)]" />}
              </button>
            )
          })}
        </div>
        <ItemList items={perDag(gekozen)} showCat leeg="Niets gepland." />
      </Panel>
    </div>
  )
}
