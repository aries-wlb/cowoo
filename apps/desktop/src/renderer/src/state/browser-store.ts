import {
  DEFAULT_BROWSER_SETTINGS,
  isLocalBrowserUrl,
  normalizeBrowserUrl,
  type BrowserSettings,
  type BrowserTabState,
  type DaemonRuntimeInfo,
  type UpdateBrowserSettingsInput
} from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'
import { useUiShellStore } from './ui-shell-store'

interface BrowserStoreState {
  settings: BrowserSettings
  settingsLoaded: boolean
  tabStates: Record<string, BrowserTabState>
  hydrateSettings(daemon: DaemonRuntimeInfo): Promise<void>
  updateSettings(daemon: DaemonRuntimeInfo, patch: UpdateBrowserSettingsInput): Promise<void>
  setTabState(state: BrowserTabState): void
  removeTabState(tabId: string): void
  openUrl(rawUrl: string): void
}

export const useBrowserStore = create<BrowserStoreState>((set, get) => ({
  settings: { ...DEFAULT_BROWSER_SETTINGS },
  settingsLoaded: false,
  tabStates: {},

  async hydrateSettings(daemon) {
    try {
      const data = await daemonFetch<{ settings: BrowserSettings }>(daemon, '/api/browser/settings')
      set({ settings: data.settings, settingsLoaded: true })
    } catch {
      set({ settingsLoaded: true })
    }
  },

  async updateSettings(daemon, patch) {
    const data = await daemonFetch<{ settings: BrowserSettings }>(daemon, '/api/browser/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch)
    })
    set({ settings: data.settings })
  },

  setTabState(state) {
    set((prev) => ({
      tabStates: { ...prev.tabStates, [state.tabId]: state }
    }))
  },

  removeTabState(tabId) {
    set((prev) => {
      if (!(tabId in prev.tabStates)) return prev
      const next = { ...prev.tabStates }
      delete next[tabId]
      return { tabStates: next }
    })
  },

  openUrl(rawUrl) {
    const normalized = normalizeBrowserUrl(rawUrl)
    if (!normalized) return
    const { settings } = get()
    const target = isLocalBrowserUrl(normalized)
      ? settings.localUrlOpenTarget
      : settings.webUrlOpenTarget

    if (target === 'cowoo' && window.cowooDesktop?.browser) {
      useUiShellStore.getState().openBrowserTab(normalized)
      return
    }
    void window.cowooDesktop?.openExternalUrl(normalized)
  }
}))
