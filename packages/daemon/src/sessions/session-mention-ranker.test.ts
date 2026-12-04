import type { SessionSummary } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import { groupExternalSessions } from './session-mention-ranker.js'

function makeSession(
  id: string,
  group: 'codex' | 'cursor' | 'antigravity' | 'claude',
  updatedAt: number,
  title = `Session ${id}`
): SessionSummary {
  const source = group === 'antigravity' ? 'antigravity-ide' : group
  return {
    sessionKey: `${source}:${id}`,
    source,
    group,
    sessionId: id,
    title,
    preview: `Preview for ${title}`,
    cwd: '/tmp/repo',
    projectId: null,
    updatedAt,
    createdAt: updatedAt - 1000,
    turnCount: 2,
    hasArtifacts: false,
    available: true
  }
}

describe('groupExternalSessions', () => {
  const sample: readonly SessionSummary[] = [
    makeSession('c1', 'codex', 1000, 'Fix sidebar layout'),
    makeSession('u1', 'cursor', 3000, 'Refactor API client'),
    makeSession('a1', 'antigravity', 2000, 'Investigate sqlite lock'),
    makeSession('c2', 'codex', 4000, 'Add flat timeline')
  ]

  it('returns flat sessions sorted by updatedAt descending with pagination flags', () => {
    const first = groupExternalSessions(sample, { limit: 2, offset: 0 })
    expect(first.total).toBe(4)
    expect(first.hasMore).toBe(true)
    expect(first.sessions.map((s) => s.sessionId)).toEqual(['c2', 'u1'])
    expect(first.groups.map((g) => g.group)).toEqual(['codex', 'cursor', 'antigravity'])

    const second = groupExternalSessions(sample, { limit: 2, offset: 2 })
    expect(second.total).toBe(4)
    expect(second.hasMore).toBe(false)
    expect(second.sessions.map((s) => s.sessionId)).toEqual(['a1', 'c1'])
  })

  it('scopes total, flat sessions, and groups when filtering by source group and query', () => {
    const byGroup = groupExternalSessions(sample, { group: 'codex', limit: 10 })
    expect(byGroup.total).toBe(2)
    expect(byGroup.hasMore).toBe(false)
    expect(byGroup.sessions.map((s) => s.sessionId)).toEqual(['c2', 'c1'])
    expect(byGroup.groups.map((g) => g.group)).toEqual(['codex'])

    const byQuery = groupExternalSessions(sample, { query: 'sqlite', limit: 10 })
    expect(byQuery.total).toBe(1)
    expect(byQuery.sessions.map((s) => s.sessionId)).toEqual(['a1'])
  })
})
