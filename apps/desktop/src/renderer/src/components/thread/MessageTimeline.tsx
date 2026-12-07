import { agentMentionPattern, type Agent } from '@cowoo/shared'
import { MessageActionBar } from './MessageActionBar'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useComposerDiffRefsStore } from '@/state/composer-diff-refs'
import { EMPTY_MESSAGES, useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { EMPTY_HANDOFFS, useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { DirectChatEmptyPlaceholder, EmptyThreadPlaceholder } from './EmptyThreadPlaceholder'
import { HandoffTimelineItem } from './HandoffTimelineItem'
import { MessageItem } from './MessageItem'

interface MessageTimelineProps {
  readonly directAgent?: Agent
  readonly projectId: string | null
  readonly threadId: string | null
}

export function MessageTimeline({ projectId, threadId, directAgent }: MessageTimelineProps) {
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pinnedToBottomRef = useRef(true)
  const scrollRafRef = useRef<number | null>(null)
  const hasRowsRef = useRef(false)
  const [showJumpButton, setShowJumpButton] = useState(false)

  const messages = useThreadMessagesStore((s) =>
    threadId ? (s.messagesByThread[threadId] ?? EMPTY_MESSAGES) : EMPTY_MESSAGES
  )
  const handoffs = useThreadHandoffsStore((s) =>
    threadId && !directAgent ? (s.handoffsByThread[threadId] ?? EMPTY_HANDOFFS) : EMPTY_HANDOFFS
  )
  const rows = useMemo(
    () =>
      handoffs.length
        ? [...handoffs, ...messages].toSorted((a, b) => a.createdAt - b.createdAt)
        : messages,
    [handoffs, messages]
  )
  const isLoading = useThreadMessagesStore((s) =>
    threadId ? Boolean(s.loadingByThread[threadId]) : false
  )
  const agents = useWorkspaceStore((s) =>
    projectId ? (s.agentsByProject[projectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
  )
  const heading = useWorkspaceStore((s) => {
    if (projectId && threadId) {
      const title = (s.threadsByProject[projectId] ?? EMPTY_THREADS).find(
        (item) => item.id === threadId
      )?.title
      if (title) return title
    }
    if (projectId) {
      const name = s.projects.find((p) => p.id === projectId)?.name
      if (name) return name
    }
    return t('workspace.welcomeTitle', 'Cowoo Workspace')
  })

  const agentsById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents])
  const agentsByLowerName = useMemo(
    () => new Map(agents.map((agent) => [agent.name.toLowerCase(), agent])),
    [agents]
  )
  const mentionPattern = useMemo(
    () => agentMentionPattern(agentsByLowerName.keys()),
    [agentsByLowerName]
  )

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 120,
    overscan: 6,
    getItemKey: (index) => rows[index]?.id ?? index
  })
  const highlightedMessage = useComposerDiffRefsStore((s) => s.highlightedMessage)
  useEffect(() => {
    if (!highlightedMessage || highlightedMessage.threadId !== threadId) return
    const idx = rows.findIndex((row) => row.id === highlightedMessage.messageId)
    if (idx >= 0) virtualizer.scrollToIndex(idx, { align: 'center' })
  }, [highlightedMessage, threadId, rows, virtualizer])

  hasRowsRef.current = rows.length > 0

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current
    if (!el) return
    pinnedToBottomRef.current = true
    setShowJumpButton((prev) => (prev ? false : prev))
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
      el.scrollTo({ top: el.scrollHeight, behavior })
    }
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom < 80
    pinnedToBottomRef.current = nearBottom
    const nextShow = !nearBottom && hasRowsRef.current
    setShowJumpButton((prev) => (prev === nextShow ? prev : nextShow))
  }, [])

  // Pin to bottom on thread switch and coalesce streaming scroll frames.
  useEffect(() => {
    pinnedToBottomRef.current = true
    setShowJumpButton(false)
  }, [threadId])

  useEffect(() => {
    if (!pinnedToBottomRef.current || rows.length === 0 || scrollRafRef.current !== null) {
      return
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      scrollToBottom('auto')
    })
  }, [rows, scrollToBottom])

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
      }
    }
  }, [])

  const virtualItems = virtualizer.getVirtualItems()

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto py-5">
        <div className="thread-content-column">
          {isLoading && rows.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>{t('workspace.loadingMessages', 'Loading conversation...')}</span>
            </div>
          ) : rows.length === 0 ? (
            directAgent ? (
              <DirectChatEmptyPlaceholder agent={directAgent} />
            ) : (
              <EmptyThreadPlaceholder
                projectId={projectId}
                threadId={threadId}
                heading={heading}
                agents={agents}
              />
            )
          ) : (
            <div style={{ height: `${virtualizer.getTotalSize()}px` }} className="relative w-full">
              {virtualItems.map((virtualRow) => {
                const message = rows[virtualRow.index]
                if (!message || !projectId) return null
                return (
                  <div
                    key={virtualRow.key}
                    className="group/message"
                    data-index={virtualRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`
                    }}
                  >
                    {'fromAgentId' in message ? (
                      <HandoffTimelineItem
                        projectId={projectId}
                        handoff={message}
                        agents={agentsById}
                      />
                    ) : (
                      <>
                        <MessageItem
                          projectId={projectId}
                          message={message}
                          agentsById={agentsById}
                          agentsByLowerName={agentsByLowerName}
                          mentionPattern={mentionPattern}
                          isDirectChat={Boolean(directAgent)}
                        />
                        <MessageActionBar
                          projectId={projectId}
                          message={message}
                          isDirectChat={Boolean(directAgent)}
                        />
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {showJumpButton && (
        <Button
          type="button"
          variant="secondary"
          size="icon-sm"
          onClick={() => scrollToBottom('smooth')}
          aria-label={t('workspace.jumpToBottom', 'Jump to bottom')}
          className="absolute right-8 bottom-3 z-20 size-8 rounded-full border border-border bg-card shadow-md"
        >
          <ArrowDown className="size-4" />
        </Button>
      )}
    </div>
  )
}
