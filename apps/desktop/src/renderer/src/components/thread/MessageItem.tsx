import type { Agent, Message } from '@cowoo/shared'
import { Loader2 } from 'lucide-react'
import { Children, memo, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { ExecutionTraceFold } from './ExecutionTraceFold'

interface MessageItemProps {
  readonly message: Message
  readonly agentsById: ReadonlyMap<string, Agent>
}

function openAgentInspector(agent: Agent): void {
  const projectId = agent.projectId ?? useWorkspaceStore.getState().activeProjectId
  useUiShellStore.getState().inspectAgent({ projectId, agentId: agent.id })
}

function AgentMentionLink({
  agent,
  label
}: {
  readonly agent: Agent
  readonly label?: string
}) {
  return (
    <button
      type="button"
      onClick={() => openAgentInspector(agent)}
      className="inline cursor-pointer font-medium text-brand-text underline-offset-2 transition hover:underline"
    >
      {label ?? `@${agent.name}`}
    </button>
  )
}

function renderTextWithMentions(
  text: string,
  agentsByLowerName: ReadonlyMap<string, Agent>
): ReactNode {
  const parts = text.split(/(@[A-Za-z0-9_-]+)/g)
  if (parts.length === 1) {
    return text
  }
  return parts.map((part, index) => {
    if (part.startsWith('@')) {
      const matched = agentsByLowerName.get(part.slice(1).toLowerCase())
      if (matched) {
        return <AgentMentionLink key={index} agent={matched} label={part} />
      }
    }
    return part
  })
}

function decorateChildrenWithMentions(
  children: ReactNode,
  agentsByLowerName: ReadonlyMap<string, Agent>
): ReactNode {
  return Children.map(children, (child) =>
    typeof child === 'string' ? renderTextWithMentions(child, agentsByLowerName) : child
  )
}

export const MessageItem = memo(function MessageItem({ message, agentsById }: MessageItemProps) {
  const { t } = useTranslation()

  const agentsByLowerName = useMemo(() => {
    const map = new Map<string, Agent>()
    for (const agent of agentsById.values()) {
      map.set(agent.name.toLowerCase(), agent)
    }
    return map
  }, [agentsById])

  const markdownComponents = useMemo<Components>(
    () => ({
      p: ({ children }) => <p>{decorateChildrenWithMentions(children, agentsByLowerName)}</p>,
      li: ({ children }) => <li>{decorateChildrenWithMentions(children, agentsByLowerName)}</li>
    }),
    [agentsByLowerName]
  )

  if (message.senderType === 'user') {
    const target = message.targetAgentId ? agentsById.get(message.targetAgentId) : undefined
    const hasInlineTarget =
      target !== undefined &&
      new RegExp(`(^|[\\s(\\uff08])@${target.name}(?=\\s|$|[.,!?;:)\\u3002\\uff0c])`, 'i').test(
        message.content
      )

    return (
      <div className="flex justify-end py-2">
        <div className="max-w-[82%] rounded-2xl bg-muted/85 px-4 py-2.5 text-sm leading-relaxed text-foreground">
          {target && !hasInlineTarget && (
            <span className="mr-1.5">
              <AgentMentionLink agent={target} />
            </span>
          )}
          <span className="whitespace-pre-wrap">
            {renderTextWithMentions(message.content, agentsByLowerName)}
          </span>
        </div>
      </div>
    )
  }

  const sender = message.senderAgentId ? agentsById.get(message.senderAgentId) : undefined
  const isStreaming = message.status === 'streaming'
  const durationMs =
    message.completedAt && message.createdAt ? message.completedAt - message.createdAt : null

  return (
    <div className="flex items-start gap-3 py-2.5">
      {sender && (
        <button
          type="button"
          onClick={() => openAgentInspector(sender)}
          className="mt-0.5 shrink-0 rounded-full transition hover:opacity-85"
        >
          <AgentAvatar agent={sender} size="sm" className="size-7 text-[11px]" />
        </button>
      )}

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          {sender ? (
            <button
              type="button"
              onClick={() => openAgentInspector(sender)}
              className="text-[13.5px] font-semibold text-foreground underline-offset-2 transition hover:underline"
            >
              {sender.name}
            </button>
          ) : (
            <span className="text-[13.5px] font-semibold text-foreground">Agent</span>
          )}
          {message.status === 'error' && (
            <span className="text-xs font-medium text-destructive">
              {t('workspace.error', 'Error')}
            </span>
          )}
          {message.status === 'aborted' && (
            <span className="text-xs text-muted-foreground">
              {t('workspace.aborted', 'Stopped')}
            </span>
          )}
        </div>

        <ExecutionTraceFold steps={message.steps} streaming={isStreaming} durationMs={durationMs} />

        {message.content ? (
          <div
            className={
              message.status === 'error'
                ? 'rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive'
                : 'prose-cowoo text-sm leading-[1.65] text-foreground'
            }
          >
            {message.status === 'error' ? (
              message.content
            ) : (
              <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {message.content}
              </Markdown>
            )}
          </div>
        ) : isStreaming && message.steps.length === 0 ? (
          <div className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            <span>{t('workspace.thinking', 'Thinking...')}</span>
          </div>
        ) : null}
      </div>
    </div>
  )
})
