import { listArchivedAgents, setAgentArchived } from './agent-archive-store.js'
import { randomUUID } from 'node:crypto'
import { openingRequestForTitle } from './thread-title.js'
import type { DatabaseSync } from 'node:sqlite'
import { ENGINE_PRESETS } from '@cowoo/shared'
import type {
  Agent,
  CreateAgentInput,
  CreateProjectInput,
  CreateThreadInput,
  UpdateAgentInput,
  Project,
  Thread,
  ThreadStatus,
  UpdateProjectInput,
  UpdateThreadInput,
  WorktreeRef
} from '@cowoo/shared'
import { insertMessageRow } from '../orchestrator/thread-message-store.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import { inspectRepoPaths, provisionProjectWorkspace } from '../workspace/workspace-provisioner.js'
import {
  rowToAgent,
  rowToProject,
  rowToThread,
  withTransaction,
  type AgentRow,
  type ProjectRow,
  type ThreadRow
} from './row-mappers.js'

export class ProjectRepository {
  constructor(
    private readonly db: DatabaseSync,
    private readonly paths: CowooPaths
  ) {}

  listProjects(): Project[] {
    const rows = this.db
      .prepare('SELECT * FROM projects ORDER BY updated_at DESC')
      .all() as unknown as ProjectRow[]
    return rows.map(rowToProject)
  }

  getProjectById(projectId: string): Project | null {
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as
      | ProjectRow
      | undefined
    return row ? rowToProject(row) : null
  }

  createProject(input: CreateProjectInput): Project {
    const now = Date.now()
    const id = randomUUID()
    const repos = inspectRepoPaths(input.repoPaths)

    withTransaction(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO projects (id, name, repos_json, default_workspace_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(id, input.name, JSON.stringify(repos), input.defaultWorkspaceMode, now, now)

      // Register built-in @Cowoo coordinator agent for this project.
      this.db
        .prepare(
          `INSERT INTO agents (id, scope, project_id, name, scope_summary, engine, transport, model, config_json, created_at, updated_at)
           VALUES (?, 'builtin', ?, 'Cowoo', ?, 'claude', 'claude-sdk', NULL, '{}', ?, ?)`
        )
        .run(
          randomUUID(),
          id,
          'Built-in workspace launcher and thread coordinator (worktree setup & task routing).',
          now,
          now
        )
    })

    provisionProjectWorkspace(this.paths, id, repos)

    return {
      id,
      name: input.name,
      repos,
      defaultWorkspaceMode: input.defaultWorkspaceMode,
      createdAt: now,
      updatedAt: now
    }
  }

  updateProject(projectId: string, input: UpdateProjectInput): Project | null {
    const existing = this.getProjectById(projectId)
    if (!existing) {
      return null
    }
    const nextName = input.name ?? existing.name
    const nextMode = input.defaultWorkspaceMode ?? existing.defaultWorkspaceMode
    const nextRepos = input.repoPaths ? inspectRepoPaths(input.repoPaths) : existing.repos
    const now = Date.now()

    this.db
      .prepare(
        `UPDATE projects
         SET name = ?, repos_json = ?, default_workspace_mode = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(nextName, JSON.stringify(nextRepos), nextMode, now, projectId)

    if (input.repoPaths) {
      provisionProjectWorkspace(this.paths, projectId, nextRepos)
    }

    return {
      ...existing,
      name: nextName,
      repos: nextRepos,
      defaultWorkspaceMode: nextMode,
      updatedAt: now
    }
  }

  listProjectAgents(projectId: string, includeArchived = false): Agent[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM agents
         WHERE (project_id = ? OR id IN (SELECT agent_id FROM project_global_agents WHERE project_id = ?))
           AND (? OR archived_at IS NULL)
         ORDER BY CASE scope WHEN 'builtin' THEN 0 WHEN 'project' THEN 1 ELSE 2 END, name ASC`
      )
      .all(projectId, projectId, Number(includeArchived)) as unknown as AgentRow[]
    return rows.map(rowToAgent)
  }

  listArchivedAgents(): Agent[] {
    return listArchivedAgents(this.db)
  }

  setAgentArchived(agentId: string, archived: boolean) {
    return setAgentArchived(this.db, (id) => this.getAgentById(id), agentId, archived)
  }

  getAgentById(agentId: string): Agent | null {
    const row = this.db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId) as
      | AgentRow
      | undefined
    return row ? rowToAgent(row) : null
  }

  updateAgentScopeSummary(agentId: string, scopeSummary: string): void {
    this.db
      .prepare('UPDATE agents SET scope_summary = ?, updated_at = ? WHERE id = ?')
      .run(scopeSummary, Date.now(), agentId)
  }

  updateAgentConfig(agentId: string, patch: UpdateAgentInput): Agent | null {
    const existing = this.getAgentById(agentId)
    if (!existing) {
      return null
    }
    const nextEngine = patch.engine ?? existing.engine
    const nextTransport = ENGINE_PRESETS[nextEngine].transport
    const nextModel = patch.model === undefined ? existing.model : patch.model
    const nextConfig =
      patch.avatar === undefined ? existing.config : { ...existing.config, avatar: patch.avatar }
    this.db
      .prepare(
        'UPDATE agents SET name = ?, config_json = ?, engine = ?, transport = ?, model = ?, updated_at = ? WHERE id = ?'
      )
      .run(
        patch.name ?? existing.name,
        JSON.stringify(nextConfig),
        nextEngine,
        nextTransport,
        nextModel,
        Date.now(),
        agentId
      )
    return this.getAgentById(agentId)
  }

  createAgent(input: CreateAgentInput): Agent {
    const now = Date.now()
    const id = randomUUID()
    const config = { ...input.config, ...(input.avatar ? { avatar: input.avatar } : {}) }
    const transport = ENGINE_PRESETS[input.engine].transport
    const projectId = input.scope === 'project' ? input.projectId : null
    if (input.scope === 'project' && !projectId) {
      throw new Error('Project-scoped agent requires projectId')
    }

    this.db
      .prepare(
        `INSERT INTO agents (id, scope, project_id, name, scope_summary, engine, transport, model, config_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.scope,
        projectId,
        input.name,
        input.engine,
        transport,
        input.model,
        JSON.stringify(config),
        now,
        now
      )

    return {
      id,
      scope: input.scope,
      projectId,
      name: input.name,
      scopeSummary: '',
      engine: input.engine,
      transport,
      model: input.model,
      config,
      createdAt: now,
      updatedAt: now
    }
  }

  createAgentWithWelcome(
    projectId: string,
    input: CreateAgentInput,
    welcomeMessage: string
  ): { agent: Agent; thread: Thread } {
    return withTransaction(this.db, () => {
      const agent = this.createAgent(input)
      const thread = this.createDirectThread(projectId, agent)
      insertMessageRow(this.db, {
        id: randomUUID(),
        threadId: thread.id,
        senderType: 'agent',
        senderAgentId: agent.id,
        targetAgentId: null,
        content: welcomeMessage,
        steps: [],
        status: 'done',
        usage: null,
        createdAt: thread.createdAt,
        completedAt: null
      })
      return { agent, thread }
    })
  }

  private createDirectThread(projectId: string, agent: Agent): Thread {
    const thread = this.createThread({ projectId, title: agent.name, autoRelay: false })
    this.db.prepare('UPDATE threads SET direct_agent_id = ? WHERE id = ?').run(agent.id, thread.id)
    return { ...thread, directAgentId: agent.id }
  }

  getOrCreateDirectThread(projectId: string, agentId: string): Thread | null {
    return withTransaction(this.db, () => {
      const agent = this.listProjectAgents(projectId).find((item) => item.id === agentId)
      if (!agent) return null
      const row = this.db
        .prepare('SELECT * FROM threads WHERE project_id = ? AND direct_agent_id = ?')
        .get(projectId, agentId) as ThreadRow | undefined
      if (row) return rowToThread(row)
      return this.createDirectThread(projectId, agent)
    })
  }

  listProjectThreads(projectId: string): Thread[] {
    const rows = this.db
      .prepare('SELECT * FROM threads WHERE project_id = ? ORDER BY pinned DESC, updated_at DESC')
      .all(projectId) as unknown as ThreadRow[]
    return rows.map(rowToThread)
  }

  getThreadById(threadId: string): Thread | null {
    const row = this.db.prepare('SELECT * FROM threads WHERE id = ?').get(threadId) as
      | ThreadRow
      | undefined
    return row ? rowToThread(row) : null
  }

  updateThread(threadId: string, patch: UpdateThreadInput): Thread | null {
    const existing = this.getThreadById(threadId)
    if (!existing) {
      return null
    }
    const nextTitle = patch.title ?? existing.title
    const nextAutoRelay = existing.directAgentId ? false : (patch.autoRelay ?? existing.autoRelay)
    this.db
      .prepare(`UPDATE threads SET title = ?, title_source = CASE WHEN ? THEN 'manual' ELSE title_source END,
        auto_relay = ?, pinned = ?, updated_at = ? WHERE id = ?`)
      .run(
        nextTitle,
        patch.title !== undefined ? 1 : 0,
        nextAutoRelay ? 1 : 0,
        (patch.pinned ?? existing.pinned) ? 1 : 0,
        Date.now(),
        threadId
      )
    return this.getThreadById(threadId)
  }

  deleteTaskThread(threadId: string): boolean {
    return Boolean(
      this.db
        .prepare(`DELETE FROM threads WHERE id = ? AND direct_agent_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM messages WHERE thread_id = threads.id AND status = 'streaming')`)
        .run(threadId).changes
    )
  }

  applyThreadTitle(threadId: string, candidate: string, agentId: string): Thread | null {
    const opening = openingRequestForTitle(this.db, threadId, agentId)
    const title = Array.from(candidate.trim().replace(/\s+/gu, ' ')).slice(0, 120).join('')
    if (!opening || !title || title === opening.trim().replace(/\s+/gu, ' ')) return null
    const result = this.db
      .prepare(`UPDATE threads SET title = ?, title_source = 'native', updated_at = ?
      WHERE id = ? AND direct_agent_id IS NULL AND title_source IN ('pending','prompt')`)
      .run(title, Date.now(), threadId)
    return result.changes ? this.getThreadById(threadId) : null
  }

  updateThreadStatus(threadId: string, status: ThreadStatus): void {
    this.db
      .prepare('UPDATE threads SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, Date.now(), threadId)
  }

  updateThreadWorktrees(
    threadId: string,
    workspaceMode: Thread['workspaceMode'],
    worktrees: readonly WorktreeRef[]
  ): Thread | null {
    this.db
      .prepare(
        'UPDATE threads SET workspace_mode = ?, worktrees_json = ?, updated_at = ? WHERE id = ?'
      )
      .run(workspaceMode, JSON.stringify(worktrees), Date.now(), threadId)
    // Reset cached engine sessions so subsequent turns bind to the updated workspace cwd.
    this.db.prepare('DELETE FROM thread_agent_sessions WHERE thread_id = ?').run(threadId)
    return this.getThreadById(threadId)
  }

  createThread(input: CreateThreadInput): Thread {
    const now = Date.now()
    const id = randomUUID()
    const project = this.getProjectById(input.projectId)
    const workspaceMode = input.workspaceMode ?? project?.defaultWorkspaceMode ?? 'local'
    const title = input.title ?? 'New Thread'
    this.db
      .prepare(
        `INSERT INTO threads (id, project_id, title, title_source, workspace_mode, worktrees_json, auto_relay, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, '[]', ?, 'idle', ?, ?)`
      )
      .run(
        id,
        input.projectId,
        title,
        input.title === undefined ? 'pending' : 'manual',
        workspaceMode,
        input.autoRelay ? 1 : 0,
        now,
        now
      )

    return {
      id,
      projectId: input.projectId,
      title,
      workspaceMode,
      worktrees: [],
      pinned: false,
      autoRelay: input.autoRelay,
      status: 'idle',
      createdAt: now,
      updatedAt: now
    }
  }
}
