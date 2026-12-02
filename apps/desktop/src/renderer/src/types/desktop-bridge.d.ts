import type {
  AppUpdateState,
  DaemonRuntimeInfo,
  SupportedUiLocale,
  UiLanguage
} from '@cowoo/shared'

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

declare global {
  interface Window {
    cowooDesktop?: CowooDesktopBridge
  }
}
