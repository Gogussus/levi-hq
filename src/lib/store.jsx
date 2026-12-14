import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import seed from '../../data/levi.json'
import { todayISO, volgende } from './dates.js'
import { LIJSTEN, allesVuil, legeMeta, naPush, pasToe, stempel, teDuwen } from './sync.js'
import * as agenda from './agenda.js'
import { bewaarConfig, controleerConfig, duw, foutTekst, haalClient, haalOp, leesConfig, luister } from './cloud.js'

const KEY = 'levi-hq:v1'
const KEY_SYNC = 'levi-hq:sync'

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
  let data = null, meta = null
  try { const raw = localStorage.getItem(KEY); if (raw) data = normaliseer(JSON.parse(raw)) } catch {}
  try { const m = JSON.parse(localStorage.getItem(KEY_SYNC) || 'null'); if (m && typeof m.vuil === 'object') meta = { ...legeMeta(), ...m } } catch {}
  return { data: data || start(), meta: meta || legeMeta() }
}
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ children }) {
  const [staat, setStaat] = useState(laad)
  const ref = useRef(staat)
  const [today, setToday] = useState(todayISO)
  const [cloud, setCloud] = useState(() => ({ ingesteld: !!leesConfig(), vast: !!leesConfig()?.vast, email: null, status: 'uit', fout: '', laatst: null }))
  const sessie = useRef({ sb: null, uid: null, bezig: false, opnieuw: false, timer: 0, stop: null })

  // Eén plek waar de staat verandert, zodat de synchronisatie altijd de laatste versie ziet.
  const zet = (fn) => {
    const nieuw = fn(ref.current)
    if (nieuw === ref.current) return
    ref.current = nieuw
    setStaat(nieuw)
    try { localStorage.setItem(KEY, JSON.stringify(nieuw.data)); localStorage.setItem(KEY_SYNC, JSON.stringify(nieuw.meta)) } catch {}
  }
  // Lokale wijziging: stempelen en klaarzetten voor de cloud.
  const muteer = (fn) => {
    zet((s) => {
      const data = fn(s.data)
      if (data === s.data) return s
      const r = stempel(s.data, data, s.meta)
      return r.data === s.data ? s : r
    })
    plan(800)
  }

  const sync = async () => {
    const z = sessie.current
    if (!z.sb || !z.uid) return
    if (z.bezig) { z.opnieuw = true; return }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setCloud((c) => ({ ...c, status: 'offline' })); return }
    z.bezig = true
    setCloud((c) => ({ ...c, status: 'bezig', fout: '' }))
    try {
      do {
        z.opnieuw = false
        const rijen = await haalOp(z.sb, ref.current.meta.cursor)
        if (!sessie.current.uid) return
        zet((s) => { const r = pasToe(s.data, s.meta, rijen); return { data: r.data, meta: r.meta } })
        const omhoog = teDuwen(ref.current.data, ref.current.meta)
        if (Object.keys(omhoog).length) {
          await duw(z.sb, omhoog)
          zet((s) => ({ data: s.data, meta: naPush(s.meta, omhoog) }))
        }
      } while (z.opnieuw)
      setCloud((c) => ({ ...c, status: 'ok', fout: '', laatst: Date.now() }))
    } catch (e) {
      const offline = /Failed to fetch|NetworkError|network/i.test(String(e?.message || e))
      setCloud((c) => ({ ...c, status: offline ? 'offline' : 'fout', fout: offline ? '' : foutTekst(e) }))
    } finally { z.bezig = false }
  }
  const plan = (ms) => {
    const z = sessie.current
    if (!z.uid) return
    clearTimeout(z.timer)
    z.timer = setTimeout(sync, ms)
  }

  const koppel = async () => {
    const z = sessie.current
    z.stop?.(); z.stop = null
    const sb = await haalClient()
    z.sb = sb
    if (!sb) { z.uid = null; setCloud((c) => ({ ...c, ingesteld: false, email: null, status: 'uit' })); return }
    const aan = (s) => {
      const gebruiker = s?.user || null
      if ((gebruiker?.id || null) === z.uid) return
      z.luister?.(); z.luister = null
      z.uid = gebruiker?.id || null
      setCloud((c) => ({ ...c, ingesteld: true, email: gebruiker?.email || null, status: gebruiker ? c.status : 'uit', fout: '' }))
      if (!gebruiker) return
      // Eerste keer op dit apparaat (of ander account): alles wat hier staat samenvoegen met de cloud.
      if (ref.current.meta.gebruiker !== gebruiker.id) zet((s2) => ({ data: s2.data, meta: allesVuil(s2.data, { ...legeMeta(), gebruiker: gebruiker.id }) }))
      z.luister = luister(sb, gebruiker.id, () => plan(300))
      sync()
    }
    const { data } = sb.auth.onAuthStateChange((_e, s) => setTimeout(() => aan(s), 0))
    z.stop = () => { data.subscription.unsubscribe(); z.luister?.(); z.luister = null }
    setCloud((c) => ({ ...c, ingesteld: true }))
    try { aan((await sb.auth.getSession()).data.session) } catch {}
  }

  useEffect(() => {
    koppel()
    const nu = () => { if (!document.hidden) plan(200) }
    const iv = setInterval(() => { if (!document.hidden) plan(0) }, 60000)
    window.addEventListener('online', nu)
    window.addEventListener('offline', nu)
    document.addEventListener('visibilitychange', nu)
    return () => { clearInterval(iv); window.removeEventListener('online', nu); window.removeEventListener('offline', nu); document.removeEventListener('visibilitychange', nu); sessie.current.stop?.() }
  }, []) // eslint-disable-line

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
        muteer((s) => {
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
        muteer((s) => ({ ...s, [it.lijst]: s[it.lijst].map((x) => (x.id === it.id ? { ...x, klaar: !x.klaar } : x)) }))
      }
    },
    remove(it) {
      const rec = it.lijst === 'afspraken' ? ref.current.data.afspraken.find((x) => x.id === it.id) : null
      if (rec?.bron === 'agenda') {
        // Afspraak uit je agenda: daar verwijderen, daarna opnieuw ophalen.
        if (!agenda.kanWijzigen(rec.id)) { agenda.meld(agenda.waaromNiet(rec)); return }
        agenda.verwijder(rec.id).then((ok) => { if (!ok) agenda.meld('Verwijderen uit je agenda is mislukt.'); agenda.ververs(actions) })
      }
      muteer((s) => ({ ...s, [it.lijst]: s[it.lijst].filter((x) => x.id !== it.id) }))
    },
    add(lijst, item) {
      const id = uid(lijst[0])
      muteer((s) => ({ ...s, [lijst]: [...s[lijst], { id, ...item }] }))
      return id
    },
    // Eén regel aanpassen. patch mag ook een functie zijn: (oud) => nieuw.
    update(lijst, id, patch) {
      const rec = lijst === 'afspraken' ? ref.current.data.afspraken.find((x) => x.id === id) : null
      if (rec?.bron === 'agenda') {
        const nieuw = { ...rec, ...(typeof patch === 'function' ? patch(rec) : patch) }
        if (nieuw.titel !== rec.titel || nieuw.datum !== rec.datum || (nieuw.tijd || '') !== (rec.tijd || '')) {
          if (!agenda.kanWijzigen(rec.id)) { agenda.meld(agenda.waaromNiet(rec)); return }
          agenda.wijzig(rec.id, { titel: nieuw.titel, datum: nieuw.datum, tijd: nieuw.tijd || '' }).then((ok) => { if (!ok) agenda.meld('Wijzigen in je agenda is mislukt.'); agenda.ververs(actions) })
        }
      }
      muteer((s) => ({ ...s, [lijst]: s[lijst].map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch), id: x.id } : x)) }))
    },
    // Van soort wisselen bij bewerken (taak <-> afspraak <-> betaling).
    verplaats(vanLijst, id, naarLijst, item) {
      muteer((s) => ({ ...s, [vanLijst]: s[vanLijst].filter((x) => x.id !== id), [naarLijst]: [...s[naarLijst], { id: uid(naarLijst[0]), ...item }] }))
    },
    // Afspraken uit een gekoppelde agenda: de set wordt vervangen, afvinken blijft bewaard.
    zetAgenda(items) {
      muteer((s) => {
        const oud = s.afspraken.filter((a) => a.bron === 'agenda')
        const was = new Map(oud.map((a) => [a.id, a]))
        let anders = oud.length !== items.length
        const nieuw = items.map((it) => {
          const o = was.get(it.id)
          if (o && o.titel === it.titel && o.datum === it.datum && (o.tijd || '') === it.tijd && !!o.vast === !!it.vast) return o
          anders = true
          return { id: it.id, titel: it.titel, categorie: o?.categorie || 'privé', datum: it.datum, tijd: it.tijd, klaar: !!o?.klaar, bron: 'agenda', vast: !!it.vast }
        })
        return anders ? { ...s, afspraken: [...s.afspraken.filter((a) => a.bron !== 'agenda'), ...nieuw] } : s
      })
    },
    importeer(obj) {
      const d = normaliseer(obj)
      if (!d) return false
      muteer(() => d)
      return true
    },
    reset() { muteer(() => start()) },
  }), []) // eslint-disable-line

  const cloudActions = useMemo(() => ({
    async stelIn(url, key) {
      const c = controleerConfig(url, key)
      if (c.fout) return c.fout
      bewaarConfig(c)
      await koppel()
      return ''
    },
    async ontkoppel() {
      try { await sessie.current.sb?.auth.signOut() } catch {}
      bewaarConfig(null)
      await koppel()
    },
    async login(email, wachtwoord) {
      const sb = sessie.current.sb
      if (!sb) return 'Vul eerst de Project URL en de anon public key in.'
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: wachtwoord })
      return error ? foutTekst(error) : ''
    },
    async registreer(email, wachtwoord) {
      const sb = sessie.current.sb
      if (!sb) return 'Vul eerst de Project URL en de anon public key in.'
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password: wachtwoord, options: { emailRedirectTo: 'https://gogussus.github.io/levi-hq/' } })
      if (error) return foutTekst(error)
      return data.session ? '' : 'Account gemaakt. Bevestig je e-mailadres via de mail van Supabase en log daarna in.'
    },
    async logout() { try { await sessie.current.sb?.auth.signOut() } catch {} },
    syncNu() { sync() },
  }), []) // eslint-disable-line

  const wacht = Object.keys(staat.meta.vuil).length
  const waarde = useMemo(() => ({ data: staat.data, today, actions, cloud: { ...cloud, wacht }, cloudActions }), [staat, today, actions, cloud, wacht, cloudActions])
  return <Ctx.Provider value={waarde}>{children}</Ctx.Provider>
}
