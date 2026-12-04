import type { DatabaseSync } from 'node:sqlite'
import type { Agent, DaemonWsEvent, HandoffEvent, Message, Project, Thread } from '@cowoo/shared'
import type { ProjectRepository } from '../db/project-repository.js'
import { buildHandoffPrompt } from '../prompts/handoff-prompt.js'
import type { DaemonLogWriter } from '../server/daemon-log.js'
import { dequeueNextHandoff, getHandoffById, setHandoffStatus } from './handoff-dispatcher.js'

export interface HandoffCoordinatorHost {
  readonly db: DatabaseSync
  readonly repository: ProjectRepository
  readonly broadcast: (event: DaemonWsEvent) => void
  readonly log?: DaemonLogWriter
  resolveThreadAndProject(threadId: string): { thread: Thread; project: Project }
  hasActiveTurnsInThread(threadId: string): boolean
  setThreadStatus(threadId: string, status: Thread['status']): void
  recordUserMessage(
    threadId: string,
    targetAgentId: string,
    content: string,
    attachments?: Message['attachments'],
    now?: number
  ): Message
  startAgentTurn(params: {
    readonly project: Project
    readonly thread: Thread
    readonly teammates: readonly Agent[]
    readonly agent: Agent
    readonly prompt: string
    readonly createdAt: number
  }): Message
}

function requirePendingHandoff(db: DatabaseSync, handoffId: string): HandoffEvent {
  const existing = getHandoffById(db, handoffId)
  if (!existing) throw new Error(`Handoff not found: ${handoffId}`)
  if (existing.status !== 'pending_confirm') {
    throw new Error(`Handoff "${handoffId}" is already ${existing.status}.`)
  }
  return existing
}

export function approvePendingHandoff(
  host: HandoffCoordinatorHost,
  handoffId: string
): { readonly handoff: HandoffEvent; readonly agentMessage: Message } {
  const existing = requirePendingHandoff(host.db, handoffId)
  const { thread, project } = host.resolveThreadAndProject(existing.threadId)
  const teammates = host.repository.listProjectAgents(project.id)
  const toAgent = teammates.find((a) => a.id === existing.toAgentId)
  const fromAgent = teammates.find((a) => a.id === existing.fromAgentId)
  if (!toAgent) {
    host.log?.({ event: 'handoff_target_missing', handoffId: existing.id, threadId: thread.id })
    throw new Error(`Target agent not found: ${existing.toAgentId}`)
  }

  const now = Date.now()
  host.recordUserMessage(
    thread.id,
    toAgent.id,
    `Approved handoff to @${toAgent.name}: ${existing.title}`,
    [],
    now
  )
  const dispatched = setHandoffStatus(host.db, existing.id, 'dispatched') ?? {
    ...existing,
    status: 'dispatched' as const
  }
  host.broadcast({ kind: 'handoff_updated', handoff: dispatched })
  const agentMessage = host.startAgentTurn({
    project,
    thread,
    teammates,
    agent: toAgent,
    prompt: buildHandoffPrompt(fromAgent?.name ?? 'Teammate', dispatched),
    createdAt: now + 1
  })
  return { handoff: dispatched, agentMessage }
}

export function cancelPendingHandoff(
  host: HandoffCoordinatorHost,
  handoffId: string
): HandoffEvent {
  const existing = requirePendingHandoff(host.db, handoffId)
  const cancelled = setHandoffStatus(host.db, existing.id, 'cancelled') ?? {
    ...existing,
    status: 'cancelled' as const
  }
  host.broadcast({ kind: 'handoff_updated', handoff: cancelled })
  if (!host.hasActiveTurnsInThread(cancelled.threadId)) {
    host.setThreadStatus(cancelled.threadId, 'idle')
  }
  return cancelled
}

export function drainNextThreadHandoff(host: HandoffCoordinatorHost, threadId: string): void {
  const { thread, project } = host.resolveThreadAndProject(threadId)
  const decision = dequeueNextHandoff(host.db, { threadId: thread.id })
  if (decision.action === 'none') {
    if (!host.hasActiveTurnsInThread(thread.id)) host.setThreadStatus(thread.id, 'idle')
    return
  }
  if (decision.action === 'pause') {
    host.setThreadStatus(thread.id, 'paused_guard')
    host.broadcast({
      kind: 'handoff_updated',
      handoff: decision.handoff,
      guardReason: decision.guardReason
    })
    return
  }
  const teammates = host.repository.listProjectAgents(project.id)
  const toAgent = teammates.find((a) => a.id === decision.handoff.toAgentId)
  const fromAgent = teammates.find((a) => a.id === decision.handoff.fromAgentId)
  host.broadcast({ kind: 'handoff_updated', handoff: decision.handoff })
  if (!toAgent) {
    host.log?.({
      event: 'handoff_target_missing',
      handoffId: decision.handoff.id,
      threadId: thread.id
    })
    if (!host.hasActiveTurnsInThread(thread.id)) host.setThreadStatus(thread.id, 'idle')
    return
  }
  host.startAgentTurn({
    project,
    thread,
    teammates,
    agent: toAgent,
    prompt: buildHandoffPrompt(fromAgent?.name ?? 'Teammate', decision.handoff),
    createdAt: Date.now()
  })
}
