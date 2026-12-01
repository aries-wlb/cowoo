import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type {
  Agent,
  CreateAgentInput,
  CreateProjectInput,
  CreateThreadInput,
  EngineKind,
  Project,
  ProjectRepo,
  Thread,
  TransportKind,
  UpdateProjectInput,
  WorkspaceMode
} from '@cowoo/shared'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import { inspectRepoPaths, provisionProjectWorkspace } from '../workspace/workspace-provisioner.js'

function defaultTransportForEngine(engine: EngineKind): TransportKind {
  switch (engine) {
    case 'claude':
      return 'claude-sdk'
    case 'codex':
      return 'codex-app-server'
    case 'antigravity':
    case 'acp_custom':
      return 'acp'
  }
}

export class ProjectRepository {
  constructor(
    private readonly db: DatabaseSync,
    private readonly paths: CowooPaths
  ) {}

  listProjects(): Project[] {
    const rows = this.db
      .prepare('SELECT * FROM projects ORDER BY updated_at DESC')
      .all() as Array<{
      id: string
      name: string
      repos_json: string
      default_workspace_mode: WorkspaceMode
      created_at: number
      updated_at: number
    }>

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      repos: JSON.parse(row.repos_json) as ProjectRepo[],
      defaultWorkspaceMode: row.default_workspace_mode,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  }

  createProject(input: CreateProjectInput): Project {
    const now = Date.now()
    const id = randomUUID()
    const repos = inspectRepoPaths(input.repoPaths)
    provisionProjectWorkspace(this.paths, id, repos)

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

    return {
      id,
      name: input.name,
      repos,
      defaultWorkspaceMode: input.defaultWorkspaceMode,
      createdAt: now,
      updatedAt: now
    }
  }

  getProjectById(projectId: string): Project | null {
    return this.listProjects().find((project) => project.id === projectId) ?? null
  }

  updateProject(projectId: string, input: UpdateProjectInput): Project | null {
    const existing = this.getProjectById(projectId)
    if (!existing) {
      return null
    }
    const nextName = input.name ?? existing.name
    const nextMode = input.defaultWorkspaceMode ?? existing.defaultWorkspaceMode
    const nextRepos = input.repoPaths ? inspectRepoPaths(input.repoPaths) : existing.repos
    if (input.repoPaths) {
      provisionProjectWorkspace(this.paths, projectId, nextRepos)
    }
    const now = Date.now()
    this.db
      .prepare(
        `UPDATE projects
         SET name = ?, repos_json = ?, default_workspace_mode = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(nextName, JSON.stringify(nextRepos), nextMode, now, projectId)
    return {
      ...existing,
      name: nextName,
      repos: nextRepos,
      defaultWorkspaceMode: nextMode,
      updatedAt: now
    }
  }

  listProjectAgents(projectId: string): Agent[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM agents
         WHERE project_id = ?
            OR id IN (SELECT agent_id FROM project_global_agents WHERE project_id = ?)
         ORDER BY CASE scope WHEN 'builtin' THEN 0 WHEN 'project' THEN 1 ELSE 2 END, name ASC`
      )
      .all(projectId, projectId) as Array<{
      id: string
      scope: Agent['scope']
      project_id: string | null
      name: string
      scope_summary: string
      engine: EngineKind
      transport: TransportKind
      model: string | null
      config_json: string
      created_at: number
      updated_at: number
    }>

    return rows.map((row) => ({
      id: row.id,
      scope: row.scope,
      projectId: row.project_id,
      name: row.name,
      scopeSummary: row.scope_summary,
      engine: row.engine,
      transport: row.transport,
      model: row.model,
      config: JSON.parse(row.config_json) as Record<string, unknown>,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  }

  getAgentById(agentId: string): Agent | null {
    const row = this.db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId) as
      | {
          id: string
          scope: Agent['scope']
          project_id: string | null
          name: string
          scope_summary: string
          engine: EngineKind
          transport: TransportKind
          model: string | null
          config_json: string
          created_at: number
          updated_at: number
        }
      | undefined
    if (!row) {
      return null
    }
    return {
      id: row.id,
      scope: row.scope,
      projectId: row.project_id,
      name: row.name,
      scopeSummary: row.scope_summary,
      engine: row.engine,
      transport: row.transport,
      model: row.model,
      config: JSON.parse(row.config_json) as Record<string, unknown>,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  updateAgentScopeSummary(agentId: string, scopeSummary: string): void {
    this.db
      .prepare('UPDATE agents SET scope_summary = ?, updated_at = ? WHERE id = ?')
      .run(scopeSummary, Date.now(), agentId)
  }

  updateAgentConfig(
    agentId: string,
    patch: { readonly model?: string | null; readonly engine?: EngineKind }
  ): Agent | null {
    const existing = this.getAgentById(agentId)
    if (!existing) {
      return null
    }
    const nextEngine = patch.engine ?? existing.engine
    const nextTransport = defaultTransportForEngine(nextEngine)
    const nextModel = patch.model === undefined ? existing.model : patch.model
    this.db
      .prepare('UPDATE agents SET engine = ?, transport = ?, model = ?, updated_at = ? WHERE id = ?')
      .run(nextEngine, nextTransport, nextModel, Date.now(), agentId)
    return this.getAgentById(agentId)
  }

  createAgent(input: CreateAgentInput): Agent {
    const now = Date.now()
    const id = randomUUID()
    const transport = defaultTransportForEngine(input.engine)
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
        JSON.stringify(input.config),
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
      config: input.config,
      createdAt: now,
      updatedAt: now
    }
  }

  listProjectThreads(projectId: string): Thread[] {
    const rows = this.db
      .prepare('SELECT * FROM threads WHERE project_id = ? ORDER BY updated_at DESC')
      .all(projectId) as Array<{
      id: string
      project_id: string
      title: string
      workspace_mode: WorkspaceMode
      worktrees_json: string
      auto_relay: number
      status: Thread['status']
      created_at: number
      updated_at: number
    }>

    return rows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      title: row.title,
      workspaceMode: row.workspace_mode,
      worktrees: JSON.parse(row.worktrees_json) as Thread['worktrees'],
      autoRelay: row.auto_relay === 1,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  }

  createThread(input: CreateThreadInput): Thread {
    const now = Date.now()
    const id = randomUUID()
    const workspaceMode = input.workspaceMode ?? 'local'
    this.db
      .prepare(
        `INSERT INTO threads (id, project_id, title, workspace_mode, worktrees_json, auto_relay, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, '[]', ?, 'idle', ?, ?)`
      )
      .run(id, input.projectId, input.title, workspaceMode, input.autoRelay ? 1 : 0, now, now)

    return {
      id,
      projectId: input.projectId,
      title: input.title,
      workspaceMode,
      worktrees: [],
      autoRelay: input.autoRelay,
      status: 'idle',
      createdAt: now,
      updatedAt: now
    }
  }
}
