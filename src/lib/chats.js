// AI-werk: gesprekken uit de officiële export van Claude en ChatGPT omzetten naar een overzicht.
// In HQ staat per gesprek een korte versie (titel, datum, je eerste prompts); de volledige tekst
// kan als notitie naar je Obsidian-kluis.
export const MAX_CHATS = 400
const kap = (s, n) => { s = String(s || '').replace(/\s+\n/g, '\n').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s }
const isoVan = (v) => { const d = typeof v === 'number' ? new Date(v * 1000) : new Date(v || 0); return isNaN(d) || d.getTime() <= 0 ? null : d.toISOString() }

function uitClaude(c) {
  const berichten = (c.chat_messages || []).map((m) => ({
    wie: m.sender === 'human' ? 'jij' : 'ai',
    tekst: (Array.isArray(m.content) ? m.content.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '') || m.text || '',
    op: isoVan(m.created_at),
  })).filter((m) => m.tekst.trim())
  return { bron: 'claude', bronId: String(c.uuid), titel: c.name || '', url: `https://claude.ai/chat/${c.uuid}`, gemaakt: isoVan(c.created_at), gewijzigd: isoVan(c.updated_at) || isoVan(c.created_at), berichten }
}
function uitChatgpt(c) {
  const map = c.mapping || {}
  // De tak volgen die je als laatste zag; lukt dat niet, dan alles op tijd.
  let keten = []
  for (let id = c.current_node, n = 0; id && map[id] && n < 5000; id = map[id].parent, n++) keten.push(map[id])
  keten = keten.length ? keten.reverse() : Object.values(map).sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0))
  const berichten = []
  for (const k of keten) {
    const m = k.message, rol = m?.author?.role
    if (!m || (rol !== 'user' && rol !== 'assistant') || m.metadata?.is_visually_hidden_from_conversation) continue
    if (!['text', 'multimodal_text'].includes(m.content?.content_type)) continue
    const tekst = (m.content.parts || []).filter((p) => typeof p === 'string').join('\n')
    if (tekst.trim()) berichten.push({ wie: rol === 'user' ? 'jij' : 'ai', tekst, op: isoVan(m.create_time) })
  }
  const id = String(c.conversation_id || c.id)
  return { bron: 'chatgpt', bronId: id, titel: c.title || '', url: `https://chatgpt.com/c/${id}`, gemaakt: isoVan(c.create_time), gewijzigd: isoVan(c.update_time) || isoVan(c.create_time), berichten }
}

// Geeft { bron, chats } of null als het geen export van Claude of ChatGPT is.
export function leesExport(json) {
  if (!Array.isArray(json) || !json.length) return null
  const eerste = json.find((x) => x && typeof x === 'object')
  const soort = eerste?.chat_messages && eerste.uuid ? 'claude' : eerste?.mapping && (eerste.conversation_id || eerste.id) ? 'chatgpt' : null
  if (!soort) return null
  const chats = json.filter((x) => x && typeof x === 'object' && (soort === 'claude' ? x.uuid : x.mapping)).map(soort === 'claude' ? uitClaude : uitChatgpt)
    .filter((c) => c.bronId && c.berichten.some((m) => m.wie === 'jij'))
  return { bron: soort, chats }
}

// De korte versie die in HQ (en de cloud) komt te staan.
export function kort(c) {
  const mijn = c.berichten.filter((m) => m.wie === 'jij').map((m) => m.tekst)
  return {
    id: `c-${c.bron}-${c.bronId}`, soort: 'chat', bron: c.bron, naam: kap(c.titel || mijn[0], 90) || 'Zonder titel', url: c.url,
    gemaakt: c.gemaakt, gewijzigd: c.gewijzigd || c.gemaakt, aantal: mijn.length,
    prompts: mijn.slice(0, 8).map((t, i) => kap(t, i === 0 ? 700 : 200)),
    status: 'bezig', project: null, weg: false,
  }
}

// Nieuwe import samenvoegen met wat er al staat: status, project en "weggehaald" blijven zoals jij ze zette.
export function voegSamen(bestaand, nieuw) {
  const oud = new Map(bestaand.map((x) => [x.id, x]))
  let erbij = 0, bijgewerkt = 0
  const kandidaten = [...nieuw].sort((a, b) => String(b.gewijzigd || '').localeCompare(String(a.gewijzigd || '')))
  const ruimte = Math.max(0, MAX_CHATS - bestaand.filter((x) => !x.weg).length)
  const uit = new Map(oud)
  for (const n of kandidaten) {
    const o = oud.get(n.id)
    if (o) {
      if (o.weg || String(n.gewijzigd || '') <= String(o.gewijzigd || '')) continue
      uit.set(n.id, { ...o, naam: n.naam, gewijzigd: n.gewijzigd, aantal: n.aantal, prompts: n.prompts, url: n.url }); bijgewerkt++
    } else if (erbij < ruimte) { uit.set(n.id, n); erbij++ }
  }
  return { lijst: [...uit.values()], erbij, bijgewerkt, overgeslagen: kandidaten.filter((n) => !oud.has(n.id)).length - erbij }
}

// Volledig gesprek als notitie (voor je Obsidian-kluis).
const veilig = (s) => String(s || '').replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '')
export function alsNotitie(c) {
  const datum = (c.gemaakt || c.gewijzigd || '').slice(0, 10)
  const ai = c.bron === 'claude' ? 'Claude' : 'ChatGPT'
  const titel = veilig(c.titel || c.berichten.find((m) => m.wie === 'jij')?.tekst) || 'Zonder titel'
  const tekst = `---\nbron: ${ai}\ndatum: ${datum}\nlink: ${c.url}\n---\n# ${titel}\n\n` + c.berichten.map((m) => `## ${m.wie === 'jij' ? 'Ik' : ai}\n\n${m.tekst.trim()}\n`).join('\n')
  return { map: ai, naam: `${datum} ${titel} ${c.bronId.slice(0, 6)}`.trim(), tekst }
}

// Groepen voor het overzicht.
export function groepeer(chats, nu = Date.now()) {
  const dag = 864e5, t = (c) => new Date(c.gewijzigd || c.gemaakt || c.gezien || 0).getTime()
  const open = chats.filter((c) => !c.weg && c.status !== 'klaar').sort((a, b) => t(b) - t(a))
  return {
    week: open.filter((c) => nu - t(c) <= 7 * dag),
    maand: open.filter((c) => nu - t(c) > 7 * dag && nu - t(c) <= 31 * dag),
    eerder: open.filter((c) => nu - t(c) > 31 * dag),
    klaar: chats.filter((c) => !c.weg && c.status === 'klaar').sort((a, b) => t(b) - t(a)),
  }
}

// ── Live meelezen ───────────────────────────────────────────────────
// Dit stukje draait in het Claude- of ChatGPT-venster ín Levi HQ en leest alleen wat daar al op het
// scherm staat: de lijst met gesprekken in de zijbalk en je eigen vragen in het open gesprek.
// Het doet zelf geen verzoeken naar Claude of ChatGPT.
export const LEES_DOM = `(() => { try {
  const claude = location.hostname.endsWith('claude.ai');
  const re = claude ? /^\\/chat\\/([0-9a-f-]{16,})/ : /\\/c\\/([0-9a-z-]{16,})/;
  const gehad = new Set(), lijst = [];
  for (const a of document.querySelectorAll('a[href]')) {
    const m = (a.getAttribute('href') || '').match(re);
    if (!m || gehad.has(m[1])) continue;
    const t = (a.innerText || a.textContent || '').replace(/\\s+/g, ' ').trim();
    if (!t) continue;
    gehad.add(m[1]); lijst.push({ id: m[1], titel: t.slice(0, 120) });
    if (lijst.length >= 80) break;
  }
  const open = location.pathname.match(re);
  const q = claude ? '[data-testid="user-message"]' : '[data-message-author-role="user"]';
  const prompts = open ? [...document.querySelectorAll(q)].map((e) => (e.innerText || '').trim()).filter(Boolean).map((t) => t.slice(0, 4000)) : [];
  return { host: location.hostname, open: open ? open[1] : null, titel: document.title, lijst, prompts };
} catch (e) { return null } })()`

const HOST = { claude: 'claude.ai', chatgpt: 'chatgpt.com' }
const linkVoor = (bron, id) => (bron === 'claude' ? `https://claude.ai/chat/${id}` : `https://chatgpt.com/c/${id}`)
const schoonTitel = (t) => { t = String(t || '').replace(/\s*[-|–]\s*(Claude|ChatGPT)\s*$/i, '').replace(/^(Claude|ChatGPT)\s*[-|–]\s*/i, '').trim(); return /^(claude|chatgpt|new chat|nieuwe chat|untitled)?$/i.test(t) ? '' : t }

// Wat het venster liet zien samenvoegen met je overzicht. Geeft dezelfde lijst terug als er niets veranderde.
export function verwerkLive(bestaand, bron, snap, nu = new Date().toISOString()) {
  if (!snap || !HOST[bron] || !String(snap.host || '').endsWith(HOST[bron])) return bestaand
  const idx = new Map(bestaand.map((x, i) => [x.id, i]))
  let uit = bestaand, zichtbaar = bestaand.filter((x) => !x.weg).length
  const zet = (i, patch) => { if (uit === bestaand) uit = [...bestaand]; uit[i] = { ...uit[i], ...patch } }
  const nieuw = (id, naam, extra) => {
    if (zichtbaar >= MAX_CHATS) return
    if (uit === bestaand) uit = [...bestaand]
    idx.set(`c-${bron}-${id}`, uit.length); zichtbaar++
    uit.push({ id: `c-${bron}-${id}`, soort: 'chat', bron, naam: kap(naam, 90) || 'Zonder titel', url: linkVoor(bron, id), gemaakt: null, gewijzigd: null, gezien: nu, aantal: 0, prompts: [], status: 'bezig', project: null, weg: false, ...extra })
  }
  for (const x of (Array.isArray(snap.lijst) ? snap.lijst : []).slice(0, 80)) {
    if (!x?.id || typeof x.titel !== 'string') continue
    const i = idx.get(`c-${bron}-${x.id}`), naam = kap(x.titel, 90)
    if (i == null) nieuw(String(x.id), naam)
    else if (!uit[i].weg && naam && uit[i].naam !== naam) zet(i, { naam })
  }
  if (snap.open) {
    const mijn = (Array.isArray(snap.prompts) ? snap.prompts : []).filter((p) => typeof p === 'string' && p.trim())
    const kortP = mijn.slice(0, 8).map((t, k) => kap(t, k === 0 ? 700 : 200))
    const titel = schoonTitel(snap.titel)
    let i = idx.get(`c-${bron}-${snap.open}`)
    if (i == null && (mijn.length || titel)) { nieuw(String(snap.open), titel || mijn[0]); i = idx.get(`c-${bron}-${snap.open}`) }
    if (i != null && uit[i] && !uit[i].weg) {
      const o = uit[i], patch = {}
      // Meer vragen dan we kenden: je bent er net mee bezig geweest.
      if (mijn.length > (o.aantal || 0)) Object.assign(patch, { aantal: mijn.length, prompts: kortP, gewijzigd: nu, status: o.status === 'klaar' && (o.aantal || 0) > 0 ? 'bezig' : o.status })
      if (titel && kap(titel, 90) !== o.naam && !(Array.isArray(snap.lijst) && snap.lijst.some((x) => x.id === snap.open))) patch.naam = kap(titel, 90)
      if (Object.keys(patch).length) zet(i, patch)
    }
  }
  return uit
}

// ── Gesprekken bij een project ──────────────────────────────────────
// vast = door jou gekoppeld. voorstel = de projectnaam (of een kenmerkend woord eruit) komt voor in
// de titel of je eerste vraag; dat bevestig of verwerp je zelf.
const ALGEMEEN = new Set(['project', 'projecten', 'minor', 'school', 'werk', 'designer', 'design', 'website', 'webshop', 'nieuwe', 'nieuw', 'plan', 'planning', 'idee', 'ideeen', 'test', 'dagtest', 'security', 'room', 'escape'])
const woorden = (naam) => String(naam || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length >= 5 && !ALGEMEEN.has(w))
export function chatsVoorProject(p, chats) {
  const naam = String(p.naam || '').toLowerCase().trim(), kern = woorden(p.naam)
  const op = (a, b) => String(b.gewijzigd || b.gezien || '').localeCompare(String(a.gewijzigd || a.gezien || ''))
  const vast = [], voorstel = []
  for (const c of chats) {
    if (c.weg) continue
    if (c.project === p.id) { vast.push(c); continue }
    if (c.project || (c.nietBij || []).includes(p.id)) continue
    const tekst = `${c.naam} ${c.prompts?.[0] || ''}`.toLowerCase()
    if ((naam.length >= 4 && tekst.includes(naam)) || kern.some((w) => new RegExp(`(^|[^a-z0-9])${w}`).test(tekst))) voorstel.push(c)
  }
  return { vast: vast.sort(op), voorstel: voorstel.sort(op).slice(0, 8) }
}
