import { containsAgentMention, type Agent, type Message } from '@cowoo/shared'
import { Loader2 } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import {
  AgentMentionLink,
  decorateChildrenWithMentions,
  openAgentChat,
  renderTextWithMentions
} from './AgentMentionText'
import { ExecutionTraceFold } from './ExecutionTraceFold'

const REMARK_PLUGINS = [remarkGfm]

interface MessageItemProps {
  readonly message: Message
  readonly agentsById: ReadonlyMap<string, Agent>
  readonly agentsByLowerName: ReadonlyMap<string, Agent>
  readonly mentionPattern: RegExp | null
}

export const MessageItem = memo(function MessageItem({
  message,
  agentsById,
  agentsByLowerName,
  mentionPattern
}: MessageItemProps) {
  const { t } = useTranslation()

  const markdownComponents = useMemo<Components>(
    () => ({
      p: ({ children }) => (
        <p>{decorateChildrenWithMentions(children, agentsByLowerName, mentionPattern)}</p>
      ),
      li: ({ children }) => (
        <li>{decorateChildrenWithMentions(children, agentsByLowerName, mentionPattern)}</li>
      )
    }),
    [agentsByLowerName, mentionPattern]
  )

  if (message.senderType === 'user') {
    const target = message.targetAgentId ? agentsById.get(message.targetAgentId) : undefined
    const hasInlineTarget = target !== undefined && containsAgentMention(message.content, target.name)

    return (
      <div className="flex justify-end py-2">
        <div className="chat-content max-w-[82%] rounded-2xl bg-muted/85 px-4 py-2.5 text-sm leading-relaxed text-foreground">
          {target && !hasInlineTarget && (
            <span className="mr-1.5">
              <AgentMentionLink agent={target} />
            </span>
          )}
          <span className="select-text whitespace-pre-wrap">
            {renderTextWithMentions(message.content, agentsByLowerName, mentionPattern)}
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
          onClick={() => openAgentChat(sender)}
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
              onClick={() => openAgentChat(sender)}
              className="text-[13.5px] font-semibold text-foreground underline-offset-2 transition hover:underline"
            >
              {sender.name}
            </button>
          ) : (
            <span className="text-[13.5px] font-semibold text-foreground">
              {t('agent.genericName', 'Agent')}
            </span>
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
                ? 'chat-content select-text rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive'
                : 'chat-content prose-cowoo select-text text-sm leading-[1.65] text-foreground'
            }
          >
            {message.status === 'error' ? (
              message.content
            ) : (
              <Markdown remarkPlugins={REMARK_PLUGINS} components={markdownComponents}>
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
