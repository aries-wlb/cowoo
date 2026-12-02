import {
  applyUnifiedAgentEventToMessage,
  type DaemonRuntimeInfo,
  type TurnReasoning,
  type DaemonWsEvent,
  type Message,
  type MessageImageAttachment
} from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export const EMPTY_MESSAGES: readonly Message[] = []

interface ThreadMessagesState {
  messagesByThread: Record<string, Message[]>
  loadingByThread: Record<string, boolean>
  sendingByThread: Record<string, boolean>
  abortingByThread: Record<string, boolean>
  errorByThread: Record<string, string | null>

  loadMessages(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  sendMessage(
    daemon: DaemonRuntimeInfo,
    threadId: string,
    targetAgentId: string,
    content: string,
    reasoning?: TurnReasoning,
    attachments?: readonly MessageImageAttachment[]
  ): Promise<void>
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

  async sendMessage(daemon, threadId, targetAgentId, content, reasoning, attachments) {
    set((state) => ({
      sendingByThread: { ...state.sendingByThread, [threadId]: true },
      errorByThread: { ...state.errorByThread, [threadId]: null }
    }))
    try {
      const res = await daemonFetch<{ userMessage: Message; agentMessage: Message }>(
        daemon,
        `/api/threads/${threadId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            targetAgentId,
            content,
            reasoning,
            ...(attachments && attachments.length > 0 ? { attachments } : {})
          })
        }
      )
      set((state) => {
        const current = state.messagesByThread[threadId] ?? []
        const withUser = upsertMessage(current, res.userMessage)
        const withAgent = upsertMessage(withUser, res.agentMessage)
        return {
          messagesByThread: { ...state.messagesByThread, [threadId]: withAgent },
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
      let mutated = false

      for (const event of events) {
        if (event.kind === 'message_created' || event.kind === 'message_updated') {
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

      return mutated ? { messagesByThread: nextByThread } : state
    })
  }
}))
