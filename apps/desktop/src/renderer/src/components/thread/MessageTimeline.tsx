import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { EMPTY_MESSAGES, useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { EngineProbeCard } from './EngineProbeCard'
import { MessageItem } from './MessageItem'

interface MessageTimelineProps {
  readonly projectId: string | null
  readonly threadId: string | null
}

function EmptyThreadPlaceholder({ heading }: { readonly heading: string }) {
  const { t } = useTranslation()
  const engines = useEngineSettingsStore((s) => s.engines)

  return (
    <div className="space-y-6 pt-4">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">{heading}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            'app.tagline',
            'A local multi-agents collaborative development environment for AI-native developers.'
          )}
        </p>
      </div>
      <EngineProbeCard engines={engines} />
    </div>
  )
}

export function MessageTimeline({ projectId, threadId }: MessageTimelineProps) {
  const { t } = useTranslation()
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const messages = useThreadMessagesStore((s) =>
    threadId ? (s.messagesByThread[threadId] ?? EMPTY_MESSAGES) : EMPTY_MESSAGES
  )
  const agents = useWorkspaceStore((s) =>
    projectId ? (s.agentsByProject[projectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
  )
  const heading = useWorkspaceStore((s) => {
    if (projectId && threadId) {
      const title = (s.threadsByProject[projectId] ?? EMPTY_THREADS).find(
        (item) => item.id === threadId
      )?.title
      if (title) {
        return title
      }
    }
    if (projectId) {
      const name = s.projects.find((p) => p.id === projectId)?.name
      if (name) {
        return name
      }
    }
    return t('workspace.welcomeTitle', 'Cowoo Workspace')
  })

  const agentsById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  return (
    <div className="flex-1 overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-3xl space-y-5">
        {messages.length === 0 ? (
          <EmptyThreadPlaceholder heading={heading} />
        ) : (
          messages.map((message) => (
            <MessageItem key={message.id} message={message} agentsById={agentsById} />
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
