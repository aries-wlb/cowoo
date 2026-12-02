import type {
  AppUpdateState,
  DaemonRuntimeInfo,
  SupportedUiLocale,
  UiLanguage
} from '@cowoo/shared'
import { contextBridge, ipcRenderer } from 'electron'

export interface CowooDesktopBridge {
  platform: NodeJS.Platform
  getDaemonConnection(): Promise<DaemonRuntimeInfo>
  pickFolders(): Promise<string[]>
  setLanguage(language: UiLanguage): Promise<SupportedUiLocale>
  getUpdateState(): Promise<AppUpdateState>
  checkForUpdates(): Promise<AppUpdateState>
  installUpdate(): Promise<void>
  downloadImage(url: string): Promise<void>
  openExternalUrl(url: string): Promise<void>
  revealInFileManager(path: string): Promise<void>
  onOpenSettings(listener: () => void): () => void
  onToggleSidebar(listener: () => void): () => void
  onUpdateState(listener: (state: AppUpdateState) => void): () => void
}

const bridge: CowooDesktopBridge = {
  platform: process.platform,
  getDaemonConnection: () => ipcRenderer.invoke('cowoo:get-daemon-connection'),
  pickFolders: () => ipcRenderer.invoke('cowoo:pick-folders'),
  setLanguage: (language) => ipcRenderer.invoke('cowoo:set-language', language),
  getUpdateState: () => ipcRenderer.invoke('cowoo:get-update-state'),
  checkForUpdates: () => ipcRenderer.invoke('cowoo:check-for-updates'),
  installUpdate: () => ipcRenderer.invoke('cowoo:install-update'),
  downloadImage: (url) => ipcRenderer.invoke('cowoo:download-image', url),
  openExternalUrl: (url) => ipcRenderer.invoke('cowoo:open-external-url', url),
  revealInFileManager: (path) => ipcRenderer.invoke('cowoo:reveal-in-file-manager', path),
  onOpenSettings: (listener) => {
    const wrapped = () => listener()
    ipcRenderer.on('cowoo:open-settings', wrapped)
    return () => ipcRenderer.off('cowoo:open-settings', wrapped)
  },
  onToggleSidebar: (listener) => {
    const wrapped = () => listener()
    ipcRenderer.on('cowoo:toggle-sidebar', wrapped)
    return () => ipcRenderer.off('cowoo:toggle-sidebar', wrapped)
  },
  onUpdateState: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: AppUpdateState) => listener(state)
    ipcRenderer.on('cowoo:update-state', wrapped)
    return () => ipcRenderer.off('cowoo:update-state', wrapped)
  }
}

contextBridge.exposeInMainWorld('cowooDesktop', bridge)
