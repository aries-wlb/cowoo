import type { Agent, Message } from '@cowoo/shared'
import { Loader2 } from 'lucide-react'
import { memo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { ExecutionTraceFold } from './ExecutionTraceFold'

interface MessageItemProps {
  readonly message: Message
  readonly agentsById: ReadonlyMap<string, Agent>
}

function renderInlineMentions(content: string, knownNames: ReadonlySet<string>): ReactNode {
  const parts = content.split(/(@[A-Za-z0-9_-]+)/g)
  return parts.map((part, index) => {
    if (part.startsWith('@') && knownNames.has(part.slice(1).toLowerCase())) {
      return (
        <span key={index} className="font-semibold text-brand-text">
          {part}
        </span>
      )
    }
    return part
  })
}

export const MessageItem = memo(function MessageItem({ message, agentsById }: MessageItemProps) {
  const { t } = useTranslation()

  if (message.senderType === 'user') {
    const target = message.targetAgentId ? agentsById.get(message.targetAgentId) : undefined
    const knownNames = new Set(Array.from(agentsById.values(), (a) => a.name.toLowerCase()))
    const hasInlineTarget =
      target !== undefined &&
      new RegExp(`(^|[\\s(\\uff08])@${target.name}(?=\\s|$|[.,!?;:)\\u3002\\uff0c])`, 'i').test(
        message.content
      )

    return (
      <div className="flex justify-end py-2">
        <div className="max-w-[82%] rounded-2xl bg-muted/85 px-4 py-2.5 text-sm leading-relaxed text-foreground">
          {target && !hasInlineTarget && (
            <span className="mr-1.5 font-semibold text-brand-text">@{target.name}</span>
          )}
          <span className="whitespace-pre-wrap">
            {renderInlineMentions(message.content, knownNames)}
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
      {sender && <AgentAvatar agent={sender} size="sm" className="mt-0.5 size-7 text-[11px]" />}

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-semibold text-foreground">
            {sender?.name ?? 'Agent'}
          </span>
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
              <Markdown remarkPlugins={[remarkGfm]}>{message.content}</Markdown>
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
