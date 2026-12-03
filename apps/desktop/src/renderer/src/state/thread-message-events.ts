import {
  applyUnifiedAgentEventToMessage,
  type DaemonWsEvent,
  type Message,
  type QueuedTurnItem
} from '@cowoo/shared'
import { upsertMessageByFreshness, type ThreadLoadTracker } from './thread-message-merge'
import { useTraceFoldStore } from './trace-fold-state'

export interface MessageEventsSlice {
  readonly messagesByThread: Record<string, Message[]>
  readonly queueByThread: Record<string, QueuedTurnItem[]>
}

export function applyDaemonMessageEvents<T extends MessageEventsSlice>(
  state: T,
  events: readonly DaemonWsEvent[],
  loadTracker: ThreadLoadTracker,
  queueSeqByThread: Map<string, number>
): Partial<MessageEventsSlice> | T {
  let nextByThread = state.messagesByThread
  let nextQueueByThread = state.queueByThread
  let mutated = false
  let queueMutated = false

  for (const event of events) {
    if (event.kind === 'thread_queue_updated') {
      queueSeqByThread.set(event.threadId, (queueSeqByThread.get(event.threadId) ?? 0) + 1)
      if (!queueMutated) {
        nextQueueByThread = { ...nextQueueByThread }
        queueMutated = true
      }
      nextQueueByThread[event.threadId] = event.queue
    } else if (event.kind === 'message_created' || event.kind === 'message_updated') {
      const { message } = event
      loadTracker.recordAuthoritative(message.threadId, message.id)
      if (event.kind === 'message_updated' && message.steps.length === 0) {
        useTraceFoldStore.getState().clearTrace(message.id)
      }
      if (!mutated) {
        nextByThread = { ...nextByThread }
        mutated = true
      }
      const list = nextByThread[message.threadId] ?? []
      nextByThread[message.threadId] = upsertMessageByFreshness(list, message, true)
    } else if (event.kind === 'agent_event') {
      const list = nextByThread[event.threadId]
      const hasTarget = Boolean(list?.some((msg) => msg.id === event.messageId))
      loadTracker.recordAgentEvent(event, hasTarget)
      if (!list || !hasTarget) continue
      if (!mutated) {
        nextByThread = { ...nextByThread }
        mutated = true
      }
      nextByThread[event.threadId] = list.map((msg) =>
        msg.id === event.messageId ? applyUnifiedAgentEventToMessage(msg, event.event) : msg
      )
    }
  }

  return mutated || queueMutated
    ? {
        ...(mutated ? { messagesByThread: nextByThread } : {}),
        ...(queueMutated ? { queueByThread: nextQueueByThread } : {})
      }
    : state
}
