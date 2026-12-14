import { volgende } from './dates.js'

// Taken, betalingen en afspraken naar één vorm, zodat lijsten ze samen kunnen tonen.
export const vanTaak = (t) => ({
  soort: 'taak', lijst: 'taken', key: 't:' + t.id, id: t.id, titel: t.titel,
  datum: t.datum || null, klaar: !!t.klaar, categorie: t.categorie, project: t.project || null, voorbeeld: !!t.voorbeeld, herhaling: t.herhaling || 'geen',
})
export const vanBetaling = (b) => ({
  soort: 'betaling', lijst: 'betalingen', key: 'b:' + b.id, id: b.id, titel: b.titel,
  datum: b.vervaldatum || null, klaar: !!b.betaald, categorie: 'geld', bedrag: b.bedrag, herhaling: b.herhaling, voorbeeld: !!b.voorbeeld,
})
export const vanAfspraak = (a) => ({
  soort: 'afspraak', lijst: 'afspraken', key: 'a:' + a.id, id: a.id, titel: a.titel,
  datum: a.datum || null, klaar: !!a.klaar, categorie: a.categorie, tijd: a.tijd || '', voorbeeld: !!a.voorbeeld, bron: a.bron || null, vast: !!a.vast,
})

export const alles = (data) => [
  ...data.taken.map(vanTaak),
  ...data.betalingen.map(vanBetaling),
  ...data.afspraken.map(vanAfspraak),
]

// klaar | telaat | vandaag | straks | geweest
export const status = (it, t) => {
  if (it.klaar) return 'klaar'
  if (!it.datum) return 'straks'
  if (it.datum < t) return it.soort === 'afspraak' ? 'geweest' : 'telaat'
  return it.datum === t ? 'vandaag' : 'straks'
}

export const sorteer = (a, b) =>
  (a.datum || '9999').localeCompare(b.datum || '9999') ||
  (a.tijd || '99').localeCompare(b.tijd || '99') ||
  a.titel.localeCompare(b.titel)

// Afvinken van iets dat terugkomt: de volgende keer staat meteen klaar; terugzetten haalt die weer weg.
// veld = datumveld, af = vinkveld. Een routine die je te laat afvinkt schuift door tot na vandaag.
export function vinkHerhalend(lijst, id, veld, af, today, doorschuiven) {
  const b = lijst.find((x) => x.id === id)
  if (!b) return lijst
  const nu = !b[af]
  let uit = lijst.map((x) => (x.id === id ? { ...x, [af]: nu } : x))
  let nd = volgende(b[veld], b.herhaling)
  if (!nd) return uit
  const basis = String(b.id).split('@')[0]
  if (nu) {
    if (doorschuiven) for (let k = 0; nd <= today && k < 4000; k++) nd = volgende(nd, b.herhaling)
    const nid = `${basis}@${nd}`
    if (!uit.some((x) => x.id === nid)) uit = [...uit, { ...b, id: nid, [veld]: nd, [af]: false }]
  } else {
    // De eerstvolgende open kopie van dezelfde reeks na deze datum weghalen.
    const kopie = uit.filter((x) => x.id !== id && String(x.id).split('@')[0] === basis && !x[af] && x[veld] > b[veld]).sort((x, y) => x[veld].localeCompare(y[veld]))[0]
    if (kopie) uit = uit.filter((x) => x !== kopie)
  }
  return uit
}
