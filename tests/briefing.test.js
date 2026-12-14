import test from 'node:test'
import assert from 'node:assert/strict'
import { briefing, BRIEFINGS } from '../src/lib/briefing.js'

const T = '2026-12-14'
const data = {
  taken: [
    { id: 't1', titel: 'Verslag statistiek', categorie: 'school', datum: '2026-12-12' },
    { id: 't2', titel: 'Boodschappen', categorie: 'privé', datum: T },
    { id: 't3', titel: 'Al gedaan', categorie: 'werk', datum: T, klaar: true },
    { id: 't4', titel: 'Voorbeeldtaak', categorie: 'werk', datum: T, voorbeeld: true },
    { id: 't5', titel: 'Tentamen', categorie: 'school', datum: '2027-01-20' },
  ],
  afspraken: [{ id: 'a1', titel: 'Tandarts', datum: T, tijd: '14:30' }, { id: 'a2', titel: 'Oud', datum: '2026-12-01' }],
  betalingen: [{ id: 'b1', titel: 'Huur', bedrag: 650, vervaldatum: '2026-12-28' }],
  projecten: [{ id: 'p1', naam: 'Rijbewijs', status: 'loopt', volgende: [{ tekst: 'Theorie boeken' }], vanJouNodig: [] }, { id: 'p2', naam: 'Af', status: 'klaar', volgende: [], vanJouNodig: [] }],
}

test('dagplanning: te laat, vandaag en afspraken; niets wat klaar, voorbij of voorbeeld is', () => {
  const t = briefing('dag', data, T)
  assert.match(t, /Te laat:\n- Verslag statistiek \(2026-12-12\) \[school\]/)
  assert.match(t, /- Tandarts \(2026-12-14 14:30\) \[afspraak\]/)
  assert.match(t, /- Boodschappen/)
  for (const weg of ['Al gedaan', 'Voorbeeldtaak', 'Oud', 'Tentamen']) assert.ok(!t.includes(weg), weg)
})

test('geld, school en projecten', () => {
  assert.match(briefing('geld', data, T), /samen €650,00[\s\S]*- Huur \(2026-12-28\) €650/)
  assert.match(briefing('school', data, T), /- Tentamen \(2027-01-20\)/)
  const p = briefing('projecten', data, T)
  assert.match(p, /- Rijbewijs: volgende: Theorie boeken; wacht op: niets/)
  assert.ok(!p.includes('- Af'))
})

test('leeg overzicht en lange lijsten', () => {
  const leeg = { taken: [], afspraken: [], betalingen: [], projecten: [] }
  for (const b of BRIEFINGS) assert.match(briefing(b.id, leeg, T), /nog niets in mijn overzicht/, b.id)
  const veel = { ...leeg, taken: Array.from({ length: 300 }, (_, i) => ({ id: 'x' + i, titel: 'Een behoorlijk lange taaknaam nummer ' + i, categorie: 'werk', datum: T })) }
  assert.ok(briefing('week', veel, T).length < 2700)
  assert.equal(briefing('onbekend', data, T), '')
})
