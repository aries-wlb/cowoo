import { afterEach, expect, it, vi } from 'vitest'
import { BrowserViewManager } from './browser-view-manager'

vi.mock('electron', () => ({
  session: {},
  WebContentsView: class {
    webContents = {
      close: vi.fn(),
      isDestroyed: () => false,
      setWindowOpenHandler: vi.fn(),
      on: vi.fn(),
      loadURL: vi.fn()
    }
  }
}))

const tenMinutes = 600_000
const layout = (activeTabId: string | null) => ({ activeTabId, bounds: null, occluded: true })
afterEach(() => vi.useRealTimers())

it('expires only inactive views and recreates them on selection', () => {
  vi.useFakeTimers()
  const manager = new BrowserViewManager(() => null)
  manager.syncLayout(layout('a'))
  manager.ensureTab('a', 'https://example.com/a')
  const original = manager.getWebContents('a')!
  vi.advanceTimersByTime(tenMinutes * 2)
  expect(original.close).not.toHaveBeenCalled()
  manager.syncLayout(layout('b'))
  vi.advanceTimersByTime(tenMinutes - 1)
  manager.syncLayout(layout('a'))
  vi.advanceTimersByTime(tenMinutes)
  expect(manager.getWebContents('a')).toBe(original)
  manager.syncLayout(layout(null))
  vi.advanceTimersByTime(tenMinutes - 1)
  expect(original.close).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(original.close).toHaveBeenCalledOnce()
  expect(manager.getWebContents('a')).toBeNull()
  expect(manager.ensureTab('a', 'https://example.com/background')).toBeNull()
  manager.syncLayout(layout('a'))
  manager.ensureTab('a', 'https://example.com/last-url')
  const restored = manager.getWebContents('a')!
  expect(restored).not.toBe(original)
  expect(restored.loadURL).toHaveBeenCalledWith('https://example.com/last-url')
  manager.dispose()
})

it('expires views created in the background and clears timers on close and disposal', () => {
  vi.useFakeTimers()
  const manager = new BrowserViewManager(() => null)
  for (const id of ['idle', 'closed', 'disposed']) manager.ensureTab(id, 'https://example.com')
  manager.closeTab('closed')
  manager.syncLayout(layout('disposed'))
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(tenMinutes)
  expect(manager.getWebContents('idle')).toBeNull()
  manager.syncLayout(layout(null))
  expect(vi.getTimerCount()).toBe(1)
  manager.dispose()
  expect(vi.getTimerCount()).toBe(0)
})
