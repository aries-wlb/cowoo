import type { DaemonWsEvent } from '@cowoo/shared'
import { useCallback, useEffect } from 'react'
import { useDaemonWebSocket } from '@/app-shell/use-daemon-websocket'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'

/** Headless bridge so daemon connection updates never re-render App or page roots. */
export function DaemonSyncBridge() {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const bootstrap = useWorkspaceStore((s) => s.bootstrap)
  const upsertAgent = useWorkspaceStore((s) => s.upsertAgent)
  const upsertThread = useWorkspaceStore((s) => s.upsertThread)
  const updateThreadStatus = useWorkspaceStore((s) => s.updateThreadStatus)
  const applyDaemonEventsBatch = useThreadMessagesStore((s) => s.applyDaemonEventsBatch)
  const applyHandoffUpdated = useThreadHandoffsStore((s) => s.applyHandoffUpdated)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  const handleEventsBatch = useCallback(
    (events: readonly DaemonWsEvent[]) => {
      applyDaemonEventsBatch(events)
      for (const event of events) {
        if (event.kind === 'agent_updated') {
          upsertAgent(event.agent)
        } else if (event.kind === 'thread_updated') {
          upsertThread(event.thread)
        } else if (event.kind === 'thread_status_changed') {
          updateThreadStatus(event.threadId, event.status)
        } else if (event.kind === 'handoff_updated') {
          applyHandoffUpdated(event.handoff, event.guardReason)
        }
      }
    },
    [applyDaemonEventsBatch, applyHandoffUpdated, updateThreadStatus, upsertAgent, upsertThread]
  )

  useDaemonWebSocket(daemon, handleEventsBatch)

  return null
}
