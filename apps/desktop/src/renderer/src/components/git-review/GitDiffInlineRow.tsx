import type { GitDiffLineAttribution } from '@cowoo/shared'
import { MessageSquare } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { useComposerDiffRefsStore } from '@/state/composer-diff-refs'
import { useWorkspaceStore } from '@/state/workspace-store'
import type { DiffLine, WordSegment } from './diff-patch-parser'
import { authorAccentClass } from './diff-selection-routing'
import { renderWordSegments } from './GitDiffSplitRow'
import type { AskedLineMarker } from './use-diff-line-selection'

export function GitDiffInlineRow({
  projectId,
  hunkIdx,
  idx,
  line,
  segs,
  selected,
  attr,
  marker,
  onJumpToLine,
  onLinePointerDown,
  onLinePointerEnter
}: {
  readonly projectId: string
  readonly hunkIdx: number
  readonly idx: number
  readonly line: DiffLine
  readonly segs: readonly WordSegment[] | undefined
  readonly selected: boolean
  readonly attr: GitDiffLineAttribution | null
  readonly marker: AskedLineMarker | undefined
  onJumpToLine(line: number): void
  onLinePointerDown(hunkIndex: number, side: 'inline', lineIdx: number, shiftKey: boolean): void
  onLinePointerEnter(hunkIndex: number, side: 'inline', lineIdx: number): void
}) {
  const { t } = useTranslation()
  const targetLine = line.newLine ?? line.oldLine
  const numClass = cn(
    'w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground outline-none hover:text-foreground',
    selected && 'font-semibold text-brand-text'
  )

  return (
    <div
      data-diff-hunk={hunkIdx}
      data-diff-side="inline"
      data-diff-idx={idx}
      className={cn(
        'flex min-h-[20px] items-stretch',
        line.kind === 'add' && 'bg-emerald-500/10 text-emerald-950 dark:text-emerald-100',
        line.kind === 'del' && 'bg-rose-500/10 text-rose-950 dark:text-rose-100',
        selected && 'diff-row-selected'
      )}
    >
      <span
        className={cn(
          'w-1 shrink-0',
          !selected && attr?.authorKind === 'agent'
            ? authorAccentClass(attr.agentId)
            : 'bg-transparent'
        )}
      />
      {[line.oldLine, line.newLine].map((num, col) => (
        <button
          key={col}
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            onLinePointerDown(hunkIdx, 'inline', idx, e.shiftKey)
          }}
          onPointerEnter={() => onLinePointerEnter(hunkIdx, 'inline', idx)}
          onDoubleClick={() => targetLine != null && onJumpToLine(targetLine)}
          className={numClass}
        >
          {num ?? ''}
        </button>
      ))}
      <span
        className={cn(
          'w-4 shrink-0 select-none text-center font-semibold',
          line.kind === 'add' && 'text-emerald-600 dark:text-emerald-400',
          line.kind === 'del' && 'text-rose-600 dark:text-rose-400'
        )}
      >
        {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '}
      </span>
      <span className="select-text flex-1 whitespace-pre pr-3">
        {segs
          ? renderWordSegments(
              segs,
              line.kind === 'add' ? 'rounded-xs bg-emerald-500/25' : 'rounded-xs bg-rose-500/25'
            )
          : line.content || ' '}
      </span>
      {marker && (
        <button
          type="button"
          onClick={() => {
            useWorkspaceStore.getState().selectThread(projectId, marker.threadId)
            useComposerDiffRefsStore.getState().jumpToMessage(marker.threadId, marker.messageId)
          }}
          className="mr-2 inline-flex shrink-0 items-center gap-1 self-center rounded-full border border-brand/40 bg-brand-soft px-1.5 py-px font-sans text-[10px] font-medium text-brand-text hover:underline"
        >
          <MessageSquare className="size-2.5" />
          <span>{t('diff.askedMarker', 'Asked')}</span>
        </button>
      )}
    </div>
  )
}
