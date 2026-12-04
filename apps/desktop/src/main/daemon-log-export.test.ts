import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DAEMON_LOG_DIRECTORY, DAEMON_LOG_WINDOW_MS } from '@cowoo/shared'
import type { BrowserWindow } from 'electron'
import { expect, it, vi } from 'vitest'
import { registerDaemonLogExport } from './daemon-log-export.js'

const { handle, showSaveDialog, paths } = vi.hoisted(() => ({
  handle: vi.fn(),
  showSaveDialog: vi.fn(),
  paths: { root: '' }
}))
vi.mock('electron', () => ({ ipcMain: { handle }, dialog: { showSaveDialog } }))
vi.mock('./daemon-lifecycle.js', () => ({ resolveCowooHome: () => paths.root }))
vi.mock('./i18n/main-i18n.js', () => ({
  translateMain: (_key: string, fallback: string) => fallback
}))

it('exports only the active log after the main window chooses a file', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cowoo-daemon-log-export-'))
  paths.root = root
  try {
    const directory = join(root, DAEMON_LOG_DIRECTORY)
    await mkdir(directory)
    await writeFile(join(directory, `daemon-${Date.now() - DAEMON_LOG_WINDOW_MS}.log`), 'Expired')
    const frame = {}
    registerDaemonLogExport(() => ({ webContents: { mainFrame: frame } }) as BrowserWindow)
    const [, exportLog] = handle.mock.lastCall!
    await expect(exportLog({ senderFrame: {} })).rejects.toThrow(
      'Invalid daemon log export request'
    )
    await expect(exportLog({ senderFrame: frame })).resolves.toBe('missing')
    expect(showSaveDialog).not.toHaveBeenCalled()

    await writeFile(join(directory, `daemon-${Date.now()}.log`), '{"event":"listening"}\n')
    showSaveDialog.mockResolvedValueOnce({ canceled: true })
    await expect(exportLog({ senderFrame: frame })).resolves.toBe('cancelled')
    const destination = join(root, 'export.log')
    showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath: destination })
    await expect(exportLog({ senderFrame: frame })).resolves.toBe('saved')
    expect(await readFile(destination, 'utf8')).toBe('{"event":"listening"}\n')
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})
