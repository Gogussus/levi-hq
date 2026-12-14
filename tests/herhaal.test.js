import test from 'node:test'
import assert from 'node:assert/strict'
import { vinkHerhalend } from '../src/lib/items.js'

const T = '2026-12-14'
test('routine afvinken zet de volgende klaar; terugzetten haalt hem weg', () => {
  const start = [{ id: 't1', titel: 'Sporten', datum: T, herhaling: 'wekelijks', klaar: false }, { id: 't2', titel: 'Los', datum: T, klaar: false }]
  const na = vinkHerhalend(start, 't1', 'datum', 'klaar', T, true)
  assert.deepEqual(na.map((x) => [x.id, x.datum, x.klaar]), [['t1', T, true], ['t2', T, false], ['t1@2026-12-21', '2026-12-21', false]])
  assert.deepEqual(vinkHerhalend(na, 't1', 'datum', 'klaar', T, true).map((x) => [x.id, x.klaar]), [['t1', false], ['t2', false]])
  assert.deepEqual(vinkHerhalend(start, 't2', 'datum', 'klaar', T, true).map((x) => x.klaar), [false, true])
})
test('te laat afgevinkte dagelijkse routine schuift door naar morgen; een rekening niet', () => {
  const r = vinkHerhalend([{ id: 't1', titel: 'Vitamines', datum: '2026-12-10', herhaling: 'dagelijks', klaar: false }], 't1', 'datum', 'klaar', T, true)
  assert.equal(r[1].datum, '2026-12-15')
  const b = vinkHerhalend([{ id: 'b1', titel: 'Huur', vervaldatum: '2026-11-01', herhaling: 'maandelijks', betaald: false }], 'b1', 'vervaldatum', 'betaald', T, false)
  assert.deepEqual([b[1].id, b[1].vervaldatum], ['b1@2026-12-01', '2026-12-01'])
  const keten = vinkHerhalend(r, 't1@2026-12-15', 'datum', 'klaar', '2026-12-15', true)
  assert.deepEqual(keten.map((x) => x.id), ['t1', 't1@2026-12-15', 't1@2026-12-16'])
})
