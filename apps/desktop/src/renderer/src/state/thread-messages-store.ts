import {
  applyUnifiedAgentEventToMessage,
  type DaemonRuntimeInfo,
  type DaemonWsEvent,
  type Message,
  type MessageImageAttachment,
  type QueuedTurnItem,
  type TurnReasoning
} from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export const EMPTY_MESSAGES: readonly Message[] = []
export const EMPTY_QUEUE: readonly QueuedTurnItem[] = []

interface ThreadMessagesState {
  messagesByThread: Record<string, Message[]>
  queueByThread: Record<string, QueuedTurnItem[]>
  loadingByThread: Record<string, boolean>
  sendingByThread: Record<string, boolean>
  abortingByThread: Record<string, boolean>
  errorByThread: Record<string, string | null>

  loadMessages(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  loadQueue(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  sendMessage(
    daemon: DaemonRuntimeInfo,
    threadId: string,
    targetAgentId: string,
    content: string,
    reasoningByAgentId?: Record<string, TurnReasoning>,
    attachments?: readonly MessageImageAttachment[],
    targetAgentIds?: readonly string[]
  ): Promise<void>
  steerQueuedTurn(daemon: DaemonRuntimeInfo, threadId: string, queueId: string): Promise<void>
  removeQueuedTurn(daemon: DaemonRuntimeInfo, threadId: string, queueId: string): Promise<void>
  abortThread(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  applyDaemonEventsBatch(events: readonly DaemonWsEvent[]): void
}

function upsertMessage(list: readonly Message[], incoming: Message): Message[] {
  const index = list.findIndex((item) => item.id === incoming.id)
  if (index === -1) {
    return [...list, incoming]
  }
  return list.map((item, idx) => (idx === index ? incoming : item))
}

export const useThreadMessagesStore = create<ThreadMessagesState>((set, get) => ({
  messagesByThread: {},
  queueByThread: {},
  loadingByThread: {},
  sendingByThread: {},
  abortingByThread: {},
  errorByThread: {},

  async loadMessages(daemon, threadId) {
    const alreadyLoaded = get().messagesByThread[threadId] !== undefined
    if (!alreadyLoaded) {
      set((state) => ({
        loadingByThread: { ...state.loadingByThread, [threadId]: true }
      }))
    }
    try {
      const res = await daemonFetch<{ messages: Message[] }>(
        daemon,
        `/api/threads/${threadId}/messages`
      )
      set((state) => ({
        messagesByThread: { ...state.messagesByThread, [threadId]: res.messages },
        loadingByThread: { ...state.loadingByThread, [threadId]: false }
      }))
    } catch (error) {
      set((state) => ({
        loadingByThread: { ...state.loadingByThread, [threadId]: false },
        errorByThread: {
          ...state.errorByThread,
          [threadId]: error instanceof Error ? error.message : String(error)
        }
      }))
    }
  },

  async loadQueue(daemon, threadId) {
    try {
      const res = await daemonFetch<{ queue: QueuedTurnItem[] }>(
        daemon,
        `/api/threads/${threadId}/queue`
      )
      set((state) => ({
        queueByThread: { ...state.queueByThread, [threadId]: res.queue }
      }))
    } catch {
      /* Ignore transient queue fetch errors. */
    }
  },

  async sendMessage(
    daemon,
    threadId,
    targetAgentId,
    content,
    reasoningByAgentId,
    attachments,
    targetAgentIds
  ) {
    set((state) => ({
      sendingByThread: { ...state.sendingByThread, [threadId]: true },
      errorByThread: { ...state.errorByThread, [threadId]: null }
    }))
    try {
      const res = await daemonFetch<{
        userMessage: Message | null
        agentMessage: Message | null
        agentMessages?: Message[]
        queuedItems?: QueuedTurnItem[]
      }>(daemon, `/api/threads/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          targetAgentId,
          ...(targetAgentIds && targetAgentIds.length > 0 ? { targetAgentIds } : {}),
          content,
          ...(reasoningByAgentId ? { reasoningByAgentId } : {}),
          ...(attachments && attachments.length > 0 ? { attachments } : {})
        })
      })
      set((state) => {
        let nextList = state.messagesByThread[threadId] ?? []
        if (res.userMessage) nextList = upsertMessage(nextList, res.userMessage)
        const spawned = res.agentMessages ?? (res.agentMessage ? [res.agentMessage] : [])
        for (const msg of spawned) nextList = upsertMessage(nextList, msg)
        return {
          messagesByThread: { ...state.messagesByThread, [threadId]: nextList },
          sendingByThread: { ...state.sendingByThread, [threadId]: false }
        }
      })
    } catch (error) {
      set((state) => ({
        sendingByThread: { ...state.sendingByThread, [threadId]: false },
        errorByThread: {
          ...state.errorByThread,
          [threadId]: error instanceof Error ? error.message : String(error)
        }
      }))
    }
  },

  async steerQueuedTurn(daemon, threadId, queueId) {
    await daemonFetch(daemon, `/api/threads/${threadId}/queue/${queueId}/steer`, {
      method: 'POST'
    })
  },

  async removeQueuedTurn(daemon, threadId, queueId) {
    await daemonFetch(daemon, `/api/threads/${threadId}/queue/${queueId}`, {
      method: 'DELETE'
    })
  },

  async abortThread(daemon, threadId) {
    if (!threadId || get().abortingByThread[threadId]) return
    set((state) => ({
      abortingByThread: { ...state.abortingByThread, [threadId]: true }
    }))
    try {
      await daemonFetch<{ aborted: boolean }>(daemon, `/api/threads/${threadId}/abort`, {
        method: 'POST'
      })
    } catch (error) {
      set((state) => ({
        errorByThread: {
          ...state.errorByThread,
          [threadId]: error instanceof Error ? error.message : String(error)
        }
      }))
    } finally {
      set((state) => ({
        abortingByThread: { ...state.abortingByThread, [threadId]: false }
      }))
    }
  },

  applyDaemonEventsBatch(events) {
    if (events.length === 0) {
      return
    }
    set((state) => {
      let nextByThread = state.messagesByThread
      let nextQueueByThread = state.queueByThread
      let mutated = false
      let queueMutated = false

      for (const event of events) {
        if (event.kind === 'thread_queue_updated') {
          if (!queueMutated) {
            nextQueueByThread = { ...nextQueueByThread }
            queueMutated = true
          }
          nextQueueByThread[event.threadId] = event.queue
        } else if (event.kind === 'message_created' || event.kind === 'message_updated') {
          if (!mutated) {
            nextByThread = { ...nextByThread }
            mutated = true
          }
          const { message } = event
          const list = nextByThread[message.threadId] ?? []
          nextByThread[message.threadId] = upsertMessage(list, message)
        } else if (event.kind === 'agent_event') {
          const list = nextByThread[event.threadId]
          if (!list) {
            continue
          }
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
    })
  }
}))
