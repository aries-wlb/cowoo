import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { CowooDatabase } from '../db/cowoo-database.js'
import { ProjectRepository } from '../db/project-repository.js'
import { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import { COWOO_MCP_TOOL_NAMES } from './cowoo-mcp-contract.js'
import {
  executeCowooMcpTool,
  listCowooMcpToolsForCaller,
  type CowooMcpCallerContext
} from './cowoo-mcp-tool-executor.js'

const tempDirs: string[] = []

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), 'cowoo-mcp-test-'))
  const repoDir = join(root, 'demo-repo')
  const paths = resolveCowooPaths(join(root, '.cowoo'))
  tempDirs.push(root)

  const cowooDb = new CowooDatabase(paths.dbFile)
  // Create a real folder for workspace symlink provisioning.
  mkdtempSync(join(root, 'keep-'))
  rmSync(repoDir, { recursive: true, force: true })
  const realRepo = mkdtempSync(join(root, 'repo-'))
  const repo = new ProjectRepository(cowooDb.db, paths)
  const project = repo.createProject({
    name: 'Demo',
    repoPaths: [realRepo],
    defaultWorkspaceMode: 'local'
  })
  const fe = repo.createAgent({
    scope: 'project',
    projectId: project.id,
    name: 'FE',
    engine: 'claude',
    model: null,
    config: {}
  })
  const be = repo.createAgent({
    scope: 'project',
    projectId: project.id,
    name: 'BE',
    engine: 'codex',
    model: null,
    config: {}
  })
  const builtin = repo.listProjectAgents(project.id).find((a) => a.scope === 'builtin')!
  const thread = repo.createThread({ projectId: project.id, title: 'T1', autoRelay: true })
  const msgId = 'msg-source-1'
  cowooDb.db
    .prepare(
      "INSERT INTO messages (id, thread_id, sender_type, sender_agent_id, content, created_at) VALUES (?, ?, 'agent', ?, 'working', ?)"
    )
    .run(msgId, thread.id, fe.id, Date.now())

  const memoryStore = new AgentMemoryStore(paths)
  const feCaller: CowooMcpCallerContext = {
    projectId: project.id,
    threadId: thread.id,
    agentId: fe.id,
    sourceMessageId: msgId
  }
  const builtinCaller: CowooMcpCallerContext = {
    projectId: project.id,
    threadId: thread.id,
    agentId: builtin.id,
    sourceMessageId: msgId
  }
  return { cowooDb, memoryStore, project, fe, be, builtin, thread, feCaller, builtinCaller }
}

describe('Cowoo MCP tool executor', () => {
  it('updates identity + roster summary and sandboxes memories per agent', () => {
    const { cowooDb, memoryStore, fe, be, feCaller } = createFixture()
    try {
      const idRes = executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.updateIdentity,
        {
          scope_summary: 'Owns React frontend and UI components',
          identity_md: '# FE Agent\nOwns frontend.'
        }
      )
      expect(idRes.isError).toBe(false)
      expect(memoryStore.readIdentity(fe)).toContain('FE Agent')
      const updated = cowooDb.db
        .prepare('SELECT scope_summary FROM agents WHERE id = ?')
        .get(fe.id) as { scope_summary: string }
      expect(updated.scope_summary).toBe('Owns React frontend and UI components')

      executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.writeMemory,
        { topic: 'index', content: '# Index\n- routing' }
      )
      executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.writeMemory,
        { topic: 'routing', content: 'Uses TanStack Router' }
      )

      expect(memoryStore.readMemoryIndex(fe)).toContain('routing')
      expect(memoryStore.readTopicMemory(be, 'routing')).toBeNull()

      const escapeRes = executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.writeMemory,
        { topic: '../be/routing', content: 'pwned' }
      )
      expect(escapeRes.isError).toBe(true)
    } finally {
      cowooDb.close()
    }
  })

  it('queues async handoffs with unordered pair keys and restricts worktree setup to @Cowoo', () => {
    const { cowooDb, memoryStore, fe, be, feCaller, builtinCaller } = createFixture()
    try {
      const queued: string[] = []
      const res = executeCowooMcpTool(
        {
          db: cowooDb.db,
          memoryStore,
          onHandoffQueued: (h) => queued.push(h.id)
        },
        feCaller,
        COWOO_MCP_TOOL_NAMES.handoffToAgent,
        {
          to: '@BE',
          title: 'Add /api/points endpoint',
          content: 'Please implement POST /api/points returning updated balance.',
          refs: ['frontend/src/api/points.ts:12']
        }
      )
      expect(res.isError).toBe(false)
      expect(res.content).toEqual([{ type: 'text', text: 'Task handed to @BE.' }])
      expect(queued).toHaveLength(1)

      const row = cowooDb.db
        .prepare('SELECT from_agent_id, to_agent_id, status FROM handoff_events WHERE id = ?')
        .get(queued[0]!) as { from_agent_id: string; to_agent_id: string; status: string }
      expect(row).toEqual({ from_agent_id: fe.id, to_agent_id: be.id, status: 'queued' })

      // Self-handoff rejected.
      const selfRes = executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.handoffToAgent,
        { to: 'FE', title: 'Loop', content: 'Nope' }
      )
      expect(selfRes.isError).toBe(true)

      // Worktree tool visible and permitted ONLY for built-in @Cowoo agent.
      expect(
        listCowooMcpToolsForCaller(cowooDb.db, feCaller).some(
          (t) => t.name === COWOO_MCP_TOOL_NAMES.setupThreadWorktree
        )
      ).toBe(false)
      expect(
        listCowooMcpToolsForCaller(cowooDb.db, builtinCaller).some(
          (t) => t.name === COWOO_MCP_TOOL_NAMES.setupThreadWorktree
        )
      ).toBe(true)
      const forbidden = executeCowooMcpTool(
        { db: cowooDb.db, memoryStore },
        feCaller,
        COWOO_MCP_TOOL_NAMES.setupThreadWorktree,
        { repos: ['demo'] }
      )
      expect(forbidden.isError).toBe(true)
    } finally {
      cowooDb.close()
    }
  })
})
