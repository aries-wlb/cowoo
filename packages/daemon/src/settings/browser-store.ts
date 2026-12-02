import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  BrowserHistoryEntrySchema,
  BrowserSettingsSchema,
  BrowserSitePermissionRuleSchema,
  DEFAULT_BROWSER_SETTINGS,
  type BrowserHistoryEntry,
  type BrowserHistoryPage,
  type BrowserSettings,
  type BrowserSitePermissionRule,
  type RecordBrowserHistoryInput,
  type UpdateBrowserSettingsInput,
  type UpsertBrowserSitePermissionInput
} from '@cowoo/shared'

const MAX_HISTORY_ENTRIES = 5000

interface SettingsRow {
  settings_json: string
}

interface PermissionRow {
  id: string
  pattern: string
  permissions_json: string
  updated_at: number
}

interface HistoryRow {
  id: string
  url: string
  title: string
  favicon_url: string | null
  visited_at: number
}

export class BrowserStore {
  constructor(private readonly db: DatabaseSync) {}

  getSettings(): BrowserSettings {
    const row = this.db.prepare('SELECT settings_json FROM browser_settings WHERE id = 1').get() as
      | SettingsRow
      | undefined
    if (!row) {
      return BrowserSettingsSchema.parse(DEFAULT_BROWSER_SETTINGS)
    }
    try {
      return BrowserSettingsSchema.parse(JSON.parse(row.settings_json))
    } catch {
      return BrowserSettingsSchema.parse(DEFAULT_BROWSER_SETTINGS)
    }
  }

  updateSettings(patch: UpdateBrowserSettingsInput): BrowserSettings {
    const current = this.getSettings()
    const next = BrowserSettingsSchema.parse({
      ...current,
      ...(patch.agentMcpEnabled !== undefined && { agentMcpEnabled: patch.agentMcpEnabled }),
      ...(patch.webUrlOpenTarget !== undefined && { webUrlOpenTarget: patch.webUrlOpenTarget }),
      ...(patch.localUrlOpenTarget !== undefined && {
        localUrlOpenTarget: patch.localUrlOpenTarget
      }),
      ...(patch.downloadDir !== undefined && { downloadDir: patch.downloadDir }),
      ...(patch.askBeforeDownload !== undefined && { askBeforeDownload: patch.askBeforeDownload })
    })
    this.db
      .prepare(
        `INSERT INTO browser_settings (id, settings_json, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(next), Date.now())
    return next
  }

  listSitePermissions(): BrowserSitePermissionRule[] {
    const rows = this.db
      .prepare(
        `SELECT id, pattern, permissions_json, updated_at
         FROM browser_site_permissions
         ORDER BY CASE WHEN pattern = 'default' THEN 0 ELSE 1 END, pattern ASC`
      )
      .all() as unknown as PermissionRow[]
    return rows.map((row) =>
      BrowserSitePermissionRuleSchema.parse({
        id: row.id,
        pattern: row.pattern,
        permissions: JSON.parse(row.permissions_json),
        updatedAt: row.updated_at
      })
    )
  }

  upsertSitePermission(input: UpsertBrowserSitePermissionInput): BrowserSitePermissionRule {
    const normalizedPattern = input.pattern.trim().toLowerCase()
    const now = Date.now()
    const existing = this.db
      .prepare('SELECT id, permissions_json FROM browser_site_permissions WHERE pattern = ?')
      .get(normalizedPattern) as { id: string; permissions_json: string } | undefined

    if (existing) {
      const merged = {
        ...(JSON.parse(existing.permissions_json) as Record<string, unknown>),
        ...input.permissions
      }
      this.db
        .prepare(
          'UPDATE browser_site_permissions SET permissions_json = ?, updated_at = ? WHERE id = ?'
        )
        .run(JSON.stringify(merged), now, existing.id)
      return BrowserSitePermissionRuleSchema.parse({
        id: existing.id,
        pattern: normalizedPattern,
        permissions: merged,
        updatedAt: now
      })
    }

    const id = normalizedPattern === 'default' ? 'default' : randomUUID()
    this.db
      .prepare(
        'INSERT INTO browser_site_permissions (id, pattern, permissions_json, updated_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, normalizedPattern, JSON.stringify(input.permissions), now)
    return BrowserSitePermissionRuleSchema.parse({
      id,
      pattern: normalizedPattern,
      permissions: input.permissions,
      updatedAt: now
    })
  }

  deleteSitePermission(id: string): boolean {
    if (id === 'default') return false
    const result = this.db
      .prepare("DELETE FROM browser_site_permissions WHERE id = ? AND pattern != 'default'")
      .run(id)
    return Number(result.changes) > 0
  }

  recordHistory(input: RecordBrowserHistoryInput): BrowserHistoryEntry {
    const now = Date.now()
    const id = randomUUID()
    const title = input.title.trim()
    const faviconUrl = input.faviconUrl ?? null
    this.db
      .prepare(
        'INSERT INTO browser_history (id, url, title, favicon_url, visited_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(id, input.url, title, faviconUrl, now)

    // Keep history table bounded to prevent unbounded SQLite growth.
    this.db
      .prepare(
        `DELETE FROM browser_history
         WHERE id IN (
           SELECT id FROM browser_history
           ORDER BY visited_at DESC, rowid DESC
           LIMIT -1 OFFSET ?
         )`
      )
      .run(MAX_HISTORY_ENTRIES)

    return BrowserHistoryEntrySchema.parse({
      id,
      url: input.url,
      title,
      faviconUrl,
      visitedAt: now
    })
  }

  listHistory(
    options: { page?: number; pageSize?: number; query?: string } = {}
  ): BrowserHistoryPage {
    const page = Math.max(1, Math.floor(options.page ?? 1))
    const pageSize = Math.min(100, Math.max(1, Math.floor(options.pageSize ?? 30)))
    const offset = (page - 1) * pageSize
    const trimmedQuery = options.query?.trim() ?? ''

    if (trimmedQuery) {
      const pattern = `%${trimmedQuery}%`
      const totalRow = this.db
        .prepare('SELECT COUNT(*) AS count FROM browser_history WHERE url LIKE ? OR title LIKE ?')
        .get(pattern, pattern) as { count: number }
      const rows = this.db
        .prepare(
          `SELECT id, url, title, favicon_url, visited_at
           FROM browser_history
           WHERE url LIKE ? OR title LIKE ?
           ORDER BY visited_at DESC, rowid DESC
           LIMIT ? OFFSET ?`
        )
        .all(pattern, pattern, pageSize, offset) as unknown as HistoryRow[]
      return {
        items: rows.map(mapHistoryRow),
        total: totalRow.count,
        page,
        pageSize
      }
    }

    const totalRow = this.db.prepare('SELECT COUNT(*) AS count FROM browser_history').get() as {
      count: number
    }
    const rows = this.db
      .prepare(
        `SELECT id, url, title, favicon_url, visited_at
         FROM browser_history
         ORDER BY visited_at DESC, rowid DESC
         LIMIT ? OFFSET ?`
      )
      .all(pageSize, offset) as unknown as HistoryRow[]
    return {
      items: rows.map(mapHistoryRow),
      total: totalRow.count,
      page,
      pageSize
    }
  }

  deleteHistoryEntry(id: string): boolean {
    const result = this.db.prepare('DELETE FROM browser_history WHERE id = ?').run(id)
    return Number(result.changes) > 0
  }

  clearHistory(): void {
    this.db.exec('DELETE FROM browser_history')
  }
}

function mapHistoryRow(row: HistoryRow): BrowserHistoryEntry {
  return BrowserHistoryEntrySchema.parse({
    id: row.id,
    url: row.url,
    title: row.title,
    faviconUrl: row.favicon_url,
    visitedAt: row.visited_at
  })
}
