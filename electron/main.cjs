// Levi HQ als desktop-app: laadt de gebouwde app uit dist/ in een eigen venster.
const { app, BrowserWindow, Menu, shell, nativeTheme } = require('electron')
const path = require('path')
const fs = require('fs')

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
    icon: path.join(__dirname, '../build/icon.png'),
    show: false,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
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
    if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) }
  })

  win.loadFile(path.join(__dirname, '../dist/index.html'))

  // Alleen voor de automatische test: maak een schermafbeelding en sluit af.
  if (process.env.LEVI_SHOT) {
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      const info = await win.webContents.executeJavaScript(`JSON.stringify({
        h1: document.querySelector('h1')?.innerText, opslag: (() => { try { localStorage.setItem('t','1'); return localStorage.getItem('t') } catch (e) { return String(e) } })(),
        bg: getComputedStyle(document.body).backgroundColor, rijen: document.querySelectorAll('li').length })`)
      console.log('APP', info)
      fs.writeFileSync(process.env.LEVI_SHOT, (await win.webContents.capturePage()).toPNG())
      app.quit()
    }, 2500))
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

app.on('second-instance', () => {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.focus()
})
app.whenReady().then(maakVenster)
app.on('window-all-closed', () => app.quit())
