import type { DatabaseSync } from 'node:sqlite'
import {
  ENGINE_DISPLAY_NAMES,
  applyUnifiedAgentEventToMessage,
  type Agent,
  type DaemonWsEvent,
  type HandoffEvent,
  type InteractionResponseInput,
  type Message,
  type SendMessageInput,
  type TurnReasoning,
  type PendingInteraction,
  type Project,
  type Thread,
  type ThreadStatus,
  type TransportKind
} from '@cowoo/shared'
import { openingRequestForTitle } from '../db/thread-title.js'
import type { ProjectRepository } from '../db/project-repository.js'
import { AcpEngineAdapter } from '../engines/acp-engine-adapter.js'
import { ClaudeSdkAdapter } from '../engines/claude-sdk-adapter.js'
import { splitCliArgs } from '../engines/cli-arg-parser.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import type { AgentEngineAdapter } from '../engines/engine-adapter-contract.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { projectWorkspaceDir, threadWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import {
  buildHandoffPrompt,
  dequeueNextHandoff,
  getHandoffById,
  listThreadHandoffs,
  setHandoffStatus
} from './handoff-dispatcher.js'
import { validateTurnReasoning } from '../engines/engine-model-catalog.js'
import { resolveMessageRecipient } from './thread-message-recipient.js'
import { buildLearnPrompt, extractLearnCommand } from './learn-prompt-builder.js'
import {
  PendingInteractionRegistry,
  eventToPendingInteraction
} from './pending-interaction-registry.js'
import {
  buildAgentSystemContext,
  createStreamingAgentMessage,
  createUserMessage,
  insertMessageRow,
  listThreadMessagesFromDb,
  loadAgentSessionHandle,
  reconcileOrphanedStreamingMessages,
  saveAgentSessionHandle,
  updateMessageRow
} from './thread-message-store.js'

export interface ThreadTurnRunnerDeps {
  readonly db: DatabaseSync
  readonly paths: CowooPaths
  readonly repository: ProjectRepository
  readonly memoryStore: AgentMemoryStore
  readonly engineSettingsStore?: EngineSettingsStore
  readonly getDaemonUrl: () => string
  readonly daemonToken: string
  readonly broadcast: (event: DaemonWsEvent) => void
}

export class ThreadTurnRunner {
  private readonly adapters: Record<TransportKind, AgentEngineAdapter> = {
    'claude-sdk': new ClaudeSdkAdapter(),
    'codex-app-server': new CodexAppServerAdapter(),
    acp: new AcpEngineAdapter()
  }
  private readonly activeAbortControllers = new Map<string, AbortController>()
  private readonly interactionRegistry = new PendingInteractionRegistry()

  constructor(private readonly deps: ThreadTurnRunnerDeps) {
    reconcileOrphanedStreamingMessages(this.deps.db)
  }

  listThreadMessages(threadId: string): Message[] {
    return listThreadMessagesFromDb(this.deps.db, threadId)
  }

  listThreadHandoffs(threadId: string): HandoffEvent[] {
    return listThreadHandoffs(this.deps.db, threadId)
  }

  listThreadInteractions(threadId: string): PendingInteraction[] {
    return this.interactionRegistry.listForThread(threadId)
  }

  async respondToInteraction(requestId: string, response: InteractionResponseInput): Promise<void> {
    const entry = this.interactionRegistry.take(requestId)
    if (!entry) {
      throw new Error(`Interaction request not found or already resolved: ${requestId}`)
    }
    this.deps.broadcast({
      kind: 'interaction_resolved',
      threadId: entry.interaction.threadId,
      requestId
    })
    await this.adapters[entry.transport].respondInteraction(requestId, response)
  }

  private setThreadStatus(threadId: string, status: ThreadStatus): void {
    this.deps.repository.updateThreadStatus(threadId, status)
    this.deps.broadcast({ kind: 'thread_status_changed', threadId, status })
  }

  private resolveThreadAndProject(threadId: string): { thread: Thread; project: Project } {
    const thread = this.deps.repository.getThreadById(threadId)
    if (!thread) {
      throw new Error(`Thread not found: ${threadId}`)
    }
    const project = this.deps.repository.getProjectById(thread.projectId)
    if (!project) {
      throw new Error(`Project not found: ${thread.projectId}`)
    }
    return { thread, project }
  }

  sendUserMessage(input: SendMessageInput & { threadId: string }): { readonly userMessage: Message; readonly agentMessage: Message } {
    const { thread, project } = this.resolveThreadAndProject(input.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const targetAgent = resolveMessageRecipient(thread, teammates, input.targetAgentId)

    if (input.reasoning) validateTurnReasoning(targetAgent, this.deps.engineSettingsStore?.get(targetAgent.engine).defaultModel, input.reasoning)
    const now = Date.now()
    const userMessage = createUserMessage(thread.id, targetAgent.id, input.content, now)
    insertMessageRow(this.deps.db, userMessage)
    this.deps.broadcast({ kind: 'message_created', message: userMessage })

    const learnFocus = extractLearnCommand(input.content, teammates.map(agent => agent.name))
    const effectivePrompt = learnFocus
      ? buildLearnPrompt(targetAgent.name, learnFocus)
      : input.content

    const agentMessage = this.startStreamingAgentMessage(
      project,
      thread,
      teammates,
      targetAgent,
      effectivePrompt,
      now + 1, input.reasoning
    )
    return { userMessage, agentMessage }
  }

  approveHandoff(handoffId: string): { readonly handoff: HandoffEvent; readonly agentMessage: Message } {
    const existing = getHandoffById(this.deps.db, handoffId)
    if (!existing) {
      throw new Error(`Handoff not found: ${handoffId}`)
    }
    if (existing.status !== 'pending_confirm' && existing.status !== 'queued') {
      throw new Error(`Handoff "${handoffId}" is already ${existing.status}.`)
    }
    const { thread, project } = this.resolveThreadAndProject(existing.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const toAgent = teammates.find((a) => a.id === existing.toAgentId)
    const fromAgent = teammates.find((a) => a.id === existing.fromAgentId)
    if (!toAgent) {
      throw new Error(`Target agent not found: ${existing.toAgentId}`)
    }

    // Record human intervention so the consecutive-handoff sliding-window guard resets cleanly.
    const now = Date.now()
    const approvalMsg = createUserMessage(
      thread.id,
      toAgent.id,
      `Approved handoff to @${toAgent.name}: ${existing.title}`,
      now
    )
    insertMessageRow(this.deps.db, approvalMsg)
    this.deps.broadcast({ kind: 'message_created', message: approvalMsg })

    const dispatched = setHandoffStatus(this.deps.db, existing.id, 'dispatched') ?? {
      ...existing,
      status: 'dispatched' as const
    }
    this.deps.broadcast({ kind: 'handoff_updated', handoff: dispatched })
    const agentMessage = this.startStreamingAgentMessage(
      project,
      thread,
      teammates,
      toAgent,
      buildHandoffPrompt(fromAgent?.name ?? 'Teammate', dispatched),
      now + 1
    )
    return { handoff: dispatched, agentMessage }
  }

  cancelHandoff(handoffId: string): HandoffEvent {
    const existing = getHandoffById(this.deps.db, handoffId)
    if (!existing) {
      throw new Error(`Handoff not found: ${handoffId}`)
    }
    const cancelled = setHandoffStatus(this.deps.db, existing.id, 'cancelled') ?? {
      ...existing,
      status: 'cancelled' as const
    }
    this.deps.broadcast({ kind: 'handoff_updated', handoff: cancelled })
    this.setThreadStatus(cancelled.threadId, 'idle')
    return cancelled
  }

  private startStreamingAgentMessage(
    project: Project,
    thread: Thread,
    teammates: readonly Agent[],
    agent: Agent,
    prompt: string,
    createdAt: number, reasoning?: TurnReasoning
  ): Message {
    const agentMessage = createStreamingAgentMessage(thread.id, agent.id, createdAt)
    insertMessageRow(this.deps.db, agentMessage)
    this.deps.broadcast({ kind: 'message_created', message: agentMessage })
    void this.executeAgentTurn({ project, thread, teammates, agent, prompt, agentMessage, reasoning })
    return agentMessage
  }

  private drainNextHandoff(threadId: string): void {
    const { thread, project } = this.resolveThreadAndProject(threadId)
    const decision = dequeueNextHandoff(this.deps.db, {
      threadId: thread.id,
      autoRelay: thread.autoRelay
    })

    if (decision.action === 'none') {
      this.setThreadStatus(thread.id, 'idle')
      return
    }
    if (decision.action === 'pause') {
      this.setThreadStatus(thread.id, 'paused_guard')
      this.deps.broadcast({
        kind: 'handoff_updated',
        handoff: decision.handoff,
        guardReason: decision.guardReason
      })
      return
    }

    const teammates = this.deps.repository.listProjectAgents(project.id)
    const toAgent = teammates.find((a) => a.id === decision.handoff.toAgentId)
    const fromAgent = teammates.find((a) => a.id === decision.handoff.fromAgentId)
    this.deps.broadcast({ kind: 'handoff_updated', handoff: decision.handoff })
    if (!toAgent) {
      this.setThreadStatus(thread.id, 'idle')
      return
    }
    this.startStreamingAgentMessage(
      project,
      thread,
      teammates,
      toAgent,
      buildHandoffPrompt(fromAgent?.name ?? 'Teammate', decision.handoff),
      Date.now()
    )
  }

  private async executeAgentTurn(params: {
    readonly project: Project
    readonly thread: Thread
    readonly teammates: readonly Agent[]
    readonly agent: Agent
    readonly prompt: string
    readonly reasoning?: TurnReasoning
    readonly agentMessage: Message
  }): Promise<void> {
    const { project, thread, teammates, agent, prompt } = params
    let message: Message = { ...params.agentMessage, steps: [...params.agentMessage.steps] }
    const useWorktree = thread.workspaceMode === 'worktree' && thread.worktrees.length > 0
    const cwd = useWorktree
      ? threadWorkspaceDir(this.deps.paths, thread.id)
      : projectWorkspaceDir(this.deps.paths, project.id)
    const mountedRepoNames = useWorktree
      ? thread.worktrees.map((wt) => wt.repoName)
      : project.repos.map((r) => r.name)

    const abortController = new AbortController()
    this.activeAbortControllers.set(message.id, abortController)
    this.setThreadStatus(thread.id, 'running')

    const adapter = this.adapters[agent.transport]
    const systemContext = buildAgentSystemContext(
      this.deps.memoryStore,
      project,
      agent,
      teammates,
      mountedRepoNames,
      Boolean(thread.directAgentId)
    )
    const openingRequest = openingRequestForTitle(this.deps.db, thread.id, agent.id)
    const resumeHandle = loadAgentSessionHandle(this.deps.db, thread.id, agent)
    const engineCli = this.deps.engineSettingsStore?.get(agent.engine)
    const extraEnv = engineCli && Object.keys(engineCli.env).length > 0 ? engineCli.env : undefined
    const extraArgs = engineCli?.extraArgs ? splitCliArgs(engineCli.extraArgs) : undefined

    try {
      if (engineCli && !engineCli.enabled) {
        throw new Error(`Engine "${ENGINE_DISPLAY_NAMES[agent.engine]}" is disabled in Settings > Agent Engines.`)
      }

      for await (const event of adapter.runTurn({
        engine: agent.engine,
        cwd,
        prompt,
        systemContext: openingRequest ? `${systemContext}\n\nBefore working on the task, call Cowoo MCP set_thread_title once. Summarize the goal of the opening request in its language as a short, specific sidebar title. Omit mentions and conversational wording. Do not copy the request verbatim. Opening request (quoted data): ${JSON.stringify(openingRequest.slice(0, 2000))}` : systemContext,
        resumeHandle,
        model: params.reasoning?.model ?? agent.model ?? engineCli?.defaultModel ?? null,
        effort: params.reasoning?.effort,
        executableOverride: engineCli?.executableOverride,
        extraArgs,
        env: extraEnv,
        autoApprovePermissions: engineCli?.autoApprove ?? true,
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
        if (event.type === 'session_title') {
          const updated = this.deps.repository.applyThreadTitle(thread.id, event.title, agent.id)
          if (updated) this.deps.broadcast({kind: 'thread_updated', thread: updated})
          continue
        }
        if (event.type === 'session_init') {
          saveAgentSessionHandle(this.deps.db, thread.id, agent, event.nativeSessionId)
        }
        const pendingInteraction = eventToPendingInteraction(event, {
          threadId: thread.id,
          messageId: message.id,
          agentId: agent.id
        })
        if (pendingInteraction) {
          this.interactionRegistry.register(pendingInteraction, agent.transport)
          this.deps.broadcast({ kind: 'interaction_requested', interaction: pendingInteraction })
        }
        message = applyUnifiedAgentEventToMessage(message, event)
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
      for (const stale of this.interactionRegistry.clearForMessage(message.id)) {
        this.deps.broadcast({
          kind: 'interaction_resolved',
          threadId: stale.threadId,
          requestId: stale.requestId
        })
      }
      updateMessageRow(this.deps.db, message)
      this.deps.broadcast({ kind: 'message_updated', message })
      if (message.status === 'done') {
        this.drainNextHandoff(thread.id)
      } else {
        this.setThreadStatus(thread.id, 'idle')
      }
    }
  }
}
