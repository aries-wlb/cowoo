import type { DatabaseSync } from 'node:sqlite'
import type {
  DaemonWsEvent,
  HandoffEvent,
  InteractionResponseInput,
  Message,
  PendingInteraction,
  Project,
  QueuedTurnItem,
  SendMessageInput,
  Thread,
  ThreadStatus,
  TransportKind
} from '@cowoo/shared'
import type { ProjectRepository } from '../db/project-repository.js'
import { hasUserMessagesInThread } from '../db/thread-title.js'
import { AcpEngineAdapter } from '../engines/acp-engine-adapter.js'
import { ClaudeSdkAdapter } from '../engines/claude-sdk-adapter.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import type { AgentEngineAdapter } from '../engines/engine-adapter-contract.js'
import { validateTurnReasoning } from '../engines/engine-model-catalog.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import { buildLearnPrompt, extractLearnCommand } from '../prompts/learn-prompt.js'
import type { BrowserStore } from '../settings/browser-store.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { resolveTurnImageAttachments } from '../workspace/thread-image-attachments.js'
import {
  abortActiveTurn,
  runStreamingAgentTurn,
  type ActiveTurnRecord
} from './agent-turn-executor.js'
import { listThreadHandoffs } from './handoff-dispatcher.js'
import {
  approvePendingHandoff,
  cancelPendingHandoff,
  drainNextThreadHandoff,
  type HandoffCoordinatorHost
} from './thread-handoff-coordinator.js'
import {
  PendingInteractionRegistry,
  type LocalApprovalRequest
} from './pending-interaction-registry.js'
import { resolveMessageRecipients } from './thread-message-recipient.js'
import {
  createStreamingAgentMessage,
  createUserMessage,
  insertMessageRow,
  listThreadMessagesFromDb,
  reconcileOrphanedStreamingMessages
} from './thread-message-store.js'
import { currentAgentPermission, type ThreadTurnRequest } from './thread-turn-input.js'
import { ThreadTurnQueue, type InternalQueuedTurn } from './thread-turn-queue.js'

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
  private readonly adapters: Record<TransportKind, AgentEngineAdapter>
  private readonly activeTurns = new Map<string, ActiveTurnRecord>()
  private readonly interactionRegistry = new PendingInteractionRegistry()
  private readonly turnQueue = new ThreadTurnQueue()

  constructor(private readonly deps: ThreadTurnRunnerDeps) {
    this.adapters = {
      'claude-sdk': new ClaudeSdkAdapter(),
      'codex-app-server': new CodexAppServerAdapter(),
      acp: new AcpEngineAdapter()
    }
    reconcileOrphanedStreamingMessages(deps.db)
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

  listThreadQueue(threadId: string): QueuedTurnItem[] {
    return this.turnQueue.list(threadId)
  }

  removeQueuedTurn(threadId: string, queueId: string): boolean {
    const removed = this.turnQueue.remove(threadId, queueId)
    if (!removed) return false
    this.broadcastQueue(threadId)
    return true
  }

  async steerQueuedTurn(threadId: string, queueId: string): Promise<{ steered: boolean }> {
    const item = this.turnQueue.get(threadId, queueId)
    if (!item) throw new Error(`Queued message not found: ${queueId}`)

    const active = this.findActiveAgentTurn(threadId, item.targetAgentId)
    if (!active) {
      this.removeQueuedTurn(threadId, queueId)
      this.startQueuedTurn(item)
      return { steered: true }
    }

    const adapter = this.adapters[active.transport]
    const agent = this.deps.repository.getAgentById(item.targetAgentId)
    const mode = agent && currentAgentPermission(this.deps, agent)
    if (adapter.steerTurn && mode === active.permissionMode) {
      const images = resolveTurnImageAttachments(this.deps.paths, threadId, item.attachments ?? [])
      const ok = await adapter.steerTurn(active.turnKey, item.content, active.cwd, images)
      if (ok) {
        this.removeQueuedTurn(threadId, queueId)
        if (!item.alreadyRecordedUserMessage) {
          this.recordUserMessage(threadId, item.targetAgentId, item.content, item.attachments ?? [])
        }
        return { steered: true }
      }
    }

    // Fallback for engines without native mid-turn steer: soft-interrupt and immediately resume.
    this.turnQueue.promoteToFrontForAgent(threadId, queueId)
    active.steered = true
    active.controller.abort(new Error('Steered by user'))
    return { steered: true }
  }

  abortTurn(threadId: string, messageId: string): boolean {
    return abortActiveTurn(this.activeTurns.get(messageId), threadId)
  }

  abortThread(threadId: string): boolean {
    this.turnQueue.clearThread(threadId)
    this.broadcastQueue(threadId)
    let aborted = false
    for (const messageId of this.activeTurns.keys()) {
      if (this.abortTurn(threadId, messageId)) aborted = true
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
    if (!entry) throw new Error(`Interaction request not found or already resolved: ${requestId}`)
    this.deps.broadcast({
      kind: 'interaction_resolved',
      threadId: entry.interaction.threadId,
      requestId
    })
    if (this.interactionRegistry.resolveLocal(requestId, response)) return
    await this.adapters[entry.transport].respondInteraction(requestId, response)
  }

  private broadcastQueue(threadId: string): void {
    this.deps.broadcast({
      kind: 'thread_queue_updated',
      threadId,
      queue: this.turnQueue.list(threadId)
    })
  }

  private findActiveAgentTurn(threadId: string, agentId: string): ActiveTurnRecord | null {
    for (const entry of this.activeTurns.values()) {
      if (entry.threadId === threadId && entry.agentId === agentId) return entry
    }
    return null
  }

  private hasActiveTurnsInThread(threadId: string): boolean {
    return [...this.activeTurns.values()].some((entry) => entry.threadId === threadId)
  }

  private setThreadStatus(threadId: string, status: ThreadStatus): void {
    this.deps.repository.updateThreadStatus(threadId, status)
    this.deps.broadcast({ kind: 'thread_status_changed', threadId, status })
  }

  private resolveThreadAndProject(threadId: string): { thread: Thread; project: Project } {
    const thread = this.deps.repository.getThreadById(threadId)
    if (!thread) throw new Error(`Thread not found: ${threadId}`)
    const project = this.deps.repository.getProjectById(thread.projectId)
    if (!project) throw new Error(`Project not found: ${thread.projectId}`)
    return { thread, project }
  }

  private recordUserMessage(
    threadId: string,
    targetAgentId: string,
    content: string,
    attachments: Message['attachments'] = [],
    now = Date.now()
  ): Message {
    const userMessage = createUserMessage(threadId, targetAgentId, content, now, attachments)
    insertMessageRow(this.deps.db, userMessage)
    this.deps.broadcast({ kind: 'message_created', message: userMessage })
    return userMessage
  }

  sendUserMessage(input: SendMessageInput & { threadId: string }): {
    readonly userMessage: Message | null
    readonly agentMessage: Message | null
    readonly agentMessages: Message[]
    readonly queuedItems: QueuedTurnItem[]
  } {
    const { thread, project } = this.resolveThreadAndProject(input.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const recipients = resolveMessageRecipients(
      thread,
      teammates,
      input.targetAgentId,
      input.targetAgentIds
    )

    if (input.reasoning && recipients.length === 1) {
      validateTurnReasoning(
        recipients[0]!,
        this.deps.engineSettingsStore?.get(recipients[0]!.engine).defaultModel,
        input.reasoning
      )
    }

    const attachments = input.attachments ?? []
    const idleTargets = recipients.filter((agent) => !this.findActiveAgentTurn(thread.id, agent.id))
    const busyTargets = recipients.filter((agent) =>
      Boolean(this.findActiveAgentTurn(thread.id, agent.id))
    )
    const isFirstUserMessage = !hasUserMessagesInThread(this.deps.db, thread.id)
    const now = Date.now()
    const userMessage =
      idleTargets.length > 0
        ? this.recordUserMessage(thread.id, idleTargets[0]!.id, input.content, attachments, now)
        : null

    const images = resolveTurnImageAttachments(this.deps.paths, thread.id, attachments)
    const learnFocus = extractLearnCommand(
      input.content,
      teammates.map((agent) => agent.name)
    )
    const agentMessages = idleTargets.map((agent, idx) =>
      this.startStreamingAgentMessage({
        project,
        thread,
        teammates,
        agent,
        prompt: learnFocus ? buildLearnPrompt(agent.name, learnFocus) : input.content,
        appendThreadTitlePrompt: isFirstUserMessage && idx === 0,
        otherMentionedAgents:
          recipients.length > 1
            ? recipients.filter((r) => r.id !== agent.id).map((r) => r.name)
            : undefined,
        createdAt: now + 1 + idx,
        reasoning: recipients.length === 1 ? input.reasoning : undefined,
        images
      })
    )

    const queuedItems: QueuedTurnItem[] = []
    for (const agent of busyTargets) {
      queuedItems.push(
        this.turnQueue.enqueue({
          threadId: thread.id,
          targetAgentId: agent.id,
          content: input.content,
          reasoning: recipients.length === 1 ? input.reasoning : undefined,
          attachments,
          alreadyRecordedUserMessage: Boolean(userMessage)
        })
      )
    }
    if (queuedItems.length > 0) this.broadcastQueue(thread.id)

    return { userMessage, agentMessage: agentMessages[0] ?? null, agentMessages, queuedItems }
  }

  private startQueuedTurn(item: InternalQueuedTurn): void {
    const { thread, project } = this.resolveThreadAndProject(item.threadId)
    const teammates = this.deps.repository.listProjectAgents(project.id)
    const agent = teammates.find((a) => a.id === item.targetAgentId)
    if (!agent) return
    const now = Date.now()
    if (!item.alreadyRecordedUserMessage) {
      this.recordUserMessage(thread.id, agent.id, item.content, item.attachments ?? [], now)
    }
    const images = resolveTurnImageAttachments(this.deps.paths, thread.id, item.attachments ?? [])
    const learnFocus = extractLearnCommand(
      item.content,
      teammates.map((a) => a.name)
    )
    this.startStreamingAgentMessage({
      project,
      thread,
      teammates,
      agent,
      prompt: learnFocus ? buildLearnPrompt(agent.name, learnFocus) : item.content,
      createdAt: now + 1,
      reasoning: item.reasoning,
      images
    })
  }

  private handoffHost(): HandoffCoordinatorHost {
    return {
      db: this.deps.db,
      repository: this.deps.repository,
      broadcast: this.deps.broadcast,
      resolveThreadAndProject: (threadId) => this.resolveThreadAndProject(threadId),
      hasActiveTurnsInThread: (threadId) => this.hasActiveTurnsInThread(threadId),
      setThreadStatus: (threadId, status) => this.setThreadStatus(threadId, status),
      recordUserMessage: (threadId, targetAgentId, content, attachments, now) =>
        this.recordUserMessage(threadId, targetAgentId, content, attachments, now),
      startAgentTurn: (params) => this.startStreamingAgentMessage(params)
    }
  }

  approveHandoff(handoffId: string): {
    readonly handoff: HandoffEvent
    readonly agentMessage: Message
  } {
    return approvePendingHandoff(this.handoffHost(), handoffId)
  }

  cancelHandoff(handoffId: string): HandoffEvent {
    return cancelPendingHandoff(this.handoffHost(), handoffId)
  }

  startStreamingAgentMessage(
    request: Omit<ThreadTurnRequest, 'agentMessage'> & { readonly createdAt: number }
  ): Message {
    const agentMessage = createStreamingAgentMessage(
      request.thread.id,
      request.agent.id,
      request.createdAt
    )
    insertMessageRow(this.deps.db, agentMessage)
    this.deps.broadcast({ kind: 'message_created', message: agentMessage })
    void runStreamingAgentTurn({
      deps: this.deps,
      adapters: this.adapters,
      activeTurns: this.activeTurns,
      interactionRegistry: this.interactionRegistry,
      params: { ...request, agentMessage },
      onRunning: (threadId) => this.setThreadStatus(threadId, 'running'),
      onFinished: (threadId, agentId, status, steered) =>
        this.handleTurnFinished(threadId, agentId, status, steered)
    })
    return agentMessage
  }

  private handleTurnFinished(
    threadId: string,
    agentId: string,
    status: Message['status'],
    steered: boolean
  ): void {
    if (status === 'done' || steered) {
      const nextQueued = this.turnQueue.takeNextForAgent(threadId, agentId)
      if (nextQueued) {
        this.broadcastQueue(threadId)
        this.startQueuedTurn(nextQueued)
        return
      }
    }
    if (status === 'done') {
      drainNextThreadHandoff(this.handoffHost(), threadId)
    } else if (!this.hasActiveTurnsInThread(threadId)) {
      this.setThreadStatus(threadId, 'idle')
    }
  }
}
