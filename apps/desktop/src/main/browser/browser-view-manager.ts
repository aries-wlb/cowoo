import {
  formatBrowserDisplayHost,
  normalizeBrowserUrl,
  type BrowserTabState,
  type BrowserViewBounds
} from '@cowoo/shared'
import { type BrowserWindow, session, WebContentsView } from 'electron'

export const BROWSER_PARTITION = 'persist:cowoo-browser'

interface ManagedBrowserTab {
  readonly tabId: string
  readonly view: WebContentsView
  state: BrowserTabState
}

export interface BrowserLayoutSyncPayload {
  readonly activeTabId: string | null
  readonly bounds: BrowserViewBounds | null
  readonly occluded: boolean
}

export class BrowserViewManager {
  private readonly tabs = new Map<string, ManagedBrowserTab>()
  private mountedTabId: string | null = null
  private lastLayout: BrowserLayoutSyncPayload = {
    activeTabId: null,
    bounds: null,
    occluded: false
  }

  constructor(private readonly getMainWindow: () => BrowserWindow | null) {}

  getSession(): Electron.Session {
    return session.fromPartition(BROWSER_PARTITION)
  }

  ensureTab(tabId: string, rawUrl: string): BrowserTabState {
    const existing = this.tabs.get(tabId)
    if (existing) {
      return existing.state
    }

    const normalized = normalizeBrowserUrl(rawUrl) ?? 'https://example.com/'
    const view = new WebContentsView({
      webPreferences: {
        partition: BROWSER_PARTITION,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    const initialHost = formatBrowserDisplayHost(normalized)
    const entry: ManagedBrowserTab = {
      tabId,
      view,
      state: {
        tabId,
        url: normalized,
        title: initialHost.host,
        faviconUrl: null,
        isLoading: true,
        canGoBack: false,
        canGoForward: false,
        isSecure: initialHost.isSecure,
        zoomFactor: 1
      }
    }

    this.tabs.set(tabId, entry)
    this.attachWebContentsListeners(entry)
    void view.webContents.loadURL(normalized)
    this.emitTabState(entry.state)
    return entry.state
  }

  getTabState(tabId: string): BrowserTabState | null {
    return this.tabs.get(tabId)?.state ?? null
  }

  navigate(tabId: string, rawUrl: string): BrowserTabState | null {
    const normalized = normalizeBrowserUrl(rawUrl)
    if (!normalized) return this.tabs.get(tabId)?.state ?? null

    const entry = this.tabs.get(tabId)
    if (!entry) {
      return this.ensureTab(tabId, normalized)
    }

    void entry.view.webContents.loadURL(normalized)
    return entry.state
  }

  goBack(tabId: string): void {
    const wc = this.tabs.get(tabId)?.view.webContents
    if (wc && !wc.isDestroyed() && wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack()
    }
  }

  goForward(tabId: string): void {
    const wc = this.tabs.get(tabId)?.view.webContents
    if (wc && !wc.isDestroyed() && wc.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward()
    }
  }

  reload(tabId: string): void {
    const wc = this.tabs.get(tabId)?.view.webContents
    if (wc && !wc.isDestroyed()) {
      wc.reload()
    }
  }

  stop(tabId: string): void {
    const wc = this.tabs.get(tabId)?.view.webContents
    if (wc && !wc.isDestroyed()) {
      wc.stop()
    }
  }

  async captureSnapshot(tabId: string): Promise<string | null> {
    const wc = this.tabs.get(tabId)?.view.webContents
    if (!wc || wc.isDestroyed()) return null
    try {
      const image = await wc.capturePage()
      if (image.isEmpty()) return null
      return image.toDataURL()
    } catch {
      return null
    }
  }

  syncLayout(payload: BrowserLayoutSyncPayload): void {
    this.lastLayout = payload
    const win = this.getMainWindow()
    if (!win || win.isDestroyed()) return

    const shouldShow =
      !payload.occluded &&
      payload.activeTabId !== null &&
      payload.bounds !== null &&
      payload.bounds.width >= 1 &&
      payload.bounds.height >= 1

    const nextEntry = shouldShow && payload.activeTabId ? this.tabs.get(payload.activeTabId) : null

    if (this.mountedTabId && this.mountedTabId !== (nextEntry?.tabId ?? null)) {
      const prev = this.tabs.get(this.mountedTabId)
      if (prev) {
        win.contentView.removeChildView(prev.view)
      }
      this.mountedTabId = null
    }

    if (!nextEntry || !payload.bounds) return

    if (this.mountedTabId !== nextEntry.tabId) {
      win.contentView.addChildView(nextEntry.view)
      this.mountedTabId = nextEntry.tabId
    }

    nextEntry.view.setBounds({
      x: Math.round(payload.bounds.x),
      y: Math.round(payload.bounds.y),
      width: Math.round(payload.bounds.width),
      height: Math.round(payload.bounds.height)
    })
  }

  closeTab(tabId: string): void {
    const entry = this.tabs.get(tabId)
    if (!entry) return

    const win = this.getMainWindow()
    if (this.mountedTabId === tabId && win && !win.isDestroyed()) {
      win.contentView.removeChildView(entry.view)
      this.mountedTabId = null
    }

    this.tabs.delete(tabId)
    if (!entry.view.webContents.isDestroyed()) {
      entry.view.webContents.close()
    }
  }

  dispose(): void {
    const win = this.getMainWindow()
    for (const entry of this.tabs.values()) {
      if (this.mountedTabId === entry.tabId && win && !win.isDestroyed()) {
        win.contentView.removeChildView(entry.view)
      }
      if (!entry.view.webContents.isDestroyed()) {
        entry.view.webContents.close()
      }
    }
    this.tabs.clear()
    this.mountedTabId = null
  }

  private attachWebContentsListeners(entry: ManagedBrowserTab): void {
    const { webContents } = entry.view

    webContents.setWindowOpenHandler(({ url }) => {
      const normalized = normalizeBrowserUrl(url)
      if (normalized) {
        this.sendToRenderer('cowoo:browser-open-tab', { url: normalized })
      }
      return { action: 'deny' }
    })

    const syncNavigationState = (patch: Partial<BrowserTabState> = {}): void => {
      if (webContents.isDestroyed()) return
      const currentUrl = webContents.getURL() || entry.state.url
      const { host, isSecure } = formatBrowserDisplayHost(currentUrl)
      const currentTitle = webContents.getTitle() || entry.state.title || host
      entry.state = {
        ...entry.state,
        url: currentUrl,
        title: currentTitle,
        isSecure,
        canGoBack: webContents.navigationHistory.canGoBack(),
        canGoForward: webContents.navigationHistory.canGoForward(),
        zoomFactor: webContents.getZoomFactor(),
        ...patch
      }
      this.emitTabState(entry.state)
    }

    webContents.on('did-start-loading', () => {
      syncNavigationState({ isLoading: true })
    })

    webContents.on('did-stop-loading', () => {
      syncNavigationState({ isLoading: false })
    })

    const recordVisit = (url: string): void => {
      const normalized = normalizeBrowserUrl(url)
      if (!normalized) return
      this.sendToRenderer('cowoo:browser-history-visit', {
        url: normalized,
        title: webContents.getTitle() || formatBrowserDisplayHost(normalized).host,
        faviconUrl: entry.state.faviconUrl
      })
    }

    webContents.on('did-navigate', (_event, url) => {
      syncNavigationState({ url })
      recordVisit(url)
    })

    webContents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
      if (!isMainFrame) return
      syncNavigationState({ url })
      recordVisit(url)
    })

    webContents.on('page-title-updated', (_event, title) => {
      syncNavigationState({ title })
    })

    webContents.on('page-favicon-updated', (_event, favicons) => {
      syncNavigationState({ faviconUrl: favicons[0] ?? null })
    })

    webContents.on('did-fail-load', (_event, errorCode, _desc, _url, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return
      syncNavigationState({ isLoading: false })
    })

    // Re-apply layout if this tab became active before its view was created.
    if (this.lastLayout.activeTabId === entry.tabId) {
      this.syncLayout(this.lastLayout)
    }
  }

  private emitTabState(state: BrowserTabState): void {
    this.sendToRenderer('cowoo:browser-tab-state', state)
  }

  private sendToRenderer(channel: string, payload: unknown): void {
    const win = this.getMainWindow()
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload)
    }
  }
}
