import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBrowserStore } from '@/state/browser-store'
import type { WorkspaceBrowserTab } from '@/state/workspace-tool-tabs'
import { BrowserToolbar } from './BrowserToolbar'

interface BrowserPanelProps {
  readonly tab: WorkspaceBrowserTab
  readonly active: boolean
  readonly occluded: boolean
}

export function BrowserPanel({ tab, active, occluded }: BrowserPanelProps) {
  const { t } = useTranslation()
  const viewportRef = useRef<HTMLDivElement>(null)
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null)
  const liveState = useBrowserStore((s) => s.tabStates[tab.tabId])
  const browserApi = window.cowooDesktop?.browser

  const currentUrl = liveState?.url ?? tab.url
  const isLoading = liveState?.isLoading ?? false
  const canGoBack = liveState?.canGoBack ?? false
  const canGoForward = liveState?.canGoForward ?? false

  useEffect(() => {
    if (!browserApi) return
    void browserApi.ensureTab(tab.tabId, tab.url)
  }, [browserApi, tab.tabId, tab.url])

  const syncBounds = useCallback(() => {
    if (!browserApi) return
    if (!active) return
    const rect = viewportRef.current?.getBoundingClientRect()
    if (!rect || rect.width < 1 || rect.height < 1) {
      void browserApi.syncLayout({ activeTabId: null, bounds: null, occluded: true })
      return
    }
    void browserApi.syncLayout({
      activeTabId: tab.tabId,
      bounds: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      occluded
    })
  }, [active, browserApi, occluded, tab.tabId])

  useEffect(() => {
    if (!browserApi || !active) return
    if (occluded) {
      let cancelled = false
      void browserApi.captureSnapshot(tab.tabId).then((dataUrl) => {
        if (!cancelled) setSnapshotUrl(dataUrl)
      })
      void browserApi.syncLayout({ activeTabId: tab.tabId, bounds: null, occluded: true })
      return () => {
        cancelled = true
      }
    }

    setSnapshotUrl(null)
    syncBounds()

    const node = viewportRef.current
    const observer = node ? new ResizeObserver(() => syncBounds()) : null
    if (node && observer) observer.observe(node)
    window.addEventListener('resize', syncBounds)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', syncBounds)
      void browserApi.syncLayout({ activeTabId: null, bounds: null, occluded: true })
    }
  }, [active, browserApi, occluded, syncBounds, tab.tabId])

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      <BrowserToolbar
        url={currentUrl}
        isLoading={isLoading}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onNavigate={(nextUrl) => void browserApi?.navigate(tab.tabId, nextUrl)}
        onBack={() => void browserApi?.goBack(tab.tabId)}
        onForward={() => void browserApi?.goForward(tab.tabId)}
        onReload={() => void browserApi?.reload(tab.tabId)}
        onStop={() => void browserApi?.stop(tab.tabId)}
      />
      <div ref={viewportRef} className="relative min-h-0 flex-1 overflow-hidden bg-background">
        {occluded && snapshotUrl && (
          <img
            src={snapshotUrl}
            alt=""
            className="h-full w-full object-cover object-top select-none"
          />
        )}
        {!browserApi && (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-muted-foreground">
            {t('browser.desktopOnly', 'Embedded browser is available in the Cowoo desktop app.')}
          </div>
        )}
      </div>
    </div>
  )
}
