import type { Agent, DaemonRuntimeInfo, EngineProbeStatus, Project, Thread } from '@cowoo/shared'
import { useCallback, useEffect } from 'react'
import { EMPTY_MESSAGES, useThreadMessagesStore } from '@/state/thread-messages-store'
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
  const threadId = activeThread?.id ?? null

  // Narrow atomic selectors avoid re-rendering when other threads stream updates.
  const messages = useThreadMessagesStore((state) =>
    threadId ? (state.messagesByThread[threadId] ?? EMPTY_MESSAGES) : EMPTY_MESSAGES
  )
  const isSending = useThreadMessagesStore((state) =>
    threadId ? Boolean(state.sendingByThread[threadId]) : false
  )
  const errorMessage = useThreadMessagesStore((state) =>
    threadId ? (state.errorByThread[threadId] ?? null) : null
  )
  const loadMessages = useThreadMessagesStore((state) => state.loadMessages)
  const sendMessage = useThreadMessagesStore((state) => state.sendMessage)

  useEffect(() => {
    if (daemon && threadId) {
      void loadMessages(daemon, threadId)
    }
  }, [daemon, threadId, loadMessages])

  const handleSend = useCallback(
    (targetAgentId: string, content: string) => {
      if (daemon && threadId) {
        void sendMessage(daemon, threadId, targetAgentId, content)
      }
    },
    [daemon, threadId, sendMessage]
  )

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
          onSend={handleSend}
        />
      )}
    </main>
  )
}
