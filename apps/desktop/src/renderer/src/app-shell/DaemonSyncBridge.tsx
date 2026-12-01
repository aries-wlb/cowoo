import { useEffect } from 'react'
import { useDaemonWebSocket } from '@/app-shell/use-daemon-websocket'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'

/** Headless bridge so daemon connection updates never re-render App or page roots. */
export function DaemonSyncBridge() {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const bootstrap = useWorkspaceStore((s) => s.bootstrap)
  const applyDaemonEventsBatch = useThreadMessagesStore((s) => s.applyDaemonEventsBatch)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useDaemonWebSocket(daemon, applyDaemonEventsBatch)

  return null
}
