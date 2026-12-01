import type { DaemonRuntimeInfo, SupportedUiLocale, UiLanguage } from '@cowoo/shared'
import { contextBridge, ipcRenderer } from 'electron'

export interface CowooDesktopBridge {
  getDaemonConnection(): Promise<DaemonRuntimeInfo>
  pickFolders(): Promise<string[]>
  setLanguage(language: UiLanguage): Promise<SupportedUiLocale>
  onOpenSettings(listener: () => void): () => void
  onToggleSidebar(listener: () => void): () => void
}

const bridge: CowooDesktopBridge = {
  getDaemonConnection: () => ipcRenderer.invoke('cowoo:get-daemon-connection'),
  pickFolders: () => ipcRenderer.invoke('cowoo:pick-folders'),
  setLanguage: (language) => ipcRenderer.invoke('cowoo:set-language', language),
  onOpenSettings: (listener) => {
    const wrapped = () => listener()
    ipcRenderer.on('cowoo:open-settings', wrapped)
    return () => ipcRenderer.off('cowoo:open-settings', wrapped)
  },
  onToggleSidebar: (listener) => {
    const wrapped = () => listener()
    ipcRenderer.on('cowoo:toggle-sidebar', wrapped)
    return () => ipcRenderer.off('cowoo:toggle-sidebar', wrapped)
  }
}

contextBridge.exposeInMainWorld('cowooDesktop', bridge)
