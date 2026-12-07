import type { GitDiffLineAttribution } from '@cowoo/shared'
import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { useComposerDiffRefsStore } from '@/state/composer-diff-refs'
import { useWorkspaceStore } from '@/state/workspace-store'
import { authorAccentClass } from './diff-selection-routing'

export function GitDiffHunkHeader({
  projectId,
  header,
  hunkLabel,
  attribution,
  setRef
}: {
  readonly projectId: string
  readonly header: string
  readonly hunkLabel: string
  readonly attribution: GitDiffLineAttribution | null
  setRef(el: HTMLDivElement | null): void
}) {
  const { t } = useTranslation()

  const originText = attribution
    ? attribution.isDirectThread
      ? t('diff.originDirect', 'Direct chat')
      : (attribution.threadTitle ?? t('diff.originThread', 'Thread'))
    : null

  return (
    <div
      ref={setRef}
      className="flex flex-wrap items-center justify-between gap-2 border-y border-border/70 bg-brand-soft/60 px-2.5 py-1 text-[11px] text-brand-text"
    >
      <span className="min-w-0 truncate">{header}</span>
      <div className="flex shrink-0 items-center gap-2 font-sans">
        {attribution?.authorKind === 'agent' && attribution.agentName && (
          <button
            type="button"
            disabled={!attribution.threadId}
            onClick={() => {
              if (!attribution.threadId) return
              useWorkspaceStore.getState().selectThread(projectId, attribution.threadId)
              if (attribution.messageId) {
                useComposerDiffRefsStore
                  .getState()
                  .jumpToMessage(attribution.threadId, attribution.messageId)
              }
            }}
            className="inline-flex items-center gap-1 rounded-full border border-brand/35 bg-background/80 px-2 py-0.5 text-[10.5px] font-medium text-foreground transition-colors hover:bg-background disabled:cursor-default"
          >
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                authorAccentClass(attribution.agentId)
              )}
            />
            <span>@{attribution.agentName}</span>
            {originText && <span className="text-muted-foreground">· {originText}</span>}
            {attribution.threadId && <ArrowUpRight className="size-3 text-brand-text" />}
          </button>
        )}
        <span className="text-[10.5px] opacity-80">{hunkLabel}</span>
      </div>
    </div>
  )
}
