import {
  CreateProjectAgentInputSchema,
  SetAgentArchivedInputSchema,
  type DaemonWsEvent,
  type EngineKind,
  CreateProjectInputSchema,
  UpdateAgentInputSchema
} from '@cowoo/shared'
import type { Hono } from 'hono'
import { z } from 'zod'
import { ProjectAlreadyExistsError } from '../db/project-conflict.js'
import type { ProjectRepository } from '../db/project-repository.js'
import { UnsupportedReasoningError } from '../engines/turn-reasoning.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import type { ThreadTurnRunner } from '../orchestrator/thread-turn-runner.js'
import { projectFamiliarizationPrompt } from '../prompts/project-manager.js'
import { readJsonBody } from './daemon-route-helpers.js'

const UpdateAgentMemoryBodySchema = z.object({
  scopeSummary: z.string().max(160).optional(),
  identityMd: z.string().optional(),
  memoryIndexMd: z.string().optional()
})

export function registerWorkspaceRoutes(
  app: Hono,
  deps: {
    readonly repository: ProjectRepository
    readonly memoryStore: AgentMemoryStore
    readonly turnRunner: ThreadTurnRunner
    readonly selectManagerEngine: () => Promise<EngineKind>
    readonly broadcast: (event: DaemonWsEvent) => void
  }
): void {
  const { repository, memoryStore, broadcast } = deps

  app.get('/api/projects', (c) => {
    return c.json({ projects: repository.listProjects() })
  })

  app.post('/api/projects', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = CreateProjectInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      const engine = await deps.selectManagerEngine()
      const { project, manager, thread, hasContent } = repository.createProjectWithManager(
        parsed.data,
        engine
      )
      if (hasContent) {
        deps.turnRunner.startStreamingAgentMessage({
          project,
          thread,
          agent: manager,
          teammates: [manager],
          prompt: projectFamiliarizationPrompt(parsed.data.onboarding?.language),
          createdAt: Math.max(Date.now(), thread.createdAt + 1)
        })
      }
      return c.json(
        { project, manager, thread: repository.getThreadById(thread.id) ?? thread },
        201
      )
    } catch (error) {
      if (error instanceof ProjectAlreadyExistsError) return c.json({ error: error.message }, 409)
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/projects/:projectId/agents', (c) => {
    return c.json({ agents: repository.listProjectAgents(c.req.param('projectId'), true) })
  })

  app.post('/api/projects/:projectId/agents', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = CreateProjectAgentInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      const projectId = c.req.param('projectId')
      const { welcomeMessage, ...fields } = parsed.data
      const input = { ...fields, scope: 'project' as const, projectId }
      const result = welcomeMessage
        ? repository.createAgentWithWelcome(projectId, input, welcomeMessage)
        : { agent: repository.createAgent(input) }
      return c.json(result, 201)
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/settings/archived-agents', (c) =>
    c.json({ agents: repository.listArchivedAgents() })
  )

  app.patch('/api/agents/:agentId/archive', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = SetAgentArchivedInputSchema.safeParse(body.data)
    if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400)
    const result = repository.setAgentArchived(c.req.param('agentId'), parsed.data.archived)
    if ('error' in result) {
      if (result.error === 'not_found') return c.json(result, 404)
      if (result.error === 'builtin' || result.error === 'manager') return c.json(result, 403)
      return c.json(result, 409)
    }
    broadcast({ kind: 'agent_updated', agent: result.agent })
    return c.json(result)
  })

  app.patch('/api/agents/:agentId', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpdateAgentInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      const updated = repository.updateAgentConfig(c.req.param('agentId'), parsed.data)
      if (!updated) {
        return c.json({ error: 'Agent not found' }, 404)
      }
      broadcast({ kind: 'agent_updated', agent: updated })
      return c.json({ agent: updated })
    } catch (error) {
      if (error instanceof UnsupportedReasoningError) return c.json({ error: error.message }, 400)
      throw error
    }
  })

  app.get('/api/agents/:agentId/memory', (c) => {
    const agent = repository.getAgentById(c.req.param('agentId'))
    if (!agent) {
      return c.json({ error: 'Agent not found' }, 404)
    }
    return c.json({
      agent,
      identityMd: memoryStore.readIdentity(agent),
      memoryIndexMd: memoryStore.readMemoryIndex(agent),
      topics: memoryStore.listTopics(agent)
    })
  })

  app.put('/api/agents/:agentId/memory', async (c) => {
    const agent = repository.getAgentById(c.req.param('agentId'))
    if (!agent) {
      return c.json({ error: 'Agent not found' }, 404)
    }
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpdateAgentMemoryBodySchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    if (parsed.data.identityMd !== undefined) {
      memoryStore.writeIdentity(agent, parsed.data.identityMd)
    }
    if (parsed.data.memoryIndexMd !== undefined) {
      memoryStore.writeMemoryIndex(agent, parsed.data.memoryIndexMd)
    }
    if (parsed.data.scopeSummary !== undefined) {
      repository.updateAgentScopeSummary(agent.id, parsed.data.scopeSummary)
    }
    const updated = repository.getAgentById(agent.id) ?? agent
    return c.json({
      agent: updated,
      identityMd: memoryStore.readIdentity(updated),
      memoryIndexMd: memoryStore.readMemoryIndex(updated),
      topics: memoryStore.listTopics(updated)
    })
  })

  app.post('/api/projects/:projectId/agents/:agentId/direct-thread', (c) => {
    const thread = repository.getOrCreateDirectThread(
      c.req.param('projectId'),
      c.req.param('agentId')
    )
    return thread ? c.json({ thread }) : c.json({ error: 'Agent not found in project' }, 404)
  })
}
