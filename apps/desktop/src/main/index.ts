import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron'
import { DaemonSupervisor } from './daemon-lifecycle.js'

const TITLEBAR_HEIGHT = 38
const TRAFFIC_LIGHT_X = 14
const TRAFFIC_LIGHT_RADIUS = 6

const supervisor = new DaemonSupervisor()

function createMainWindow(): BrowserWindow {
  const isDark = nativeTheme.shouldUseDarkColors
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'Cowoo',
    show: false,
    acceptFirstMouse: true,
    autoHideMenuBar: true,
    backgroundColor: isDark ? '#0a0a0a' : '#ffffff',
    titleBarStyle:
      process.platform === 'darwin'
        ? 'hiddenInset'
        : process.platform === 'win32'
          ? 'hidden'
          : undefined,
    ...(process.platform === 'linux' ? { frame: false } : {}),
    ...(process.platform === 'darwin'
      ? {
          trafficLightPosition: {
            x: TRAFFIC_LIGHT_X,
            y: Math.round(TITLEBAR_HEIGHT / 2 - TRAFFIC_LIGHT_RADIUS)
          }
        }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

ipcMain.handle('cowoo:get-daemon-connection', async () => {
  return supervisor.ensureRunning()
})

ipcMain.handle('cowoo:pick-folders', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory', 'multiSelections']
  })
  return result.canceled ? [] : result.filePaths
})

void app.whenReady().then(async () => {
  try {
    await supervisor.ensureRunning()
  } catch (error) {
    console.error('[cowoo-desktop] failed to boot cowoo-daemon:', error)
  }

  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('before-quit', () => {
  supervisor.stopOwnedDaemon()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
