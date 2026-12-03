import { describe, expect, it } from 'vitest'
import { CowooDatabase } from '../db/cowoo-database.js'
import { AutomationStore } from './automation-store.js'

describe('AutomationStore', () => {
  it('supports CRUD, due queries, and run lifecycle', () => {
    const db = new CowooDatabase(':memory:')
    try {
      const store = new AutomationStore(db.db)
      const base = new Date(2026, 11, 3, 9, 0, 0).getTime()

      const created = store.create(
        {
          name: 'Daily Summary',
          prompt: 'Summarize recent commits',
          engine: 'codex',
          model: 'gpt-5.4',
          schedule: '*/15 * * * *'
        },
        base
      )

      expect(created.enabled).toBe(true)
      expect(created.nextRunAt).toBe(new Date(2026, 11, 3, 9, 15, 0).getTime())
      expect(store.list()).toHaveLength(1)
      expect(store.listDue(base + 10 * 60_000)).toHaveLength(0)
      expect(store.listDue(base + 15 * 60_000)).toHaveLength(1)

      const { run } = store.startRun(created.id, base + 15 * 60_000)
      expect(run.status).toBe('running')

      const finished = store.finishRun(
        run.id,
        created.id,
        { status: 'done', output: 'All checks passed.' },
        base + 16 * 60_000
      )
      expect(finished.run.status).toBe('done')
      expect(finished.automation.lastRunStatus).toBe('done')
      expect(finished.automation.lastRunSummary).toBe('All checks passed.')
      expect(store.listRuns(created.id)).toHaveLength(1)

      const paused = store.update(created.id, { enabled: false }, base + 20 * 60_000)
      expect(paused?.enabled).toBe(false)
      expect(paused?.nextRunAt).toBeNull()

      expect(store.delete(created.id)).toBe(true)
      expect(store.list()).toHaveLength(0)
    } finally {
      db.close()
    }
  })
})
