import { useEffect } from 'react'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { MessageTimeline } from './MessageTimeline'
import { ThreadComposer } from './ThreadComposer'
import { WorkspaceHeader } from './WorkspaceHeader'

export function ThreadWorkspace() {
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId)
  const activeThreadId = useWorkspaceStore((s) => s.activeThreadId)
  const daemon = useWorkspaceStore((s) => s.daemon)
  const loadMessages = useThreadMessagesStore((s) => s.loadMessages)

  useEffect(() => {
    if (daemon && activeThreadId) {
      void loadMessages(daemon, activeThreadId)
    }
  }, [daemon, activeThreadId, loadMessages])

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-background">
      <WorkspaceHeader projectId={activeProjectId} threadId={activeThreadId} />
      <MessageTimeline projectId={activeProjectId} threadId={activeThreadId} />
      {activeProjectId && activeThreadId && daemon && (
        <ThreadComposer key={activeThreadId} projectId={activeProjectId} threadId={activeThreadId} />
      )}
    </main>
  )
}
