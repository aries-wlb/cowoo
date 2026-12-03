import {
  DEFAULT_BROWSER_SETTINGS,
  resolveBrowserOpenTarget,
  normalizeBrowserUrl,
  type BrowserDownloadItem,
  type BrowserSettings,
  type BrowserSitePermissionRule,
  type BrowserTabState,
  type DaemonRuntimeInfo,
  type UpdateBrowserSettingsInput,
  type UpsertBrowserSitePermissionInput
} from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'
import { useUiShellStore } from './ui-shell-store'

interface BrowserStoreState {
  settings: BrowserSettings
  settingsLoaded: boolean
  permissions: BrowserSitePermissionRule[]
  downloads: BrowserDownloadItem[]
  tabStates: Record<string, BrowserTabState>
  hydrateSettings(daemon: DaemonRuntimeInfo): Promise<void>
  updateSettings(daemon: DaemonRuntimeInfo, patch: UpdateBrowserSettingsInput): Promise<void>
  hydratePermissions(daemon: DaemonRuntimeInfo): Promise<void>
  upsertPermission(
    daemon: DaemonRuntimeInfo,
    input: UpsertBrowserSitePermissionInput
  ): Promise<void>
  deletePermission(daemon: DaemonRuntimeInfo, id: string): Promise<void>
  upsertDownload(item: BrowserDownloadItem): void
  setTabState(state: BrowserTabState): void
  removeTabState(tabId: string): void
  openUrl(rawUrl: string, alternate?: boolean): void
}

function syncPolicyToMain(settings: BrowserSettings, rules: BrowserSitePermissionRule[]): void {
  void window.cowooDesktop?.browser?.syncPolicy?.({ settings, rules })
}

export const useBrowserStore = create<BrowserStoreState>((set, get) => ({
  settings: { ...DEFAULT_BROWSER_SETTINGS },
  settingsLoaded: false,
  permissions: [],
  downloads: [],
  tabStates: {},

  async hydrateSettings(daemon) {
    try {
      const data = await daemonFetch<{ settings: BrowserSettings }>(daemon, '/api/browser/settings')
      set({ settings: data.settings, settingsLoaded: true })
      syncPolicyToMain(data.settings, get().permissions)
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
    syncPolicyToMain(data.settings, get().permissions)
  },

  async hydratePermissions(daemon) {
    try {
      const data = await daemonFetch<{ rules: BrowserSitePermissionRule[] }>(
        daemon,
        '/api/browser/permissions'
      )
      set({ permissions: data.rules })
      syncPolicyToMain(get().settings, data.rules)
    } catch {
      /* Keep current rules if daemon is temporarily unavailable. */
    }
  },

  async upsertPermission(daemon, input) {
    await daemonFetch<{ rule: BrowserSitePermissionRule }>(daemon, '/api/browser/permissions', {
      method: 'PUT',
      body: JSON.stringify(input)
    })
    await get().hydratePermissions(daemon)
  },

  async deletePermission(daemon, id) {
    await daemonFetch(daemon, `/api/browser/permissions/${id}`, { method: 'DELETE' })
    await get().hydratePermissions(daemon)
  },

  upsertDownload(item) {
    set((prev) => {
      const index = prev.downloads.findIndex((existing) => existing.id === item.id)
      if (index === -1) {
        return { downloads: [item, ...prev.downloads].slice(0, 100) }
      }
      const next = [...prev.downloads]
      next[index] = item
      return { downloads: next }
    })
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

  openUrl(rawUrl, alternate = false) {
    const normalized = normalizeBrowserUrl(rawUrl)
    if (!normalized) return
    const { settings } = get()
    const target = resolveBrowserOpenTarget(normalized, settings, alternate)

    if (target === 'cowoo' && window.cowooDesktop?.browser) {
      useUiShellStore.getState().openBrowserTab(normalized)
      return
    }
    void window.cowooDesktop?.openExternalUrl(normalized)
  }
}))
