import type { DaemonRuntimeInfo, SupportedUiLocale, UiLanguage } from '@cowoo/shared'

export interface CowooDesktopBridge {
  getDaemonConnection(): Promise<DaemonRuntimeInfo>
  pickFolders(): Promise<string[]>
  setLanguage(language: UiLanguage): Promise<SupportedUiLocale>
  onOpenSettings(listener: () => void): () => void
  onToggleSidebar(listener: () => void): () => void
}

declare global {
  interface Window {
    cowooDesktop?: CowooDesktopBridge
  }
}
