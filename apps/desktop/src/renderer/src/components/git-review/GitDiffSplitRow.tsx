import { cn } from '@/lib/class-names'
import type { DiffLine, WordSegment } from './diff-patch-parser'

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
  left,
  right,
  pair,
  onJumpToLine
}: {
  readonly left: DiffLine | null
  readonly right: DiffLine | null
  readonly pair: { oldSegments: WordSegment[]; newSegments: WordSegment[] } | null
  onJumpToLine(line: number): void
}) {
  return (
    <>
      <div
        className={cn(
          'flex min-h-[20px] min-w-0',
          left?.kind === 'del' && 'bg-rose-500/10',
          !left && 'bg-muted/35'
        )}
      >
        <button
          type="button"
          disabled={left?.oldLine == null}
          onClick={() => left?.oldLine != null && onJumpToLine(left.oldLine)}
          className="w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground hover:text-foreground"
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
        className={cn(
          'flex min-h-[20px] min-w-0',
          right?.kind === 'add' && 'bg-emerald-500/10',
          !right && 'bg-muted/35'
        )}
      >
        <button
          type="button"
          disabled={right?.newLine == null}
          onClick={() => right?.newLine != null && onJumpToLine(right.newLine)}
          className="w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground hover:text-foreground"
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
