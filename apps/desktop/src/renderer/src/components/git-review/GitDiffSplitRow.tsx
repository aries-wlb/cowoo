import type { GitDiffLineAttribution } from '@cowoo/shared'
import { cn } from '@/lib/class-names'
import type { DiffLine, WordSegment } from './diff-patch-parser'
import { authorAccentClass } from './diff-selection-routing'

export function renderWordSegments(segments: readonly WordSegment[], highlightClass: string) {
  return segments.map((seg, idx) =>
    seg.changed ? (
      <span key={idx} className={highlightClass}>
        {seg.text}
      </span>
    ) : (
      <span key={idx}>{seg.text}</span>
    )
  )
}

export function GitDiffSplitRow({
  hunkIndex,
  left,
  leftIdx,
  leftSelected,
  leftAttr,
  right,
  rightIdx,
  rightSelected,
  rightAttr,
  pair,
  onJumpToLine,
  onLinePointerDown,
  onLinePointerEnter
}: {
  readonly hunkIndex: number
  readonly left: DiffLine | null
  readonly leftIdx: number | null
  readonly leftSelected: boolean
  readonly leftAttr: GitDiffLineAttribution | null
  readonly right: DiffLine | null
  readonly rightIdx: number | null
  readonly rightSelected: boolean
  readonly rightAttr: GitDiffLineAttribution | null
  readonly pair: { oldSegments: WordSegment[]; newSegments: WordSegment[] } | null
  onJumpToLine(line: number): void
  onLinePointerDown(
    hunkIndex: number,
    side: 'old' | 'new',
    lineIdx: number,
    shiftKey: boolean
  ): void
  onLinePointerEnter(hunkIndex: number, side: 'old' | 'new', lineIdx: number): void
}) {
  return (
    <>
      <div
        data-diff-hunk={hunkIndex}
        data-diff-side="old"
        data-diff-idx={leftIdx ?? undefined}
        className={cn(
          'flex min-h-[20px] min-w-0',
          left?.kind === 'del' && 'bg-rose-500/10 text-rose-950 dark:text-rose-100',
          !left && 'bg-muted/35',
          leftSelected && 'diff-row-selected'
        )}
      >
        <span
          className={cn(
            'w-1 shrink-0',
            !leftSelected && leftAttr?.authorKind === 'agent'
              ? authorAccentClass(leftAttr.agentId)
              : 'bg-transparent'
          )}
        />
        <button
          type="button"
          disabled={leftIdx == null || left?.oldLine == null}
          onPointerDown={(e) => {
            if (leftIdx == null) return
            e.preventDefault()
            onLinePointerDown(hunkIndex, 'old', leftIdx, e.shiftKey)
          }}
          onPointerEnter={() => leftIdx != null && onLinePointerEnter(hunkIndex, 'old', leftIdx)}
          onDoubleClick={() => left?.oldLine != null && onJumpToLine(left.oldLine)}
          className={cn(
            'w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground outline-none hover:text-foreground',
            leftSelected && 'font-semibold text-brand-text'
          )}
        >
          {left?.oldLine ?? ''}
        </button>
        <span className="select-text min-w-0 flex-1 overflow-x-auto whitespace-pre px-2 [scrollbar-width:none]">
          {pair
            ? renderWordSegments(pair.oldSegments, 'rounded-xs bg-rose-500/25')
            : (left?.content ?? ' ')}
        </span>
      </div>

      <div
        data-diff-hunk={hunkIndex}
        data-diff-side="new"
        data-diff-idx={rightIdx ?? undefined}
        className={cn(
          'flex min-h-[20px] min-w-0',
          right?.kind === 'add' && 'bg-emerald-500/10 text-emerald-950 dark:text-emerald-100',
          !right && 'bg-muted/35',
          rightSelected && 'diff-row-selected'
        )}
      >
        <span
          className={cn(
            'w-1 shrink-0',
            !rightSelected && rightAttr?.authorKind === 'agent'
              ? authorAccentClass(rightAttr.agentId)
              : 'bg-transparent'
          )}
        />
        <button
          type="button"
          disabled={rightIdx == null || right?.newLine == null}
          onPointerDown={(e) => {
            if (rightIdx == null) return
            e.preventDefault()
            onLinePointerDown(hunkIndex, 'new', rightIdx, e.shiftKey)
          }}
          onPointerEnter={() => rightIdx != null && onLinePointerEnter(hunkIndex, 'new', rightIdx)}
          onDoubleClick={() => right?.newLine != null && onJumpToLine(right.newLine)}
          className={cn(
            'w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground outline-none hover:text-foreground',
            rightSelected && 'font-semibold text-brand-text'
          )}
        >
          {right?.newLine ?? ''}
        </button>
        <span className="select-text min-w-0 flex-1 overflow-x-auto whitespace-pre px-2 [scrollbar-width:none]">
          {pair
            ? renderWordSegments(pair.newSegments, 'rounded-xs bg-emerald-500/25')
            : (right?.content ?? ' ')}
        </span>
      </div>
    </>
  )
}
