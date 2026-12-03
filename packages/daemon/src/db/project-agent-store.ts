import {
  ENGINE_PRESETS,
  type Agent,
  type CreateManagedAgentInput,
  type CreateAgentInput
} from '@cowoo/shared'
import { randomUUID } from 'node:crypto'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { projectAgentsDir, type CowooPaths } from '../paths/cowoo-paths.js'
import { rowToAgent, withTransaction, type AgentRow } from './row-mappers.js'

export function listProjectAgents(
  db: DatabaseSync,
  projectId: string,
  includeArchived = false
): Agent[] {
  const rows = db
    .prepare(
      `SELECT * FROM agents
         WHERE (project_id = ? OR id IN (SELECT agent_id FROM project_global_agents WHERE project_id = ?))
           AND (? OR archived_at IS NULL)
         ORDER BY CASE scope WHEN 'builtin' THEN 0 WHEN 'project' THEN 1 ELSE 2 END, name ASC`
    )
    .all(projectId, projectId, Number(includeArchived)) as unknown as AgentRow[]
  return rows.map(rowToAgent)
}

export function createManagedAgents(
  db: DatabaseSync,
  paths: CowooPaths,
  memoryStore: AgentMemoryStore,
  projectId: string,
  manager: Agent,
  definitions: readonly CreateManagedAgentInput[]
): Agent[] {
  const agents: Agent[] = []
  try {
    return withTransaction(db, () => {
      const names = new Set(
        listProjectAgents(db, projectId, true).map((agent) => agent.name.toLowerCase())
      )
      for (const definition of definitions) {
        const name = definition.name.toLowerCase()
        if (names.has(name))
          throw new Error(`An agent named "${definition.name}" already exists in this project.`)
        names.add(name)
        const agent = insertAgent(
          db,
          {
            scope: 'project',
            projectId,
            name: definition.name,
            engine: definition.engine ?? manager.engine,
            model: definition.model,
            config: {}
          },
          definition.scope_summary
        )
        agents.push(agent)
        memoryStore.writeIdentity(agent, definition.identity_md)
      }
      return agents
    })
  } catch (error) {
    for (const agent of agents)
      rmSync(join(projectAgentsDir(paths, projectId), agent.id), { recursive: true, force: true })
    throw error
  }
}

export function insertAgent(
  db: DatabaseSync,
  input: Omit<CreateAgentInput, 'scope'> & { scope: Agent['scope'] },
  scopeSummary = ''
): Agent {
  const now = Date.now()
  const id = randomUUID()
  const config = { ...input.config, ...(input.avatar ? { avatar: input.avatar } : {}) }
  const transport = ENGINE_PRESETS[input.engine].transport
  const projectId = input.scope === 'global' ? null : input.projectId
  if (input.scope !== 'global' && !projectId) {
    throw new Error('Project-scoped agent requires projectId')
  }

  db.prepare(
    `INSERT INTO agents (id, scope, project_id, name, scope_summary, engine, transport, model, config_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.scope,
    projectId,
    input.name,
    scopeSummary,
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
    scopeSummary,
    engine: input.engine,
    transport,
    model: input.model,
    config,
    createdAt: now,
    updatedAt: now,
    archivedAt: null
  }
}
