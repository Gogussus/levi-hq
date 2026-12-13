// Verbinding met Supabase: inloggen en rijen ophalen/wegschrijven.
// De Project URL en de anon public key zijn bedoeld om openbaar te zijn: de beveiliging
// zit in row level security (zie supabase/schema.sql). Zet hier NOOIT de service_role key.
import { LIJSTEN } from './sync.js'

// Vast ingesteld, zodat je op elk apparaat alleen nog hoeft in te loggen. Dit is de openbare (publishable) sleutel.
const VAST = { url: 'https://bbyyleczaodkwbqepkqf.supabase.co', key: 'sb_publishable_x4k5X59PZR_R9nq33hNKHg_xA2oGZuV' }
const KEY = 'levi-hq:cloud'

export const leesConfig = () => {
  if (VAST.url && VAST.key) return { ...VAST, vast: true }
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (c?.url && c?.key) return c
  } catch {}
  return null
}
export const controleerConfig = (url, key) => {
  url = String(url || '').trim().replace(/\/+$/, ''); key = String(key || '').trim()
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) return { fout: 'De Project URL ziet eruit als https://abcdefgh.supabase.co' }
  if (key.length < 20) return { fout: 'Dit lijkt geen geldige anon public key.' }
  // Een service_role key hoort nooit in een app: die omzeilt alle beveiliging.
  if (key.startsWith('sb_secret_')) return { fout: 'Dit is een geheime sleutel. Gebruik de anon public (publishable) key.' }
  try {
    const rol = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role
    if (rol && rol !== 'anon') return { fout: 'Dit is de service_role key. Gebruik de anon public key.' }
  } catch {}
  return { url, key }
}
export const bewaarConfig = (c) => { try { c ? localStorage.setItem(KEY, JSON.stringify({ url: c.url, key: c.key })) : localStorage.removeItem(KEY) } catch {} }

let client = null, clientVan = ''
export async function haalClient() {
  const c = leesConfig()
  if (!c) return null
  if (client && clientVan === c.url + c.key) return client
  const { createClient } = await import('@supabase/supabase-js')
  client = createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'levi-hq:sessie' } })
  clientVan = c.url + c.key
  return client
}

const PAGINA = 1000
// Alles wat sinds de cursor is gewijzigd, per lijst.
export async function haalOp(sb, cursor) {
  const rijen = []
  for (const lijst of LIJSTEN) {
    for (let van = 0; ; van += PAGINA) {
      let q = sb.from(lijst).select('id,data,verwijderd,gewijzigd,server').order('server', { ascending: true }).range(van, van + PAGINA - 1)
      if (cursor?.[lijst]) q = q.gte('server', cursor[lijst])
      const { data, error } = await q
      if (error) throw error
      for (const r of data) rijen.push({ lijst, id: r.id, data: r.data || {}, verwijderd: !!r.verwijderd, gewijzigd: new Date(r.gewijzigd).toISOString(), server: r.server })
      if (data.length < PAGINA) break
    }
  }
  return rijen
}
export async function duw(sb, perLijst) {
  for (const [lijst, rijen] of Object.entries(perLijst)) {
    for (let i = 0; i < rijen.length; i += 500) {
      const { error } = await sb.from(lijst).upsert(rijen.slice(i, i + 500), { onConflict: 'user_id,id' })
      if (error) throw error
    }
  }
}
// Live meekijken: bij elke wijziging op een ander apparaat meteen ophalen.
export function luister(sb, uid, bijWijziging) {
  let kanaal = sb.channel('levi-hq-' + uid)
  for (const lijst of LIJSTEN) kanaal = kanaal.on('postgres_changes', { event: '*', schema: 'public', table: lijst, filter: `user_id=eq.${uid}` }, bijWijziging)
  kanaal.subscribe()
  return () => { sb.removeChannel(kanaal) }
}
export const foutTekst = (e) => {
  const m = String(e?.message || e || '')
  if (/Invalid login credentials/i.test(m)) return 'E-mailadres of wachtwoord klopt niet.'
  if (/Email not confirmed/i.test(m)) return 'Bevestig eerst je e-mailadres via de mail van Supabase.'
  if (/already registered/i.test(m)) return 'Dit e-mailadres heeft al een account. Log in.'
  if (/Password should be/i.test(m)) return 'Kies een wachtwoord van minstens 6 tekens.'
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Geen verbinding. Wijzigingen blijven lokaal bewaard.'
  if (/relation .* does not exist|schema cache|PGRST205/i.test(m)) return 'De tabellen bestaan nog niet. Voer supabase/schema.sql uit in de SQL Editor.'
  if (/Invalid API key|JWT/i.test(m)) return 'De anon public key klopt niet.'
  return m || 'Onbekende fout.'
}
