import { workspaceMentions, containsAgentMention, type Agent, type Message } from '@cowoo/shared'
import { Children, isValidElement, memo, useCallback, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { isInlineCodeFilePath } from '@/components/files/message-link-target'
import { WorkspaceLink, linkMessageText, markdownLinkUrl } from '@/components/files/WorkspaceLink'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { AgentContactPopover } from './AgentContactPopover'
import { AgentMentionLink, renderTextWithMentions } from './AgentMentionText'
import { ReferenceLabel } from './ReferenceLabel'
import { ExecutionTraceFold } from './ExecutionTraceFold'
import { SessionResumeRetry } from './SessionResumeRetry'
import { MessageTurnStatus } from './MessageTurnStatus'
import { MessageAttachmentGallery } from './MessageAttachmentGallery'
import { MessageDiffRefCards } from './MessageDiffRefCards'

const REMARK_PLUGINS = [remarkGfm]

interface MessageItemProps {
  readonly projectId: string
  readonly message: Message
  readonly agentsById: ReadonlyMap<string, Agent>
  readonly agentsByLowerName: ReadonlyMap<string, Agent>
  readonly mentionPattern: RegExp | null
  readonly isDirectChat?: boolean
}

export const MessageItem = memo(function MessageItem({
  projectId,
  message,
  agentsById,
  agentsByLowerName,
  mentionPattern,
  isDirectChat
}: MessageItemProps) {
  const { t } = useTranslation()

  const workspace = useMemo(
    () => ({ projectId, threadId: message.threadId }),
    [projectId, message.threadId]
  )
  const renderText = useCallback(
    (part: string) => renderTextWithMentions(part, agentsByLowerName, mentionPattern),
    [agentsByLowerName, mentionPattern]
  )
  const markdownComponents = useMemo<Components>(() => {
    const decorate = (children: ReactNode) =>
      Children.map(children, (child) => {
        if (typeof child === 'string') return linkMessageText(child, workspace, renderText)
        if (isValidElement<{ children: ReactNode }>(child) && child.type === 'code') {
          const path = child.props.children
          if (typeof path === 'string' && isInlineCodeFilePath(path)) {
            return (
              <WorkspaceLink workspace={workspace} href={path}>
                {child}
              </WorkspaceLink>
            )
          }
        }
        return child
      })
    return {
      p: ({ children }) => <p className="whitespace-pre-line">{decorate(children)}</p>,
      strong: ({ children }) => <strong>{decorate(children)}</strong>,
      em: ({ children }) => <em>{decorate(children)}</em>,
      li: ({ children }) => <li>{decorate(children)}</li>,
      a: ({ href, children }) => (
        <WorkspaceLink workspace={workspace} href={href}>
          {children}
        </WorkspaceLink>
      )
    }
  }, [workspace, renderText])

  const renderReply = useCallback(
    (text: string) => (
      <Markdown
        remarkPlugins={REMARK_PLUGINS}
        urlTransform={markdownLinkUrl}
        components={markdownComponents}
      >
        {text}
      </Markdown>
    ),
    [markdownComponents]
  )

  if (message.senderType === 'user') {
    const target =
      !isDirectChat && message.targetAgentId ? agentsById.get(message.targetAgentId) : undefined
    const hasInlineTarget =
      target !== undefined && containsAgentMention(message.content, target.name)

    const content: ReactNode[] = []
    let end = 0
    for (const { from, to, mention } of workspaceMentions(message.content)) {
      content.push(
        linkMessageText(message.content.slice(end, from), workspace, renderText),
        <ReferenceLabel key={from} mention={mention} workspace={workspace} />
      )
      end = to
    }
    content.push(linkMessageText(message.content.slice(end), workspace, renderText))
    return (
      <div data-message-id={message.id} className="flex justify-end py-2">
        <div className="chat-content max-w-[82%] rounded-2xl bg-muted/85 p-3 text-sm leading-relaxed text-foreground">
          <MessageDiffRefCards
            projectId={projectId}
            threadId={message.threadId}
            refs={message.diffReferences ?? []}
          />
          <MessageAttachmentGallery
            threadId={message.threadId}
            attachments={message.attachments ?? []}
          />
          {(message.content.length > 0 || (target && !hasInlineTarget)) && (
            <div>
              {target && !hasInlineTarget && (
                <span className="mr-1.5">
                  <AgentMentionLink agent={target} />
                </span>
              )}
              {message.content.length > 0 && (
                <span className="select-text whitespace-pre-wrap">{content}</span>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  const sender = message.senderAgentId ? agentsById.get(message.senderAgentId) : undefined
  const isStreaming = message.status === 'streaming'

  return (
    <div data-message-id={message.id} className="relative py-2.5">
      {sender && (
        <AgentContactPopover agent={sender} threadId={message.threadId}>
          <button
            type="button"
            aria-label={sender.name}
            className="absolute right-full top-3 mr-3 rounded-[28%] transition hover:opacity-85"
          >
            <AgentAvatar agent={sender} />
          </button>
        </AgentContactPopover>
      )}

      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1 pt-1">
          {sender ? (
            <AgentContactPopover agent={sender} threadId={message.threadId}>
              <button
                type="button"
                className="text-sm font-semibold text-foreground underline-offset-2 transition hover:underline"
              >
                {sender.name}
              </button>
            </AgentContactPopover>
          ) : (
            <span className="text-sm font-semibold text-foreground">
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
          <MessageTurnStatus
            threadId={message.threadId}
            messageId={message.id}
            agentName={sender?.name ?? t('agent.genericName')}
            status={message.status}
            startedAt={message.createdAt}
            completedAt={message.completedAt}
          />
        </div>

        <ExecutionTraceFold
          messageId={message.id}
          renderReply={renderReply}
          steps={message.steps}
          streaming={isStreaming}
        />

        {message.content && (
          <div
            className={
              message.status === 'error'
                ? 'select-text rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive'
                : 'chat-content prose-cowoo select-text text-sm leading-[1.65] text-foreground'
            }
          >
            {message.status === 'error' ? (
              message.resumeFailure ? (
                <SessionResumeRetry engine={sender?.engine} message={message} />
              ) : (
                message.content
              )
            ) : (
              renderReply(message.content)
            )}
          </div>
        )}
      </div>
    </div>
  )
})
