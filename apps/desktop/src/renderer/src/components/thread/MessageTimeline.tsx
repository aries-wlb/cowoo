import type { Agent, EngineProbeStatus, Message, Project, Thread } from '@cowoo/shared'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineProbeCard } from './EngineProbeCard'
import { MessageItem } from './MessageItem'

interface MessageTimelineProps {
  readonly activeProject: Project | null
  readonly activeThread: Thread | null
  readonly agents: readonly Agent[]
  readonly engines: readonly EngineProbeStatus[]
  readonly messages: readonly Message[]
}

export function MessageTimeline({
  activeProject,
  activeThread,
  agents,
  engines,
  messages
}: MessageTimelineProps) {
  const { t } = useTranslation()
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const agentsById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const heading = activeThread
    ? activeThread.title
    : activeProject
      ? activeProject.name
      : t('workspace.welcomeTitle', 'Cowoo Workspace')

  return (
    <div className="flex-1 overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-2xl space-y-5">
        {messages.length === 0 ? (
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
