// AI-opdrachten: maakt van wat er in je HQ staat een vraag voor Claude of ChatGPT.
// Bewust alleen titels, datums en bedragen. Je stuurt het zelf, naar je eigen account.
import { alles, sorteer, status } from './items.js'
import { addDays, fmtLang } from './dates.js'

export const BRIEFINGS = [
  { id: 'dag', naam: 'Plan mijn dag', sub: 'tijdblokken voor vandaag' },
  { id: 'week', naam: 'Plan mijn week', sub: 'verdeel alles over 7 dagen' },
  { id: 'eerst', naam: 'Wat moet eerst?', sub: 'top 3 en waarom' },
  { id: 'school', naam: 'Studieplan', sub: 'terugrekenen vanaf je deadlines' },
  { id: 'geld', naam: 'Geldcheck', sub: 'vaste lasten op een rij' },
  { id: 'projecten', naam: 'Projecten vlot trekken', sub: 'volgende stap per project' },
  { id: 'aiwerk', naam: 'Waar sta ik?', sub: 'overzicht van al je AI-werk' },
]

const MAX = 2600 // de vraag gaat via een link; te lang wordt afgekapt door de browser
const regel = (i) => `- ${i.titel}${i.datum ? ` (${i.datum}${i.tijd ? ' ' + i.tijd : ''})` : ''}${i.soort === 'betaling' ? ` €${String(i.bedrag || 0).replace('.', ',')}` : ''} [${i.soort === 'afspraak' ? 'afspraak' : i.categorie}]`
const blok = (kop, items, max = 25) => (items.length ? `\n${kop}:\n${items.slice(0, max).map(regel).join('\n')}${items.length > max ? `\n- (en nog ${items.length - max})` : ''}\n` : '')

export function briefing(id, data, today) {
  const open = alles(data).filter((i) => !i.klaar && !i.voorbeeld && status(i, today) !== 'geweest').sort(sorteer)
  const tm = (n) => open.filter((i) => i.datum && i.datum >= today && i.datum <= addDays(today, n))
  const teLaat = open.filter((i) => status(i, today) === 'telaat')
  const zonder = open.filter((i) => !i.datum)
  const kop = `Vandaag is het ${fmtLang(today)} ${today.slice(0, 4)}. Antwoord in het Nederlands, kort en concreet.\n`
  let t
  if (id === 'dag') {
    t = `${kop}Maak een realistische planning voor vandaag in tijdblokken. Afspraken staan vast. Begin met wat te laat is. Plan pauzes en zeg eerlijk wat niet meer past.\n`
      + blok('Te laat', teLaat) + blok('Vandaag', tm(0)) + blok('Morgen (ter info)', tm(1).filter((i) => i.datum > today), 8)
  } else if (id === 'week') {
    t = `${kop}Verdeel dit over de komende 7 dagen. Afspraken staan vast. Geef per dag maximaal 3 belangrijke dingen en noem wat ik beter kan schrappen of uitstellen.\n`
      + blok('Te laat', teLaat) + blok('Komende 7 dagen', tm(6), 40) + blok('Zonder datum', zonder, 12)
  } else if (id === 'eerst') {
    t = `${kop}Dit staat allemaal open. Wat zijn de 3 dingen die ik nu eerst moet doen en waarom? Geef per ding de kleinste eerste stap.\n`
      + blok('Te laat', teLaat) + blok('Komende 14 dagen', tm(13), 40) + blok('Zonder datum', zonder, 12)
  } else if (id === 'school') {
    const s = open.filter((i) => i.categorie === 'school')
    t = `${kop}Maak een studieplan. Reken terug vanaf elke deadline en zeg per week wat ik moet doen. Houd rekening met mijn afspraken.\n`
      + blok('School', s, 40) + blok('Afspraken komende 14 dagen', tm(13).filter((i) => i.soort === 'afspraak'), 15)
  } else if (id === 'geld') {
    const b = open.filter((i) => i.soort === 'betaling')
    const som = b.reduce((x, i) => x + (i.bedrag || 0), 0)
    t = `${kop}Dit zijn mijn openstaande betalingen en vaste lasten (samen €${som.toFixed(2).replace('.', ',')}). Zet ze op volgorde van datum, zeg wat opvalt en waar ik op kan besparen.\n` + blok('Betalingen', b, 40)
  } else if (id === 'projecten') {
    const p = data.projecten.filter((x) => !x.voorbeeld && x.status !== 'klaar')
    t = `${kop}Dit zijn mijn lopende projecten. Geef per project één concrete volgende stap van maximaal een uur en zeg welk project ik het best kan pauzeren.\n\nProjecten:\n`
      + p.slice(0, 20).map((x) => `- ${x.naam}${x.klaarOp ? ` (klaar op ${x.klaarOp})` : ''}: volgende: ${(x.volgende || []).map((v) => v.tekst || v).join('; ') || 'niets ingevuld'}; wacht op: ${(x.vanJouNodig || []).map((v) => v.tekst || v).join('; ') || 'niets'}${(x.gedaan || []).length ? '; gedaan: ' + x.gedaan.slice(-3).join('; ') : ''}${x.notitie ? '; notitie: ' + String(x.notitie).replace(/\\s+/g, ' ').slice(0, 160) : ''}${(data.chats || []).filter((c) => c.project === x.id && !c.weg).length ? '; AI-gesprekken: ' + (data.chats || []).filter((c) => c.project === x.id && !c.weg).slice(0, 4).map((c) => c.naam).join(', ') : ''}`).join('\n') + '\n'
  } else if (id === 'aiwerk') {
    const c = (data.chats || []).filter((x) => !x.weg && x.status !== 'klaar').sort((a, b) => String(b.gewijzigd || '').localeCompare(String(a.gewijzigd || ''))).slice(0, 40)
    const naam = new Map(data.projecten.map((p) => [p.id, p.naam]))
    t = `${kop}Dit zijn de onderwerpen waar ik de laatste tijd met AI aan werkte, met mijn eerste vraag erbij. Groepeer ze per thema of project, zeg per groep waar ik waarschijnlijk sta en wat de logische volgende stap is, en noem wat ik kan afsluiten.\n\nGesprekken:\n`
      + c.map((x) => `- ${x.naam} (${(x.gewijzigd || '').slice(0, 10)}${x.project && naam.get(x.project) ? ', project ' + naam.get(x.project) : ''}): ${String(x.prompts?.[0] || '').replace(/\s+/g, ' ').slice(0, 110)}`).join('\n') + '\n'
  } else return ''
  if (!/\n- /.test(t)) t += '\n(Er staat hiervoor nog niets in mijn overzicht. Stel me eerst vragen om het in te vullen.)\n'
  return t.length > MAX ? t.slice(0, MAX).replace(/\n[^\n]*$/, '') + '\n- (lijst ingekort)' : t.trim()
}
