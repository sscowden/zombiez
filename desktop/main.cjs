const { app, BrowserWindow, protocol, session } = require('electron')
const { readFile } = require('node:fs/promises')
const path = require('node:path')

// One stable local origin keeps autosaves and IndexedDB slots across updates.
const home = 'lastlight://colony/'
protocol.registerSchemesAsPrivileged([
  { scheme: 'lastlight', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])
const policy = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'connect-src data: blob:',
  'media-src data: blob:',
].join('; ')

function launch() {
  const win = new BrowserWindow({
    title: 'Lastlight',
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 540,
    backgroundColor: '#080e10',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.loadURL(home)
}

app.whenReady().then(() => {
  protocol.handle('lastlight', async ({ url }) => {
    if (url !== home) return new Response(null, { status: 404 })
    return new Response(await readFile(path.join(__dirname, 'Lastlight.html')), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy },
    })
  })
  session.defaultSession.setPermissionRequestHandler((_content, _permission, respond) => respond(false))
  launch()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) launch()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
