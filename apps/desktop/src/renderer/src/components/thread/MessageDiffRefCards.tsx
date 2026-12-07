import type { DiffQuoteReference } from '@cowoo/shared'
import { ArrowUpRight, ChevronDown, ChevronRight, FileDiff } from 'lucide-react'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'

const PREVIEW_LINE_LIMIT = 4

export const MessageDiffRefCards = memo(function MessageDiffRefCards({
  projectId,
  threadId,
  refs
}: {
  readonly projectId: string
  readonly threadId: string
  readonly refs: readonly DiffQuoteReference[]
}) {
  if (refs.length === 0) return null
  return (
    <div className="mb-2 space-y-1.5">
      {refs.map((ref) => (
        <DiffQuoteCard key={ref.id} projectId={projectId} threadId={threadId} diffRef={ref} />
      ))}
    </div>
  )
})

function DiffQuoteCard({
  projectId,
  threadId,
  diffRef
}: {
  readonly projectId: string
  readonly threadId: string
  readonly diffRef: DiffQuoteReference
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const lines = diffRef.snippet.split('\n').filter((line, idx, arr) => idx < arr.length - 1 || line)
  const hasMore = lines.length > PREVIEW_LINE_LIMIT
  const visibleLines = expanded ? lines : lines.slice(0, PREVIEW_LINE_LIMIT)
  const fileName = diffRef.path.split('/').pop() ?? diffRef.path
  const range =
    diffRef.startLine === diffRef.endLine
      ? `L${diffRef.startLine}`
      : `L${diffRef.startLine}-${diffRef.endLine}`

  return (
    <div className="overflow-hidden rounded-lg border border-border/80 bg-background/85 text-xs">
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/60 px-2.5 py-1">
        <button
          type="button"
          onClick={() => hasMore && setExpanded((prev) => !prev)}
          className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-foreground"
        >
          {hasMore ? (
            expanded ? (
              <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
            )
          ) : (
            <FileDiff className="size-3 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate" title={`${diffRef.repoName}/${diffRef.path}`}>
            {fileName}
          </span>
          <span className="shrink-0 text-muted-foreground">{range}</span>
        </button>
        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px]">
          {diffRef.additions > 0 && (
            <span className="text-emerald-600 dark:text-emerald-400">+{diffRef.additions}</span>
          )}
          {diffRef.deletions > 0 && (
            <span className="text-rose-600 dark:text-rose-400">-{diffRef.deletions}</span>
          )}
          <button
            type="button"
            onClick={() => {
              useUiShellStore.getState().openTool({
                kind: 'git-diff',
                projectId,
                threadId: diffRef.originThreadId ?? threadId,
                repoId: diffRef.repoId,
                repoName: diffRef.repoName,
                path: diffRef.path,
                section: diffRef.section
              })
            }}
            className="inline-flex items-center gap-0.5 font-sans text-[11px] font-medium text-brand-text hover:underline"
          >
            <span>{t('diff.jumpToDiff', 'Locate')}</span>
            <ArrowUpRight className="size-3" />
          </button>
        </div>
      </div>

      {visibleLines.length > 0 && (
        <div className="max-h-48 overflow-auto py-1 font-mono text-[11px] leading-[1.5]">
          {visibleLines.map((line, idx) => (
            <div
              key={idx}
              className={cn(
                'whitespace-pre px-2.5',
                line.startsWith('+') && 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200',
                line.startsWith('-') && 'bg-rose-500/10 text-rose-900 dark:text-rose-200',
                !line.startsWith('+') && !line.startsWith('-') && 'text-muted-foreground'
              )}
            >
              {line || ' '}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
