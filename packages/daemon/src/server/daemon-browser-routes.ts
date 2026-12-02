import {
  BrowserCommandResultSchema,
  RecordBrowserHistoryInputSchema,
  UpdateBrowserSettingsInputSchema,
  UpsertBrowserSitePermissionInputSchema
} from '@cowoo/shared'
import type { Hono } from 'hono'
import type { BrowserCommandBridge } from '../mcp/browser-command-bridge.js'
import type { BrowserStore } from '../settings/browser-store.js'
import { readJsonBody } from './daemon-route-helpers.js'

export function registerBrowserRoutes(
  app: Hono,
  browserStore: BrowserStore,
  browserBridge?: BrowserCommandBridge
): void {
  app.get('/api/browser/settings', (c) => {
    return c.json({ settings: browserStore.getSettings() })
  })

  app.patch('/api/browser/settings', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpdateBrowserSettingsInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    return c.json({ settings: browserStore.updateSettings(parsed.data) })
  })

  app.get('/api/browser/permissions', (c) => {
    return c.json({ rules: browserStore.listSitePermissions() })
  })

  app.put('/api/browser/permissions', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpsertBrowserSitePermissionInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    return c.json({ rule: browserStore.upsertSitePermission(parsed.data) })
  })

  app.delete('/api/browser/permissions/:id', (c) => {
    const deleted = browserStore.deleteSitePermission(c.req.param('id'))
    if (!deleted) {
      return c.json({ error: 'Permission rule not found or cannot be deleted' }, 404)
    }
    return c.json({ ok: true })
  })

  app.get('/api/browser/history', (c) => {
    const page = Number(c.req.query('page') ?? '1')
    const pageSize = Number(c.req.query('pageSize') ?? '30')
    const query = c.req.query('q') ?? undefined
    return c.json(
      browserStore.listHistory({
        page: Number.isFinite(page) ? page : 1,
        pageSize: Number.isFinite(pageSize) ? pageSize : 30,
        query
      })
    )
  })

  app.post('/api/browser/history', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = RecordBrowserHistoryInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    return c.json({ entry: browserStore.recordHistory(parsed.data) }, 201)
  })

  app.delete('/api/browser/history/:id', (c) => {
    const deleted = browserStore.deleteHistoryEntry(c.req.param('id'))
    if (!deleted) {
      return c.json({ error: 'History entry not found' }, 404)
    }
    return c.json({ ok: true })
  })

  app.delete('/api/browser/history', (c) => {
    browserStore.clearHistory()
    return c.json({ ok: true })
  })

  app.post('/api/browser/command-result', async (c) => {
    const body = await readJsonBody<{ requestId?: unknown; result?: unknown }>(c)
    if (!body.ok) return body.response
    const requestId = typeof body.data.requestId === 'string' ? body.data.requestId : ''
    const parsed = BrowserCommandResultSchema.safeParse(body.data.result)
    if (!requestId || !parsed.success) {
      return c.json({ error: 'Invalid browser command result payload' }, 400)
    }
    browserBridge?.complete(requestId, parsed.data)
    return c.json({ ok: true })
  })
}
