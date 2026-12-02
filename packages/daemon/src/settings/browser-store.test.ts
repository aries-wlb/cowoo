import { afterEach, describe, expect, it } from 'vitest'
import { CowooDatabase } from '../db/cowoo-database.js'
import { BrowserStore } from './browser-store.js'

describe('BrowserStore', () => {
  const databases: CowooDatabase[] = []

  afterEach(() => {
    while (databases.length > 0) {
      databases.pop()?.close()
    }
  })

  function createStore(): BrowserStore {
    const database = new CowooDatabase(':memory:')
    databases.push(database)
    return new BrowserStore(database.db)
  }

  it('returns default settings and persists partial updates', () => {
    const store = createStore()
    expect(store.getSettings()).toEqual({
      agentMcpEnabled: true,
      webUrlOpenTarget: 'cowoo',
      localUrlOpenTarget: 'cowoo',
      downloadDir: null,
      askBeforeDownload: false
    })

    const updated = store.updateSettings({
      webUrlOpenTarget: 'system',
      downloadDir: '/tmp/downloads',
      askBeforeDownload: true
    })
    expect(updated).toEqual({
      agentMcpEnabled: true,
      webUrlOpenTarget: 'system',
      localUrlOpenTarget: 'cowoo',
      downloadDir: '/tmp/downloads',
      askBeforeDownload: true
    })
    expect(store.getSettings()).toEqual(updated)
  })

  it('seeds default site permissions and protects the default row from deletion', () => {
    const store = createStore()
    const initial = store.listSitePermissions()
    expect(initial).toHaveLength(1)
    expect(initial[0]?.pattern).toBe('default')
    expect(initial[0]?.permissions).toEqual({ browse: 'ask', download: 'ask' })
    expect(store.deleteSitePermission('default')).toBe(false)

    const custom = store.upsertSitePermission({
      pattern: 'GitHub.com',
      permissions: { browse: 'allow', download: 'deny' }
    })
    expect(custom.pattern).toBe('github.com')
    expect(store.listSitePermissions().map((rule) => rule.pattern)).toEqual([
      'default',
      'github.com'
    ])

    expect(store.deleteSitePermission(custom.id)).toBe(true)
    expect(store.listSitePermissions()).toHaveLength(1)
  })

  it('records, searches, paginates, and clears browsing history', () => {
    const store = createStore()
    store.recordHistory({ url: 'https://github.com', title: 'GitHub', faviconUrl: null })
    store.recordHistory({
      url: 'http://localhost:3000/dashboard',
      title: 'Local Dashboard',
      faviconUrl: null
    })
    const third = store.recordHistory({
      url: 'https://electronjs.org',
      title: 'Electron Docs',
      faviconUrl: 'https://electronjs.org/favicon.ico'
    })

    const firstPage = store.listHistory({ page: 1, pageSize: 2 })
    expect(firstPage.total).toBe(3)
    expect(firstPage.items.map((item) => item.url)).toEqual([
      'https://electronjs.org',
      'http://localhost:3000/dashboard'
    ])

    const filtered = store.listHistory({ query: 'Dashboard' })
    expect(filtered.total).toBe(1)
    expect(filtered.items[0]?.url).toBe('http://localhost:3000/dashboard')

    expect(store.deleteHistoryEntry(third.id)).toBe(true)
    expect(store.listHistory().total).toBe(2)

    store.clearHistory()
    expect(store.listHistory().total).toBe(0)
  })
})
