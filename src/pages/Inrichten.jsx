import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { PageHead } from './ListPage.jsx'
import { Panel } from '../components/ui.jsx'
import { useStore } from '../lib/store.jsx'
import { leesRegels } from '../lib/snel.js'
import { euro, rel } from '../lib/dates.js'

const hq = typeof window !== 'undefined' ? window.hq : null
const SLEUTEL = 'levi-hq:gids'
const leesHand = () => { try { return JSON.parse(localStorage.getItem(SLEUTEL)) || {} } catch { return {} } }
const INSTALLER = 'https://github.com/Gogussus/levi-hq/releases/download/app-latest/Levi-HQ-Setup.exe'
const open = (wat) => window.dispatchEvent(new CustomEvent('hq:open', { detail: wat }))

const knop = 'inline-flex h-10 items-center justify-center rounded-[4px] border border-line px-4 text-xs uppercase tracking-widest text-white/90 hover:border-white/60'
const rood = 'inline-flex h-10 items-center justify-center rounded-[4px] bg-blood px-4 text-xs font-bold uppercase tracking-widest text-white shadow-[0_0_24px_-6px_rgba(225,6,0,.8)] disabled:opacity-30 disabled:shadow-none'
const Toets = ({ children }) => <kbd className="rounded-sm border border-line px-1.5 py-0.5 text-[11px] text-white">{children}</kbd>

// Welke stappen zijn al gedaan? Zoveel mogelijk afgeleid uit je echte gegevens.
export function gidsStand(data, cloud, hand = leesHand()) {
  const echt = (x) => !x.voorbeeld
  const cat = (c) => [...data.taken, ...data.afspraken].some((x) => echt(x) && x.categorie === c)
  const klaar = {
    cloud: !!cloud?.email,
    agenda: data.afspraken.some((a) => a.bron === 'agenda') || !!hand.agenda,
    school: cat('school') || !!hand.school,
    werk: cat('werk') || !!hand.werk,
    geld: data.betalingen.some(echt) || !!hand.geld,
    projecten: data.projecten.some(echt) || !!hand.projecten,
    prive: cat('privé') || !!hand.prive,
    routines: data.taken.some((t) => echt(t) && t.herhaling && t.herhaling !== 'geen') || !!hand.routines,
    ai: !!hand.ai,
    aiwerk: (data.chats || []).some((c) => c.url && !c.weg) || !!hand.aiwerk,
    obsidian: !!hand.obsidian,
    opdracht: !!hand.opdracht,
    ritme: !!hand.ritme,
  }
  const ids = Object.keys(klaar).filter((k) => hq || (k !== 'ai' && k !== 'obsidian'))
  return { klaar, ids, gedaan: ids.filter((k) => klaar[k]).length, totaal: ids.length }
}

// Plakvak: één ding per regel, met een voorbeeld van wat er herkend is.
function Snel({ soort, categorie, voorbeeld, uitleg }) {
  const { today, actions } = useStore()
  const [tekst, setTekst] = useState('')
  const [gemeld, setGemeld] = useState('')
  const regels = useMemo(() => leesRegels(tekst, soort, today), [tekst, soort, today])
  const voegToe = () => {
    const lijst = soort === 'betaling' ? 'betalingen' : soort === 'afspraak' ? 'afspraken' : 'taken'
    for (const r of regels) actions.add(lijst, soort === 'betaling' ? r : { ...r, categorie, ...(soort === 'taak' ? { project: null } : {}) })
    setGemeld(`${regels.length} toegevoegd.`); setTekst('')
  }
  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-mute">{uitleg}</p>
      <textarea value={tekst} onChange={(e) => { setTekst(e.target.value); setGemeld('') }} rows={4} placeholder={voorbeeld} spellCheck={false}
        aria-label={`Snel invullen: ${soort === 'betaling' ? 'vaste lasten' : soort === 'afspraak' ? 'afspraken' : 'taken'} ${categorie || ''}`.trim()}
        className="w-full rounded-[4px] border border-line bg-black px-3 py-2 text-sm leading-relaxed text-white outline-none placeholder:text-dim focus:border-white" />
      {regels.length > 0 && (
        <ul className="max-h-40 space-y-1 overflow-y-auto border-l border-line pl-3 text-xs text-mute">
          {regels.map((r, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="min-w-0 truncate text-white/90">{r.titel}</span>
              <span className="shrink-0">{soort === 'betaling' ? `${euro(r.bedrag)}${r.vervaldatum ? ' · ' + rel(r.vervaldatum, today) : ''}` : `${r.datum ? rel(r.datum, today) : 'geen datum'}${r.tijd ? ' ' + r.tijd : ''}`}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <button type="button" onClick={voegToe} disabled={!regels.length} className={rood}>{regels.length ? `${regels.length} toevoegen` : 'Toevoegen'}</button>
        <span role="status" className="text-xs text-flare">{gemeld}</span>
      </div>
    </div>
  )
}

function SnelProjecten() {
  const { actions } = useStore()
  const [tekst, setTekst] = useState('')
  const [gemeld, setGemeld] = useState('')
  const namen = tekst.split(/\r?\n/).map((s) => s.replace(/^[\s•*–-]+/, '').trim()).filter(Boolean)
  const voegToe = () => {
    for (const naam of namen) actions.add('projecten', { naam, status: 'loopt', gedaan: [], volgende: [], vanJouNodig: [], klaarOp: null })
    setGemeld(`${namen.length} toegevoegd.`); setTekst('')
  }
  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-mute">Eén project per regel. Alles wat langer dan een week duurt en meerdere stappen heeft.</p>
      <textarea value={tekst} onChange={(e) => { setTekst(e.target.value); setGemeld('') }} rows={3} placeholder={'Afstuderen\nRijbewijs halen\nKamer opknappen'} spellCheck={false} aria-label="Snel invullen: projecten"
        className="w-full rounded-[4px] border border-line bg-black px-3 py-2 text-sm leading-relaxed text-white outline-none placeholder:text-dim focus:border-white" />
      <div className="flex items-center gap-3">
        <button type="button" onClick={voegToe} disabled={!namen.length} className={rood}>{namen.length ? `${namen.length} toevoegen` : 'Toevoegen'}</button>
        <span role="status" className="text-xs text-flare">{gemeld}</span>
      </div>
    </div>
  )
}

export default function Inrichten() {
  const { data, cloud } = useStore()
  const [hand, setHand] = useState(leesHand)
  const stand = useMemo(() => gidsStand(data, cloud, hand), [data, cloud, hand])
  const eerste = stand.ids.find((k) => !stand.klaar[k])
  const [openId, setOpenId] = useState(eerste || null)
  const vink = (id) => setHand((h) => { const n = { ...h, [id]: !h[id] }; try { localStorage.setItem(SLEUTEL, JSON.stringify(n)) } catch { /* vol */ } return n })
  // Kluis gekozen? Dan is die stap vanzelf klaar.
  useEffect(() => { hq?.vaultGet?.().then((v) => { if (v && !leesHand().obsidian) vink('obsidian') }).catch(() => {}) }, []) // eslint-disable-line

  const STAPPEN = [
    { id: 'cloud', titel: 'Inloggen, zodat alles overal gelijk is', tijd: '2 min', inhoud: (
      <>
        <p>Log op elk apparaat in met hetzelfde account. Wat je hier invult staat dan ook op je andere pc en op de website.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Nieuwe computer? Installeer de app (Windows) of gebruik de website als installeren niet mag.</li>
          <li>Klik op <b>Cloud</b> en log in met je e-mailadres en wachtwoord.</li>
          <li>Wacht tot er <b>gelijk</b> staat. Klaar.</li>
        </ol>
        <p className="text-dim">Werk-laptop: alles wat je hier invult is privé van jou, maar staat wel op een computer van je werk. Log uit via Cloud als je de laptop inlevert.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => open('cloud')} className={rood}>Cloud openen</button>
          {!hq && <a href={INSTALLER} className={knop}>Windows-app downloaden</a>}
        </div>
      </>
    ) },
    { id: 'agenda', titel: 'Agenda koppelen', tijd: '3 min', hand: true, inhoud: (
      <>
        <p>Je Apple-agenda staat in het weekoverzicht op Home. Nieuwe afspraken die je hier maakt komen ook in je Apple-agenda.</p>
        <p>Koppelen hoeft maar op <b>één</b> computer (thuis). Op andere apparaten komen de afspraken via de cloud binnen.</p>
        {hq ? <button type="button" onClick={() => open('agenda')} className={rood}>Agenda koppelen</button> : <p className="text-dim">Koppelen kan alleen in de desktop-app: Data &gt; Agenda koppelen.</p>}
      </>
    ) },
    { id: 'school', titel: 'School: alle deadlines erin', tijd: '10 min', hand: true, inhoud: (
      <>
        <p>Pak je rooster, je studiewijzers en je mail erbij. Zet <b>elke</b> deadline, toets en inlevermoment hieronder. Twijfel je? Zet hem erin.</p>
        <Snel soort="taak" categorie="school" voorbeeld={'Verslag statistiek inleveren 15-1\nTentamen marketing 22 jan\nHoofdstuk 4 lezen vrijdag\nGroepje mailen'}
          uitleg="Eén ding per regel. Een datum achteraan mag: 15-1, 22 jan, vrijdag, morgen." />
        <a href="#/school" className={knop}>Naar School</a>
      </>
    ) },
    { id: 'werk', titel: 'Werk: taken en diensten', tijd: '5 min', hand: true, inhoud: (
      <>
        <p>Eerst wat je moet <b>doen</b>, daarna wanneer je moet <b>zijn</b> (diensten, overleggen).</p>
        <Snel soort="taak" categorie="werk" voorbeeld={'Uren invullen vrijdag\nOfferte nasturen morgen\nVerlof aanvragen'} uitleg="Taken: één per regel, datum achteraan mag." />
        <Snel soort="afspraak" categorie="werk" voorbeeld={'Dienst 16-12 09:00\nTeamoverleg donderdag 14:00'} uitleg="Diensten en afspraken: datum en tijd achteraan." />
        <a href="#/werk" className={knop}>Naar Werk</a>
      </>
    ) },
    { id: 'geld', titel: 'Geld: vaste lasten en rekeningen', tijd: '5 min', hand: true, inhoud: (
      <>
        <p>Open je bank-app en loop de afschrijvingen van vorige maand langs. Alles wat elke maand terugkomt zet je hier. Na afvinken komt hij vanzelf terug voor de volgende maand.</p>
        <Snel soort="betaling" voorbeeld={'Huur 650 1\nZorgverzekering 148,50 28\nSpotify 10,99 20\nSportschool 29,95'} uitleg="Naam, bedrag en de dag van de maand. De dag mag je weglaten." />
        <p className="text-dim">Geen rekeningnummers, pincodes of BSN invullen. Alleen naam en bedrag.</p>
        <a href="#/geld" className={knop}>Naar Geld</a>
      </>
    ) },
    { id: 'projecten', titel: 'Projecten: de grote dingen', tijd: '5 min', hand: true, inhoud: (
      <>
        <p>Een project is iets met meerdere stappen. Per project houd je bij: de volgende stap, wat je van iemand anders nodig hebt en wat al gedaan is.</p>
        <SnelProjecten />
        <p>Open daarna elk project en vul bij <b>Volgende</b> één concrete eerste stap in.</p>
        <a href="#/projecten" className={knop}>Naar Projecten</a>
      </>
    ) },
    { id: 'prive', titel: 'Privé: alles wat nergens anders past', tijd: '5 min', hand: true, inhoud: (
      <>
        <p>Leeg je hoofd. Alles wat je "nog een keer" moet doen: bellen, regelen, kopen, terugbrengen, afspraken maken. Ook kleine dingen.</p>
        <Snel soort="taak" categorie="privé" voorbeeld={'Paspoort verlengen 1 mrt\nCadeau voor mam zaterdag\nFiets laten maken\nTandarts bellen morgen'} uitleg="Taken: één per regel, datum achteraan mag." />
        <Snel soort="afspraak" categorie="privé" voorbeeld={'Verjaardag Tim 3-1 20:00\nKapper vrijdag 16:30'} uitleg="Afspraken die niet in je Apple-agenda staan." />
        <a href="#/prive" className={knop}>Naar Privé</a>
      </>
    ) },
    { id: 'routines', titel: 'Routines: wat steeds terugkomt', tijd: '5 min', hand: true, inhoud: (
      <>
        <p>Sporten, opruimen, de was, uren invullen, vitamines. Zet er <b>elke …</b> achter en hij komt na afvinken vanzelf terug.</p>
        <Snel soort="taak" categorie="privé" voorbeeld={'Sporten elke maandag\nSporten elke donderdag\nKamer opruimen elke zondag\nWas doen elke week\nBankrekening nakijken elke maand'}
          uitleg="Kan met: elke dag, elke week, elke maand, elk jaar of elke maandag t/m zondag." />
        <p className="text-dim">Begin met hooguit vijf. Te veel routines ga je wegklikken.</p>
      </>
    ) },
    hq && { id: 'ai', titel: 'Je AI\'s besturen', tijd: '3 min', hand: true, inhoud: (
      <>
        <p>Claude en ChatGPT zitten in de app. Je stelt een vraag vanaf elke plek, zonder eerst een browser te openen.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Ga naar <b>AI</b> en log één keer in bij Claude en bij ChatGPT. Dat blijft onthouden.</li>
          <li>Druk waar dan ook op je computer op <Toets>Ctrl</Toets> <Toets>Shift</Toets> <Toets>Spatie</Toets>.</li>
          <li>Typ <Toets>c</Toets> + spatie + je vraag voor Claude, <Toets>g</Toets> voor ChatGPT, <Toets>b</Toets> voor beide tegelijk.</li>
        </ol>
        <p>Voorbeeld: <span className="text-white">b maak een planning voor mijn tentamenweek</span> en je ziet de twee antwoorden naast elkaar.</p>
        <p><b>AI-opdrachten.</b> Bovenaan de AI-pagina staan knoppen als <span className="text-white">Plan mijn dag</span>, <span className="text-white">Plan mijn week</span>, <span className="text-white">Wat moet eerst?</span> en <span className="text-white">Studieplan</span>. Die sturen je open taken, afspraken en deadlines mee, zodat de AI een plan maakt met jouw echte gegevens. Ze staan ook in de opdrachtbalk: typ <span className="text-white">plan</span>.</p>
        <p className="text-dim">Werk-laptop: zet geen vertrouwelijke werkinformatie in je privé-AI-accounts.</p>
        <a href="#/ai" className={rood}>Naar AI</a>
      </>
    ) },
    { id: 'aiwerk', titel: 'AI-werk: al je gesprekken en ideeën op één plek', tijd: '2 min', hand: true, inhoud: (
      <>
        <p>Op <b>AI-werk</b> staat alles waar je met Claude en ChatGPT mee bezig bent en was: per gesprek de titel, de datum en je eigen vragen. Je koppelt een gesprek aan een project, vinkt het af als je klaar bent of haalt het weg.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Log één keer in bij Claude en ChatGPT op de pagina <b>AI</b>.</li>
          <li>Klaar. Vanaf dan werkt AI-werk <b>live</b> bij met je gesprekken: de lijst vanzelf, je vragen zodra je een gesprek hier opent of voert.</li>
          <li>Wil je ook je hele oude geschiedenis? Dat kan eenmalig met een export; de stappen staan op de pagina.</li>
        </ol>
        <p>Elke vraag die je via Levi HQ stelt en elk idee dat je bovenaan die pagina typt wordt vanzelf bewaard. Zo raak je geen prompt meer kwijt.</p>
        <a href="#/aiwerk" className={rood}>Naar AI-werk</a>
      </>
    ) },
    hq && { id: 'obsidian', titel: 'Notities (Obsidian)', tijd: '2 min', hand: true, inhoud: (
      <>
        <p>Gebruik je Obsidian? Kies je kluis. Dan zie je de open taken uit je notities, vink je ze hier af en zoek je notities vanuit de opdrachtbalk (<Toets>o</Toets> + zoekwoord).</p>
        <p className="text-dim">Gebruik je geen Obsidian, vink deze stap dan gewoon af.</p>
        <a href="#/obsidian" className={rood}>Naar Obsidian</a>
      </>
    ) },
    { id: 'opdracht', titel: 'De opdrachtbalk: alles vanaf één plek', tijd: '3 min', hand: true, inhoud: (
      <>
        <p>Open hem met <Toets>Ctrl</Toets> <Toets>K</Toets>{hq ? <> of overal op je computer met <Toets>Ctrl</Toets> <Toets>Shift</Toets> <Toets>Spatie</Toets></> : null}. Probeer deze vijf nu één voor één:</p>
        <ul className="space-y-1.5">
          <li><Toets>t</Toets> <span className="text-white">melk kopen</span> — taak voor vandaag</li>
          {hq && <li><span className="text-white">spotify</span> — start een programma</li>}
          {hq && <li><span className="text-white">scriptie</span> — zoekt je bestanden</li>}
          <li><span className="text-white">12*4+2</span> — rekent</li>
          <li><Toets>w</Toets> <span className="text-white">openingstijden gemeente</span> — zoekt op internet</li>
          <li><span className="text-white">geld</span> — springt naar een pagina</li>
        </ul>
        <p>Los daarvan: <Toets>N</Toets> opent "snel toevoegen" en een regel aanklikken is bewerken.</p>
        {hq && <p>Zet in <b>Data</b> "Start met de computer" aan, dan staat Levi HQ altijd klaar in het systeemvak.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => open('opdracht')} className={rood}>Opdrachtbalk openen</button>
          {hq && <button type="button" onClick={() => open('data')} className={knop}>Data openen</button>}
        </div>
      </>
    ) },
    { id: 'ritme', titel: 'Het ritme dat het laat werken', tijd: 'elke dag 2 min', hand: true, inhoud: (
      <>
        <p>De app werkt alleen als alles erin staat. Drie gewoontes:</p>
        <ul className="space-y-1.5">
          <li><b>Meteen.</b> Schiet je iets te binnen of krijg je een opdracht: <Toets>N</Toets> of <Toets>t</Toets> in de opdrachtbalk. Niet onthouden, invoeren.</li>
          <li><b>'s Ochtends.</b> Open Home. Bovenaan staat waar je mee begint. Rood is te laat: dat eerst.</li>
          <li><b>Zondag.</b> Loop School, Werk, Geld en Projecten na. Elk project heeft één volgende stap. Verwijder wat niet meer hoeft.</li>
        </ul>
      </>
    ) },
  ].filter(Boolean)

  return (
    <div className="space-y-4">
      <PageHead titel="inrichten">
        <div className={`num text-3xl md:text-4xl ${stand.gedaan === stand.totaal ? '' : 'glow-text'}`}>{stand.gedaan}/{stand.totaal}</div>
        <div className="label mt-1">stappen klaar</div>
      </PageHead>

      <Panel>
        <div className="space-y-3 p-4">
          <p className="text-sm leading-relaxed text-white/90">In ongeveer 45 minuten staat je hele leven hierin. Doe de stappen van boven naar beneden. Je kunt altijd stoppen: wat je hebt ingevuld is bewaard en je gaat later verder waar je was.</p>
          <div className="flex h-2 gap-[3px]" role="progressbar" aria-valuemin={0} aria-valuemax={stand.totaal} aria-valuenow={stand.gedaan} aria-label="Voortgang">
            {stand.ids.map((k) => <span key={k} className={`h-full flex-1 ${stand.klaar[k] ? 'bg-flare shadow-[0_0_10px_rgba(255,45,45,.7)]' : 'bg-white/10'}`} />)}
          </div>
          {stand.gedaan === stand.totaal && <p className="text-sm text-flare">Alles staat erin. Vanaf nu: het ritme van de laatste stap.</p>}
        </div>
      </Panel>

      <div className="space-y-3">
        {STAPPEN.map((s, i) => {
          const af = stand.klaar[s.id], isOpen = openId === s.id
          return (
            <section key={s.id} className={`panel ${isOpen ? 'border-white/30' : ''}`}>
              <h2>
                <button type="button" onClick={() => setOpenId(isOpen ? null : s.id)} aria-expanded={isOpen} aria-controls={`stap-${s.id}`}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-[3px] border text-xs ${af ? 'border-flare bg-flare/15 text-flare' : 'border-line text-mute'}`}>{af ? <Check size={15} strokeWidth={2.5} /> : String(i + 1).padStart(2, '0')}</span>
                  <span className={`min-w-0 flex-1 text-sm font-bold ${af ? 'text-mute' : 'text-white'}`}>{s.titel}</span>
                  <span className="label hidden shrink-0 sm:block">{af ? 'klaar' : s.tijd}</span>
                  <ChevronDown size={16} className={`shrink-0 text-mute transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
              </h2>
              {isOpen && (
                <div id={`stap-${s.id}`} className="space-y-3 border-t border-line px-4 py-4 text-sm leading-relaxed text-white/80 [&_b]:font-bold [&_b]:text-white">
                  {s.inhoud}
                  {s.hand && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-line pt-3 text-xs uppercase tracking-widest text-mute">
                      <input type="checkbox" checked={!!hand[s.id]} onChange={() => vink(s.id)} className="h-4 w-4 accent-[#E10600]" />
                      {stand.klaar[s.id] && !hand[s.id] ? 'Klaar (gezien aan je gegevens)' : 'Deze stap is klaar'}
                    </label>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
