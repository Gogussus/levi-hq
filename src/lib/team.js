// Agentteam: leest team.json (geschreven door de agents) en houdt jouw antwoorden bij.
// Contract v1, afgesproken met de sessie die het team bouwt:
//   team.json       { versie, bijgewerkt, project, agents[], beslissingen[], gedaan[], volgende[], cijfers{} }
//   antwoorden.json [{ id, keuze, op, notitie }]   (schrijft alleen Levi HQ)
const ID = { test: (v) => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v) }
const txt = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')
const tijd = (v) => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v.slice(0, 30) : null)
const STATUS = ['ok', 'let-op', 'fout', 'wacht']

// Alles wat niet aan het contract voldoet valt weg; lengtes zijn begrensd. Geeft null bij een onbruikbaar bestand.
export function leesTeam(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.versie !== 1) return null
  const lijst = (v, max) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, max) : [])
  const cijfers = {}
  if (j.cijfers && typeof j.cijfers === 'object') for (const [k, v] of Object.entries(j.cijfers).slice(0, 8)) if (/^[A-Za-z][A-Za-z0-9]{0,30}$/.test(k) && (typeof v === 'number' ? isFinite(v) : typeof v === 'boolean')) cijfers[k] = v
  return {
    versie: 1, bijgewerkt: tijd(j.bijgewerkt), project: txt(j.project, 60),
    agents: lijst(j.agents, 30).filter((a) => ID.test(a.id)).map((a) => ({ id: a.id, naam: txt(a.naam, 60) || a.id, afdeling: txt(a.afdeling, 40), taak: txt(a.taak, 160), ritme: txt(a.ritme, 40), laatsteRun: tijd(a.laatsteRun), status: STATUS.includes(a.status) ? a.status : 'wacht', regel: txt(a.regel, 200) })),
    beslissingen: lijst(j.beslissingen, 50).filter((b) => ID.test(b.id) && txt(b.titel, 1)).map((b) => {
      const opties = (Array.isArray(b.opties) ? b.opties : []).map((o) => txt(o, 24)).filter(Boolean).slice(0, 4)
      return { id: b.id, titel: txt(b.titel, 140), toelichting: txt(b.toelichting, 300), opties: opties.length >= 2 ? opties : ['Ja', 'Nee'], advies: txt(b.advies, 24), agent: ID.test(b.agent) ? b.agent : '', sinds: tijd(b.sinds), vervalt: tijd(b.vervalt), status: b.status === 'beantwoord' ? 'beantwoord' : 'open' }
    }),
    gedaan: lijst(j.gedaan, 50).filter((g) => txt(g.tekst, 1)).map((g) => ({ datum: /^\d{4}-\d{2}-\d{2}$/.test(g.datum) ? g.datum : '', tekst: txt(g.tekst, 200), agent: ID.test(g.agent) ? g.agent : '' })),
    volgende: lijst(j.volgende, 30).filter((g) => txt(g.tekst, 1)).map((g) => ({ tekst: txt(g.tekst, 200), agent: ID.test(g.agent) ? g.agent : '' })),
    cijfers,
  }
}

// Een ouder bestand overschrijft nooit een nieuwere stand.
export const isNieuwer = (nieuw, oud) => !!nieuw && (!oud || (nieuw.bijgewerkt || '') > (oud.bijgewerkt || '') || ((nieuw.bijgewerkt || '') === (oud.bijgewerkt || '') && JSON.stringify(nieuw) !== JSON.stringify(oud)))

// Open = de agents wachten nog én jij hebt nog niet gekozen.
export function beslissingen(team, antwoorden = []) {
  const gekozen = new Map(antwoorden.map((a) => [a.id, a]))
  const alle = (team?.beslissingen || []).map((b) => ({ ...b, antwoord: gekozen.get(b.id) || null }))
  return { open: alle.filter((b) => b.status === 'open' && !b.antwoord), wacht: alle.filter((b) => b.status === 'open' && b.antwoord), alle }
}

// Jouw keuze vastleggen (of intrekken met keuze null). Antwoorden op verdwenen beslissingen worden opgeruimd.
export function zetAntwoord(antwoorden, team, id, keuze, nu = new Date().toISOString()) {
  const b = (team?.beslissingen || []).find((x) => x.id === id)
  if (!b || (keuze != null && !b.opties.includes(keuze))) return antwoorden
  const bestaat = new Set((team?.beslissingen || []).map((x) => x.id))
  const rest = antwoorden.filter((a) => a.id !== id && bestaat.has(a.id))
  return keuze == null ? rest : [...rest, { id, keuze, op: nu, notitie: '' }]
}

// Wat er in antwoorden.json komt.
export const alsBestand = (antwoorden) => (Array.isArray(antwoorden) ? antwoorden : []).filter((a) => a && ID.test(a.id) && typeof a.keuze === 'string').slice(0, 200).map((a) => ({ id: a.id, keuze: a.keuze.slice(0, 24), op: tijd(a.op) || '', notitie: txt(a.notitie, 300) }))
