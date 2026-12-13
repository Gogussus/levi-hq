// Kern van de synchronisatie: pure functies, zonder netwerk, zodat ze los te testen zijn.
//
// - Elke regel krijgt bij een wijziging een tijdstempel `u`.
// - `meta.vuil` onthoudt wat nog naar de cloud moet (ook verwijderingen), dus offline werkt alles door.
// - Samenvoegen gaat per regel: de nieuwste wijziging wint. Twee apparaten die verschillende
//   regels aanpassen, raken dus niets kwijt.
export const LIJSTEN = ['taken', 'betalingen', 'afspraken', 'projecten']
export const legeMeta = () => ({ vuil: {}, cursor: {}, gebruiker: null })
const sleutel = (lijst, id) => `${lijst}:${id}`

// Vergelijk oud en nieuw na een lokale wijziging: stempel wat veranderde en markeer het als vuil.
export function stempel(oud, nieuw, meta, nu = new Date().toISOString()) {
  const vuil = { ...meta.vuil }
  const uit = {}
  let anders = false
  for (const l of LIJSTEN) {
    const was = new Map((oud[l] || []).map((x) => [x.id, x]))
    uit[l] = (nieuw[l] || []).map((x) => {
      const o = was.get(x.id)
      was.delete(x.id)
      if (o === x) return x
      anders = true
      vuil[sleutel(l, x.id)] = { u: nu }
      return { ...x, u: nu }
    })
    for (const id of was.keys()) { anders = true; vuil[sleutel(l, id)] = { u: nu, weg: true } }
  }
  return anders ? { data: uit, meta: { ...meta, vuil } } : { data: oud, meta }
}

// Alles wat lokaal staat klaarzetten om te uploaden (eerste keer inloggen op dit apparaat).
// Zonder eigen tijdstempel verliest een lokale regel het van wat al in de cloud staat.
export function allesVuil(data, meta) {
  const vuil = { ...meta.vuil }
  for (const l of LIJSTEN) for (const x of data[l] || []) {
    const k = sleutel(l, x.id)
    if (!vuil[k]) vuil[k] = { u: x.u || '1970-01-01T00:00:00.000Z' }
  }
  return { ...meta, vuil }
}

// Wijzigingen uit de cloud verwerken. rijen: [{ lijst, id, data, verwijderd, gewijzigd, server }]
export function pasToe(data, meta, rijen) {
  if (!rijen.length) return { data, meta }
  const vuil = { ...meta.vuil }, cursor = { ...meta.cursor }
  const kaart = {}
  for (const l of LIJSTEN) kaart[l] = new Map((data[l] || []).map((x) => [x.id, x]))
  let anders = false
  for (const r of rijen) {
    if (!kaart[r.lijst]) continue
    if (r.server && (!cursor[r.lijst] || r.server > cursor[r.lijst])) cursor[r.lijst] = r.server
    const k = sleutel(r.lijst, r.id), lokaal = vuil[k]
    if (lokaal && lokaal.u > r.gewijzigd) continue // lokale wijziging is nieuwer: die gaat straks omhoog
    delete vuil[k]
    if (r.verwijderd) { if (kaart[r.lijst].delete(r.id)) anders = true }
    else {
      const huidig = kaart[r.lijst].get(r.id)
      if (huidig && huidig.u === r.gewijzigd) continue // al gelijk
      kaart[r.lijst].set(r.id, { ...r.data, id: r.id, u: r.gewijzigd })
      anders = true
    }
  }
  if (!anders) return { data, meta: { ...meta, vuil, cursor } }
  const uit = {}
  for (const l of LIJSTEN) uit[l] = [...kaart[l].values()]
  return { data: uit, meta: { ...meta, vuil, cursor } }
}

// Wat moet er omhoog? Per lijst een reeks rijen.
export function teDuwen(data, meta) {
  const uit = {}
  for (const [k, v] of Object.entries(meta.vuil)) {
    const i = k.indexOf(':'), lijst = k.slice(0, i), id = k.slice(i + 1)
    if (!LIJSTEN.includes(lijst)) continue
    const x = v.weg ? null : (data[lijst] || []).find((y) => String(y.id) === id)
    const { id: _id, u: _u, ...rest } = x || {}
    ;(uit[lijst] ||= []).push({ id, data: x ? rest : {}, verwijderd: !x, gewijzigd: v.u })
  }
  return uit
}

// Na een geslaagde upload: alleen afvinken wat sindsdien niet opnieuw is gewijzigd.
export function naPush(meta, gestuurd) {
  const vuil = { ...meta.vuil }
  for (const [lijst, rijen] of Object.entries(gestuurd)) for (const r of rijen) {
    const k = sleutel(lijst, r.id)
    if (vuil[k] && vuil[k].u === r.gewijzigd) delete vuil[k]
  }
  return { ...meta, vuil }
}
