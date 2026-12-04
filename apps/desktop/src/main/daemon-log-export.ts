import { constants } from 'node:fs'
import { open, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { activeDaemonLog, DAEMON_LOG_DIRECTORY, type DaemonLogExportResult } from '@cowoo/shared'
import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { resolveCowooHome } from './daemon-lifecycle.js'
import { translateMain } from './i18n/main-i18n.js'

async function readDaemonLog() {
  const directory = join(resolveCowooHome(), DAEMON_LOG_DIRECTORY)
  try {
    const active = activeDaemonLog(await readdir(directory), Date.now())
    if (!active) return null
    const file = await open(
      join(directory, active.name),
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    )
    try {
      if (!(await file.stat()).isFile()) return null
      return { name: active.name, content: await file.readFile() }
    } finally {
      await file.close()
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export function registerDaemonLogExport(getWindow: () => BrowserWindow | null) {
  ipcMain.handle('cowoo:export-daemon-log', async (event): Promise<DaemonLogExportResult> => {
    const window = getWindow()
    if (!window || event.senderFrame !== window.webContents.mainFrame) {
      throw new Error('Invalid daemon log export request')
    }
    const log = await readDaemonLog()
    if (!log) return 'missing'
    const destination = await dialog.showSaveDialog(window, {
      title: translateMain('settings.exportLog', 'Export logs'),
      defaultPath: log.name
    })
    if (destination.canceled || !destination.filePath) return 'cancelled'
    await writeFile(destination.filePath, log.content, { mode: 0o600 })
    return 'saved'
  })
}
