import type { DaemonRuntimeInfo } from '@cowoo/shared'

export interface CowooDesktopBridge {
  getDaemonConnection(): Promise<DaemonRuntimeInfo>
  pickFolders(): Promise<string[]>
}

declare global {
  interface Window {
    cowooDesktop?: CowooDesktopBridge
  }
}
