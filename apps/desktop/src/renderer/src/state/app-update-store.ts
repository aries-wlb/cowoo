import {
  COWOO_DOWNLOADS_URL,
  createInitialAppUpdateState,
  type AppUpdateState
} from '@cowoo/shared'
import { create } from 'zustand'

interface AppUpdateStoreState {
  update: AppUpdateState
  setUpdateState(next: AppUpdateState): void
  hydrate(): Promise<void>
  checkForUpdates(): Promise<void>
  installUpdate(): Promise<void>
  openDownloadsPage(): Promise<void>
}

export const useAppUpdateStore = create<AppUpdateStoreState>((set, get) => ({
  update: createInitialAppUpdateState('0.0.1'),

  setUpdateState: (update) => set({ update }),

  async hydrate() {
    const bridge = window.cowooDesktop
    if (!bridge) return
    try {
      const state = await bridge.getUpdateState()
      set({ update: state })
    } catch {
      return
    }
  },

  async checkForUpdates() {
    const bridge = window.cowooDesktop
    if (!bridge) return
    const state = await bridge.checkForUpdates()
    set({ update: state })
  },

  async installUpdate() {
    const bridge = window.cowooDesktop
    if (!bridge) return
    await bridge.installUpdate()
  },

  async openDownloadsPage() {
    const bridge = window.cowooDesktop
    if (!bridge) return
    const targetUrl = get().update.releaseUrl ?? COWOO_DOWNLOADS_URL
    await bridge.openExternalUrl(targetUrl)
  }
}))
