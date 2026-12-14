// Taken, betalingen en afspraken naar één vorm, zodat lijsten ze samen kunnen tonen.
export const vanTaak = (t) => ({
  soort: 'taak', lijst: 'taken', key: 't:' + t.id, id: t.id, titel: t.titel,
  datum: t.datum || null, klaar: !!t.klaar, categorie: t.categorie, project: t.project || null, voorbeeld: !!t.voorbeeld,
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
