import { BrowserViewBoundsSchema } from '@cowoo/shared'
import { ipcMain } from 'electron'
import type { BrowserViewManager } from './browser-view-manager.js'

export function registerBrowserIpc(manager: BrowserViewManager): void {
  ipcMain.handle('cowoo:browser-ensure-tab', (_event, tabId: unknown, url: unknown) => {
    if (typeof tabId !== 'string' || !tabId || typeof url !== 'string') return null
    return manager.ensureTab(tabId, url)
  })

  ipcMain.handle('cowoo:browser-navigate', (_event, tabId: unknown, url: unknown) => {
    if (typeof tabId !== 'string' || !tabId || typeof url !== 'string') return null
    return manager.navigate(tabId, url)
  })

  ipcMain.handle('cowoo:browser-go-back', (_event, tabId: unknown) => {
    if (typeof tabId === 'string' && tabId) manager.goBack(tabId)
  })

  ipcMain.handle('cowoo:browser-go-forward', (_event, tabId: unknown) => {
    if (typeof tabId === 'string' && tabId) manager.goForward(tabId)
  })

  ipcMain.handle('cowoo:browser-reload', (_event, tabId: unknown) => {
    if (typeof tabId === 'string' && tabId) manager.reload(tabId)
  })

  ipcMain.handle('cowoo:browser-stop', (_event, tabId: unknown) => {
    if (typeof tabId === 'string' && tabId) manager.stop(tabId)
  })

  ipcMain.handle('cowoo:browser-close-tab', (_event, tabId: unknown) => {
    if (typeof tabId === 'string' && tabId) manager.closeTab(tabId)
  })

  ipcMain.handle('cowoo:browser-capture-snapshot', (_event, tabId: unknown) => {
    if (typeof tabId !== 'string' || !tabId) return null
    return manager.captureSnapshot(tabId)
  })

  ipcMain.handle(
    'cowoo:browser-sync-layout',
    (_event, payload: { activeTabId?: unknown; bounds?: unknown; occluded?: unknown }) => {
      const activeTabId =
        typeof payload?.activeTabId === 'string' && payload.activeTabId ? payload.activeTabId : null
      const parsedBounds = payload?.bounds
        ? BrowserViewBoundsSchema.safeParse(payload.bounds)
        : null
      manager.syncLayout({
        activeTabId,
        bounds: parsedBounds?.success ? parsedBounds.data : null,
        occluded: payload?.occluded === true
      })
    }
  )
}
