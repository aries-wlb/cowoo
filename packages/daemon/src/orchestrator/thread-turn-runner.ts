import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type {
  Agent,
  DaemonWsEvent,
  Message,
  MessageStep,
  Project,
  Thread,
  TokenUsage,
  TransportKind
} from '@cowoo/shared'
import type { ProjectRepository } from '../db/project-repository.js'
import { AcpEngineAdapter } from '../engines/acp-engine-adapter.js'
import { ClaudeSdkAdapter } from '../engines/claude-sdk-adapter.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import type { AgentEngineAdapter, SessionHandle } from '../engines/engine-adapter-contract.js'
import { formatProjectRoster, type AgentMemoryStore } from '../memory/agent-memory-store.js'
import { projectWorkspaceDir, threadWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'
import { buildLearnPrompt, extractLearnCommand } from './learn-prompt-builder.js'

export interface ThreadTurnRunnerDeps {
  readonly db: DatabaseSync
  readonly paths: CowooPaths
  readonly repository: ProjectRepository
  readonly memoryStore: AgentMemoryStore
  readonly getDaemonUrl: () => string
  readonly daemonToken: string
  readonly broadcast: (event: DaemonWsEvent) => void
}

interface MessageRow {
  id: string
  thread_id: string
  sender_type: Message['senderType']
  sender_agent_id: string | null
  target_agent_id: string | null
  content: string
  steps_json: string
  status: Message['status']
  usage_json: string | null
  created_at: number
  completed_at: number | null
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    threadId: row.thread_id,
    senderType: row.sender_type,
    senderAgentId: row.sender_agent_id,
    targetAgentId: row.target_agent_id,
    content: row.content,
    steps: JSON.parse(row.steps_json) as MessageStep[],
    status: row.status,
    usage: row.usage_json ? (JSON.parse(row.usage_json) as TokenUsage) : null,
    createdAt: row.created_at,
    completedAt: row.completed_at
  }
}

export class ThreadTurnRunner {
  private readonly adapters: Record<TransportKind, AgentEngineAdapter> = {
    'claude-sdk': new ClaudeSdkAdapter(),
    'codex-app-server': new CodexAppServerAdapter(),
    acp: new AcpEngineAdapter()
  }
  private readonly activeAbortControllers = new Map<string, AbortController>()

  constructor(private readonly deps: ThreadTurnRunnerDeps) {
    // Reconcile orphaned streaming rows left behind if a previous daemon exited mid-turn.
    this.deps.db
      .prepare(
        `UPDATE messages
         SET status = 'aborted', completed_at = COALESCE(completed_at, ?)
         WHERE status = 'streaming'`
      )
      .run(Date.now())
  }

  listThreadMessages(threadId: string): Message[] {
    const rows = this.deps.db
      .prepare('SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at ASC')
      .all(threadId) as unknown as MessageRow[]
    return rows.map(rowToMessage)
  }

  private resolveThreadAndProject(threadId: string): { thread: Thread; project: Project } {
    const row = this.deps.db.prepare('SELECT project_id FROM threads WHERE id = ?').get(threadId) as
      | { project_id: string }
      | undefined
    if (!row) {
      throw new Error(`Thread not found: ${threadId}`)
    }
    const project = this.deps.repository.listProjects().find((p) => p.id === row.project_id)
    if (!project) {
      throw new Error(`Project not found: ${row.project_id}`)
    }
    const thread = this.deps.repository
      .listProjectThreads(project.id)
      .find((t) => t.id === threadId)
    if (!thread) {
      throw new Error(`Thread not found: ${threadId}`)
    }
    return { thread, project }
  }

  private buildSystemContext(project: Project, agent: Agent, teammates: readonly Agent[]): string {
    const identity = this.deps.memoryStore.readIdentity(agent).trim()
    const memoryIndex = this.deps.memoryStore.readMemoryIndex(agent).trim()
    const repoList = project.repos.map((r) => `- ./${r.name}`).join('\n')
    const roster = formatProjectRoster(teammates)

    const sections = [
      `You are @${agent.name} collaborating in Cowoo project "${project.name}".`,
      `Workspace top-level directories (search inside these explicitly):\n${repoList}`,
      `Project Roster (use Cowoo MCP handoff_to_agent to hand off work asynchronously):\n${roster}`
    ]
    if (identity) {
      sections.push(`Role Identity:\n${identity}`)
    }
    if (memoryIndex) {
      sections.push(`Memory Index (MEMORY.md):\n${memoryIndex}`)
    }
    return sections.join('\n\n')
  }

  private loadSessionHandle(threadId: string, agent: Agent): SessionHandle | undefined {
    const row = this.deps.db
      .prepare(
        `SELECT transport, engine, native_session_id
         FROM thread_agent_sessions
         WHERE thread_id = ? AND agent_id = ?`
      )
      .get(threadId, agent.id) as
      | { transport: TransportKind; engine: Agent['engine']; native_session_id: string }
      | undefined
    if (!row || row.transport !== agent.transport || row.engine !== agent.engine) {
      return undefined
    }
    return {
      transport: row.transport,
      engine: row.engine,
      nativeSessionId: row.native_session_id
    }
  }

  private saveSessionHandle(threadId: string, agent: Agent, nativeSessionId: string): void {
    this.deps.db
      .prepare(
        `INSERT INTO thread_agent_sessions (thread_id, agent_id, transport, engine, native_session_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(thread_id, agent_id) DO UPDATE SET
           transport = excluded.transport,
           engine = excluded.engine,
           native_session_id = excluded.native_session_id,
           updated_at = excluded.updated_at`
      )
      .run(threadId, agent.id, agent.transport, agent.engine, nativeSessionId, Date.now())
  }

  private persistMessage(message: Message): void {
    this.deps.db
      .prepare(
        `INSERT INTO messages
          (id, thread_id, sender_type, sender_agent_id, target_agent_id, content, steps_json, status, usage_json, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        message.id,
        message.threadId,
        message.senderType,
        message.senderAgentId,
        message.targetAgentId,
        message.content,
        JSON.stringify(message.steps),
        message.status,
        message.usage ? JSON.stringify(message.usage) : null,
        message.createdAt,
        message.completedAt
      )
  }

  private updateMessage(message: Message): void {
    this.deps.db
      .prepare(
        `UPDATE messages
         SET content = ?, steps_json = ?, status = ?, usage_json = ?, completed_at = ?
         WHERE id = ?`
      )
      .run(
        message.content,
        JSON.stringify(message.steps),
        message.status,
        message.usage ? JSON.stringify(message.usage) : null,
        message.completedAt,
        message.id
      )
  }

  sendUserMessage(input: {
    readonly threadId: string
    readonly targetAgentId: string
    readonly content: string
  }): { readonly userMessage: Message; readonly agentMessage: Message } {
    const { thread, project } = this.resolveThreadAndProject(input.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const targetAgent = teammates.find((agent) => agent.id === input.targetAgentId)
    if (!targetAgent) {
      throw new Error(`Target agent not found in project: ${input.targetAgentId}`)
    }

    const now = Date.now()
    const userMessage: Message = {
      id: randomUUID(),
      threadId: thread.id,
      senderType: 'user',
      senderAgentId: null,
      targetAgentId: targetAgent.id,
      content: input.content,
      steps: [],
      status: 'done',
      usage: null,
      createdAt: now,
      completedAt: now
    }
    this.persistMessage(userMessage)
    this.deps.broadcast({ kind: 'message_created', message: userMessage })

    const agentMessage: Message = {
      id: randomUUID(),
      threadId: thread.id,
      senderType: 'agent',
      senderAgentId: targetAgent.id,
      targetAgentId: null,
      content: '',
      steps: [],
      status: 'streaming',
      usage: null,
      createdAt: now + 1,
      completedAt: null
    }
    this.persistMessage(agentMessage)
    this.deps.broadcast({ kind: 'message_created', message: agentMessage })

    const learnFocus = extractLearnCommand(input.content)
    const effectivePrompt = learnFocus
      ? buildLearnPrompt(targetAgent.name, learnFocus)
      : input.content

    void this.executeAgentTurn({
      project,
      thread,
      teammates,
      agent: targetAgent,
      prompt: effectivePrompt,
      agentMessage
    })

    return { userMessage, agentMessage }
  }

  private async executeAgentTurn(params: {
    readonly project: Project
    readonly thread: Thread
    readonly teammates: readonly Agent[]
    readonly agent: Agent
    readonly prompt: string
    readonly agentMessage: Message
  }): Promise<void> {
    const { project, thread, teammates, agent, prompt } = params
    const message: Message = { ...params.agentMessage, steps: [...params.agentMessage.steps] }
    const cwd =
      thread.workspaceMode === 'worktree'
        ? threadWorkspaceDir(this.deps.paths, thread.id)
        : projectWorkspaceDir(this.deps.paths, project.id)

    const abortController = new AbortController()
    this.activeAbortControllers.set(message.id, abortController)

    const adapter = this.adapters[agent.transport]
    const systemContext = this.buildSystemContext(project, agent, teammates)
    const resumeHandle = this.loadSessionHandle(thread.id, agent)

    try {
      for await (const event of adapter.runTurn({
        cwd,
        prompt,
        systemContext,
        resumeHandle,
        model: agent.model,
        // Auto-approve workspace tool calls until Stage C interactive permission cards land.
        autoApprovePermissions: true,
        mcpServer: {
          url: this.deps.getDaemonUrl(),
          bearerToken: this.deps.daemonToken,
          projectId: project.id,
          threadId: thread.id,
          agentId: agent.id,
          sourceMessageId: message.id
        },
        signal: abortController.signal
      })) {
        this.deps.broadcast({
          kind: 'agent_event',
          threadId: thread.id,
          messageId: message.id,
          agentId: agent.id,
          event
        })

        switch (event.type) {
          case 'session_init':
            this.saveSessionHandle(thread.id, agent, event.nativeSessionId)
            break
          case 'thinking_delta':
            message.steps.push({ kind: 'thinking', text: event.text, timestamp: Date.now() })
            break
          case 'message_delta':
            message.content += event.text
            break
          case 'tool_start':
            message.steps.push({
              kind: 'tool',
              toolCallId: event.toolCallId,
              name: event.name,
              input: event.input,
              status: 'running',
              startedAt: Date.now()
            })
            break
          case 'tool_end': {
            const existing = message.steps.find(
              (s) => s.kind === 'tool' && s.toolCallId === event.toolCallId
            )
            if (existing && existing.kind === 'tool') {
              existing.status = event.status
              existing.output = event.output
              existing.finishedAt = Date.now()
            }
            break
          }
          case 'turn_complete':
            message.status = 'done'
            message.usage = event.usage ?? null
            message.completedAt = Date.now()
            break
          case 'error':
            if (!event.recoverable) {
              message.status = 'error'
              message.content = message.content || event.message
              message.completedAt = Date.now()
            }
            break
          case 'permission_request':
            break
        }
      }

      if (message.status === 'streaming') {
        message.status = abortController.signal.aborted ? 'aborted' : 'done'
        message.completedAt = Date.now()
      }
    } catch (error) {
      message.status = 'error'
      message.content = error instanceof Error ? error.message : String(error)
      message.completedAt = Date.now()
    } finally {
      this.activeAbortControllers.delete(message.id)
      this.updateMessage(message)
      this.deps.broadcast({ kind: 'message_updated', message })
    }
  }
}
