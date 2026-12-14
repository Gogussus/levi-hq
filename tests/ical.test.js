import test from 'node:test'
import assert from 'node:assert/strict'
import { agendaItems } from '../src/lib/ical.js'

const ics = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n')
const kort = (items) => items.map((i) => `${i.datum} ${i.tijd} ${i.titel}`.replace('  ', ' '))

test('losse afspraak met tijd, hele dag en lange titel over twee regels', () => {
  const r = agendaItems(ics(
    ['UID:a', 'SUMMARY:Tandarts\\, controle', 'DTSTART;TZID=Europe/Amsterdam:20261215T093000'],
    ['UID:b', 'SUMMARY:Verjaardag', ' oma', 'DTSTART;VALUE=DATE:20261216'],
    ['UID:c', 'SUMMARY:Te ver weg', 'DTSTART:20270601T100000'],
  ), '2026-12-14', '2026-12-31')
  assert.deepEqual(kort(r), ['2026-12-15 09:30 Tandarts, controle', '2026-12-16 Verjaardagoma'])
})

test('wekelijkse les op twee dagen, met een uitgevallen keer en een einddatum', () => {
  const r = agendaItems(ics(
    ['UID:les', 'SUMMARY:College', 'DTSTART;TZID=Europe/Amsterdam:20261201T110000', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20261224T225959Z', 'EXDATE;TZID=Europe/Amsterdam:20261217T110000'],
  ), '2026-12-14', '2027-01-10')
  assert.deepEqual(kort(r), ['2026-12-15 11:00 College', '2026-12-22 11:00 College', '2026-12-24 11:00 College'])
})

test('om de week, maandelijks, jaarlijks en een aantal keer', () => {
  const r = agendaItems(ics(
    ['UID:w', 'SUMMARY:Om de week', 'DTSTART:20261207T180000', 'RRULE:FREQ=WEEKLY;INTERVAL=2'],
    ['UID:m', 'SUMMARY:Huur', 'DTSTART;VALUE=DATE:20260101', 'RRULE:FREQ=MONTHLY'],
    ['UID:j', 'SUMMARY:Jarig', 'DTSTART;VALUE=DATE:20000105', 'RRULE:FREQ=YEARLY'],
    ['UID:d', 'SUMMARY:Kuur', 'DTSTART:20261230T080000', 'RRULE:FREQ=DAILY;COUNT=3'],
  ), '2026-12-14', '2027-01-08')
  assert.deepEqual(kort(r), ['2026-12-21 18:00 Om de week', '2026-12-30 08:00 Kuur', '2026-12-31 08:00 Kuur', '2027-01-01 Huur', '2027-01-01 08:00 Kuur', '2027-01-04 18:00 Om de week', '2027-01-05 Jarig'])
})

test('een verplaatste keer vervangt die keer; geannuleerd valt weg; ids zijn stabiel', () => {
  const bron = ics(
    ['UID:r', 'SUMMARY:Overleg', 'DTSTART:20261214T100000', 'RRULE:FREQ=WEEKLY;COUNT=3'],
    ['UID:r', 'SUMMARY:Overleg (verzet)', 'RECURRENCE-ID:20261221T100000', 'DTSTART:20261222T140000'],
    ['UID:x', 'SUMMARY:Afgezegd', 'DTSTART:20261218T100000', 'STATUS:CANCELLED'],
  )
  const r = agendaItems(bron, '2026-12-14', '2027-01-31')
  assert.deepEqual(kort(r), ['2026-12-14 10:00 Overleg', '2026-12-22 14:00 Overleg (verzet)', '2026-12-28 10:00 Overleg'])
  assert.deepEqual(r.map((i) => i.id), agendaItems(bron, '2026-12-14', '2027-01-31').map((i) => i.id))
})

import { maakIcs, wijzigIcs } from '../src/lib/ical.js'

test('nieuwe afspraak wordt goed teruggelezen (met tijd, hele dag, leestekens)', () => {
  const a = maakIcs({ uid: 'n1', titel: 'Koffie; met Sam, 10u', datum: '2026-12-18', tijd: '14:30' })
  assert.deepEqual(kort(agendaItems(a, '2026-12-01', '2026-12-31')), ['2026-12-18 14:30 Koffie; met Sam, 10u'])
  assert.ok(a.includes(String.raw`SUMMARY:Koffie\; met Sam\, 10u`))
  const b = maakIcs({ uid: 'n2', titel: 'Vrije dag', datum: '2026-12-24', tijd: '' })
  assert.deepEqual(kort(agendaItems(b, '2026-12-01', '2026-12-31')), ['2026-12-24 Vrije dag'])
  assert.match(b, /DTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225/)
})

test('wijzigen past titel en tijd aan en laat duur, locatie en melding staan', () => {
  const bron = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VTIMEZONE', 'TZID:Europe/Amsterdam', 'END:VTIMEZONE', 'BEGIN:VEVENT', 'UID:w1', 'SEQUENCE:2',
    'DTSTART;TZID=Europe/Amsterdam:20261215T093000', 'DTEND;TZID=Europe/Amsterdam:20261215T110000', 'SUMMARY:Oud', 'LOCATION:Kantoor',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', 'DESCRIPTION:Herinnering', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const uit = wijzigIcs(bron, { titel: 'Nieuw', datum: '2026-12-17', tijd: '13:00' })
  assert.deepEqual(kort(agendaItems(uit, '2026-12-01', '2026-12-31')), ['2026-12-17 13:00 Nieuw'])
  const start = uit.match(/DTSTART:(\d{8}T\d{6}Z)/)[1], eind = uit.match(/DTEND:(\d{8}T\d{6}Z)/)[1]
  const t = (s) => Date.UTC(+s.slice(0, 4), s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(9, 11), +s.slice(11, 13))
  assert.equal(t(eind) - t(start), 90 * 60000)
  for (const stuk of ['LOCATION:Kantoor', 'TRIGGER:-PT15M', 'DESCRIPTION:Herinnering', 'SEQUENCE:3', 'UID:w1', 'BEGIN:VTIMEZONE']) assert.ok(uit.includes(stuk), stuk)
  assert.equal(uit.match(/SUMMARY:/g).length, 1)
  assert.equal(uit.match(/DTSTART/g).length, 1)
})

test('meerdaagse afspraak staat op elke dag, ook als hij voor de periode begon', () => {
  const ics = (extra) => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:reis\r\nSUMMARY:Zwitserland\r\n${extra}\r\nEND:VEVENT\r\nEND:VCALENDAR`
  const hele = agendaItems(ics('DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261219'), '2026-12-01', '2026-12-31')
  assert.deepEqual(hele.map((x) => [x.datum, x.titel, x.tijd]), [['2026-12-15', 'Zwitserland (dag 1/4)', ''], ['2026-12-16', 'Zwitserland (dag 2/4)', ''], ['2026-12-17', 'Zwitserland (dag 3/4)', ''], ['2026-12-18', 'Zwitserland (dag 4/4)', '']])
  assert.equal(new Set(hele.map((x) => x.id)).size, 4); assert.ok(hele.every((x) => x.meerdaags))
  const tijd = agendaItems(ics('DTSTART:20261215T180000\r\nDTEND:20261217T100000'), '2026-12-01', '2026-12-31')
  assert.deepEqual(tijd.map((x) => [x.datum, x.tijd]), [['2026-12-15', '18:00'], ['2026-12-16', ''], ['2026-12-17', '']])
  assert.deepEqual(agendaItems(ics('DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261219'), '2026-12-17', '2026-12-31').map((x) => x.datum), ['2026-12-17', '2026-12-18'])
  // gewone afspraken blijven één regel: één hele dag, een avond tot middernacht, een uur
  for (const e of ['DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261216', 'DTSTART:20261215T200000\r\nDTEND:20261216T000000', 'DTSTART:20261215T100000\r\nDTEND:20261215T110000', 'DTSTART:20261215T100000']) {
    const r = agendaItems(ics(e), '2026-12-01', '2026-12-31'); assert.deepEqual([r.length, r[0].titel, r[0].meerdaags], [1, 'Zwitserland', false], e)
  }
})
