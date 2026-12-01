import type { Agent, Message } from '@cowoo/shared'
import { Loader2 } from 'lucide-react'
import { memo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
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
        <span
          key={index}
          className="mx-0.5 inline-flex items-center rounded-md bg-brand-soft px-1.5 py-0.5 text-xs font-medium text-brand-text"
        >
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
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl border border-border bg-muted/70 px-4 py-2.5 text-[13.5px] text-foreground">
          {target && !hasInlineTarget && (
            <Badge variant="brand" className="mr-1.5 align-baseline">
              @{target.name}
            </Badge>
          )}
          <span className="whitespace-pre-wrap leading-relaxed">
            {renderInlineMentions(message.content, knownNames)}
          </span>
        </div>
      </div>
    )
  }

  const sender = message.senderAgentId ? agentsById.get(message.senderAgentId) : undefined
  const isStreaming = message.status === 'streaming'

  return (
    <div className="flex items-start gap-3">
      {sender && <AgentAvatar agent={sender} size="md" className="mt-0.5" />}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-semibold text-foreground">
            {sender?.name ?? 'Agent'}
          </span>
          {sender && <Badge variant="neutral">{sender.engine}</Badge>}
          {isStreaming && (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Loader2 className="size-3 animate-spin text-status-working" />
              {t('workspace.running', 'Working...')}
            </span>
          )}
          {message.status === 'error' && (
            <span className="text-[11px] font-medium text-destructive">
              {t('workspace.error', 'Error')}
            </span>
          )}
        </div>

        <ExecutionTraceFold steps={message.steps} streaming={isStreaming} />

        {message.content ? (
          <div className="prose-cowoo text-[13.5px] leading-relaxed text-foreground">
            <Markdown remarkPlugins={[remarkGfm]}>{message.content}</Markdown>
          </div>
        ) : isStreaming ? (
          <p className="text-xs text-muted-foreground">{t('workspace.thinking', 'Thinking...')}</p>
        ) : null}
      </div>
    </div>
  )
})
