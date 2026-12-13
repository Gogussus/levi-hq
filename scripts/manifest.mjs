// Na de build: maakt dist/update.json (lijst van alle bestanden met sha256) voor de updater
// van de desktop-app, en zet de app-code erbij zodat de site die kan uitdelen.
import { createHash } from 'node:crypto'
import { execSync } from 'node:child_process'
import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const dist = 'dist'
mkdirSync(join(dist, 'desktop'), { recursive: true })
for (const f of ['app.cjs', 'preload.cjs']) cpSync(join('electron', f), join(dist, 'desktop', f))

// Versie = tijdstip van de laatste commit, zodat site en installer exact gelijk lopen.
let built = Date.now()
try { built = Number(execSync('git log -1 --format=%ct', { encoding: 'utf8' }).trim()) * 1000 } catch {}

const loop = (dir, uit = []) => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) loop(p, uit)
    else uit.push(p)
  }
  return uit
}
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const files = []
for (const p of loop(dist)) {
  const url = relative(dist, p).split('\\').join('/')
  if (url === 'update.json' || url.startsWith('desktop/')) continue
  files.push({ path: 'dist/' + url, url, sha256: sha(p), size: statSync(p).size })
}
for (const f of ['app.cjs', 'preload.cjs']) files.push({ path: 'electron/' + f, url: 'desktop/' + f, sha256: sha(join('electron', f)), size: statSync(join('electron', f)).size })
writeFileSync(join(dist, 'update.json'), JSON.stringify({ built, files }))
console.log(`update.json: versie ${built}, ${files.length} bestanden`)
