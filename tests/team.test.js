import test from 'node:test'
import assert from 'node:assert/strict'
import { alsBestand, beslissingen, isNieuwer, leesTeam, zetAntwoord } from '../src/lib/team.js'

const ruw = {
  versie: 1, bijgewerkt: '2026-12-14T06:00:00Z', project: 'voorbeeldwinkel',
  agents: [{ id: 'site-wachter', naam: 'Site-wachter', afdeling: 'Techniek', taak: 'Kijkt of de site werkt', ritme: 'elk uur', laatsteRun: '2026-12-14T05:00:00Z', status: 'ok', regel: 'Alles werkt.' }, { id: 'FOUT ID', naam: 'x' }, { id: 'geld', status: 'raar' }],
  beslissingen: [
    { id: 'korting-december', titel: 'Kortingsactie in december?', toelichting: 'Tien procent op alles.', opties: ['Ja', 'Nee'], advies: 'Ja', agent: 'geld', sinds: '2026-12-13T10:00:00Z', vervalt: null, status: 'open' },
    { id: 'nieuwe-foto', titel: 'Nieuwe productfoto gebruiken?', opties: ['Alleen één'], status: 'open' },
    { id: 'oud', titel: 'Al geregeld', opties: ['Ja', 'Nee'], status: 'beantwoord' },
    { id: 'x'.repeat(61), titel: 'Te lang id' }, { titel: 'Geen id' },
  ],
  gedaan: [{ datum: '2026-12-13', tekst: 'Voorraad geteld', agent: 'geld' }, { datum: 'gisteren', tekst: 'Mail beantwoord' }],
  volgende: [{ tekst: 'Nieuwsbrief klaarzetten', agent: 'site-wachter' }],
  cijfers: { siteOnline: true, klanten: 3, omzetMaand: 120.5, 'rare sleutel!': 1, tekst: 'nee' },
}

test('team.json lezen: alleen wat aan het contract voldoet, met veilige standaardwaarden', () => {
  const t = leesTeam(ruw)
  assert.deepEqual(t.agents.map((a) => [a.id, a.naam, a.status]), [['site-wachter', 'Site-wachter', 'ok'], ['geld', 'geld', 'wacht']])
  assert.deepEqual(t.beslissingen.map((b) => [b.id, b.opties.join('/'), b.status]), [['korting-december', 'Ja/Nee', 'open'], ['nieuwe-foto', 'Ja/Nee', 'open'], ['oud', 'Ja/Nee', 'beantwoord']])
  assert.deepEqual(t.gedaan.map((g) => g.datum), ['2026-12-13', ''])
  assert.deepEqual(t.cijfers, { siteOnline: true, klanten: 3, omzetMaand: 120.5 })
  for (const fout of [null, [], 'x', { versie: 2 }, {}]) assert.equal(leesTeam(fout), null)
  assert.equal(leesTeam({ versie: 1 }).agents.length, 0)
  assert.equal(leesTeam({ ...ruw, beslissingen: [{ id: 'a', titel: 'T'.repeat(500), toelichting: 'x'.repeat(900) }] }).beslissingen[0].toelichting.length, 300)
})

test('antwoorden: kiezen, wijzigen, intrekken; alleen geldige opties', () => {
  const t = leesTeam(ruw)
  let a = zetAntwoord([], t, 'korting-december', 'Ja', '2026-12-14T07:00:00Z')
  assert.deepEqual(a, [{ id: 'korting-december', keuze: 'Ja', op: '2026-12-14T07:00:00Z', notitie: '' }])
  assert.deepEqual(beslissingen(t, a).open.map((b) => b.id), ['nieuwe-foto'])
  assert.deepEqual(beslissingen(t, a).wacht.map((b) => [b.id, b.antwoord.keuze]), [['korting-december', 'Ja']])
  assert.equal(zetAntwoord(a, t, 'korting-december', 'Misschien'), a)
  assert.equal(zetAntwoord(a, t, 'bestaat-niet', 'Ja'), a)
  a = zetAntwoord(a, t, 'korting-december', 'Nee', 'later')
  assert.deepEqual(a.map((x) => x.keuze), ['Nee'])
  assert.deepEqual(zetAntwoord([...a, { id: 'verdwenen', keuze: 'Ja' }], t, 'korting-december', null), [])
  assert.deepEqual(alsBestand([{ id: 'korting-december', keuze: 'Ja', op: '2026-12-14T07:00:00Z' }, { id: 'FOUT', keuze: 'Ja' }, null]), [{ id: 'korting-december', keuze: 'Ja', op: '2026-12-14T07:00:00Z', notitie: '' }])
})

test('een ouder bestand overschrijft geen nieuwere stand', () => {
  const nu = leesTeam(ruw), oud = leesTeam({ ...ruw, bijgewerkt: '2026-12-13T06:00:00Z' }), later = leesTeam({ ...ruw, bijgewerkt: '2026-12-15T06:00:00Z' })
  assert.deepEqual([isNieuwer(nu, null), isNieuwer(oud, nu), isNieuwer(later, nu), isNieuwer(nu, nu), isNieuwer(null, nu)], [true, false, true, false, false])
})
