import type { HandoffEvent, HandoffStatus } from '@cowoo/shared'
import type { DatabaseSync } from 'node:sqlite'
import { rowToHandoff, type HandoffRow } from '../db/row-mappers.js'
import { evaluateConsecutiveHandoffGuard } from './handoff-rate-limiter.js'

export type HandoffDequeueDecision =
  | { readonly action: 'none' }
  | { readonly action: 'dispatch'; readonly handoff: HandoffEvent }
  | { readonly action: 'pause'; readonly handoff: HandoffEvent; readonly guardReason: string }

export function listThreadHandoffs(db: DatabaseSync, threadId: string): HandoffEvent[] {
  const rows = db
    .prepare('SELECT * FROM handoff_events WHERE thread_id = ? ORDER BY created_at ASC')
    .all(threadId) as unknown as HandoffRow[]
  return rows.map(rowToHandoff)
}

export function getHandoffById(db: DatabaseSync, handoffId: string): HandoffEvent | null {
  const row = db
    .prepare('SELECT * FROM handoff_events WHERE id = ?')
    .get(handoffId) as HandoffRow | undefined
  return row ? rowToHandoff(row) : null
}

export function setHandoffStatus(
  db: DatabaseSync,
  handoffId: string,
  status: HandoffStatus
): HandoffEvent | null {
  db.prepare('UPDATE handoff_events SET status = ? WHERE id = ?').run(status, handoffId)
  return getHandoffById(db, handoffId)
}

export function buildHandoffPrompt(fromAgentName: string, handoff: HandoffEvent): string {
  const sections = [
    `[Cowoo Async Handoff from @${fromAgentName}]`,
    `Task: ${handoff.title}`,
    '',
    handoff.content
  ]
  if (handoff.refs.length > 0) {
    sections.push('', 'Referenced paths / notes:', ...handoff.refs.map((ref) => `- ${ref}`))
  }
  return sections.join('\n')
}

export function dequeueNextHandoff(
  db: DatabaseSync,
  input: {
    readonly threadId: string
    readonly autoRelay: boolean
    readonly nowMs?: number
  }
): HandoffDequeueDecision {
  const nextRow = db
    .prepare(
      `SELECT * FROM handoff_events
       WHERE thread_id = ? AND status = 'queued'
       ORDER BY created_at ASC
       LIMIT 1`
    )
    .get(input.threadId) as HandoffRow | undefined

  if (!nextRow) {
    return { action: 'none' }
  }

  const next = rowToHandoff(nextRow)
  if (!input.autoRelay) {
    const paused = setHandoffStatus(db, next.id, 'pending_confirm') ?? {
      ...next,
      status: 'pending_confirm' as const
    }
    return {
      action: 'pause',
      handoff: paused,
      guardReason: 'Auto-relay is disabled for this thread. Approve to dispatch.'
    }
  }

  const guard = evaluateConsecutiveHandoffGuard(db, {
    threadId: input.threadId,
    fromAgentId: next.fromAgentId,
    toAgentId: next.toAgentId,
    nowMs: input.nowMs
  })

  if (!guard.allowed) {
    const paused = setHandoffStatus(db, next.id, 'pending_confirm') ?? {
      ...next,
      status: 'pending_confirm' as const
    }
    return {
      action: 'pause',
      handoff: paused,
      guardReason: guard.reason ?? 'Consecutive handoff guard triggered. Approve to continue.'
    }
  }

  const dispatched = setHandoffStatus(db, next.id, 'dispatched') ?? {
    ...next,
    status: 'dispatched' as const
  }
  return { action: 'dispatch', handoff: dispatched }
}
