import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import {
  DEFAULT_BROWSER_SETTINGS,
  resolveBrowserSitePermission,
  type BrowserDownloadItem,
  type BrowserPermissionType,
  type BrowserSettings,
  type BrowserSitePermissionRule
} from '@cowoo/shared'
import { app, type BrowserWindow, dialog, type DownloadItem, type Session } from 'electron'

function mapElectronPermission(
  permission: string,
  mediaTypes?: string[]
): BrowserPermissionType | null {
  switch (permission) {
    case 'notifications':
      return 'notifications'
    case 'clipboard-read':
    case 'clipboard-sanitized-write':
      return 'clipboard'
    case 'geolocation':
      return 'geolocation'
    case 'media':
      if (mediaTypes?.includes('video')) return 'camera'
      if (mediaTypes?.includes('audio')) return 'microphone'
      return 'camera'
    default:
      return null
  }
}

function uniqueFilePath(dir: string, rawFilename: string): string {
  const safeName = basename(rawFilename) || 'download'
  const ext = extname(safeName)
  const stem = ext ? safeName.slice(0, -ext.length) : safeName
  let candidate = join(dir, safeName)
  let index = 1
  while (existsSync(candidate)) {
    candidate = join(dir, `${stem} (${index})${ext}`)
    index += 1
  }
  return candidate
}

export class BrowserPolicyController {
  private settings: BrowserSettings = { ...DEFAULT_BROWSER_SETTINGS }
  private rules: BrowserSitePermissionRule[] = []
  private readonly activeDownloads = new Map<string, DownloadItem>()
  private attached = false

  constructor(private readonly getMainWindow: () => BrowserWindow | null) {}

  syncPolicy(settings: BrowserSettings, rules: BrowserSitePermissionRule[]): void {
    this.settings = settings
    this.rules = rules
  }

  getDefaultDownloadDir(): string {
    return app.getPath('downloads')
  }

  async pickDownloadDir(): Promise<string | null> {
    const win = this.getMainWindow()
    const options: Electron.OpenDialogOptions = {
      defaultPath: this.settings.downloadDir ?? this.getDefaultDownloadDir(),
      properties: ['openDirectory', 'createDirectory']
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  }

  cancelDownload(id: string): void {
    const item = this.activeDownloads.get(id)
    if (item && item.getState() === 'progressing') {
      item.cancel()
    }
  }

  attach(browserSession: Session): void {
    if (this.attached) return
    this.attached = true

    browserSession.setPermissionCheckHandler(
      (_webContents, permission, requestingOrigin, details) => {
        const mapped = mapElectronPermission(
          permission,
          'mediaType' in details && details.mediaType ? [details.mediaType] : undefined
        )
        if (!mapped) return false
        return resolveBrowserSitePermission(requestingOrigin, mapped, this.rules) === 'allow'
      }
    )

    browserSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
      const mapped = mapElectronPermission(
        permission,
        'mediaTypes' in details && Array.isArray(details.mediaTypes)
          ? details.mediaTypes
          : undefined
      )
      if (!mapped) {
        callback(false)
        return
      }
      const origin = details.requestingUrl || webContents.getURL()
      const decision = resolveBrowserSitePermission(origin, mapped, this.rules)
      if (decision === 'allow') {
        callback(true)
        return
      }
      if (decision === 'deny') {
        callback(false)
        return
      }

      const win = this.getMainWindow()
      const promptOptions: Electron.MessageBoxOptions = {
        type: 'question',
        buttons: ['Deny', 'Allow'],
        defaultId: 1,
        cancelId: 0,
        title: 'Site Permission Request',
        message: `${origin} is requesting "${mapped}" permission.`
      }
      const prompt = win
        ? dialog.showMessageBox(win, promptOptions)
        : dialog.showMessageBox(promptOptions)
      void prompt.then(({ response }) => callback(response === 1)).catch(() => callback(false))
    })

    browserSession.on('will-download', (_event, item, webContents) => {
      const sourceUrl = webContents?.getURL() || item.getURL()
      const decision = resolveBrowserSitePermission(sourceUrl, 'download', this.rules)
      if (decision === 'deny') {
        item.cancel()
        return
      }

      const targetDir = this.settings.downloadDir || this.getDefaultDownloadDir()
      if (!existsSync(targetDir)) {
        mkdirSync(targetDir, { recursive: true })
      }

      if (this.settings.askBeforeDownload || decision === 'ask') {
        item.setSaveDialogOptions({
          defaultPath: join(targetDir, basename(item.getFilename()) || 'download')
        })
      } else {
        item.setSavePath(uniqueFilePath(targetDir, item.getFilename()))
      }

      const id = randomUUID()
      const startedAt = Date.now()
      this.activeDownloads.set(id, item)

      const emit = (state: BrowserDownloadItem['state']): void => {
        const payload: BrowserDownloadItem = {
          id,
          filename: item.getFilename(),
          url: item.getURL(),
          savePath: item.getSavePath(),
          receivedBytes: item.getReceivedBytes(),
          totalBytes: item.getTotalBytes(),
          state,
          startedAt
        }
        const win = this.getMainWindow()
        if (win && !win.isDestroyed()) {
          win.webContents.send('cowoo:browser-download-updated', payload)
        }
      }

      emit('progressing')
      item.on('updated', (_ev, state) => {
        emit(state === 'interrupted' ? 'interrupted' : 'progressing')
      })
      item.once('done', (_ev, state) => {
        this.activeDownloads.delete(id)
        emit(
          state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted'
        )
      })
    })
  }
}
