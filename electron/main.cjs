// Opstarter van Levi HQ. Kiest de nieuwste bundel (ingebouwd of bijgewerkt) en start die.
// Updates: bij het opstarten wordt update.json van de site vergeleken; alleen gewijzigde
// bestanden worden gedownload, gecontroleerd op sha256 en bij de volgende start gebruikt.
const { app, protocol, net, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')

const BASE = process.env.LEVI_UPDATE_BASE || 'https://gogussus.github.io/levi-hq/'
const builtinRoot = path.join(__dirname, '..')
const bundels = () => path.join(app.getPath('userData'), 'bundels')
const leesJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])

function kiesBundel() {
  const ingebouwd = { root: builtinRoot, manifest: leesJson(path.join(builtinRoot, 'dist/update.json')) || { built: 0, files: [] } }
  const wijzer = leesJson(path.join(bundels(), 'actief.json'))
  if (wijzer?.map) {
    const root = path.join(bundels(), String(wijzer.map))
    const manifest = leesJson(path.join(root, 'dist/update.json'))
    if (manifest && manifest.built > ingebouwd.manifest.built && fs.existsSync(path.join(root, 'electron/app.cjs'))) return { root, manifest }
  }
  return ingebouwd
}

let actief = kiesBundel()
let status = { versie: actief.manifest.built, klaar: null, bezig: false, fout: null }
let haalVenster = () => null
const meld = () => haalVenster()?.webContents.send('update:status', status)

async function zoekUpdate() {
  if (status.bezig) return status
  status = { ...status, bezig: true, fout: null }; meld()
  try {
    const r = await net.fetch(`${BASE}update.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) throw new Error('update.json ' + r.status)
    const m = await r.json()
    if (!(m.built > actief.manifest.built) || m.built === status.klaar) { status = { ...status, bezig: false }; meld(); return status }
    const doel = path.join(bundels(), String(m.built))
    fs.rmSync(doel, { recursive: true, force: true })
    let gehaald = 0
    for (const f of m.files) {
      const abs = path.resolve(doel, f.path)
      if (!abs.startsWith(doel + path.sep) || !/^[\w./-]+$/.test(f.path) || !/^[\w./-]+$/.test(f.url)) throw new Error('ongeldig pad')
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      let buf = null
      try { const lokaal = fs.readFileSync(path.join(actief.root, f.path)); if (sha(lokaal) === f.sha256) buf = lokaal } catch {}
      if (!buf) {
        const d = await net.fetch(BASE + f.url, { cache: 'no-store' })
        if (!d.ok) throw new Error(f.url + ' ' + d.status)
        buf = Buffer.from(await d.arrayBuffer())
        if (sha(buf) !== f.sha256) throw new Error('controle mislukt: ' + f.path)
        gehaald += buf.length
      }
      fs.writeFileSync(abs, buf)
    }
    fs.writeFileSync(path.join(doel, 'dist/update.json'), JSON.stringify(m))
    fs.writeFileSync(path.join(bundels(), 'actief.json'), JSON.stringify({ map: String(m.built) }))
    // Oude bundels opruimen (behalve de draaiende en de nieuwe).
    for (const d of fs.readdirSync(bundels(), { withFileTypes: true })) {
      const p = path.join(bundels(), d.name)
      if (d.isDirectory() && p !== doel && p !== actief.root) fs.rmSync(p, { recursive: true, force: true })
    }
    status = { ...status, bezig: false, klaar: m.built, kb: Math.round(gehaald / 1024) }
  } catch (e) {
    status = { ...status, bezig: false, fout: String(e.message || e) }
  }
  meld()
  return status
}

ipcMain.handle('update:status', () => status)
ipcMain.handle('update:zoek', () => zoekUpdate())
ipcMain.handle('update:herstart', () => { app.relaunch(); app.exit(0) })

const ctx = {
  builtinRoot,
  get root() { return actief.root },
  klaar(fn) {
    haalVenster = fn
    setTimeout(zoekUpdate, 4000)
    setInterval(zoekUpdate, 30 * 60 * 1000)
  },
}

try {
  require(path.join(actief.root, 'electron/app.cjs'))(ctx)
} catch (e) {
  // Bijgewerkte bundel start niet: terug naar de ingebouwde versie.
  if (actief.root === builtinRoot) throw e
  try { fs.rmSync(path.join(bundels(), 'actief.json'), { force: true }) } catch {}
  actief = { root: builtinRoot, manifest: leesJson(path.join(builtinRoot, 'dist/update.json')) || { built: 0, files: [] } }
  status = { versie: actief.manifest.built, klaar: null, bezig: false, fout: 'update teruggedraaid' }
  require(path.join(builtinRoot, 'electron/app.cjs'))(ctx)
}
