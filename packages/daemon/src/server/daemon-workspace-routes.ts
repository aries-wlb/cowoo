import {
  CreateAgentInputSchema,
  CreateProjectInputSchema,
  CreateThreadInputSchema,
  InteractionResponseInputSchema,
  SendMessageInputSchema,
  SetupThreadWorktreeInputSchema,
  UpdateAgentInputSchema,
  UpdateThreadInputSchema,
  type DaemonWsEvent
} from '@cowoo/shared'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { ProjectRepository } from '../db/project-repository.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import type { ThreadTurnRunner } from '../orchestrator/thread-turn-runner.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import { collectThreadGitDiff } from '../workspace/thread-git-diff.js'
import {
  provisionThreadWorktrees,
  removeThreadWorktrees
} from '../workspace/thread-worktree-manager.js'
import { readJsonBody } from './daemon-route-helpers.js'

const UpdateAgentMemoryBodySchema = z.object({
  scopeSummary: z.string().max(160).optional(),
  identityMd: z.string().optional(),
  memoryIndexMd: z.string().optional()
})

export function registerWorkspaceRoutes(
  app: Hono,
  deps: {
    readonly paths: CowooPaths
    readonly repository: ProjectRepository
    readonly memoryStore: AgentMemoryStore
    readonly turnRunner: ThreadTurnRunner
    readonly broadcast: (event: DaemonWsEvent) => void
  }
): void {
  const { paths, repository, memoryStore, turnRunner, broadcast } = deps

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
      const project = repository.createProject(parsed.data)
      return c.json({ project }, 201)
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/projects/:projectId/agents', (c) => {
    return c.json({ agents: repository.listProjectAgents(c.req.param('projectId')) })
  })

  app.post('/api/projects/:projectId/agents', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = CreateAgentInputSchema.safeParse({
      ...body.data,
      scope: 'project',
      projectId: c.req.param('projectId')
    })
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const agent = repository.createAgent(parsed.data)
    return c.json({ agent }, 201)
  })

  app.patch('/api/agents/:agentId', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpdateAgentInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const updated = repository.updateAgentConfig(c.req.param('agentId'), parsed.data)
    if (!updated) {
      return c.json({ error: 'Agent not found' }, 404)
    }
    return c.json({ agent: updated })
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
    const thread = repository.getOrCreateDirectThread(c.req.param('projectId'), c.req.param('agentId'))
    return thread ? c.json({ thread }) : c.json({ error: 'Agent not found in project' }, 404)
  })

  app.get('/api/projects/:projectId/threads', (c) => {
    return c.json({ threads: repository.listProjectThreads(c.req.param('projectId')) })
  })

  app.post('/api/projects/:projectId/threads', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = CreateThreadInputSchema.safeParse({
      ...body.data,
      projectId: c.req.param('projectId')
    })
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const thread = repository.createThread(parsed.data)
    return c.json({ thread }, 201)
  })

  app.patch('/api/threads/:threadId', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = UpdateThreadInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const updated = repository.updateThread(c.req.param('threadId'), parsed.data)
    if (!updated) {
      return c.json({ error: 'Thread not found' }, 404)
    }
    broadcast({ kind: 'thread_updated', thread: updated })
    return c.json({ thread: updated })
  })

  app.post('/api/threads/:threadId/worktrees', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = SetupThreadWorktreeInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const thread = repository.getThreadById(c.req.param('threadId'))
    if (!thread) {
      return c.json({ error: 'Thread not found' }, 404)
    }
    const project = repository.getProjectById(thread.projectId)
    if (!project) {
      return c.json({ error: 'Project not found' }, 404)
    }
    try {
      const worktrees = provisionThreadWorktrees(paths, project, thread, parsed.data)
      const updated = repository.updateThreadWorktrees(thread.id, 'worktree', worktrees)
      if (!updated) {
        return c.json({ error: 'Thread not found' }, 404)
      }
      broadcast({ kind: 'thread_updated', thread: updated })
      return c.json({ thread: updated })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.delete('/api/threads/:threadId/worktrees', (c) => {
    const thread = repository.getThreadById(c.req.param('threadId'))
    if (!thread) {
      return c.json({ error: 'Thread not found' }, 404)
    }
    const project = repository.getProjectById(thread.projectId)
    if (!project) {
      return c.json({ error: 'Project not found' }, 404)
    }
    try {
      removeThreadWorktrees(paths, project, thread)
      const updated = repository.updateThreadWorktrees(thread.id, 'local', [])
      if (!updated) {
        return c.json({ error: 'Thread not found' }, 404)
      }
      broadcast({ kind: 'thread_updated', thread: updated })
      return c.json({ thread: updated })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/threads/:threadId/diff', (c) => {
    const thread = repository.getThreadById(c.req.param('threadId'))
    if (!thread) {
      return c.json({ error: 'Thread not found' }, 404)
    }
    const project = repository.getProjectById(thread.projectId)
    if (!project) {
      return c.json({ error: 'Project not found' }, 404)
    }
    return c.json(collectThreadGitDiff(project, thread))
  })

  app.get('/api/threads/:threadId/interactions', (c) => {
    return c.json({ interactions: turnRunner.listThreadInteractions(c.req.param('threadId')) })
  })

  app.post('/api/interactions/:requestId/respond', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = InteractionResponseInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      await turnRunner.respondToInteraction(c.req.param('requestId'), parsed.data)
      return c.json({ ok: true })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 404)
    }
  })

  app.get('/api/threads/:threadId/handoffs', (c) => {
    return c.json({ handoffs: turnRunner.listThreadHandoffs(c.req.param('threadId')) })
  })

  app.post('/api/handoffs/:handoffId/approve', (c) => {
    try {
      const result = turnRunner.approveHandoff(c.req.param('handoffId'))
      return c.json(result)
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.post('/api/handoffs/:handoffId/cancel', (c) => {
    try {
      const handoff = turnRunner.cancelHandoff(c.req.param('handoffId'))
      return c.json({ handoff })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/threads/:threadId/messages', (c) => {
    return c.json({ messages: turnRunner.listThreadMessages(c.req.param('threadId')) })
  })

  app.post('/api/threads/:threadId/messages', async (c) => {
    const body = await readJsonBody(c)
    if (!body.ok) return body.response
    const parsed = SendMessageInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      const result = turnRunner.sendUserMessage({
        threadId: c.req.param('threadId'),
        targetAgentId: parsed.data.targetAgentId,
        content: parsed.data.content
      })
      return c.json(result, 201)
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })
}
