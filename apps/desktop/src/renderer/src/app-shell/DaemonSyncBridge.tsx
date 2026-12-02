import type { DaemonWsEvent } from '@cowoo/shared'
import { useCallback, useEffect } from 'react'
import { BrowserSyncBridge } from '@/app-shell/BrowserSyncBridge'
import { useDaemonWebSocket } from '@/app-shell/use-daemon-websocket'
import { useAppUpdateStore } from '@/state/app-update-store'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useThreadInteractionsStore } from '@/state/thread-interactions-store'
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
  const addInteraction = useThreadInteractionsStore((s) => s.addInteraction)
  const removeInteraction = useThreadInteractionsStore((s) => s.removeInteraction)
  const hydrateUpdateState = useAppUpdateStore((s) => s.hydrate)
  const setUpdateState = useAppUpdateStore((s) => s.setUpdateState)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    void hydrateUpdateState()
    const unsubscribe = window.cowooDesktop?.onUpdateState(setUpdateState)
    return () => {
      unsubscribe?.()
    }
  }, [hydrateUpdateState, setUpdateState])

  const handleEventsBatch = useCallback(
    (events: readonly DaemonWsEvent[]) => {
      applyDaemonEventsBatch(events)
      for (const event of events) {
        if (event.kind === 'agent_updated') {
          upsertAgent(event.agent)
        } else if (event.kind === 'thread_updated') {
          upsertThread(event.thread)
        } else if (event.kind === 'thread_deleted') {
          useWorkspaceStore.getState().removeThread(event.projectId, event.threadId)
        } else if (event.kind === 'thread_status_changed') {
          updateThreadStatus(event.threadId, event.status)
        } else if (event.kind === 'handoff_updated') {
          applyHandoffUpdated(event.handoff, event.guardReason)
        } else if (event.kind === 'interaction_requested') {
          addInteraction(event.interaction)
        } else if (event.kind === 'interaction_resolved') {
          removeInteraction(event.threadId, event.requestId)
        }
      }
    },
    [
      addInteraction,
      applyDaemonEventsBatch,
      applyHandoffUpdated,
      removeInteraction,
      updateThreadStatus,
      upsertAgent,
      upsertThread
    ]
  )

  useDaemonWebSocket(daemon, handleEventsBatch)

  return <BrowserSyncBridge />
}
