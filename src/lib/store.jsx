import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import seed from '../../data/levi.json'
import { todayISO } from './dates.js'
import { vinkHerhalend } from './items.js'
import { LIJSTEN, allesVuil, legeMeta, naPush, pasToe, stempel, teDuwen } from './sync.js'
import * as agenda from './agenda.js'
import { verwerkLive, voegSamen } from './chats.js'
import { isNieuwer, zetAntwoord } from './team.js'
import { bewaarConfig, controleerConfig, duw, foutTekst, haalClient, haalOp, leesConfig, luister } from './cloud.js'

const KEY = 'levi-hq:v1'
const KEY_SYNC = 'levi-hq:sync'

const normaliseer = (d) => {
  if (!d || typeof d !== 'object' || !LIJSTEN.some((k) => Array.isArray(d[k]))) return null
  const uit = {}
  for (const k of LIJSTEN) uit[k] = Array.isArray(d[k]) ? d[k].filter((x) => x && typeof x === 'object' && x.id != null) : []
  // Oude verzonnen voorbeelden worden automatisch verwijderd.
  for (const k of ['taken', 'betalingen', 'afspraken']) uit[k] = uit[k].filter((x) => !x.voorbeeld)
  // AI-gesprekken staan in dezelfde lijst als projecten (soort 'chat'), zodat ze zonder extra tabel meesynchroniseren.
  if (Array.isArray(d.chats)) uit.projecten = [...uit.projecten.filter((p) => p.soort !== 'chat'), ...d.chats.filter((c) => c && typeof c === 'object' && c.id != null).map((c) => ({ ...c, soort: 'chat' }))]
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
const isChat = (p) => p?.soort === 'chat'
const isTeam = (p) => p?.soort === 'team'
// Regels in de projectenlijst die geen project zijn (AI-gesprekken en het agentteam): die blijven altijd bewaard.
const isExtra = (p) => isChat(p) || isTeam(p)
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
      if (it.soort === 'betaling') muteer((s) => ({ ...s, betalingen: vinkHerhalend(s.betalingen, it.id, 'vervaldatum', 'betaald', todayISO(), false) }))
      else if (it.lijst === 'taken') muteer((s) => ({ ...s, taken: vinkHerhalend(s.taken, it.id, 'datum', 'klaar', todayISO(), true) }))
      else muteer((s) => ({ ...s, [it.lijst]: s[it.lijst].map((x) => (x.id === it.id ? { ...x, klaar: !x.klaar } : x)) }))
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
          if (o && o.titel === it.titel && o.datum === it.datum && (o.tijd || '') === it.tijd && !!o.vast === !!it.vast && (!it.categorie || o.categorie === it.categorie)) return o
          anders = true
          return { id: it.id, titel: it.titel, categorie: it.categorie || o?.categorie || 'privé', datum: it.datum, tijd: it.tijd, klaar: !!o?.klaar, bron: 'agenda', vast: !!it.vast }
        })
        return anders ? { ...s, afspraken: [...s.afspraken.filter((a) => a.bron !== 'agenda'), ...nieuw] } : s
      })
    },
    importeer(obj) {
      const d = normaliseer(obj)
      if (!d) return false
      // Staan er geen AI-gesprekken in het bestand, dan blijven die van nu bewaard.
      muteer((s) => ({ ...d, projecten: [...d.projecten.filter((p) => !isTeam(p)), ...s.projecten.filter(Array.isArray(obj.chats) ? isTeam : isExtra)] }))
      return true
    },
    // Je prompts en ideeën blijven staan, ook als je de rest terugzet.
    reset() { muteer((s) => { const d = start(); return { ...d, projecten: [...d.projecten, ...s.projecten.filter(isExtra)] } }) },
    // Gesprekken uit een export van Claude of ChatGPT samenvoegen met wat er al staat.
    chatsImport(nieuw) {
      const r = voegSamen(ref.current.data.projecten.filter(isChat), nieuw)
      muteer((s) => ({ ...s, projecten: [...s.projecten.filter((p) => !isChat(p)), ...r.lijst] }))
      return r
    },
    // Agentteam: de stand uit team.json (alleen als die nieuwer is) en jouw antwoorden, in één regel die meesynchroniseert.
    teamZet(team) {
      const oud = ref.current.data.projecten.find(isTeam)
      if (!isNieuwer(team, oud?.team)) return false
      muteer((s) => ({ ...s, projecten: s.projecten.some(isTeam) ? s.projecten.map((p) => (isTeam(p) ? { ...p, team } : p)) : [...s.projecten, { id: 'agentteam', soort: 'team', naam: 'Agentteam', team, antwoorden: [] }] }))
      return true
    },
    teamAntwoord(id, keuze) {
      muteer((s) => {
        const rij = s.projecten.find(isTeam)
        if (!rij) return s
        const nieuw = zetAntwoord(rij.antwoorden || [], rij.team, id, keuze)
        return nieuw === (rij.antwoorden || []) ? s : { ...s, projecten: s.projecten.map((p) => (isTeam(p) ? { ...p, antwoorden: nieuw } : p)) }
      })
    },
    // Live: wat het Claude- of ChatGPT-venster in HQ laat zien bijwerken in het overzicht.
    chatsLive(bron, snap) {
      const oud = ref.current.data.projecten.filter(isChat), nieuw = verwerkLive(oud, bron, snap)
      if (nieuw === oud) return false
      muteer((s) => ({ ...s, projecten: [...s.projecten.filter((p) => !isChat(p)), ...verwerkLive(s.projecten.filter(isChat), bron, snap)] }))
      return true
    },
    // Elke prompt die je via HQ verstuurt (en elk los idee) wordt bewaard.
    logPrompt(bron, tekst) {
      const t = String(tekst || '').trim()
      if (!t) return
      const nu = new Date().toISOString()
      if (ref.current.data.projecten.some((p) => isChat(p) && p.prompts?.[0] === t.slice(0, 4000) && (p.gewijzigd || '').slice(0, 10) === nu.slice(0, 10))) return
      muteer((s) => ({ ...s, projecten: [...s.projecten, { id: uid('c'), soort: 'chat', bron, naam: t.replace(/\s+/g, ' ').slice(0, 80), url: null, gemaakt: nu, gewijzigd: nu, aantal: 1, prompts: [t.slice(0, 4000)], status: 'bezig', project: null, weg: false }] }))
    },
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
  // Schermen zien projecten en AI-gesprekken als twee aparte lijsten.
  const zicht = useMemo(() => { const t = staat.data.projecten.find(isTeam); return { ...staat.data, projecten: staat.data.projecten.filter((p) => !isExtra(p)), chats: staat.data.projecten.filter(isChat), team: t?.team || null, antwoorden: t?.antwoorden || [] } }, [staat.data])
  const waarde = useMemo(() => ({ data: zicht, today, actions, cloud: { ...cloud, wacht }, cloudActions }), [zicht, today, actions, cloud, wacht, cloudActions])
  return <Ctx.Provider value={waarde}>{children}</Ctx.Provider>
}
