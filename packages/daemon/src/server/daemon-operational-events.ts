import type {
  BrowserCommandRequest,
  DaemonWsEvent,
  ExternalSessionGroupKey,
  ExternalSessionSourceKind,
  HandoffEvent,
  PendingInteraction,
  UsageEvent
} from '@cowoo/shared'

type WorktreeSetup = Extract<UsageEvent, { name: 'worktree_setup_finished' }>

export type DaemonOperationalEvent =
  | { event: 'automation_runs_interrupted'; count: number }
  | {
      event: 'project_lifecycle'
      projectId: string
      action: 'archive' | 'restore' | 'delete'
      outcome: 'done' | 'busy'
    }
  | { event: 'handoff_status'; handoffId: string; threadId: string; status: HandoffEvent['status'] }
  | { event: 'handoff_target_missing'; handoffId: string; threadId: string }
  | {
      event: 'interaction_requested'
      threadId: string
      requestId: string
      kind: PendingInteraction['kind']
    }
  | { event: 'interaction_resolved'; threadId: string; requestId: string }
  | {
      event: 'worktree_setup'
      source: WorktreeSetup['source']
      outcome: WorktreeSetup['outcome']
      failureKind?: WorktreeSetup['failure_kind']
    }
  | {
      event: 'session_index_issue'
      provider: ExternalSessionGroupKey
      reason: 'scan_failed' | 'slow_scan'
      elapsedMs: number
      code?: string
    }
  | { event: 'session_watch_failed'; source: ExternalSessionSourceKind; code?: string }
  | {
      event: 'worktree_cleanup_issue'
      threadId: string
      stage: 'git_remove' | 'git_rollback' | 'cleanup'
      code?: string
    }
  | { event: 'mcp_call_failed'; server: 'cowoo' | 'browser'; tool?: string }
  | {
      event: 'browser_command_failed'
      requestId: string
      action: BrowserCommandRequest['action']
      reason: 'timeout' | 'command_error'
    }
  | { event: 'websocket_failed'; side: 'client' | 'server'; code?: string }

export function describeOperationalEvent(event: DaemonWsEvent): DaemonOperationalEvent | undefined {
  switch (event.kind) {
    case 'handoff_updated': {
      const { id, threadId, status } = event.handoff
      return { event: 'handoff_status', handoffId: id, threadId, status }
    }
    case 'interaction_requested': {
      const { requestId, threadId, kind } = event.interaction
      return { event: 'interaction_requested', requestId, threadId, kind }
    }
    case 'interaction_resolved':
      return { event: 'interaction_resolved', requestId: event.requestId, threadId: event.threadId }
    case 'usage_event':
      if (event.event.name === 'worktree_setup_finished') {
        const { source, outcome, failure_kind } = event.event
        return { event: 'worktree_setup', source, outcome, failureKind: failure_kind }
      }
  }
}
