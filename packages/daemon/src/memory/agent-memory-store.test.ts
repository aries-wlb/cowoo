import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import { AgentMemoryStore } from './agent-memory-store.js'

const tempDirs: string[] = []

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

describe('AgentMemoryStore', () => {
  it('isolates memory per agent and rejects path traversal topic names', () => {
    const root = mkdtempSync(join(tmpdir(), 'cowoo-memory-test-'))
    tempDirs.push(root)
    const store = new AgentMemoryStore(resolveCowooPaths(root))

    const feAgent = { id: 'fe', scope: 'project' as const, projectId: 'p1' }
    const beAgent = { id: 'be', scope: 'project' as const, projectId: 'p1' }

    store.writeTopicMemory(feAgent, 'routing', 'Uses React Router')
    expect(store.readTopicMemory(feAgent, 'routing')).toBe('Uses React Router')
    expect(store.readTopicMemory(beAgent, 'routing')).toBeNull()
    expect(store.listTopics(feAgent)).toEqual(['routing'])

    expect(() => store.writeTopicMemory(feAgent, '../be/routing', 'evil')).toThrow()
    expect(() => store.readTopicMemory(feAgent, '../../etc/passwd')).toThrow()
  })
})
