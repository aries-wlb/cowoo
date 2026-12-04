import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronUpdater, { type UpdateInfo } from 'electron-updater'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppUpdaterController } from './app-updater.js'

vi.mock('electron', () => ({ app: { isPackaged: true, getVersion: () => '0.10.0' } }))
vi.mock('electron-updater', async () => {
  const { EventEmitter } = await import('node:events')
  const autoUpdater = Object.assign(new EventEmitter(), {
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(),
    quitAndInstall: vi.fn()
  })
  return { default: { autoUpdater } }
})

const updater = electronUpdater.autoUpdater
const check = vi.mocked(updater.checkForUpdates)
const download = vi.mocked(updater.downloadUpdate)
const updateInfo: UpdateInfo = {
  version: '0.11.0',
  releaseNotes: '### Changes\n\n- Improved updates.',
  files: [],
  path: 'Cowoo.zip',
  sha512: '',
  releaseDate: '2026-12-04T00:00:00Z'
}
let directory: string
let controller: AppUpdaterController
let onBeforeInstall: () => void

function startController() {
  controller = new AppUpdaterController({
    settingsFile: join(directory, 'update-settings.json'),
    onStateChange: vi.fn(),
    onBeforeInstall
  })
  controller.start()
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'cowoo-updates-'))
  onBeforeInstall = vi.fn()
  check.mockImplementation(async () => {
    updater.emit('update-available', updateInfo)
    return null
  })
  download.mockImplementation(async () => {
    updater.emit('update-downloaded', { ...updateInfo, downloadedFile: 'Cowoo.zip' })
    return []
  })
  startController()
})

afterEach(() => {
  controller.stop()
  updater.removeAllListeners()
  vi.resetAllMocks()
  rmSync(directory, { recursive: true, force: true })
})

it('shows release notes on manual check and waits for approval before downloading', async () => {
  expect(controller.getState().autoUpdate).toBe(true)
  controller.setAutoUpdate(false)
  controller.stop()
  updater.removeAllListeners()
  startController()
  expect(controller.getState().autoUpdate).toBe(false)
  await controller.checkForUpdates()
  expect(controller.getState()).toMatchObject({ phase: 'available', showUpdatePrompt: false })
  await controller.downloadUpdate()
  expect(download).not.toHaveBeenCalled()

  await controller.checkForUpdates(true)
  expect(controller.getState()).toMatchObject({
    showUpdatePrompt: true,
    releaseNotes: updateInfo.releaseNotes
  })
  controller.dismissUpdatePrompt()
  expect(controller.getState().showUpdatePrompt).toBe(false)
  expect(download).not.toHaveBeenCalled()

  await controller.checkForUpdates(true)
  await controller.downloadUpdate()
  expect(download).toHaveBeenCalledOnce()
  expect(updater.autoInstallOnAppQuit).toBe(false)
  expect(controller.getState()).toMatchObject({ phase: 'downloaded', showUpdatePrompt: false })
  controller.quitAndInstall()
  expect(onBeforeInstall).toHaveBeenCalledOnce()
  expect(updater.quitAndInstall).toHaveBeenCalledOnce()
})

it('shows the prompt when a manual check joins a background check', async () => {
  controller.setAutoUpdate(false)
  let finish!: () => void
  check.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => {
      finish = resolve
    })
    updater.emit('update-available', updateInfo)
    return null
  })
  const backgroundCheck = controller.checkForUpdates()
  await controller.checkForUpdates(true)
  finish()
  await backgroundCheck
  expect(controller.getState().showUpdatePrompt).toBe(true)
  expect(check).toHaveBeenCalledOnce()
})

it('downloads by default and stages installation on quit without opening a prompt', async () => {
  expect(controller.getState().autoUpdate).toBe(true)
  await controller.checkForUpdates()
  expect(download).toHaveBeenCalledOnce()
  expect(updater.autoInstallOnAppQuit).toBe(true)
  expect(controller.getState()).toMatchObject({ phase: 'downloaded', showUpdatePrompt: false })
})
