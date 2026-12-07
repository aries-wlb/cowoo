import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useThreadInteractionsStore } from '@/state/thread-interactions-store'
import { useMarkVisibleThreadRead } from '@/state/thread-read-state'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { ExternalSessionWorkspace } from './ExternalSessionWorkspace'
import { InteractionBannerDock } from './InteractionBannerDock'
import { MessageTimeline } from './MessageTimeline'
import { ThreadComposer } from './ThreadComposer'
import { WorkspaceHeader } from './WorkspaceHeader'

export function ThreadWorkspace() {
  const { t } = useTranslation()
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId)
  const activeThreadId = useWorkspaceStore((s) => s.activeThreadId)
  const activeExternalSession = useExternalSessionsStore((s) => s.activeExternalSession)
  useMarkVisibleThreadRead(activeProjectId, activeExternalSession ? null : activeThreadId)
  const directAgent = useWorkspaceStore((s) => {
    if (!activeProjectId) return undefined
    const id =
      s.pendingDirectAgentId ??
      s.threadsByProject[activeProjectId]?.find((thread) => thread.id === activeThreadId)
        ?.directAgentId
    return s.agentsByProject[activeProjectId]?.find((a) => a.id === id)
  })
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

  if (activeExternalSession) {
    return <ExternalSessionWorkspace />
  }

  return (
    <main className="@container flex min-w-0 flex-1 flex-col bg-background">
      <WorkspaceHeader
        directAgent={directAgent}
        projectId={activeProjectId}
        threadId={activeThreadId}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <MessageTimeline
          key={`timeline:${activeThreadId ?? ''}`}
          directAgent={directAgent}
          projectId={activeProjectId}
          threadId={activeThreadId}
        />
        {activeProjectId && activeThreadId && daemon && (
          <InteractionBannerDock projectId={activeProjectId} threadId={activeThreadId} />
        )}
        {directAgent?.archivedAt != null && (
          <p className="border-t border-border px-4 py-3 text-center text-sm text-muted-foreground">
            {t('agent.archived', 'Archived')}
          </p>
        )}
        {directAgent?.archivedAt == null &&
          activeProjectId &&
          daemon &&
          (activeThreadId || directAgent) && (
            <ThreadComposer
              key={`composer:${directAgent ? `${activeProjectId}/${directAgent.id}` : activeThreadId}`}
              directAgent={directAgent}
              projectId={activeProjectId}
              threadId={activeThreadId ?? ''}
            />
          )}
      </div>
    </main>
  )
}
