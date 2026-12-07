import {
  applyUnifiedAgentEventToMessage,
  BuiltinEngineKindSchema,
  usageDuration,
  type Message,
  type TransportKind,
  type UsageEvent
} from '@cowoo/shared'
import type { AgentEngineAdapter } from '../engines/engine-adapter-contract.js'
import {
  captureWorkspaceGitSnapshot,
  recordAgentTurnAttribution,
  type WorkspaceGitSnapshot
} from '../workspace/git-change-attribution-tracker.js'
import {
  eventToPendingInteraction,
  type PendingInteractionRegistry
} from './pending-interaction-registry.js'
import { saveAgentSessionHandle, updateMessageRow } from './thread-message-store.js'
import {
  buildThreadTurnInput,
  enrichTurnInputWithSessionContext,
  type ThreadTurnRequest
} from './thread-turn-input.js'
import type { ThreadTurnRunnerDeps } from './thread-turn-runner.js'

export interface ActiveTurnRecord {
  readonly threadId: string
  readonly agentId: string
  readonly controller: AbortController
  steered: boolean
}

export function abortActiveTurn(entry: ActiveTurnRecord | undefined, threadId: string): boolean {
  if (!entry || entry.threadId !== threadId || entry.controller.signal.aborted) return false
  entry.steered = false
  entry.controller.abort(new Error('Aborted by user'))
  return true
}

export async function runStreamingAgentTurn(context: {
  readonly deps: ThreadTurnRunnerDeps
  readonly adapters: Record<TransportKind, AgentEngineAdapter>
  readonly activeTurns: Map<string, ActiveTurnRecord>
  readonly interactionRegistry: PendingInteractionRegistry
  readonly params: ThreadTurnRequest
  readonly onRunning: (threadId: string) => void
  readonly onFinished: (
    threadId: string,
    agentId: string,
    status: Message['status'],
    steered: boolean
  ) => void
}): Promise<void> {
  const { deps, adapters, activeTurns, interactionRegistry, params, onRunning, onFinished } =
    context
  const { thread, agent } = params
  let message: Message = { ...params.agentMessage, steps: [...params.agentMessage.steps] }
  const abortController = new AbortController()
  let record: ActiveTurnRecord | undefined
  let workspaceSnapshot: WorkspaceGitSnapshot | null = null
  const startedAt = performance.now()
  const turnKey = `${thread.id}:${agent.id}:${message.id}`
  let firstReplyTime: ReturnType<typeof usageDuration> | undefined
  let failureKind: Extract<UsageEvent, { name: 'agent_turn_finished' }>['failure_kind'] =
    'turn_setup_failed'

  deps.log?.({ event: 'turn_started', turnKey, source: 'thread', transport: agent.transport })

  try {
    const baseInput = buildThreadTurnInput(deps, params, abortController.signal)
    record = {
      threadId: thread.id,
      agentId: agent.id,
      controller: abortController,
      steered: false
    }
    // Register activeTurns synchronously before any await so immediate abort/queue calls observe it.
    activeTurns.set(message.id, record)
    onRunning(thread.id)

    const turnInput = deps.sessionContextService
      ? await enrichTurnInputWithSessionContext(deps, thread.id, params.prompt, baseInput)
      : baseInput
    if (abortController.signal.aborted) {
      message.status = 'aborted'
      message.completedAt = Date.now()
      return
    }

    let sessionId = turnInput.resumeHandle?.nativeSessionId
    try {
      workspaceSnapshot = captureWorkspaceGitSnapshot(params.project, thread)
    } catch {
      workspaceSnapshot = null
    }
    const adapter = adapters[agent.transport]
    failureKind = 'engine_error'
    for await (const event of adapter.runTurn(turnInput)) {
      if (abortController.signal.aborted && event.type === 'error') break
      if (event.type === 'message_delta' && event.text.trim() && !firstReplyTime) {
        firstReplyTime = usageDuration(performance.now() - startedAt)
      }
      if (event.type === 'error' && event.resumeFailure) failureKind = 'resume_failed'
      deps.broadcast({
        kind: 'agent_event',
        threadId: thread.id,
        messageId: message.id,
        agentId: agent.id,
        event
      })
      if (event.type === 'session_title') {
        const updated = deps.repository.applyThreadTitle(thread.id, event.title, agent.id)
        if (updated) deps.broadcast({ kind: 'thread_updated', thread: updated })
        continue
      }
      if (event.type === 'session_init') {
        sessionId = event.nativeSessionId
        saveAgentSessionHandle(deps.db, thread.id, agent, event.nativeSessionId)
        deps.onNativeSessionRecorded?.(event.nativeSessionId)
      }
      const pendingInteraction = eventToPendingInteraction(event, {
        threadId: thread.id,
        messageId: message.id,
        agentId: agent.id
      })
      if (pendingInteraction) {
        interactionRegistry.register(pendingInteraction, agent.transport)
        deps.broadcast({ kind: 'interaction_requested', interaction: pendingInteraction })
      }
      if (event.type === 'error' && event.resumeFailure && turnInput.resumeHandle) {
        const { prompt, images, reasoning, otherMentionedAgents, appendThreadTitlePrompt } = params
        deps.db.prepare('UPDATE messages SET resume_retry_json = ? WHERE id = ?').run(
          JSON.stringify({
            reason: event.resumeFailure,
            canFork: event.canFork ?? agent.engine === 'codex',
            engine: agent.engine,
            sessionId,
            prompt,
            images,
            reasoning,
            otherMentionedAgents,
            appendThreadTitlePrompt
          }),
          message.id
        )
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
    message.status = abortController.signal.aborted ? 'aborted' : 'error'
    if (!abortController.signal.aborted) {
      message.content = error instanceof Error ? error.message : String(error)
    }
    message.completedAt = Date.now()
  } finally {
    activeTurns.delete(message.id)
    if (workspaceSnapshot) {
      try {
        recordAgentTurnAttribution(deps.db, workspaceSnapshot, {
          project: params.project,
          thread,
          agentId: agent.id,
          messageId: message.id
        })
      } catch {
        // Attribution tracking is best-effort and must never fail turn completion.
      }
    }
    for (const stale of interactionRegistry.clearForMessage(message.id)) {
      deps.broadcast({
        kind: 'interaction_resolved',
        threadId: stale.threadId,
        requestId: stale.requestId
      })
    }
    updateMessageRow(deps.db, message)
    deps.log?.({
      event: 'turn_finished',
      turnKey,
      status: message.status,
      elapsedMs: Math.round(performance.now() - startedAt),
      ...(message.status === 'error' && { failureKind })
    })
    deps.broadcast({ kind: 'message_updated', message })
    const engine = BuiltinEngineKindSchema.safeParse(agent.engine)
    deps.broadcast({
      kind: 'usage_event',
      event: {
        name: 'agent_turn_finished',
        engine: engine.success ? engine.data : 'custom',
        outcome:
          message.status === 'error'
            ? 'failure'
            : message.status === 'aborted'
              ? 'cancelled'
              : 'success',
        ...(firstReplyTime && { first_reply_time: firstReplyTime }),
        ...(message.status === 'error' && { failure_kind: failureKind })
      }
    })
    onFinished(thread.id, agent.id, message.status, record?.steered ?? false)
  }
}
