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
