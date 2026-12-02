import { buildThreadTurnInput, type ThreadTurnRequest } from './thread-turn-input.js'
import type { DatabaseSync } from 'node:sqlite'
import {
  applyUnifiedAgentEventToMessage,
  type DaemonWsEvent,
  type HandoffEvent,
  type InteractionResponseInput,
  type Message,
  type SendMessageInput,
  type PendingInteraction,
  type Project,
  type Thread,
  type ThreadStatus,
  type TransportKind
} from '@cowoo/shared'
import type { ProjectRepository } from '../db/project-repository.js'
import { AcpEngineAdapter } from '../engines/acp-engine-adapter.js'
import { ClaudeSdkAdapter } from '../engines/claude-sdk-adapter.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import type { AgentEngineAdapter } from '../engines/engine-adapter-contract.js'
import { resolveTurnImageAttachments } from '../workspace/thread-image-attachments.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import type { BrowserStore } from '../settings/browser-store.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { buildHandoffPrompt } from '../prompts/handoff-prompt.js'
import {
  dequeueNextHandoff,
  getHandoffById,
  listThreadHandoffs,
  setHandoffStatus
} from './handoff-dispatcher.js'
import { validateTurnReasoning } from '../engines/engine-model-catalog.js'
import { resolveMessageRecipient } from './thread-message-recipient.js'
import { buildLearnPrompt, extractLearnCommand } from '../prompts/learn-prompt.js'
import {
  PendingInteractionRegistry,
  eventToPendingInteraction,
  type LocalApprovalRequest
} from './pending-interaction-registry.js'
import {
  createStreamingAgentMessage,
  createUserMessage,
  insertMessageRow,
  listThreadMessagesFromDb,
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
  readonly browserStore?: BrowserStore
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
  private readonly activeAbortControllers = new Map<
    string,
    { readonly threadId: string; readonly controller: AbortController }
  >()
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

  abortThread(threadId: string): boolean {
    let aborted = false
    for (const entry of this.activeAbortControllers.values()) {
      if (entry.threadId === threadId && !entry.controller.signal.aborted) {
        entry.controller.abort(new Error('Aborted by user'))
        aborted = true
      }
    }
    return aborted
  }

  requestLocalApproval(params: LocalApprovalRequest) {
    return this.interactionRegistry.requestLocalApproval(params, (interaction) =>
      this.deps.broadcast({ kind: 'interaction_requested', interaction })
    )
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
    if (this.interactionRegistry.resolveLocal(requestId, response)) return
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

  sendUserMessage(input: SendMessageInput & { threadId: string }): {
    readonly userMessage: Message
    readonly agentMessage: Message
  } {
    const { thread, project } = this.resolveThreadAndProject(input.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const targetAgent = resolveMessageRecipient(thread, teammates, input.targetAgentId)

    if (input.reasoning)
      validateTurnReasoning(
        targetAgent,
        this.deps.engineSettingsStore?.get(targetAgent.engine).defaultModel,
        input.reasoning
      )
    const now = Date.now()
    const attachments = input.attachments ?? []
    const images = resolveTurnImageAttachments(this.deps.paths, thread.id, attachments)
    const userMessage = createUserMessage(
      thread.id,
      targetAgent.id,
      input.content,
      now,
      attachments
    )
    insertMessageRow(this.deps.db, userMessage)
    this.deps.broadcast({ kind: 'message_created', message: userMessage })

    const learnFocus = extractLearnCommand(
      input.content,
      teammates.map((agent) => agent.name)
    )
    const effectivePrompt = learnFocus
      ? buildLearnPrompt(targetAgent.name, learnFocus)
      : input.content
    const agentMessage = this.startStreamingAgentMessage({
      project,
      thread,
      teammates,
      agent: targetAgent,
      prompt: effectivePrompt,
      createdAt: now + 1,
      reasoning: input.reasoning,
      images
    })
    return { userMessage, agentMessage }
  }

  private requirePendingHandoff(handoffId: string): HandoffEvent {
    const existing = getHandoffById(this.deps.db, handoffId)
    if (!existing) throw new Error(`Handoff not found: ${handoffId}`)
    if (existing.status !== 'pending_confirm') {
      throw new Error(`Handoff "${handoffId}" is already ${existing.status}.`)
    }
    return existing
  }

  approveHandoff(handoffId: string): {
    readonly handoff: HandoffEvent
    readonly agentMessage: Message
  } {
    const existing = this.requirePendingHandoff(handoffId)
    const { thread, project } = this.resolveThreadAndProject(existing.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const toAgent = teammates.find((a) => a.id === existing.toAgentId)
    const fromAgent = teammates.find((a) => a.id === existing.fromAgentId)
    if (!toAgent) throw new Error(`Target agent not found: ${existing.toAgentId}`)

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
    const agentMessage = this.startStreamingAgentMessage({
      project,
      thread,
      teammates,
      agent: toAgent,
      prompt: buildHandoffPrompt(fromAgent?.name ?? 'Teammate', dispatched),
      createdAt: now + 1
    })
    return { handoff: dispatched, agentMessage }
  }

  cancelHandoff(handoffId: string): HandoffEvent {
    const existing = this.requirePendingHandoff(handoffId)
    const cancelled = setHandoffStatus(this.deps.db, existing.id, 'cancelled') ?? {
      ...existing,
      status: 'cancelled' as const
    }
    this.deps.broadcast({ kind: 'handoff_updated', handoff: cancelled })
    this.setThreadStatus(cancelled.threadId, 'idle')
    return cancelled
  }

  private startStreamingAgentMessage(
    request: Omit<ThreadTurnRequest, 'agentMessage'> & { readonly createdAt: number }
  ): Message {
    const agentMessage = createStreamingAgentMessage(
      request.thread.id,
      request.agent.id,
      request.createdAt
    )
    insertMessageRow(this.deps.db, agentMessage)
    this.deps.broadcast({ kind: 'message_created', message: agentMessage })
    void this.executeAgentTurn({ ...request, agentMessage })
    return agentMessage
  }

  private drainNextHandoff(threadId: string): void {
    const { thread, project } = this.resolveThreadAndProject(threadId)
    if (thread.directAgentId) {
      this.setThreadStatus(thread.id, 'idle')
      return
    }
    const decision = dequeueNextHandoff(this.deps.db, { threadId: thread.id })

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
    this.startStreamingAgentMessage({
      project,
      thread,
      teammates,
      agent: toAgent,
      prompt: buildHandoffPrompt(fromAgent?.name ?? 'Teammate', decision.handoff),
      createdAt: Date.now()
    })
  }

  private async executeAgentTurn(params: ThreadTurnRequest): Promise<void> {
    const { thread, agent } = params
    let message: Message = { ...params.agentMessage, steps: [...params.agentMessage.steps] }
    const abortController = new AbortController()
    this.activeAbortControllers.set(message.id, {
      threadId: thread.id,
      controller: abortController
    })
    this.setThreadStatus(thread.id, 'running')

    const adapter = this.adapters[agent.transport]
    try {
      for await (const event of adapter.runTurn(
        buildThreadTurnInput(this.deps, params, abortController.signal)
      )) {
        if (abortController.signal.aborted && event.type === 'error') {
          break
        }
        this.deps.broadcast({
          kind: 'agent_event',
          threadId: thread.id,
          messageId: message.id,
          agentId: agent.id,
          event
        })
        if (event.type === 'session_title') {
          const updated = this.deps.repository.applyThreadTitle(thread.id, event.title, agent.id)
          if (updated) this.deps.broadcast({ kind: 'thread_updated', thread: updated })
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

      if (abortController.signal.aborted) {
        message.status = 'aborted'
        message.completedAt = Date.now()
      } else if (message.status === 'streaming') {
        message.status = 'done'
        message.completedAt = Date.now()
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        message.status = 'aborted'
        message.completedAt = Date.now()
      } else {
        message.status = 'error'
        message.content = error instanceof Error ? error.message : String(error)
        message.completedAt = Date.now()
      }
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
