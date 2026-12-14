// Levi HQ desktop-app. Wordt gestart door main.cjs, vanuit de ingebouwde of de bijgewerkte bundel.
const { app, BrowserWindow, Menu, Tray, shell, nativeTheme, nativeImage, ipcMain, dialog, globalShortcut, session, protocol, net, safeStorage } = require('electron')
const { pathToFileURL } = require('url')
const { execFile } = require('child_process')
const os = require('os')
const path = require('path')
const fs = require('fs')

module.exports = function start(ctx) {
app.commandLine.appendSwitch('lang', 'nl') // Nederlandse datumvelden en meldingen
const enige = app.requestSingleInstanceLock()
if (!enige) app.quit()

let win = null
let tray = null
let stopt = false // echt afsluiten (anders verbergt sluiten het venster naar het systeemvak)
let sneltoetsOk = false
const VERBORGEN = process.argv.includes('--verborgen') // gestart met de computer: alleen in het systeemvak
const stateFile = () => path.join(app.getPath('userData'), 'venster.json')
const leesState = () => {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')) } catch { return {} }
}
const bewaarState = () => {
  if (!win || win.isDestroyed()) return
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() }))
  } catch {}
}

function maakVenster() {
  nativeTheme.themeSource = 'dark' // donkere titelbalk
  const s = leesState()
  win = new BrowserWindow({
    width: s.width || 1440,
    height: s.height || 900,
    x: s.x,
    y: s.y,
    minWidth: 380,
    minHeight: 600,
    backgroundColor: '#050505',
    title: 'Levi HQ',
    icon: path.join(ctx.builtinRoot, 'build/icon.png'),
    show: false,
    autoHideMenuBar: true,
    // Eigen titelbalk: de HUD-balk van de app, met de vensterknoppen er rood overheen.
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' } : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#050505', symbolColor: '#ff2d2d', height: 36 } }),
    webPreferences: { preload: path.join(ctx.root, 'electron/preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, webviewTag: true },
  })
  if (s.max) win.maximize()
  win.once('ready-to-show', () => { if (!(VERBORGEN && tray)) win.show() })
  win.on('close', (e) => {
    bewaarState()
    if (!stopt && tray) { e.preventDefault(); win.hide() }
  })
  win.on('page-title-updated', (e) => e.preventDefault())

  // Links naar buiten openen in de gewone browser, niet in de app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://levi/')) { e.preventDefault(); if (/^(https?|obsidian):/.test(url)) shell.openExternal(url) }
  })

  win.loadURL('app://levi/index.html')
}

// Sneltoetsen zonder zichtbare menubalk.
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: 'Levi HQ', submenu: [
    { label: 'Vernieuwen', accelerator: 'CmdOrCtrl+R', click: () => win?.webContents.reload() },
    { label: 'Volledig scherm', accelerator: 'F11', click: () => win?.setFullScreen(!win.isFullScreen()) },
    { label: 'Groter', accelerator: 'CmdOrCtrl+=', click: () => win?.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5) },
    { label: 'Kleiner', accelerator: 'CmdOrCtrl+-', click: () => win?.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5) },
    { label: 'Normale grootte', accelerator: 'CmdOrCtrl+0', click: () => win?.webContents.setZoomLevel(0) },
    { type: 'separator' },
    { label: 'Afsluiten', accelerator: 'CmdOrCtrl+Q', click: () => { stopt = true; app.quit() } },
  ] },
]))

// ── Instellingen ────────────────────────────────────────────────────
const cfgFile = () => path.join(app.getPath('userData'), 'config.json')
const cfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) } catch { return {} } }
const cfgSet = (o) => { try { fs.writeFileSync(cfgFile(), JSON.stringify({ ...cfg(), ...o })) } catch {} }

// ── Systeem ─────────────────────────────────────────────────────────
let vorigeCpu = null
const cpuTik = () => os.cpus().reduce((a, c) => { const t = c.times; a.idle += t.idle; a.tot += t.user + t.nice + t.sys + t.idle + t.irq; return a }, { idle: 0, tot: 0 })
ipcMain.handle('sys', () => {
  const nu = cpuTik(), v = vorigeCpu || nu
  vorigeCpu = nu
  const dt = nu.tot - v.tot
  return {
    cpu: dt > 0 ? Math.round(100 * (1 - (nu.idle - v.idle) / dt)) : 0,
    mem: Math.round(100 * (1 - os.freemem() / os.totalmem())),
    memGb: Math.round(os.totalmem() / 1073741824),
    kernen: os.cpus().length,
    host: os.hostname(),
    uptime: os.uptime(),
  }
})

// ── Obsidian-kluis: alleen lezen/schrijven binnen de gekozen map ────
const binnenKluis = (pad) => {
  const ruw = cfg().vault
  if (!ruw || typeof pad !== 'string') return null
  const kluis = path.resolve(ruw)
  const abs = path.resolve(kluis, pad)
  return abs === kluis || abs.startsWith(kluis + path.sep) ? abs : null
}
const loop = (dir, uit, diepte = 0) => {
  if (diepte > 8 || uit.length >= 4000) return
  let items = []
  try { items = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const it of items) {
    if (it.name.startsWith('.') || it.name === 'node_modules') continue
    const p = path.join(dir, it.name)
    if (it.isDirectory()) loop(p, uit, diepte + 1)
    else if (it.name.toLowerCase().endsWith('.md')) uit.push(p)
  }
}
ipcMain.handle('vault:get', () => cfg().vault || null)
ipcMain.handle('vault:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Kies je Obsidian-kluis', properties: ['openDirectory'] })
  if (r.canceled || !r.filePaths[0]) return cfg().vault || null
  cfgSet({ vault: r.filePaths[0] })
  return r.filePaths[0]
})
ipcMain.handle('vault:scan', () => {
  const kluis = cfg().vault
  if (!kluis) return null
  const files = []
  loop(kluis, files)
  const met = files.map((p) => { try { return { p, m: fs.statSync(p).mtimeMs } } catch { return null } }).filter(Boolean).sort((a, b) => b.m - a.m)
  const taken = []
  for (const f of met.slice(0, 400)) {
    if (taken.length >= 200) break
    let tekst = ''
    try { tekst = fs.readFileSync(f.p, 'utf8') } catch { continue }
    if (!tekst.includes('- [ ]')) continue
    tekst.split(/\r?\n/).forEach((regel, i) => {
      const m = regel.match(/^\s*[-*] \[ \] (.+)$/)
      if (m && taken.length < 200) taken.push({ pad: path.relative(kluis, f.p), regel: i, tekst: m[1].trim(), noot: path.basename(f.p, '.md') })
    })
  }
  return {
    kluis: path.basename(kluis), aantal: files.length, taken,
    notities: met.slice(0, 24).map((f) => ({ pad: path.relative(kluis, f.p), naam: path.basename(f.p, '.md'), map: path.relative(kluis, path.dirname(f.p)), m: f.m })),
  }
})
ipcMain.handle('vault:toggle', (_, t) => {
  const abs = binnenKluis(t?.pad)
  if (!abs) return false
  try {
    const eol = fs.readFileSync(abs, 'utf8').includes('\r\n') ? '\r\n' : '\n'
    const regels = fs.readFileSync(abs, 'utf8').split(/\r?\n/)
    const r = regels[t.regel]
    if (r == null || !r.includes('[ ]') || !r.includes(t.tekst)) return false
    regels[t.regel] = r.replace('[ ]', '[x]')
    fs.writeFileSync(abs, regels.join(eol))
    return true
  } catch { return false }
})
ipcMain.handle('vault:capture', (_, { tekst, taak }) => {
  const abs = binnenKluis('Inbox.md')
  if (!abs || typeof tekst !== 'string' || !tekst.trim()) return false
  try {
    const d = new Date(), stempel = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const oud = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '# Inbox\n'
    fs.writeFileSync(abs, oud.replace(/\s*$/, '\n') + (taak ? `- [ ] ${tekst.trim()} (${stempel})\n` : `- ${tekst.trim()} (${stempel})\n`))
    return true
  } catch { return false }
})
// Agentteam: één map die je zelf kiest. HQ leest daar alleen team.json en schrijft alleen antwoorden.json.
ipcMain.handle('team:get', () => cfg().team || null)
ipcMain.handle('team:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Kies de map van je agentteam', properties: ['openDirectory'] })
  if (r.canceled || !r.filePaths[0]) return cfg().team || null
  cfgSet({ team: r.filePaths[0] })
  return r.filePaths[0]
})
ipcMain.handle('team:los', () => { cfgSet({ team: null }); return true })
ipcMain.handle('team:lees', () => {
  const map = cfg().team
  if (!map) return null
  try {
    const f = path.join(path.resolve(map), 'team.json')
    if (fs.statSync(f).size > 1024 * 1024) return null
    return JSON.parse(fs.readFileSync(f, 'utf8'))
  } catch { return null }
})
ipcMain.handle('team:schrijf', (_, antwoorden) => {
  const map = cfg().team
  if (!map || !Array.isArray(antwoorden) || antwoorden.length > 200) return false
  const schoon = antwoorden.filter((a) => a && typeof a.id === 'string' && /^[a-z0-9-]{1,60}$/.test(a.id) && typeof a.keuze === 'string')
    .map((a) => ({ id: a.id, keuze: a.keuze.slice(0, 24), op: String(a.op || '').slice(0, 30), notitie: String(a.notitie || '').slice(0, 300) }))
  try {
    const doel = path.join(path.resolve(map), 'antwoorden.json'), tekst = JSON.stringify(schoon, null, 2) + '\n'
    try { if (fs.readFileSync(doel, 'utf8') === tekst) return true } catch {}
    // Eerst naar een tijdelijk bestand, dan hernoemen: de agents lezen nooit een half bestand.
    const tmp = doel + '.tmp'
    fs.writeFileSync(tmp, tekst); fs.renameSync(tmp, doel)
    return true
  } catch { return false }
})
// Volledige AI-gesprekken als notities in de kluis: Levi HQ/AI-archief/<Claude|ChatGPT>/<naam>.md
ipcMain.handle('vault:archief', (_, items) => {
  if (!cfg().vault || !Array.isArray(items)) return { ok: false, aantal: 0 }
  const schoon = (t) => String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '')
  let aantal = 0
  for (const it of items.slice(0, 500)) {
    const map = schoon(it?.map), naam = schoon(it?.naam)
    if (!map || !naam || typeof it.tekst !== 'string' || it.tekst.length > 4 * 1024 * 1024) continue
    const abs = binnenKluis(path.join('Levi HQ', 'AI-archief', map, naam + '.md'))
    if (!abs) continue
    try { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, it.tekst); aantal++ } catch {}
  }
  return { ok: true, aantal }
})
ipcMain.handle('vault:open', (_, pad) => {
  const abs = binnenKluis(pad)
  if (abs) shell.openExternal('obsidian://open?path=' + encodeURIComponent(abs))
  return !!abs
})

// ── Bedieningscentrum: programma's, mappen en bestanden ─────────────
// De app mag alleen openen wat deze code zelf heeft aangeboden (uitgegeven paden),
// en alleen de vaste systeemopdrachten hieronder. Nooit vrije commando's.
const WIN = process.platform === 'win32', MAC = process.platform === 'darwin'
const uitgegeven = new Set()
const geef = (p) => { uitgegeven.add(p); return p }
const start = (cmd, args = []) => new Promise((ok) => {
  try { execFile(cmd, args, { windowsHide: true }, () => {}).on('error', () => ok(false)).on('spawn', () => ok(true)) } catch { ok(false) }
})

// Programma's
let apps = null, appsOp = 0
const SLA_OVER = /uninstall|verwijder|readme|help|license|licentie|website|documentation|release notes/i
const lnkLoop = (dir, uit, diepte = 0) => {
  if (diepte > 4) return
  let items = []
  try { items = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const it of items) {
    const p = path.join(dir, it.name)
    if (it.isDirectory()) { if (MAC && it.name.endsWith('.app')) uit.push({ naam: it.name.slice(0, -4), pad: p }); else lnkLoop(p, uit, diepte + 1) }
    else if (/\.(lnk|url|appref-ms)$/i.test(it.name) && !SLA_OVER.test(it.name)) uit.push({ naam: it.name.replace(/\.[^.]+$/, ''), pad: p })
    else if (!WIN && !MAC && it.name.endsWith('.desktop')) {
      try { const m = fs.readFileSync(p, 'utf8').match(/^Name=(.+)$/m); if (m) uit.push({ naam: m[1].trim(), pad: p }) } catch {}
    }
  }
}
const startApps = () => new Promise((ok) => {
  // Windows: de volledige lijst van het Startmenu, inclusief Store-apps.
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | ConvertTo-Json -Compress'],
    { windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024 }, (fout, uit) => {
      if (fout) return ok([])
      try {
        const r = JSON.parse(uit)
        ok((Array.isArray(r) ? r : [r]).filter((a) => a?.Name && a?.AppID && !SLA_OVER.test(a.Name)).map((a) => ({ naam: a.Name, appId: String(a.AppID) })))
      } catch { ok([]) }
    }).on('error', () => ok([]))
})
const laadApps = async () => {
  if (apps && Date.now() - appsOp < 10 * 60000) return apps
  let lijst = []
  if (WIN) {
    lijst = await startApps()
    if (!lijst.length) {
      lnkLoop(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft\\Windows\\Start Menu\\Programs'), lijst)
      lnkLoop(path.join(app.getPath('appData'), 'Microsoft\\Windows\\Start Menu\\Programs'), lijst)
    }
  } else if (MAC) {
    for (const d of ['/Applications', '/System/Applications', path.join(os.homedir(), 'Applications')]) lnkLoop(d, lijst, 3)
  } else lnkLoop('/usr/share/applications', lijst, 4)
  const gezien = new Set()
  apps = lijst.filter((a) => { const k = a.naam.toLowerCase(); if (gezien.has(k)) return false; gezien.add(k); return true })
    .sort((a, b) => a.naam.localeCompare(b.naam))
  apps.forEach((a) => geef(a.appId ? 'app:' + a.appId : a.pad))
  appsOp = Date.now()
  return apps
}

// Mappen
const MAPPEN = [['Bureaublad', 'desktop'], ['Documenten', 'documents'], ['Downloads', 'downloads'], ['Afbeeldingen', 'pictures'], ['Muziek', 'music'], ["Video's", 'videos'], ['Persoonlijke map', 'home']]
const mappen = () => {
  const uit = []
  const gehad = new Set()
  for (const [naam, sleutel] of MAPPEN) {
    try {
      let p = app.getPath(sleutel)
      // Linux zonder ingestelde standaardmappen geeft de persoonlijke map terug: dan de gewone naam proberen.
      if (sleutel !== 'home' && p === os.homedir()) p = path.join(p, sleutel[0].toUpperCase() + sleutel.slice(1))
      if (gehad.has(p) || (sleutel !== 'home' && p === os.homedir()) || !fs.existsSync(p)) continue
      gehad.add(p); uit.push({ naam, pad: geef(p) })
    } catch {}
  }
  try {
    for (const it of fs.readdirSync(os.homedir(), { withFileTypes: true })) {
      if (it.isDirectory() && /^(OneDrive|Dropbox|Google Drive|iCloudDrive)/i.test(it.name)) uit.push({ naam: it.name, pad: geef(path.join(os.homedir(), it.name)) })
    }
  } catch {}
  const kluis = cfg().vault
  if (kluis) uit.push({ naam: 'Obsidian-kluis', pad: geef(path.resolve(kluis)) })
  return uit
}

// Bestanden: een index van namen in je eigen mappen, op de achtergrond opgebouwd.
let index = [], indexOp = 0, indexBezig = null
const MAX_INDEX = 150000
const NIET = /^(node_modules|AppData|Library|\$RECYCLE\.BIN|System Volume Information|__pycache__|venv|dist|build|target)$/i
const bouwIndex = async () => {
  // macOS vraagt per map om toestemming: daar alleen Bureaublad, Documenten en Downloads doorzoeken
  // (Foto's, Muziek en cloudmappen geven elk een eigen melding).
  const mag = (m) => m.naam !== 'Persoonlijke map' && (process.platform !== 'darwin' || ['Bureaublad', 'Documenten', 'Downloads'].includes(m.naam))
  const uit = [], wortels = [...new Set(mappen().filter(mag).map((m) => m.pad))]
  const gezien = new Set()
  const loopAsync = async (dir, diepte) => {
    if (diepte > 7 || uit.length >= MAX_INDEX || gezien.has(dir)) return
    gezien.add(dir)
    let items = []
    try { items = await fs.promises.readdir(dir, { withFileTypes: true }) } catch { return }
    for (const it of items) {
      if (uit.length >= MAX_INDEX) return
      if (it.name.startsWith('.') || it.name.startsWith('~$') || NIET.test(it.name)) continue
      const p = path.join(dir, it.name), map = it.isDirectory()
      if (!map && !it.isFile()) continue
      uit.push({ n: it.name.toLowerCase(), p, map })
      if (map) await loopAsync(p, diepte + 1)
    }
  }
  for (const w of wortels) await loopAsync(w, 0)
  index = uit; indexOp = Date.now()
}
const zorgIndex = () => {
  if (!indexBezig && Date.now() - indexOp > 10 * 60000) indexBezig = bouwIndex().catch(() => {}).finally(() => { indexBezig = null })
  return indexOp ? Promise.resolve() : indexBezig
}
const scoor = (naam, termen) => {
  let s = 0
  for (const t of termen) { const i = naam.indexOf(t); if (i < 0) return -1; s += i === 0 ? 40 : /[\s._\-(]/.test(naam[i - 1]) ? 20 : 5 }
  return s + Math.max(0, 30 - naam.length / 2)
}
const termenVan = (q) => String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)

ipcMain.handle('pc:apps', async (_, q) => {
  const termen = termenVan(q), lijst = await laadApps()
  if (!termen.length) return []
  return lijst.map((a) => ({ a, s: scoor(a.naam.toLowerCase(), termen) })).filter((x) => x.s >= 0).sort((x, y) => y.s - x.s).slice(0, 8)
    .map(({ a }) => ({ naam: a.naam, doel: a.appId ? 'app:' + a.appId : a.pad }))
})
ipcMain.handle('pc:mappen', () => mappen().map((m) => ({ naam: m.naam, doel: m.pad })))
ipcMain.handle('pc:zoek', async (_, q) => {
  const termen = termenVan(q)
  if (!termen.length || termen.join('').length < 2) return { items: [], totaal: index.length, klaar: !!indexOp }
  await zorgIndex()
  const top = []
  for (const f of index) {
    const s = scoor(f.n, termen)
    if (s < 0) continue
    top.push({ f, s: s + (f.map ? 8 : 0) })
    if (top.length > 4000) break
  }
  top.sort((x, y) => y.s - x.s)
  return {
    items: top.slice(0, 12).map(({ f }) => ({ naam: path.basename(f.p), map: f.map, waar: path.dirname(f.p).replace(os.homedir(), '~'), doel: geef(f.p) })),
    totaal: index.length, klaar: !!indexOp,
  }
})
ipcMain.handle('pc:open', async (_, doel) => {
  if (typeof doel !== 'string' || !uitgegeven.has(doel)) return false
  if (doel.startsWith('app:')) return start('explorer.exe', ['shell:AppsFolder\\' + doel.slice(4)])
  return (await shell.openPath(doel)) === ''
})
ipcMain.handle('pc:toon', (_, doel) => {
  if (typeof doel !== 'string' || doel.startsWith('app:') || !uitgegeven.has(doel)) return false
  shell.showItemInFolder(doel)
  return true
})
ipcMain.handle('pc:web', (_, url) => {
  if (typeof url !== 'string' || !/^https?:\/\/[^\s]+$/i.test(url)) return false
  shell.openExternal(url)
  return true
})
// Vaste systeemopdrachten per besturingssysteem.
const cmdStart = (wat) => start('cmd.exe', ['/c', 'start', '', wat])
const SYSTEEM = WIN ? {
  vergrendel: ['Computer vergrendelen', () => start('rundll32.exe', ['user32.dll,LockWorkStation'])],
  instellingen: ['Instellingen', () => shell.openExternal('ms-settings:').then(() => true, () => false)],
  taakbeheer: ['Taakbeheer', () => cmdStart('taskmgr')],
  verkenner: ['Verkenner', () => start('explorer.exe')],
  terminal: ['Terminal', async () => (await cmdStart('wt')) || cmdStart('cmd')],
  rekenmachine: ['Rekenmachine', () => start('calc.exe')],
  knippen: ['Schermafbeelding maken', () => shell.openExternal('ms-screenclip:').then(() => true, () => false)],
  kladblok: ['Kladblok', () => start('notepad.exe')],
} : MAC ? {
  vergrendel: ['Scherm vergrendelen', () => start('pmset', ['displaysleepnow'])],
  instellingen: ['Systeeminstellingen', () => start('open', ['-b', 'com.apple.systempreferences'])],
  taakbeheer: ['Activiteitenweergave', () => start('open', ['-a', 'Activity Monitor'])],
  verkenner: ['Finder', () => start('open', [os.homedir()])],
  terminal: ['Terminal', () => start('open', ['-a', 'Terminal'])],
  rekenmachine: ['Rekenmachine', () => start('open', ['-a', 'Calculator'])],
} : {}
ipcMain.handle('pc:systeem', () => Object.entries(SYSTEEM).map(([id, [naam]]) => ({ id, naam })))
ipcMain.handle('pc:doe', (_, id) => (Object.hasOwn(SYSTEEM, id) ? SYSTEEM[id][1]() : false))

// Notities in de kluis zoeken op naam.
let notities = [], notitiesOp = 0
ipcMain.handle('vault:zoek', (_, q) => {
  const ruw = cfg().vault, termen = termenVan(q)
  if (!ruw || !termen.length) return []
  const kluis = path.resolve(ruw)
  if (Date.now() - notitiesOp > 60000) { const f = []; loop(kluis, f); notities = f; notitiesOp = Date.now() }
  return notities.map((p) => ({ p, s: scoor(path.basename(p, '.md').toLowerCase(), termen) })).filter((x) => x.s >= 0).sort((x, y) => y.s - x.s).slice(0, 6)
    .map(({ p }) => ({ naam: path.basename(p, '.md'), pad: path.relative(kluis, p), map: path.relative(kluis, path.dirname(p)) }))
})
ipcMain.handle('vault:app', () => {
  const ruw = cfg().vault
  if (!ruw) return false
  shell.openExternal('obsidian://open?path=' + encodeURIComponent(path.resolve(ruw)))
  return true
})

// ── Agenda ──────────────────────────────────────────────────────────
// 1) Apple-agenda (iCloud) via CalDAV: lezen én schrijven. Het app-specifieke wachtwoord wordt
//    versleuteld door het besturingssysteem bewaard (safeStorage), alleen op deze computer.
// 2) Deellinks (webcal): alleen lezen.
const CALDAV = process.env.LEVI_CALDAV || 'https://caldav.icloud.com/'
const agendaUrl = (u) => {
  const s = String(u || '').trim().replace(/^webcal:\/\//i, 'https://')
  return /^https:\/\/[^\s]+$/i.test(s) || /^http:\/\/127\.0\.0\.1(:\d+)?\//.test(s) ? s : null
}
const xmlUit = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#13;/g, '\r').replace(/&#10;/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const veld = (xml, naam) => { const m = xml.match(new RegExp(`<(?:[\\w-]+:)?${naam}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${naam}>`, 'i')); return m ? m[1] : null }
const antwoorden = (xml) => xml.split(/<(?:[\w-]+:)?response(?:\s[^>]*)?>/i).slice(1)
const hrefIn = (xml) => { const h = veld(xml || '', 'href'); return h ? xmlUit(h).trim() : null }
// Bewust de fetch van Node en niet die van Chromium: die onthoudt wachtwoorden en blijft hangen bij een fout wachtwoord.
const dav = (gebruiker, wachtwoord) => async (url, method, { body, depth, headers } = {}) => {
  const r = await fetch(url, {
    method, body, cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Basic ' + Buffer.from(`${gebruiker}:${wachtwoord}`).toString('base64'), ...(body ? { 'Content-Type': 'application/xml; charset=utf-8' } : {}), ...(depth != null ? { Depth: String(depth) } : {}), ...headers },
  })
  return { status: r.status, ok: r.status >= 200 && r.status < 300, tekst: await r.text(), etag: r.headers.get('etag'), url: r.url || url }
}
const caldavCfg = () => {
  const c = cfg().caldav
  if (!c?.gebruiker || !c?.geheim || !c?.thuis) return null
  try { return { ...c, wachtwoord: safeStorage.decryptString(Buffer.from(c.geheim, 'base64')) } } catch { return null }
}
const NS = 'xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"'
async function ontdek(vraag) {
  const a = await vraag(CALDAV, 'PROPFIND', { depth: 0, body: `<d:propfind ${NS}><d:prop><d:current-user-principal/></d:prop></d:propfind>` })
  if (a.status === 401 || a.status === 403) return { fout: 'Apple-ID of app-specifiek wachtwoord klopt niet.' }
  const hoofd = hrefIn(veld(a.tekst, 'current-user-principal'))
  if (!a.ok || !hoofd) return { fout: 'De agendaserver gaf geen antwoord (' + a.status + ').' }
  const hoofdUrl = new URL(hoofd, a.url).toString()
  const b = await vraag(hoofdUrl, 'PROPFIND', { depth: 0, body: `<d:propfind ${NS}><d:prop><c:calendar-home-set/></d:prop></d:propfind>` })
  const thuis = hrefIn(veld(b.tekst, 'calendar-home-set'))
  if (!b.ok || !thuis) return { fout: 'Geen agenda gevonden bij dit account.' }
  const thuisUrl = new URL(thuis, hoofdUrl).toString()
  const c = await vraag(thuisUrl, 'PROPFIND', { depth: 1, body: `<d:propfind ${NS}><d:prop><d:displayname/><d:resourcetype/><c:supported-calendar-component-set/></d:prop></d:propfind>` })
  if (!c.ok) return { fout: 'Agenda\'s ophalen is mislukt (' + c.status + ').' }
  const agendas = []
  for (const r of antwoorden(c.tekst)) {
    const soort = veld(r, 'resourcetype') || '', comps = veld(r, 'supported-calendar-component-set')
    if (!/<(?:[\w-]+:)?calendar[\s/>]/i.test(soort)) continue
    if (comps && !/VEVENT/i.test(comps)) continue // herinneringen e.d. overslaan
    const href = hrefIn(r)
    if (href) agendas.push({ url: new URL(href, thuisUrl).toString(), naam: xmlUit(veld(r, 'displayname') || '').trim() || 'Agenda' })
  }
  if (!agendas.length) return { fout: 'Geen agenda gevonden bij dit account.' }
  return { thuis: thuisUrl, agendas }
}
const binnenAgenda = (href) => {
  const c = cfg().caldav
  if (!c || typeof href !== 'string') return null
  try { const u = new URL(href, c.thuis).toString(); return (c.agendas || []).some((a) => u.startsWith(a.url) && u.length > a.url.length) ? u : null } catch { return null }
}

ipcMain.handle('agenda:status', () => {
  const c = cfg().caldav
  return {
    links: Array.isArray(cfg().agenda) ? cfg().agenda : [],
    veilig: safeStorage.isEncryptionAvailable(),
    caldav: c?.thuis ? { gebruiker: c.gebruiker, agendas: (c.agendas || []).map((a) => ({ url: a.url, naam: a.naam })), schrijf: c.schrijf } : null,
  }
})
ipcMain.handle('agenda:koppel', async (_, { gebruiker, wachtwoord } = {}) => {
  gebruiker = String(gebruiker || '').trim(); wachtwoord = String(wachtwoord || '').trim()
  if (!gebruiker || !wachtwoord) return { fout: 'Vul je Apple-ID en het app-specifieke wachtwoord in.' }
  if (!safeStorage.isEncryptionAvailable()) return { fout: 'Deze computer kan het wachtwoord niet veilig bewaren.' }
  try {
    const r = await ontdek(dav(gebruiker, wachtwoord))
    if (r.fout) return r
    cfgSet({ caldav: { gebruiker, geheim: safeStorage.encryptString(wachtwoord).toString('base64'), thuis: r.thuis, agendas: r.agendas, schrijf: r.agendas[0].url } })
    return { ok: true, agendas: r.agendas }
  } catch (e) { return { fout: 'Geen verbinding met de agendaserver.' } }
})
ipcMain.handle('agenda:kies', (_, url) => {
  const c = cfg().caldav
  if (!c || !(c.agendas || []).some((a) => a.url === url)) return false
  cfgSet({ caldav: { ...c, schrijf: url } })
  return true
})
ipcMain.handle('agenda:ontkoppel', () => { cfgSet({ caldav: null }); return true })
ipcMain.handle('agenda:set', (_, links) => {
  const lijst = [...new Set((Array.isArray(links) ? links : []).map(agendaUrl).filter(Boolean))].slice(0, 10)
  cfgSet({ agenda: lijst })
  return lijst
})
// Alles ophalen. van/tot als "YYYYMMDD".
ipcMain.handle('agenda:haal', async (_, { van, tot } = {}) => {
  const uit = { links: [], caldav: null }
  for (const url of (Array.isArray(cfg().agenda) ? cfg().agenda : [])) {
    try {
      const r = await net.fetch(url, { cache: 'no-store' })
      const tekst = r.ok ? await r.text() : ''
      uit.links.push(tekst.includes('BEGIN:VCALENDAR') ? { ok: true, tekst: tekst.slice(0, 8 * 1024 * 1024) } : { ok: false })
    } catch { uit.links.push({ ok: false }) }
  }
  const c = caldavCfg()
  if (c) {
    if (!/^\d{8}$/.test(van || '') || !/^\d{8}$/.test(tot || '')) return { ...uit, caldav: { ok: false } }
    const vraag = dav(c.gebruiker, c.wachtwoord), stukken = []
    try {
      for (const a of c.agendas || []) {
        const r = await vraag(a.url, 'REPORT', { depth: 1, body: `<c:calendar-query ${NS}><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${van}T000000Z" end="${tot}T000000Z"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>` })
        if (r.status === 401 || r.status === 403) { uit.caldav = { ok: false, fout: 'Het app-specifieke wachtwoord werkt niet meer. Koppel de agenda opnieuw.' }; return uit }
        if (!r.ok) throw new Error('status ' + r.status)
        for (const x of antwoorden(r.tekst)) {
          const href = hrefIn(x), data = veld(x, 'calendar-data')
          if (href && data) stukken.push({ href: new URL(href, a.url).toString(), agenda: a.naam, tekst: xmlUit(data) })
        }
      }
      uit.caldav = { ok: true, stukken }
    } catch { uit.caldav = { ok: false } }
  }
  return uit
})
ipcMain.handle('agenda:lees', async (_, href) => {
  const c = caldavCfg(), url = binnenAgenda(href)
  if (!c || !url) return { ok: false }
  try { const r = await dav(c.gebruiker, c.wachtwoord)(url, 'GET'); return r.ok ? { ok: true, tekst: r.tekst, etag: r.etag } : { ok: false } } catch { return { ok: false } }
})
ipcMain.handle('agenda:schrijf', async (_, { href, naam, tekst, etag } = {}) => {
  const c = caldavCfg()
  if (!c || typeof tekst !== 'string' || !tekst.includes('BEGIN:VCALENDAR') || tekst.length > 2 * 1024 * 1024) return { ok: false }
  // Nieuw: in de gekozen agenda, onder een eigen bestandsnaam. Bestaand: alleen binnen je eigen agenda's.
  const url = href ? binnenAgenda(href) : (/^[\w-]{8,80}$/.test(naam || '') ? c.schrijf + naam + '.ics' : null)
  if (!url) return { ok: false }
  try {
    const r = await dav(c.gebruiker, c.wachtwoord)(url, 'PUT', { body: tekst, headers: { 'Content-Type': 'text/calendar; charset=utf-8', ...(href ? (etag ? { 'If-Match': etag } : {}) : { 'If-None-Match': '*' }) } })
    return { ok: r.ok, status: r.status }
  } catch { return { ok: false } }
})
ipcMain.handle('agenda:wis', async (_, href) => {
  const c = caldavCfg(), url = binnenAgenda(href)
  if (!c || !url) return { ok: false }
  try { const r = await dav(c.gebruiker, c.wachtwoord)(url, 'DELETE'); return { ok: r.ok || r.status === 404 } } catch { return { ok: false } }
})

// ── App-gedrag ──────────────────────────────────────────────────────
// Starten met de computer werkt alleen voor de geïnstalleerde app; dan start hij stil in het systeemvak.
ipcMain.handle('autostart:get', () => ({ kan: app.isPackaged, aan: app.isPackaged && app.getLoginItemSettings({ args: ['--verborgen'] }).openAtLogin }))
ipcMain.handle('autostart:set', (_, aan) => {
  if (!app.isPackaged) return { kan: false, aan: false }
  app.setLoginItemSettings({ openAtLogin: !!aan, args: ['--verborgen'] })
  return { kan: true, aan: app.getLoginItemSettings({ args: ['--verborgen'] }).openAtLogin }
})
ipcMain.handle('fullscreen', () => { win?.setFullScreen(!win.isFullScreen()); return win?.isFullScreen() })
ipcMain.handle('app:info', () => ({ versie: app.getVersion(), sneltoets: sneltoetsOk, vak: !!tray }))

// Ingebouwde AI-vensters: alleen Claude en ChatGPT, zonder toegang tot de computer.
const AI = /^https:\/\/(claude\.ai|chatgpt\.com)\//
app.on('web-contents-created', (_, wc) => {
  wc.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload
    prefs.nodeIntegration = false
    prefs.contextIsolation = true
    if (!AI.test(params.src || '')) e.preventDefault()
  })
  if (wc.getType() === 'webview') {
    // Inlogvensters (Google, Apple, Microsoft) openen als eigen venster met dezelfde sessie.
    wc.setWindowOpenHandler(() => ({ action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#050505', width: 520, height: 720 } }))
  }
})

const toon = (metOpdracht) => {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  // Windows laat een venster niet altijd naar voren komen: kort "altijd bovenop" forceert dat.
  win.setAlwaysOnTop(true); win.focus(); win.setAlwaysOnTop(false)
  if (metOpdracht) win.webContents.send('opdracht')
}
const maakVak = () => {
  try {
    const icoon = nativeImage.createFromPath(path.join(ctx.builtinRoot, 'build/icon.png')).resize({ width: MAC ? 18 : 32, height: MAC ? 18 : 32 })
    tray = new Tray(icoon)
    tray.setToolTip('Levi HQ')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Levi HQ openen', click: () => toon(false) },
      { label: 'Opdracht geven', accelerator: 'CmdOrCtrl+Shift+Space', click: () => toon(true) },
      { type: 'separator' },
      { label: 'Afsluiten', click: () => { stopt = true; app.quit() } },
    ]))
    tray.on('click', () => toon(false))
  } catch { tray = null }
}

app.on('second-instance', () => toon(false))
app.on('before-quit', () => { stopt = true })
if (enige) app.whenReady().then(() => {
  // Gewone Chrome-kenmerken, zodat inloggen bij Claude/ChatGPT werkt.
  const ua = session.defaultSession.getUserAgent().replace(/\s?Electron\/\S+/, '').replace(/\s?levi-hq\/\S+/i, '')
  session.fromPartition('persist:ai').setUserAgent(ua)
  // De app zelf wordt geserveerd vanaf app://levi/ uit de actieve bundel.
  const dist = path.join(ctx.root, 'dist')
  protocol.handle('app', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html'
    const abs = path.resolve(dist, rel)
    if (abs !== dist && !abs.startsWith(dist + path.sep)) return new Response('Nee', { status: 403 })
    return net.fetch(pathToFileURL(abs).toString())
  })
  maakVak()
  maakVenster()
  ctx.klaar?.(() => win)
  // Overal op de computer: Ctrl+Shift+Spatie haalt Levi HQ met de opdrachtbalk naar voren, of verbergt hem.
  try {
    sneltoetsOk = globalShortcut.register('CommandOrControl+Shift+Space', () => {
      if (!win) return
      if (win.isVisible() && win.isFocused()) { if (tray) win.hide(); else win.minimize() }
      else toon(true)
    })
  } catch { sneltoetsOk = false }
  laadApps().catch(() => {})
  // Op de Mac pas zoeken als je er zelf om vraagt, zodat het starten geen toestemmingsvragen geeft.
  if (process.platform !== 'darwin') setTimeout(() => zorgIndex(), 4000)
})
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => app.quit())

}
