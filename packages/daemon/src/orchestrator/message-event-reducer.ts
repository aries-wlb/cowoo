import type { Message, UnifiedAgentEvent } from '@cowoo/shared'

export function applyAgentEventToMessage(
  message: Message,
  event: UnifiedAgentEvent,
  onSessionInit: (nativeSessionId: string) => void
): void {
  switch (event.type) {
    case 'session_init':
      onSessionInit(event.nativeSessionId)
      return
    case 'thinking_delta':
      message.steps.push({ kind: 'thinking', text: event.text, timestamp: Date.now() })
      return
    case 'message_delta':
      message.content += event.text
      return
    case 'tool_start':
      message.steps.push({
        kind: 'tool',
        toolCallId: event.toolCallId,
        name: event.name,
        input: event.input,
        status: 'running',
        startedAt: Date.now()
      })
      return
    case 'tool_end': {
      const existing = message.steps.find(
        (s) => s.kind === 'tool' && s.toolCallId === event.toolCallId
      )
      if (existing && existing.kind === 'tool') {
        existing.status = event.status
        existing.output = event.output
        existing.finishedAt = Date.now()
      }
      return
    }
    case 'turn_complete':
      message.status = 'done'
      message.usage = event.usage ?? null
      message.completedAt = Date.now()
      return
    case 'error':
      if (!event.recoverable) {
        message.status = 'error'
        message.content = message.content || event.message
        message.completedAt = Date.now()
      }
      return
    case 'permission_request':
      return
  }
}
