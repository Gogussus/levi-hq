import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import seed from '../../data/levi.json'
import { todayISO, volgende } from './dates.js'

const KEY = 'levi-hq:v1'
const LIJSTEN = ['taken', 'betalingen', 'afspraken', 'projecten']

const normaliseer = (d) => {
  if (!d || typeof d !== 'object' || !LIJSTEN.some((k) => Array.isArray(d[k]))) return null
  const uit = {}
  for (const k of LIJSTEN) uit[k] = Array.isArray(d[k]) ? d[k].filter((x) => x && typeof x === 'object' && x.id != null) : []
  // Oude verzonnen voorbeelden worden automatisch verwijderd.
  for (const k of ['taken', 'betalingen', 'afspraken']) uit[k] = uit[k].filter((x) => !x.voorbeeld)
  uit.projecten = uit.projecten.map((p) => (p.voorbeeld ? { id: p.id, naam: p.naam, status: 'loopt', gedaan: [], volgende: [], vanJouNodig: [], klaarOp: null } : p))
  return uit
}
const start = () => normaliseer(JSON.parse(JSON.stringify(seed)))
const laad = () => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return normaliseer(JSON.parse(raw)) || start()
  } catch {}
  return start()
}
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ children }) {
  const [data, setData] = useState(laad)
  const [today, setToday] = useState(todayISO)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)) } catch {}
  }, [data])

  // Datum bijwerken als de app open blijft staan (na middernacht / terug uit achtergrond).
  useEffect(() => {
    const tik = () => setToday(todayISO())
    const iv = setInterval(tik, 60000)
    document.addEventListener('visibilitychange', tik)
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', tik) }
  }, [])

  const actions = useMemo(() => ({
    toggle(it) {
      if (it.soort === 'betaling') {
        setData((s) => {
          const b = s.betalingen.find((x) => x.id === it.id)
          if (!b) return s
          const betaald = !b.betaald
          let lijst = s.betalingen.map((x) => (x.id === b.id ? { ...x, betaald } : x))
          // Herhalende betaling: bij afvinken staat de volgende termijn meteen klaar.
          const nd = volgende(b.vervaldatum, b.herhaling)
          if (nd) {
            const nid = `${String(b.id).split('@')[0]}@${nd}`
            if (betaald && !lijst.some((x) => x.id === nid)) lijst = [...lijst, { ...b, id: nid, vervaldatum: nd, betaald: false }]
            if (!betaald) lijst = lijst.filter((x) => !(x.id === nid && !x.betaald))
          }
          return { ...s, betalingen: lijst }
        })
      } else {
        setData((s) => ({ ...s, [it.lijst]: s[it.lijst].map((x) => (x.id === it.id ? { ...x, klaar: !x.klaar } : x)) }))
      }
    },
    remove(it) {
      setData((s) => ({ ...s, [it.lijst]: s[it.lijst].filter((x) => x.id !== it.id) }))
    },
    add(lijst, item) {
      setData((s) => ({ ...s, [lijst]: [...s[lijst], { id: uid(lijst[0]), ...item }] }))
    },
    importeer(obj) {
      const d = normaliseer(obj)
      if (!d) return false
      setData(d)
      return true
    },
    reset() { setData(start()) },
    wisVoorbeelden() {
      setData((s) => ({
        taken: s.taken.filter((x) => !x.voorbeeld),
        betalingen: s.betalingen.filter((x) => !x.voorbeeld),
        afspraken: s.afspraken.filter((x) => !x.voorbeeld),
        projecten: s.projecten.map((p) => (p.voorbeeld ? { id: p.id, naam: p.naam, status: p.status, gedaan: [], volgende: [], vanJouNodig: [], klaarOp: null } : p)),
      }))
    },
  }), [])

  return <Ctx.Provider value={{ data, today, actions }}>{children}</Ctx.Provider>
}
