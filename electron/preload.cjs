// Veilige brug tussen de app en de computer. Alleen deze functies zijn beschikbaar.
const { contextBridge, ipcRenderer } = require('electron')
const call = (kanaal) => (...a) => ipcRenderer.invoke(kanaal, ...a)
contextBridge.exposeInMainWorld('hq', {
  platform: process.platform,
  sys: call('sys'),
  info: call('app:info'),
  vaultGet: call('vault:get'),
  vaultPick: call('vault:pick'),
  vaultArchief: call('vault:archief'),
  teamGet: call('team:get'),
  teamPick: call('team:pick'),
  teamLos: call('team:los'),
  teamLees: call('team:lees'),
  teamSchrijf: call('team:schrijf'),
  vaultScan: call('vault:scan'),
  vaultToggle: call('vault:toggle'),
  vaultCapture: call('vault:capture'),
  vaultOpen: call('vault:open'),
  vaultZoek: call('vault:zoek'),
  vaultApp: call('vault:app'),
  autostartGet: call('autostart:get'),
  autostartSet: call('autostart:set'),
  fullscreen: call('fullscreen'),
  agendaStatus: call('agenda:status'),
  agendaKoppel: call('agenda:koppel'),
  agendaKies: call('agenda:kies'),
  agendaOntkoppel: call('agenda:ontkoppel'),
  agendaSet: call('agenda:set'),
  agendaHaal: call('agenda:haal'),
  agendaLees: call('agenda:lees'),
  agendaSchrijf: call('agenda:schrijf'),
  agendaWis: call('agenda:wis'),
  // Bedieningscentrum
  apps: call('pc:apps'),
  mappen: call('pc:mappen'),
  zoek: call('pc:zoek'),
  open: call('pc:open'),
  toon: call('pc:toon'),
  web: call('pc:web'),
  systeem: call('pc:systeem'),
  doe: call('pc:doe'),
  opOpdracht: (fn) => {
    const h = () => fn()
    ipcRenderer.on('opdracht', h)
    return () => ipcRenderer.removeListener('opdracht', h)
  },
  updateStatus: call('update:status'),
  updateZoek: call('update:zoek'),
  updateHerstart: call('update:herstart'),
  onUpdate: (fn) => ipcRenderer.on('update:status', (_, s) => fn(s)),
})
