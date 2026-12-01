import type { Agent, DaemonRuntimeInfo, EngineProbeStatus, Project, Thread } from '@cowoo/shared'
import { useEffect } from 'react'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { MessageTimeline } from './MessageTimeline'
import { ThreadComposer } from './ThreadComposer'
import { WorkspaceHeader } from './WorkspaceHeader'

interface ThreadWorkspaceProps {
  readonly sidebarOpen: boolean
  readonly daemon: DaemonRuntimeInfo | null
  readonly activeProject: Project | null
  readonly activeThread: Thread | null
  readonly agents: readonly Agent[]
  readonly engines: readonly EngineProbeStatus[]
  onExpandSidebar(): void
}

export function ThreadWorkspace({
  sidebarOpen,
  daemon,
  activeProject,
  activeThread,
  agents,
  engines,
  onExpandSidebar
}: ThreadWorkspaceProps) {
  const { messagesByThread, sendingByThread, errorByThread, loadMessages, sendMessage } =
    useThreadMessagesStore()

  useEffect(() => {
    if (daemon && activeThread) {
      void loadMessages(daemon, activeThread.id)
    }
  }, [daemon, activeThread, loadMessages])

  const messages = activeThread ? (messagesByThread[activeThread.id] ?? []) : []
  const isSending = activeThread ? Boolean(sendingByThread[activeThread.id]) : false
  const errorMessage = activeThread ? (errorByThread[activeThread.id] ?? null) : null

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-background">
      <WorkspaceHeader
        sidebarOpen={sidebarOpen}
        activeProject={activeProject}
        activeThread={activeThread}
        onExpandSidebar={onExpandSidebar}
      />

      <MessageTimeline
        activeProject={activeProject}
        activeThread={activeThread}
        agents={agents}
        engines={engines}
        messages={messages}
      />

      {activeThread && daemon && (
        <ThreadComposer
          agents={agents}
          disabled={isSending}
          errorMessage={errorMessage}
          onSend={(targetAgentId, content) =>
            void sendMessage(daemon, activeThread.id, targetAgentId, content)
          }
        />
      )}
    </main>
  )
}
