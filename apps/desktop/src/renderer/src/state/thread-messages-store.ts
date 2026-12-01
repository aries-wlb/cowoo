import type { DaemonRuntimeInfo, DaemonWsEvent, Message, MessageStep, UnifiedAgentEvent } from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

interface ThreadMessagesState {
  messagesByThread: Record<string, Message[]>
  sendingByThread: Record<string, boolean>
  errorByThread: Record<string, string | null>

  loadMessages(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  sendMessage(
    daemon: DaemonRuntimeInfo,
    threadId: string,
    targetAgentId: string,
    content: string
  ): Promise<void>
  applyDaemonEvent(event: DaemonWsEvent): void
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

export const useThreadMessagesStore = create<ThreadMessagesState>((set) => ({
  messagesByThread: {},
  sendingByThread: {},
  errorByThread: {},

  async loadMessages(daemon, threadId) {
    const res = await daemonFetch<{ messages: Message[] }>(
      daemon,
      `/api/threads/${threadId}/messages`
    )
    set((state) => ({
      messagesByThread: { ...state.messagesByThread, [threadId]: res.messages }
    }))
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

  applyDaemonEvent(event) {
    if (event.kind === 'message_created' || event.kind === 'message_updated') {
      const { message } = event
      set((state) => {
        const list = state.messagesByThread[message.threadId] ?? []
        return {
          messagesByThread: {
            ...state.messagesByThread,
            [message.threadId]: upsertMessage(list, message)
          }
        }
      })
      return
    }

    if (event.kind === 'agent_event') {
      set((state) => {
        const list = state.messagesByThread[event.threadId] ?? []
        const updated = list.map((msg) =>
          msg.id === event.messageId ? applyAgentEventToMessage(msg, event.event) : msg
        )
        return {
          messagesByThread: { ...state.messagesByThread, [event.threadId]: updated }
        }
      })
    }
  }
}))
