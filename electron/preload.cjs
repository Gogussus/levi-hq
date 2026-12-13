// Veilige brug tussen de app en de computer. Alleen deze functies zijn beschikbaar.
const { contextBridge, ipcRenderer } = require('electron')
const call = (kanaal) => (...a) => ipcRenderer.invoke(kanaal, ...a)
contextBridge.exposeInMainWorld('hq', {
  platform: process.platform,
  sys: call('sys'),
  vaultGet: call('vault:get'),
  vaultPick: call('vault:pick'),
  vaultScan: call('vault:scan'),
  vaultToggle: call('vault:toggle'),
  vaultCapture: call('vault:capture'),
  vaultOpen: call('vault:open'),
  autostartGet: call('autostart:get'),
  autostartSet: call('autostart:set'),
  fullscreen: call('fullscreen'),
  updateStatus: call('update:status'),
  updateZoek: call('update:zoek'),
  updateHerstart: call('update:herstart'),
  onUpdate: (fn) => ipcRenderer.on('update:status', (_, s) => fn(s)),
})
