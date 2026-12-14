// Leest een agenda in iCalendar-vorm (.ics, zoals Apple/iCloud die deelt) en geeft de afspraken
// binnen een periode terug, inclusief herhalingen. Pure functies, los te testen.
const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const tekst = (s) => String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) }
const DAG = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }

// "20261214", "20261214T093000" (tijd zoals in de agenda) of "20261214T083000Z" (UTC)
const leesTijd = (w) => {
  const m = String(w || '').trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!m) return null
  const [, y, mo, d, h, mi, , z] = m
  if (h == null) return { d: new Date(+y, mo - 1, +d), heleDag: true }
  return { d: z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi)) : new Date(+y, mo - 1, +d, +h, +mi), heleDag: false }
}

export function leesIcs(bron) {
  const regels = String(bron || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const uit = []
  let e = null
  for (const r of regels) {
    if (r === 'BEGIN:VEVENT') { e = { exdate: [] }; continue }
    if (r === 'END:VEVENT') { if (e?.start && e.uid) uit.push(e); e = null; continue }
    if (!e) continue
    const i = r.indexOf(':')
    if (i < 0) continue
    const naam = r.slice(0, i).split(';')[0].toUpperCase(), w = r.slice(i + 1)
    if (naam === 'UID') e.uid = w.trim()
    else if (naam === 'SUMMARY') e.titel = tekst(w)
    else if (naam === 'DTSTART') e.start = leesTijd(w)
    else if (naam === 'DTEND') e.eind = leesTijd(w)
    else if (naam === 'RRULE') e.rrule = Object.fromEntries(w.split(';').map((p) => p.split('=')))
    else if (naam === 'EXDATE') for (const x of w.split(',')) { const t = leesTijd(x); if (t) e.exdate.push(iso(t.d)) }
    else if (naam === 'RECURRENCE-ID') e.vervangt = leesTijd(w)
    else if (naam === 'STATUS') e.status = w.trim().toUpperCase()
  }
  return uit
}

// Alle data waarop een afspraak valt binnen [van, tot] (ISO-datums).
function data(e, van, tot) {
  const start = e.start.d, uit = []
  const voeg = (d) => { const s = iso(d); if (s >= van && s <= tot && !e.exdate.includes(s)) uit.push(s) }
  const r = e.rrule
  if (!r || !r.FREQ) { voeg(start); return uit }
  const stap = Math.max(1, parseInt(r.INTERVAL, 10) || 1)
  const max = r.COUNT ? parseInt(r.COUNT, 10) : Infinity
  const tm = r.UNTIL ? iso(leesTijd(r.UNTIL)?.d || new Date(8640000000000000)) : '9999'
  const eind = tot < tm ? tot : tm
  let n = 0
  const neem = (d) => { if (d < start) return true; if (iso(d) > eind || n >= max) return false; n++; voeg(d); return true }
  if (r.FREQ === 'WEEKLY') {
    const dagen = (r.BYDAY ? r.BYDAY.split(',').map((x) => DAG[x.slice(-2)]).filter((x) => x != null) : [start.getDay()]).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    const week = new Date(start.getFullYear(), start.getMonth(), start.getDate() - ((start.getDay() + 6) % 7)) // maandag
    for (let w = 0; w < 3000; w++) {
      for (const dg of dagen) {
        const d = new Date(week.getFullYear(), week.getMonth(), week.getDate() + w * 7 * stap + ((dg + 6) % 7), start.getHours(), start.getMinutes())
        if (!neem(d)) return uit
      }
    }
  } else {
    for (let i = 0; i < 6000; i++) {
      let d
      if (r.FREQ === 'DAILY') d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * stap, start.getHours(), start.getMinutes())
      else if (r.FREQ === 'MONTHLY') { d = new Date(start.getFullYear(), start.getMonth() + i * stap, start.getDate(), start.getHours(), start.getMinutes()); if (d.getDate() !== start.getDate()) continue }
      else if (r.FREQ === 'YEARLY') { d = new Date(start.getFullYear() + i * stap, start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()); if (d.getMonth() !== start.getMonth()) continue }
      else { voeg(start); break }
      if (!neem(d)) break
    }
  }
  return uit
}

// Afspraken als regels voor Levi HQ: [{ id, titel, datum, tijd }]
export function agendaItems(bron, van, tot) {
  const alle = leesIcs(bron).filter((e) => e.status !== 'CANCELLED')
  // Een aangepaste losse keer van een herhaling vervangt die keer in de reeks.
  const vervangen = new Map()
  for (const e of alle) if (e.vervangt) vervangen.set(e.uid, [...(vervangen.get(e.uid) || []), iso(e.vervangt.d)])
  const uit = new Map()
  const schuif = (datum, n) => { const [y, m, d] = datum.split('-').map(Number); return iso(new Date(y, m - 1, d + n)) }
  for (const e of alle) {
    const tijd = e.start.heleDag ? '' : `${pad(e.start.d.getHours())}:${pad(e.start.d.getMinutes())}`
    // Hoeveel dagen beslaat hij? Hele dag: het einde telt niet mee. Met tijd: tot en met de dag van het einde
    // (eindigt hij precies om middernacht, dan telt die dag niet mee).
    let n = 1
    if (e.eind && e.eind.d > e.start.d) {
      const s0 = new Date(e.start.d.getFullYear(), e.start.d.getMonth(), e.start.d.getDate())
      const laatste = new Date(e.eind.d.getTime() - 1)
      n = Math.min(60, Math.max(1, Math.round((new Date(laatste.getFullYear(), laatste.getMonth(), laatste.getDate()) - s0) / 864e5) + 1))
    }
    // Ook afspraken die vóór de periode beginnen maar erin doorlopen.
    const vroeg = n > 1 ? schuif(van, -(n - 1)) : van
    const dagen = e.vervangt ? data({ ...e, rrule: null }, vroeg, tot) : data(e, vroeg, tot).filter((d) => !(vervangen.get(e.uid) || []).includes(d))
    for (const begin of dagen) {
      for (let k = 0; k < n; k++) {
        const datum = k ? schuif(begin, k) : begin
        if (datum < van || datum > tot) continue
        const id = `ical-${hash(e.uid)}-${begin}${k ? 'd' + k : ''}`
        uit.set(id, { id, titel: (e.titel || 'Afspraak') + (n > 1 ? ` (dag ${k + 1}/${n})` : ''), datum, tijd: k ? '' : tijd, herhaalt: !!(e.rrule || e.vervangt), meerdaags: n > 1 })
      }
    }
  }
  return [...uit.values()].sort((a, b) => (a.datum + a.tijd).localeCompare(b.datum + b.tijd))
}

// ── Schrijven ───────────────────────────────────────────────────────
const utc = (d) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
const dagStr = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
const veilig = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
const lokaal = (datum, tijd) => { const [y, m, d] = datum.split('-').map(Number); const [h, mi] = (tijd || '00:00').split(':').map(Number); return new Date(y, m - 1, d, h, mi) }
// Begin en einde als regels. Met tijd: in UTC (overal geldig). Zonder tijd: hele dag.
const tijdRegels = (datum, tijd, duurMs) => {
  const begin = lokaal(datum, tijd)
  if (!tijd) {
    const dagen = Math.max(1, Math.round((duurMs || 864e5) / 864e5))
    const eind = new Date(begin.getFullYear(), begin.getMonth(), begin.getDate() + dagen)
    return [`DTSTART;VALUE=DATE:${dagStr(begin)}`, `DTEND;VALUE=DATE:${dagStr(eind)}`]
  }
  return [`DTSTART:${utc(begin)}`, `DTEND:${utc(new Date(begin.getTime() + (duurMs || 36e5)))}`]
}

// Een nieuwe afspraak als compleet agendabestand.
export function maakIcs({ uid, titel, datum, tijd, nu = new Date() }) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Levi HQ//NL', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${utc(nu)}`,
    ...tijdRegels(datum, tijd), `SUMMARY:${veilig(titel)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}

// Titel, datum en tijd van een bestaande (niet-herhalende) afspraak aanpassen. De rest blijft
// staan (locatie, notities, meldingen); de duur blijft gelijk.
export function wijzigIcs(bron, { titel, datum, tijd }, nu = new Date()) {
  const regels = String(bron || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const a = regels.indexOf('BEGIN:VEVENT'), b = regels.indexOf('END:VEVENT')
  if (a < 0 || b < a) return null
  const naam = (r) => r.slice(0, r.indexOf(':') < 0 ? r.length : r.indexOf(':')).split(';')[0].toUpperCase()
  const waarde = (n) => { const r = regels.slice(a, b).find((x) => naam(x) === n); return r ? r.slice(r.indexOf(':') + 1) : null }
  const start = leesTijd(waarde('DTSTART')), eind = leesTijd(waarde('DTEND'))
  if (!start) return null
  const wasHeleDag = start.heleDag, wordtHeleDag = !tijd
  const duur = eind && wasHeleDag === wordtHeleDag ? eind.d - start.d : null
  let volg = parseInt(waarde('SEQUENCE'), 10)
  volg = Number.isFinite(volg) ? volg + 1 : 1
  let diepte = 0
  const kern = regels.slice(a + 1, b).filter((r) => {
    // Onderdelen binnen de afspraak (meldingen) blijven ongemoeid.
    if (r.startsWith('BEGIN:')) { diepte++; return true }
    if (r.startsWith('END:')) { diepte--; return true }
    return diepte > 0 || !['SUMMARY', 'DTSTART', 'DTEND', 'DURATION', 'SEQUENCE', 'DTSTAMP', 'LAST-MODIFIED'].includes(naam(r))
  })
  const nieuw = [`DTSTAMP:${utc(nu)}`, `LAST-MODIFIED:${utc(nu)}`, `SEQUENCE:${volg}`, ...tijdRegels(datum, tijd, duur), `SUMMARY:${veilig(titel)}`]
  return [...regels.slice(0, a + 1), ...nieuw, ...kern, ...regels.slice(b)].join('\r\n')
}
