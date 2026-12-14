import test from 'node:test'
import assert from 'node:assert/strict'
import { leesRegels } from '../src/lib/snel.js'

const T = '2026-12-14' // maandag

test('taken met en zonder datum', () => {
  const r = leesRegels('Verslag inleveren 15-1\n- Boek lezen\nPresentatie vrijdag\n\nMail docent morgen\nScriptie 3 maart 2027\nOpdracht 20 dec', 'taak', T)
  assert.deepEqual(r.map((x) => [x.titel, x.datum]), [
    ['Verslag inleveren', '2027-01-15'], ['Boek lezen', null], ['Presentatie', '2026-12-18'],
    ['Mail docent', '2026-12-15'], ['Scriptie', '2027-03-03'], ['Opdracht', '2026-12-20'],
  ])
})

test('een woord dat op een dag lijkt blijft titel', () => {
  assert.deepEqual(leesRegels('Vrijdag\nBellen met ma', 'taak', T).map((x) => [x.titel, x.datum]), [['Vrijdag', null], ['Bellen met', '2026-12-21']])
  assert.equal(leesRegels('Tentamen 31-2', 'taak', T)[0].titel, 'Tentamen 31-2')
})

test('afspraken met tijd', () => {
  const r = leesRegels('Tandarts 16-12 14:30\nSporten woensdag om 19.00\nVerjaardag oma 2-1', 'afspraak', T)
  assert.deepEqual(r.map((x) => [x.titel, x.datum, x.tijd]), [['Tandarts', '2026-12-16', '14:30'], ['Sporten', '2026-12-16', '19:00'], ['Verjaardag oma', '2027-01-02', '']])
})

test('vaste lasten', () => {
  const r = leesRegels('Huur 650 1\nSpotify 10,99 20\nSportschool € 29.95\nZorgverzekering 148,50 op de 28e\nIets zonder bedrag', 'betaling', T)
  assert.deepEqual(r.map((x) => [x.titel, x.bedrag, x.vervaldatum]), [
    ['Huur', 650, '2027-01-01'], ['Spotify', 10.99, '2026-12-20'], ['Sportschool', 29.95, null], ['Zorgverzekering', 148.5, '2026-12-28'], ['Iets zonder bedrag', 0, null],
  ])
  assert.ok(r.every((x) => x.herhaling === 'maandelijks' && x.betaald === false))
})

test('routines: elke dag, elke week, elke maandag', () => {
  const r = leesRegels('Vitamines elke dag\nSporten elke woensdag\nKamer opruimen wekelijks\nBanden oppompen elke maand\nElke dag\nBellen met elke klant', 'taak', T)
  assert.deepEqual(r.map((x) => [x.titel, x.datum, x.herhaling]), [
    ['Vitamines', T, 'dagelijks'], ['Sporten', '2026-12-16', 'wekelijks'], ['Kamer opruimen', T, 'wekelijks'], ['Banden oppompen', T, 'maandelijks'],
    ['Elke dag', null, undefined], ['Bellen met elke klant', null, undefined],
  ])
})
