// Snel invullen: een lijstje tekst (één ding per regel) omzetten naar taken, afspraken of betalingen.
// Voorbeelden: "Verslag inleveren 15-1", "Tentamen statistiek vrijdag 09:00", "Huur 650 1" (bedrag, dag van de maand).
import { addDays, iso, parse } from './dates.js'

const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const MND_LANG = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
const DAG = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
const DAG_LANG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']

const geldig = (j, m, d) => { const x = new Date(j, m - 1, d); return x.getFullYear() === j && x.getMonth() === m - 1 && x.getDate() === d ? iso(x) : null }
// Dag en maand zonder jaar: de eerstvolgende keer (een datum van meer dan een maand geleden is volgend jaar).
const zonderJaar = (m, d, today) => {
  const j = parse(today).getFullYear(), dit = geldig(j, m, d)
  if (!dit) return null
  return dit < addDays(today, -31) ? geldig(j + 1, m, d) : dit
}

// Haalt een datum van het einde van de regel. Geeft { rest, datum } of null.
function datumAchteraan(tekst, today) {
  let m
  if ((m = tekst.match(/^(.*?)\s*\b(vandaag|morgen|overmorgen)$/i))) return { rest: m[1], datum: addDays(today, { vandaag: 0, morgen: 1, overmorgen: 2 }[m[2].toLowerCase()]) }
  if ((m = tekst.match(/^(.*?)\s*\b(\d{4})-(\d{2})-(\d{2})$/))) { const d = geldig(+m[2], +m[3], +m[4]); return d && { rest: m[1], datum: d } }
  if ((m = tekst.match(/^(.*?)\s*\b(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2}|\d{4}))?$/))) {
    const d = m[4] ? geldig(m[4].length === 2 ? 2000 + +m[4] : +m[4], +m[3], +m[2]) : zonderJaar(+m[3], +m[2], today)
    return d && { rest: m[1], datum: d }
  }
  if ((m = tekst.match(/^(.*?)\s*\b(\d{1,2}) ([a-z]+)\.?(?: (\d{4}))?$/i))) {
    const naam = m[3].toLowerCase(), mi = MND_LANG.indexOf(naam) >= 0 ? MND_LANG.indexOf(naam) : MND.indexOf(naam.slice(0, 3) === 'maa' ? 'mrt' : naam)
    if (mi < 0) return null
    const d = m[4] ? geldig(+m[4], mi + 1, +m[2]) : zonderJaar(mi + 1, +m[2], today)
    return d && { rest: m[1], datum: d }
  }
  if ((m = tekst.match(/^(.*?)\s*\b([a-z]+)$/i))) {
    const naam = m[2].toLowerCase(), di = DAG_LANG.indexOf(naam) >= 0 ? DAG_LANG.indexOf(naam) : DAG.indexOf(naam)
    if (di < 0 || !m[1].trim()) return null
    const nu = parse(today).getDay()
    return { rest: m[1], datum: addDays(today, ((di - nu + 7) % 7) || 7) }
  }
  return null
}

const netjes = (s) => s.replace(/[\s,;:|-]+$/, '').replace(/^[\s•*–-]+/, '').trim()

// soort: 'taak' | 'afspraak' | 'betaling'. Geeft per bruikbare regel een record zonder id.
export function leesRegels(tekst, soort, today) {
  const uit = []
  for (const ruw of String(tekst || '').split(/\r?\n/)) {
    let regel = netjes(ruw)
    if (!regel) continue
    if (soort === 'betaling') {
      // "Huur 650 1" of "Spotify 10,99": laatste getal 1-31 ná een bedrag is de dag van de maand.
      const m = regel.match(/^(.*?)[\s:]+€?\s*(\d+(?:[.,]\d{1,2})?)(?:\s+(?:op\s+)?(?:de\s+)?(\d{1,2})(?:e|ste|de)?)?$/i)
      if (!m || !netjes(m[1])) { uit.push({ titel: regel, bedrag: 0, vervaldatum: null, herhaling: 'maandelijks', betaald: false }); continue }
      let verval = null
      const dag = m[3] ? +m[3] : 0
      if (dag >= 1 && dag <= 31) {
        const t = parse(today)
        for (let k = 0; k < 3 && !verval; k++) {
          const eind = new Date(t.getFullYear(), t.getMonth() + k + 1, 0).getDate()
          const d = iso(new Date(t.getFullYear(), t.getMonth() + k, Math.min(dag, eind)))
          if (d >= today) verval = d
        }
      }
      uit.push({ titel: netjes(m[1]), bedrag: parseFloat(m[2].replace(',', '.')), vervaldatum: verval, herhaling: 'maandelijks', betaald: false })
      continue
    }
    // Routines: "Sporten elke maandag", "Vitamines elke dag", "Kamer opruimen wekelijks".
    let herhaling = 'geen', start = null
    const h = soort === 'taak' && regel.match(/^(.+?)\s+(?:(dagelijks|wekelijks|maandelijks|jaarlijks)|elke?\s+(dag|week|maand|jaar|[a-z]+))$/i)
    if (h) {
      const w = (h[2] || h[3]).toLowerCase()
      const soortH = { dag: 'dagelijks', week: 'wekelijks', maand: 'maandelijks', jaar: 'jaarlijks' }[w] || (h[2] ? w : null)
      const di = DAG_LANG.indexOf(w) >= 0 ? DAG_LANG.indexOf(w) : DAG.indexOf(w)
      if (soortH) { herhaling = soortH; start = today; regel = netjes(h[1]) }
      else if (di >= 0) { herhaling = 'wekelijks'; start = addDays(today, (di - parse(today).getDay() + 7) % 7); regel = netjes(h[1]) }
    }
    let tijd = ''
    const t = regel.match(/^(.*?)\s*\b(?:om\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*u(?:ur)?)?$/i)
    if (t && soort === 'afspraak') { regel = netjes(t[1]); tijd = t[2].padStart(2, '0') + ':' + t[3] }
    const d = start ? { rest: regel, datum: start } : datumAchteraan(regel, today)
    const titel = netjes(d ? d.rest : regel)
    if (!titel) continue
    uit.push(soort === 'afspraak' ? { titel, datum: d?.datum || today, tijd, klaar: false } : { titel, datum: d?.datum || null, klaar: false, ...(herhaling !== 'geen' ? { herhaling } : {}) })
  }
  return uit
}
