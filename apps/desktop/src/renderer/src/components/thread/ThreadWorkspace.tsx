import { useEffect } from 'react'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useThreadInteractionsStore } from '@/state/thread-interactions-store'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { GitDiffDrawer } from './GitDiffDrawer'
import { HandoffBannerDock } from './HandoffBannerDock'
import { InteractionBannerDock } from './InteractionBannerDock'
import { MessageTimeline } from './MessageTimeline'
import { ThreadComposer } from './ThreadComposer'
import { WorkspaceHeader } from './WorkspaceHeader'

export function ThreadWorkspace() {
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId)
  const activeThreadId = useWorkspaceStore((s) => s.activeThreadId)
  const daemon = useWorkspaceStore((s) => s.daemon)
  const loadMessages = useThreadMessagesStore((s) => s.loadMessages)
  const loadHandoffs = useThreadHandoffsStore((s) => s.loadHandoffs)
  const loadInteractions = useThreadInteractionsStore((s) => s.loadInteractions)

  useEffect(() => {
    if (daemon && activeThreadId) {
      void loadMessages(daemon, activeThreadId)
      void loadHandoffs(daemon, activeThreadId)
      void loadInteractions(daemon, activeThreadId)
    }
  }, [daemon, activeThreadId, loadMessages, loadHandoffs, loadInteractions])

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-background">
      <WorkspaceHeader projectId={activeProjectId} threadId={activeThreadId} />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col">
          <MessageTimeline projectId={activeProjectId} threadId={activeThreadId} />
          {activeProjectId && activeThreadId && daemon && (
            <>
              <InteractionBannerDock projectId={activeProjectId} threadId={activeThreadId} />
              <HandoffBannerDock projectId={activeProjectId} threadId={activeThreadId} />
              <ThreadComposer key={activeThreadId} projectId={activeProjectId} threadId={activeThreadId} />
            </>
          )}
        </div>
        {activeThreadId && <GitDiffDrawer projectId={activeProjectId} threadId={activeThreadId} />}
      </div>
    </main>
  )
}
