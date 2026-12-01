import { describe, expect, it } from 'vitest'
import { CowooDatabase } from './cowoo-database.js'

describe('CowooDatabase', () => {
  it('initializes all core tables and cascades deletes cleanly', () => {
    const cowooDb = new CowooDatabase(':memory:')
    try {
      const tables = cowooDb.db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all() as Array<{ name: string }>
      const names = tables.map((t) => t.name)

      expect(names).toEqual(
        expect.arrayContaining([
          'projects',
          'agents',
          'project_global_agents',
          'threads',
          'thread_agent_sessions',
          'messages',
          'handoff_events',
          'schema_migrations'
        ])
      )

      const now = Date.now()
      cowooDb.db
        .prepare(
          "INSERT INTO projects (id, name, repos_json, default_workspace_mode, created_at, updated_at) VALUES ('p1', 'Demo', '[]', 'local', ?, ?)"
        )
        .run(now, now)
      cowooDb.db
        .prepare(
          "INSERT INTO threads (id, project_id, title, workspace_mode, worktrees_json, auto_relay, status, created_at, updated_at) VALUES ('t1', 'p1', 'Feature', 'local', '[]', 1, 'idle', ?, ?)"
        )
        .run(now, now)
      cowooDb.db
        .prepare(
          "INSERT INTO messages (id, thread_id, sender_type, content, created_at) VALUES ('m1', 't1', 'user', 'hi', ?)"
        )
        .run(now)

      cowooDb.db.prepare("DELETE FROM projects WHERE id = 'p1'").run()

      const remainingThreads = cowooDb.db
        .prepare('SELECT COUNT(*) AS count FROM threads')
        .get() as { count: number }
      const remainingMessages = cowooDb.db
        .prepare('SELECT COUNT(*) AS count FROM messages')
        .get() as { count: number }
      expect(remainingThreads.count).toBe(0)
      expect(remainingMessages.count).toBe(0)
    } finally {
      cowooDb.close()
    }
  })
})
