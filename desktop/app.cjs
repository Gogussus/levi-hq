// Levi HQ desktop-app. Wordt gestart door main.cjs, vanuit de ingebouwde of de bijgewerkte bundel.
const { app, BrowserWindow, Menu, shell, nativeTheme, ipcMain, dialog, globalShortcut, session, protocol, net } = require('electron')
const { pathToFileURL } = require('url')
const os = require('os')
const path = require('path')
const fs = require('fs')

module.exports = function start(ctx) {
if (!app.requestSingleInstanceLock()) app.quit()

let win = null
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
    webPreferences: { preload: path.join(ctx.root, 'electron/preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, webviewTag: true },
  })
  if (s.max) win.maximize()
  win.once('ready-to-show', () => win.show())
  win.on('close', bewaarState)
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

  // Alleen voor de automatische test: loop de schermen langs, maak schermafbeeldingen en sluit af.
  if (process.env.LEVI_SHOT) {
    if (process.env.LEVI_TEST_VAULT) cfgSet({ vault: process.env.LEVI_TEST_VAULT })
    const js = (c) => win.webContents.executeJavaScript(c)
    const wacht = (ms) => new Promise((r) => setTimeout(r, ms))
    const foto = async (naam) => fs.writeFileSync(`${process.env.LEVI_SHOT}-${naam}.png`, (await win.webContents.capturePage()).toPNG())
    win.webContents.once('did-finish-load', async () => {
      try {
        await wacht(3000)
        console.log('APP home', await js(`JSON.stringify({ h1: document.querySelector('h1')?.innerText, sys: !!document.querySelector('[aria-label=Systeemstatus]'), nav: [...document.querySelectorAll('aside nav a')].map(a => a.innerText.trim()), vb: document.body.innerText.includes('VB') })`))
        await foto('home')
        console.log('APP update', await js(`hq.updateStatus().then((u) => JSON.stringify({ ...u, v2: document.documentElement.outerHTML.includes('v2 -->') || document.head.innerHTML.includes('v2') }))`))
        console.log('APP hq', await js(`(async () => JSON.stringify({ sys: await hq.sys(), vang: await hq.vaultCapture({ tekst: 'Test uit Levi HQ', taak: true }), scan: await hq.vaultScan().then(d => d && ({ aantal: d.aantal, taken: d.taken.map(t => t.tekst) })) }))()`))
        await js(`location.hash = '#/obsidian'`); await wacht(1200)
        await js(`document.querySelector('[role=checkbox]')?.click()`); await wacht(800)
        console.log('APP obsidian', await js(`JSON.stringify({ open: document.querySelectorAll('[role=checkbox]').length })`))
        await foto('obsidian')
        await js(`location.hash = '#/ai'`); await wacht(4000)
        console.log('APP ai', await js(`JSON.stringify({ views: document.querySelectorAll('webview').length, url: document.querySelector('webview')?.getURL?.() })`))
        await foto('ai')
      } catch (e) { console.log('APP fout', e.message) }
      app.quit()
    })
  }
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
    { label: 'Afsluiten', role: 'quit' },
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
  const kluis = cfg().vault
  if (!kluis || typeof pad !== 'string') return null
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
ipcMain.handle('vault:open', (_, pad) => {
  const abs = binnenKluis(pad)
  if (abs) shell.openExternal('obsidian://open?path=' + encodeURIComponent(abs))
  return !!abs
})

// ── App-gedrag ──────────────────────────────────────────────────────
ipcMain.handle('autostart:get', () => app.getLoginItemSettings().openAtLogin)
ipcMain.handle('autostart:set', (_, aan) => { app.setLoginItemSettings({ openAtLogin: !!aan }); return app.getLoginItemSettings().openAtLogin })
ipcMain.handle('fullscreen', () => { win?.setFullScreen(!win.isFullScreen()); return win?.isFullScreen() })

// Ingebouwde AI-vensters: alleen Claude en ChatGPT, zonder toegang tot de computer.
const AI = /^https:\/\/(claude\.ai|chatgpt\.com)\//
app.on('web-contents-created', (_, wc) => {
  wc.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload
    prefs.nodeIntegration = false
    prefs.contextIsolation = true
    if (!AI.test(params.src || '')) e.preventDefault()
  })
  if (wc.getType() === 'webview') wc.setWindowOpenHandler(() => ({ action: 'allow' })) // inlogvensters
})

app.on('second-instance', () => {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.focus()
})
app.whenReady().then(() => {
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
  maakVenster()
  ctx.klaar?.(() => win)
  // Overal op de computer: Ctrl+Shift+Spatie haalt Levi HQ naar voren of verbergt hem.
  globalShortcut.register('CommandOrControl+Shift+Space', () => {
    if (!win) return
    if (win.isVisible() && win.isFocused()) win.minimize()
    else { if (win.isMinimized()) win.restore(); win.show(); win.focus() }
  })
})
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => app.quit())

}
