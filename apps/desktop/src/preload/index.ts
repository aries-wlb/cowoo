import type { DaemonRuntimeInfo } from '@cowoo/shared'
import { contextBridge, ipcRenderer } from 'electron'

export interface CowooDesktopBridge {
  getDaemonConnection(): Promise<DaemonRuntimeInfo>
  pickFolders(): Promise<string[]>
}

const bridge: CowooDesktopBridge = {
  getDaemonConnection: () => ipcRenderer.invoke('cowoo:get-daemon-connection'),
  pickFolders: () => ipcRenderer.invoke('cowoo:pick-folders')
}

contextBridge.exposeInMainWorld('cowooDesktop', bridge)
