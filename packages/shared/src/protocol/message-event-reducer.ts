import type { Message, MessageStep } from '../domain/message-schema.js'
import type { UnifiedAgentEvent } from './unified-agent-event.js'

/** Pure reducer shared by daemon persistence and desktop streaming store so both stay identical. */
export function applyUnifiedAgentEventToMessage(
  message: Message,
  event: UnifiedAgentEvent,
  nowMs: number = Date.now()
): Message {
  switch (event.type) {
    case 'message_delta':
      return { ...message, content: message.content + event.text }

    case 'thinking_delta': {
      const steps: MessageStep[] = [...message.steps]
      const last = steps.at(-1)
      if (last && last.kind === 'thinking') {
        steps[steps.length - 1] = { ...last, text: last.text + event.text }
      } else {
        steps.push({ kind: 'thinking', text: event.text, timestamp: nowMs })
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
            startedAt: nowMs
          }
        ]
      }

    case 'tool_end':
      return {
        ...message,
        steps: message.steps.map((step) =>
          step.kind === 'tool' && step.toolCallId === event.toolCallId
            ? { ...step, status: event.status, output: event.output, finishedAt: nowMs }
            : step
        )
      }

    case 'turn_complete':
      return {
        ...message,
        status: 'done',
        usage: event.usage ?? message.usage,
        completedAt: nowMs
      }

    case 'error':
      if (event.recoverable) {
        return message
      }
      return {
        ...message,
        status: 'error',
        content: message.content || event.message,
        completedAt: nowMs
      }

    case 'session_title':
    case 'session_init':
    case 'permission_request':
    case 'ask_user_request':
      return message
  }
}
