import { timingSafeEqual } from 'node:crypto'
import { serve } from '@hono/node-server'
import {
  CreateAgentInputSchema,
  CreateProjectInputSchema,
  CreateThreadInputSchema,
  SendMessageInputSchema,
  UpdateAgentInputSchema,
  type DaemonWsEvent
} from '@cowoo/shared'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { AddressInfo } from 'node:net'
import { WebSocketServer, type WebSocket } from 'ws'
import { CowooDatabase } from '../db/cowoo-database.js'
import { ProjectRepository } from '../db/project-repository.js'
import { probeInstalledEngines } from '../engines/engine-cli-probe.js'
import { loadAllEngineModelCatalogs } from '../engines/engine-model-catalog.js'
import {
  executeCowooMcpTool,
  listCowooMcpToolsForCaller,
  type CowooMcpCallerContext
} from '../mcp/cowoo-mcp-tool-executor.js'
import { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { ThreadTurnRunner } from '../orchestrator/thread-turn-runner.js'
import { resolveCowooPaths, type CowooPaths } from '../paths/cowoo-paths.js'
import { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { z } from 'zod'
import {
  generateDaemonToken,
  removeDaemonRuntimeFileIfOwned,
  writeDaemonRuntimeFile
} from './daemon-runtime-file.js'
import { registerProjectAndSettingsRoutes } from './daemon-settings-routes.js'

export interface DaemonServerOptions {
  readonly cowooHome?: string
  readonly port?: number
  readonly token?: string
}

export interface RunningDaemon {
  readonly host: string
  readonly port: number
  readonly token: string
  readonly paths: CowooPaths
  broadcast(event: DaemonWsEvent): void
  close(): Promise<void>
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

const McpCallerSchema = z.object({
  projectId: z.string().min(1),
  threadId: z.string().min(1),
  agentId: z.string().min(1),
  sourceMessageId: z.string().min(1)
})

const McpCallBodySchema = z.object({
  caller: McpCallerSchema,
  name: z.string().min(1),
  arguments: z.unknown().optional()
})

const UpdateAgentMemoryBodySchema = z.object({
  scopeSummary: z.string().max(160).optional(),
  identityMd: z.string().optional(),
  memoryIndexMd: z.string().optional()
})

export async function startDaemonServer(options: DaemonServerOptions = {}): Promise<RunningDaemon> {
  const host = '127.0.0.1'
  const token = options.token ?? generateDaemonToken()
  const paths = resolveCowooPaths(options.cowooHome)
  const database = new CowooDatabase(paths.dbFile)
  const repository = new ProjectRepository(database.db, paths)
  const memoryStore = new AgentMemoryStore(paths)
  const engineSettingsStore = new EngineSettingsStore(paths)
  const clients = new Set<WebSocket>()
  let boundPort = options.port ?? 0

  const broadcast = (event: DaemonWsEvent): void => {
    const payload = JSON.stringify(event)
    for (const client of clients) {
      if (client.readyState === client.OPEN) {
        client.send(payload)
      }
    }
  }

  const turnRunner = new ThreadTurnRunner({
    db: database.db,
    paths,
    repository,
    memoryStore,
    engineSettingsStore,
    getDaemonUrl: () => `http://${host}:${boundPort}`,
    daemonToken: token,
    broadcast
  })

  const app = new Hono()

  // Allow local Electron renderer (file:// -> "null" origin) and Vite dev server on loopback only.
  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (
          origin === 'null' ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return origin
        }
        return ''
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type']
    })
  )

  app.use('*', async (c, next) => {
    if (c.req.method === 'OPTIONS') {
      return c.body(null, 204)
    }
    const authHeader = c.req.header('authorization')
    const provided = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!provided || !tokensEqual(provided, token)) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    await next()
  })

  app.get('/health', (c) => {
    return c.json({ status: 'ok', version: '0.0.1', pid: process.pid })
  })

  app.get('/api/engines', async (c) => {
    const engines = await probeInstalledEngines(engineSettingsStore.getAll())
    return c.json({ engines })
  })

  registerProjectAndSettingsRoutes(app, repository, engineSettingsStore)

  app.get('/api/models', async (c) => {
    const catalogs = await loadAllEngineModelCatalogs()
    return c.json({ catalogs })
  })

  app.get('/api/projects', (c) => {
    return c.json({ projects: repository.listProjects() })
  })

  app.post('/api/projects', async (c) => {
    const parsed = CreateProjectInputSchema.safeParse(await c.req.json())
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
    const body = (await c.req.json()) as Record<string, unknown>
    const parsed = CreateAgentInputSchema.safeParse({
      ...body,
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
    const parsed = UpdateAgentInputSchema.safeParse(await c.req.json())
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
    const parsed = UpdateAgentMemoryBodySchema.safeParse(await c.req.json())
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

  app.get('/api/projects/:projectId/threads', (c) => {
    return c.json({ threads: repository.listProjectThreads(c.req.param('projectId')) })
  })

  app.post('/api/projects/:projectId/threads', async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>
    const parsed = CreateThreadInputSchema.safeParse({
      ...body,
      projectId: c.req.param('projectId')
    })
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const thread = repository.createThread(parsed.data)
    return c.json({ thread }, 201)
  })

  app.get('/api/threads/:threadId/messages', (c) => {
    return c.json({ messages: turnRunner.listThreadMessages(c.req.param('threadId')) })
  })

  app.post('/api/threads/:threadId/messages', async (c) => {
    const parsed = SendMessageInputSchema.safeParse(await c.req.json())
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

  app.post('/api/mcp/tools', async (c) => {
    const body = (await c.req.json()) as { caller?: unknown }
    const parsed = McpCallerSchema.safeParse(body.caller)
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const tools = listCowooMcpToolsForCaller(database.db, parsed.data as CowooMcpCallerContext)
    return c.json({ tools })
  })

  app.post('/api/mcp/call', async (c) => {
    const parsed = McpCallBodySchema.safeParse(await c.req.json())
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    const result = executeCowooMcpTool(
      {
        db: database.db,
        memoryStore,
        onHandoffQueued: (handoff) => {
          broadcast({ kind: 'handoff_updated', handoff })
        }
      },
      parsed.data.caller,
      parsed.data.name,
      parsed.data.arguments ?? {}
    )
    return c.json(result)
  })

  const wss = new WebSocketServer({ noServer: true })

  const server = serve({
    fetch: app.fetch,
    hostname: host,
    port: options.port ?? 0
  })

  await new Promise<void>((resolveReady, rejectReady) => {
    server.once('listening', () => resolveReady())
    server.once('error', (error) => rejectReady(error))
  })

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', `http://${host}`)
    const queryToken = url.searchParams.get('token') ?? ''
    if (url.pathname !== '/ws' || !tokensEqual(queryToken, token)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      clients.add(ws)
      ws.on('close', () => clients.delete(ws))
      const ready: DaemonWsEvent = { kind: 'daemon_ready', version: '0.0.1' }
      ws.send(JSON.stringify(ready))
    })
  })

  const address = server.address() as AddressInfo
  boundPort = address.port
  const runtimeInfo = {
    pid: process.pid,
    host,
    port: address.port,
    token,
    startedAt: Date.now()
  }
  writeDaemonRuntimeFile(paths.daemonRuntimeFile, runtimeInfo)

  return {
    host,
    port: address.port,
    token,
    paths,
    broadcast,
    async close(): Promise<void> {
      for (const client of clients) {
        client.close()
      }
      await new Promise<void>((resolveClose) => {
        server.close(() => resolveClose())
      })
      database.close()
      removeDaemonRuntimeFileIfOwned(paths.daemonRuntimeFile, process.pid)
    }
  }
}
