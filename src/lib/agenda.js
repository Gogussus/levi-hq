// Koppeling met je agenda vanuit de desktop-app: ophalen, aanmaken, wijzigen en verwijderen.
// Het hoofdproces doet het netwerk; hier wordt de agenda-inhoud gelezen en geschreven.
import { addDays, todayISO } from './dates.js'
import { agendaItems, maakIcs, wijzigIcs } from './ical.js'

const hq = typeof window !== 'undefined' ? window.hq : null
const kaart = new Map() // id -> { href, vast }  (alleen in het geheugen)
const staat = { schrijf: false, geladen: false }
export const agendaStaat = () => staat
export const meld = (tekst) => window.dispatchEvent(new CustomEvent('hq:melding', { detail: tekst }))
const plat = (iso) => iso.replace(/-/g, '')

// Alles ophalen en in de opslag zetten. Geeft { aantal } of { fout } terug.
export async function ververs(actions) {
  if (!hq?.agendaHaal) return { aantal: 0 }
  const s = await hq.agendaStatus()
  staat.schrijf = !!s.caldav
  if (!s.caldav && !s.links.length) { staat.geladen = true; return { aantal: 0, leeg: true } }
  const nu = todayISO(), van = addDays(nu, -14), tot = addDays(nu, 183)
  const r = await hq.agendaHaal({ van: plat(van), tot: plat(tot) })
  // Lukt er iets niet (geen internet), dan niets weggooien.
  if (r.caldav && !r.caldav.ok) return { fout: r.caldav.fout || 'Agenda ophalen is mislukt. Is er internet?' }
  if (r.links.some((x) => !x.ok)) return { fout: 'Een deellink kon niet worden opgehaald.' }
  const items = new Map()
  // Een link van Brightspace (school) komt onder School te staan.
  r.links.forEach((x, i) => {
    const school = /brightspace|d2l/i.test(s.links[i] || '')
    for (const it of agendaItems(x.tekst, van, tot)) items.set(it.id, { ...it, vast: true, ...(school ? { categorie: 'school' } : {}) })
  })
  kaart.clear()
  for (const stuk of r.caldav?.stukken || []) for (const it of agendaItems(stuk.tekst, van, tot)) {
    items.set(it.id, { ...it, vast: it.herhaalt || it.meerdaags })
    kaart.set(it.id, { href: stuk.href, vast: it.herhaalt || it.meerdaags })
  }
  staat.geladen = true
  actions.zetAgenda([...items.values()])
  return { aantal: items.size }
}

export const kanWijzigen = (id) => { const k = kaart.get(id); return !!k && !k.vast }
const WAAROM = 'Deze afspraak wijzig je in je agenda-app.'
export const waaromNiet = (rec) => (!hq?.agendaSchrijf ? 'Agenda-afspraken wijzig je in de desktop-app of in je agenda-app.' : rec?.vast ? 'Herhalende en meerdaagse afspraken wijzig je in je agenda-app.' : !staat.geladen ? 'De agenda wordt nog geladen. Probeer het zo opnieuw.' : WAAROM)

export async function maak({ titel, datum, tijd }) {
  const uid = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`).toUpperCase()
  const r = await hq.agendaSchrijf({ naam: uid, tekst: maakIcs({ uid, titel, datum, tijd }) })
  return !!r.ok
}
export async function wijzig(id, velden) {
  const k = kaart.get(id)
  if (!k || k.vast) return false
  const huidig = await hq.agendaLees(k.href)
  if (!huidig.ok) return false
  const tekst = wijzigIcs(huidig.tekst, velden)
  if (!tekst) return false
  return !!(await hq.agendaSchrijf({ href: k.href, tekst, etag: huidig.etag })).ok
}
export async function verwijder(id) {
  const k = kaart.get(id)
  if (!k || k.vast) return false
  return !!(await hq.agendaWis(k.href)).ok
}
