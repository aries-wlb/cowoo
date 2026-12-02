import type { PendingInteraction, TransportKind, UnifiedAgentEvent } from '@cowoo/shared'
import { STANDARD_APPROVAL_OPTIONS } from '../engines/engine-interaction-normalizer.js'

export interface RegisteredInteraction {
  readonly interaction: PendingInteraction
  readonly transport: TransportKind
}

export function eventToPendingInteraction(
  event: UnifiedAgentEvent,
  context: {
    readonly threadId: string
    readonly messageId: string
    readonly agentId: string
    readonly nowMs?: number
  }
): PendingInteraction | null {
  const createdAt = context.nowMs ?? Date.now()
  if (event.type === 'permission_request') {
    return {
      requestId: event.requestId,
      kind: 'approval',
      threadId: context.threadId,
      messageId: context.messageId,
      agentId: context.agentId,
      title: event.title?.trim() || event.action,
      action: event.action,
      detail: event.detail,
      options:
        event.options && event.options.length > 0 ? event.options : [...STANDARD_APPROVAL_OPTIONS],
      createdAt
    }
  }
  if (event.type === 'ask_user_request') {
    return {
      requestId: event.requestId,
      kind: 'ask_user',
      threadId: context.threadId,
      messageId: context.messageId,
      agentId: context.agentId,
      questions: event.questions,
      createdAt
    }
  }
  return null
}

/** Tracks in-flight approval and ask-user prompts across threads and agents. */
export class PendingInteractionRegistry {
  private readonly entries = new Map<string, RegisteredInteraction>()

  register(interaction: PendingInteraction, transport: TransportKind): PendingInteraction {
    this.entries.set(interaction.requestId, { interaction, transport })
    return interaction
  }

  listForThread(threadId: string): PendingInteraction[] {
    const results: PendingInteraction[] = []
    for (const entry of this.entries.values()) {
      if (entry.interaction.threadId === threadId) {
        results.push(entry.interaction)
      }
    }
    return results.toSorted((a, b) => a.createdAt - b.createdAt)
  }

  take(requestId: string): RegisteredInteraction | null {
    const existing = this.entries.get(requestId) ?? null
    if (existing) {
      this.entries.delete(requestId)
    }
    return existing
  }

  clearForMessage(messageId: string): PendingInteraction[] {
    const removed: PendingInteraction[] = []
    for (const [id, entry] of this.entries.entries()) {
      if (entry.interaction.messageId === messageId) {
        removed.push(entry.interaction)
        this.entries.delete(id)
      }
    }
    return removed
  }
}
