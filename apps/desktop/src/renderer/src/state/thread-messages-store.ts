import type { DaemonRuntimeInfo, DaemonWsEvent, Message, MessageStep, UnifiedAgentEvent } from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export const EMPTY_MESSAGES: readonly Message[] = []

interface ThreadMessagesState {
  messagesByThread: Record<string, Message[]>
  loadingByThread: Record<string, boolean>
  sendingByThread: Record<string, boolean>
  errorByThread: Record<string, string | null>

  loadMessages(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  sendMessage(
    daemon: DaemonRuntimeInfo,
    threadId: string,
    targetAgentId: string,
    content: string
  ): Promise<void>
  applyDaemonEventsBatch(events: readonly DaemonWsEvent[]): void
}

function upsertMessage(list: readonly Message[], incoming: Message): Message[] {
  const index = list.findIndex((item) => item.id === incoming.id)
  if (index === -1) {
    return [...list, incoming]
  }
  return list.map((item, idx) => (idx === index ? incoming : item))
}

function applyAgentEventToMessage(message: Message, event: UnifiedAgentEvent): Message {
  switch (event.type) {
    case 'message_delta':
      return { ...message, content: message.content + event.text }
    case 'thinking_delta': {
      const steps: MessageStep[] = [...message.steps]
      const last = steps.at(-1)
      if (last && last.kind === 'thinking') {
        steps[steps.length - 1] = { ...last, text: last.text + event.text }
      } else {
        steps.push({ kind: 'thinking', text: event.text, timestamp: Date.now() })
      }
      return { ...message, steps }
    }
    case 'tool_start':
      return {
        ...message,
        steps: [
          ...message.steps,
          {
            kind: 'tool',
            toolCallId: event.toolCallId,
            name: event.name,
            input: event.input,
            status: 'running',
            startedAt: Date.now()
          }
        ]
      }
    case 'tool_end':
      return {
        ...message,
        steps: message.steps.map((step) =>
          step.kind === 'tool' && step.toolCallId === event.toolCallId
            ? { ...step, status: event.status, output: event.output, finishedAt: Date.now() }
            : step
        )
      }
    case 'turn_complete':
      return {
        ...message,
        status: 'done',
        usage: event.usage ?? message.usage,
        completedAt: Date.now()
      }
    case 'error':
      if (event.recoverable) {
        return message
      }
      return {
        ...message,
        status: 'error',
        content: message.content || event.message,
        completedAt: Date.now()
      }
    case 'session_init':
    case 'permission_request':
      return message
  }
}

export const useThreadMessagesStore = create<ThreadMessagesState>((set, get) => ({
  messagesByThread: {},
  loadingByThread: {},
  sendingByThread: {},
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

  async sendMessage(daemon, threadId, targetAgentId, content) {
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
          body: JSON.stringify({ targetAgentId, content })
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
            msg.id === event.messageId ? applyAgentEventToMessage(msg, event.event) : msg
          )
        }
      }

      return mutated ? { messagesByThread: nextByThread } : state
    })
  }
}))
