import type { DaemonRuntimeInfo, EngineQuotaSnapshot, QuotaSupportedEngine } from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export type QuotaDisplayMode = 'remaining' | 'used'

const QUOTA_DISPLAY_STORAGE_KEY = 'cowoo.ui.quotaDisplayMode'

function readStoredDisplayMode(): QuotaDisplayMode {
  try {
    const raw = window.localStorage.getItem(QUOTA_DISPLAY_STORAGE_KEY)
    return raw === 'remaining' ? 'remaining' : 'used'
  } catch {
    return 'used'
  }
}

interface EngineQuotaState {
  quotas: EngineQuotaSnapshot[]
  refreshing: boolean
  displayMode: QuotaDisplayMode
  setDisplayMode(mode: QuotaDisplayMode): void
  loadFromDaemon(daemon: DaemonRuntimeInfo): Promise<void>
  setQuotas(quotas: EngineQuotaSnapshot[]): void
  refreshQuotas(daemon: DaemonRuntimeInfo, engine?: QuotaSupportedEngine): Promise<void>
}

export const useEngineQuotaStore = create<EngineQuotaState>((set) => ({
  quotas: [],
  refreshing: false,
  displayMode: readStoredDisplayMode(),

  setDisplayMode(displayMode) {
    try {
      window.localStorage.setItem(QUOTA_DISPLAY_STORAGE_KEY, displayMode)
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    set({ displayMode })
  },

  async loadFromDaemon(daemon) {
    try {
      const res = await daemonFetch<{ quotas: EngineQuotaSnapshot[] }>(daemon, '/api/engines/quota')
      set({ quotas: res.quotas })
    } catch {
      // Non-fatal: status bar remains empty until next push or manual refresh.
    }
  },

  setQuotas(quotas) {
    set({ quotas })
  },

  async refreshQuotas(daemon, engine) {
    set({ refreshing: true })
    try {
      const res = await daemonFetch<{ quotas: EngineQuotaSnapshot[] }>(
        daemon,
        '/api/engines/quota/refresh',
        {
          method: 'POST',
          body: JSON.stringify(engine ? { engine } : {})
        }
      )
      set({ quotas: res.quotas })
    } finally {
      set({ refreshing: false })
    }
  }
}))
