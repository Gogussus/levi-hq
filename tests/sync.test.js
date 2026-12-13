// Test het samenvoegen tussen twee apparaten met een nagebootste cloud (zelfde regels als supabase/schema.sql).
import test from 'node:test'
import assert from 'node:assert/strict'
import { allesVuil, legeMeta, naPush, pasToe, stempel, teDuwen } from '../src/lib/sync.js'

let klok = 0
const tik = () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++klok)).toISOString()
const leeg = () => ({ taken: [], betalingen: [], afspraken: [], projecten: [] })

class Cloud {
  rijen = new Map(); teller = 0
  duw(perLijst) {
    for (const [lijst, rs] of Object.entries(perLijst)) for (const r of rs) {
      const k = lijst + ':' + r.id, oud = this.rijen.get(k)
      if (oud && r.gewijzigd < oud.gewijzigd) continue // oudere wijziging: negeren
      this.rijen.set(k, { ...r, lijst, server: String(++this.teller).padStart(8, '0') })
    }
  }
  haalOp(cursor) { return [...this.rijen.values()].filter((r) => !cursor[r.lijst] || r.server >= cursor[r.lijst]) }
}
class Apparaat {
  constructor(cloud, data = leeg()) { this.cloud = cloud; this.s = { data, meta: allesVuil(data, { ...legeMeta(), gebruiker: 'u1' }) } }
  doe(fn) { this.s = stempel(this.s.data, fn(this.s.data), this.s.meta, tik()) }
  sync() {
    this.s = pasToe(this.s.data, this.s.meta, this.cloud.haalOp(this.s.meta.cursor))
    const om = teDuwen(this.s.data, this.s.meta)
    this.cloud.duw(om)
    this.s = { data: this.s.data, meta: naPush(this.s.meta, om) }
  }
  titels(l = 'taken') { return this.s.data[l].map((x) => x.titel || x.naam).sort() }
}
const taak = (id, titel, extra = {}) => ({ id, titel, klaar: false, ...extra })

test('twee apparaten voegen offline toegevoegde taken samen', () => {
  const c = new Cloud(), pc = new Apparaat(c), mac = new Apparaat(c)
  pc.doe((d) => ({ ...d, taken: [...d.taken, taak('a', 'pc-taak')] }))
  mac.doe((d) => ({ ...d, taken: [...d.taken, taak('b', 'mac-taak')] }))
  pc.sync(); mac.sync(); pc.sync()
  assert.deepEqual(pc.titels(), ['mac-taak', 'pc-taak'])
  assert.deepEqual(mac.titels(), ['mac-taak', 'pc-taak'])
  assert.equal(Object.keys(pc.s.meta.vuil).length, 0)
})

test('nieuwste wijziging aan dezelfde regel wint, andere regels blijven', () => {
  const c = new Cloud(), pc = new Apparaat(c), mac = new Apparaat(c)
  pc.doe((d) => ({ ...d, taken: [taak('a', 'een'), taak('b', 'twee')] })); pc.sync(); mac.sync()
  pc.doe((d) => ({ ...d, taken: d.taken.map((x) => (x.id === 'a' ? { ...x, titel: 'een-pc' } : x)) }))
  mac.doe((d) => ({ ...d, taken: d.taken.map((x) => (x.id === 'a' ? { ...x, titel: 'een-mac' } : x)) })) // later
  mac.doe((d) => ({ ...d, taken: d.taken.map((x) => (x.id === 'b' ? { ...x, klaar: true } : x)) }))
  mac.sync(); pc.sync(); mac.sync()
  assert.deepEqual(pc.titels(), ['een-mac', 'twee'])
  assert.deepEqual(mac.titels(), ['een-mac', 'twee'])
  assert.equal(pc.s.data.taken.find((x) => x.id === 'b').klaar, true)
})

test('een oudere offline wijziging overschrijft de cloud niet', () => {
  const c = new Cloud(), pc = new Apparaat(c), mac = new Apparaat(c)
  pc.doe((d) => ({ ...d, taken: [taak('a', 'start')] })); pc.sync(); mac.sync()
  mac.doe((d) => ({ ...d, taken: d.taken.map((x) => ({ ...x, titel: 'oud-mac' })) })) // eerst, blijft offline
  pc.doe((d) => ({ ...d, taken: d.taken.map((x) => ({ ...x, titel: 'nieuw-pc' })) })); pc.sync()
  mac.sync(); pc.sync()
  assert.deepEqual(mac.titels(), ['nieuw-pc'])
  assert.deepEqual(pc.titels(), ['nieuw-pc'])
  assert.equal(Object.keys(mac.s.meta.vuil).length, 0)
})

test('verwijderen komt op het andere apparaat aan en komt niet terug', () => {
  const c = new Cloud(), pc = new Apparaat(c), mac = new Apparaat(c)
  pc.doe((d) => ({ ...d, taken: [taak('a', 'weg'), taak('b', 'blijft')] })); pc.sync(); mac.sync()
  pc.doe((d) => ({ ...d, taken: d.taken.filter((x) => x.id !== 'a') })); pc.sync()
  mac.sync(); pc.sync(); mac.sync()
  assert.deepEqual(mac.titels(), ['blijft'])
  assert.deepEqual(pc.titels(), ['blijft'])
})

test('eerste keer inloggen: lokale startdata wijkt voor de cloud, eigen regels gaan mee omhoog', () => {
  const c = new Cloud()
  const pc = new Apparaat(c, { ...leeg(), projecten: [{ id: 'secrep', naam: 'Afstuderen SecRep', volgende: [] }] })
  pc.doe((d) => ({ ...d, projecten: d.projecten.map((p) => ({ ...p, volgende: ['Hoofdstuk 2'] })) })); pc.sync()
  const tel = new Apparaat(c, { ...leeg(), projecten: [{ id: 'secrep', naam: 'Afstuderen SecRep', volgende: [] }], taken: [taak('t', 'alleen-telefoon')] })
  tel.sync(); pc.sync()
  assert.deepEqual(tel.s.data.projecten[0].volgende, ['Hoofdstuk 2'])
  assert.deepEqual(pc.s.data.projecten[0].volgende, ['Hoofdstuk 2'])
  assert.deepEqual(pc.titels(), ['alleen-telefoon'])
})

test('wijziging tijdens het uploaden blijft klaarstaan', () => {
  const c = new Cloud(), pc = new Apparaat(c)
  pc.doe((d) => ({ ...d, taken: [taak('a', 'v1')] }))
  const om = teDuwen(pc.s.data, pc.s.meta)
  pc.doe((d) => ({ ...d, taken: d.taken.map((x) => ({ ...x, titel: 'v2' })) }))
  c.duw(om); pc.s = { data: pc.s.data, meta: naPush(pc.s.meta, om) }
  assert.equal(Object.keys(pc.s.meta.vuil).length, 1)
  pc.sync()
  assert.equal(c.rijen.get('taken:a').data.titel, 'v2')
})
