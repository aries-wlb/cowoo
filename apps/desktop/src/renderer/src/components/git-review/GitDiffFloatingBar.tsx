import { CornerDownLeft, MessageSquare } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DiffRoutingOption } from './diff-selection-routing'

export function GitDiffFloatingBar({
  rangeLabel,
  primaryRoute,
  authorCount,
  onOpenInlineAsk,
  onAddToComposer
}: {
  readonly rangeLabel: string
  readonly primaryRoute: DiffRoutingOption | undefined
  readonly authorCount: number
  onOpenInlineAsk(): void
  onAddToComposer(): void
}) {
  const { t } = useTranslation()

  const authorBadge = primaryRoute?.isAuthorMatch
    ? authorCount > 1
      ? t('diff.selectionMultiAuthors', {
          count: authorCount,
          defaultValue: '{{count}} authors'
        })
      : `@${primaryRoute.agentName}`
    : null

  return (
    <div
      role="toolbar"
      aria-label={t('diff.selectionActions', 'Diff selection actions')}
      onPointerDown={(e) => e.stopPropagation()}
      className="my-1.5 ml-10 mr-3 inline-flex max-w-[calc(100%-3rem)] flex-wrap items-center gap-1 rounded-lg border border-brand/45 bg-popover p-1 font-sans text-[11px] shadow-md"
    >
      <span className="flex items-center gap-1.5 border-r border-border/80 px-1.5 font-mono text-[10.5px] text-brand-text">
        <span>{rangeLabel}</span>
        {authorBadge && (
          <span className="rounded bg-brand-soft px-1.5 py-0.5 font-sans text-[10px] font-medium">
            {authorBadge}
          </span>
        )}
      </span>

      <button
        type="button"
        onClick={onOpenInlineAsk}
        className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <MessageSquare className="size-3" />
        <span>{t('diff.askAction', 'Ask')}</span>
        <kbd className="ml-0.5 font-mono text-[9.5px] opacity-80">⌘K</kbd>
      </button>

      <button
        type="button"
        onClick={onAddToComposer}
        className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-1 font-medium text-secondary-foreground transition-colors hover:bg-accent"
      >
        <CornerDownLeft className="size-3" />
        <span>{t('diff.addToComposer', 'Add to composer')}</span>
        <kbd className="ml-0.5 font-mono text-[9.5px] opacity-70">⌘L</kbd>
      </button>
    </div>
  )
}
