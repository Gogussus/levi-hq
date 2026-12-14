const pad = (n) => String(n).padStart(2, '0')
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => iso(new Date())
export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}
export const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5)

export const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
const DAGEN_LANG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

export const fmt = (s) => {
  const d = parse(s)
  return `${d.getDate()} ${MND[d.getMonth()]}`
}
export const fmtLang = (s) => {
  const d = parse(s)
  return `${DAGEN_LANG[d.getDay()]} ${d.getDate()} ${MND[d.getMonth()]}`
}
export const dagKort = (s) => DAGEN[parse(s).getDay()]

// Korte, relatieve datum: "vandaag", "morgen", "wo", "2 d te laat", "24 dec"
export const rel = (s, t) => {
  if (!s) return ''
  const n = diff(s, t)
  if (n === 0) return 'vandaag'
  if (n === 1) return 'morgen'
  if (n < 0) return `${-n} d te laat`
  if (n < 7) return `${dagKort(s)} ${parse(s).getDate()}`
  return fmt(s)
}
export const over = (s, t) => {
  const n = diff(s, t)
  if (n === 0) return 'vandaag'
  if (n < 0) return `${-n} d te laat`
  return `over ${n} d`
}

export const volgende = (s, herhaling) => {
  if (!s) return null
  const d = parse(s)
  if (herhaling === 'dagelijks') d.setDate(d.getDate() + 1)
  else if (herhaling === 'wekelijks') d.setDate(d.getDate() + 7)
  else if (herhaling === 'maandelijks') {
    const dag = d.getDate()
    d.setDate(1)
    d.setMonth(d.getMonth() + 1)
    d.setDate(Math.min(dag, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  } else if (herhaling === 'jaarlijks') d.setFullYear(d.getFullYear() + 1)
  else return null
  return iso(d)
}

export const euro = (n) =>
  new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n || 0)
