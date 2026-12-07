import { useEffect } from 'react'
import { daemonFetch } from '@/lib/daemon-client'
import { useBrowserStore } from '@/state/browser-store'
import { browserTabOwner } from '@/state/sidebar-tabs'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

/** Bridges Electron Main browser events with Renderer stores and Daemon persistence. */
export function BrowserSyncBridge() {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const hydrateSettings = useBrowserStore((s) => s.hydrateSettings)
  const hydratePermissions = useBrowserStore((s) => s.hydratePermissions)
  const upsertDownload = useBrowserStore((s) => s.upsertDownload)
  const setTabState = useBrowserStore((s) => s.setTabState)

  useEffect(() => {
    if (daemon) {
      void hydrateSettings(daemon)
      void hydratePermissions(daemon)
    }
  }, [daemon, hydratePermissions, hydrateSettings])

  useEffect(() => {
    const browserApi = window.cowooDesktop?.browser
    if (!browserApi) return

    const offState = browserApi.onTabState((state) => {
      setTabState(state)
      useUiShellStore.getState().updateBrowserTab(state.tabId, {
        url: state.url,
        title: state.title,
        faviconUrl: state.faviconUrl
      })
    })

    const offOpenTab = browserApi.onOpenTab(({ url, openerTabId }) => {
      const shell = useUiShellStore.getState()
      const owner = browserTabOwner(shell.sessions, openerTabId)
      if (owner) shell.openBrowserTab(url, owner)
    })

    const offHistory = browserApi.onHistoryVisit((visit) => {
      const currentDaemon = useWorkspaceStore.getState().daemon
      if (!currentDaemon) return
      void daemonFetch(currentDaemon, '/api/browser/history', {
        method: 'POST',
        body: JSON.stringify(visit)
      }).catch(() => undefined)
    })

    const offDownload = browserApi.onDownloadUpdated?.(upsertDownload)

    return () => {
      offState()
      offOpenTab()
      offHistory()
      offDownload?.()
    }
  }, [setTabState, upsertDownload])

  return null
}
