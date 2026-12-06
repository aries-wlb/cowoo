import { memo, useMemo, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import {
  buildSplitRows,
  computeWordDiffPair,
  type DiffHunk,
  type DiffLine,
  type WordSegment
} from './diff-patch-parser'
import { GitDiffSplitRow, renderWordSegments } from './GitDiffSplitRow'

interface GitDiffCodeViewProps {
  readonly hunks: readonly DiffHunk[]
  readonly mode: 'inline' | 'split'
  readonly hunkRefs: RefObject<(HTMLDivElement | null)[]>
  onJumpToLine(line: number): void
}

function pairInlineWordDiffs(lines: readonly DiffLine[]): Map<number, WordSegment[]> {
  const map = new Map<number, WordSegment[]>()
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = lines[i]!
    const next = lines[i + 1]!
    if (cur.kind === 'del' && next.kind === 'add') {
      const { oldSegments, newSegments } = computeWordDiffPair(cur.content, next.content)
      map.set(i, oldSegments)
      map.set(i + 1, newSegments)
      i += 1
    }
  }
  return map
}

export const GitDiffCodeView = memo(function GitDiffCodeView({
  hunks,
  mode,
  hunkRefs,
  onJumpToLine
}: GitDiffCodeViewProps) {
  const { t } = useTranslation()

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-background font-mono text-[11.5px] leading-[1.55]">
      {hunks.map((hunk, hunkIdx) => (
        <HunkBlock
          key={`${hunk.index}-${hunk.header}`}
          hunk={hunk}
          mode={mode}
          setRef={(el) => {
            hunkRefs.current[hunkIdx] = el
          }}
          hunkLabel={t('diff.hunkProgress', {
            current: hunkIdx + 1,
            total: hunks.length,
            defaultValue: 'Hunk {{current}} / {{total}}'
          })}
          onJumpToLine={onJumpToLine}
        />
      ))}
    </div>
  )
})

const HunkBlock = memo(function HunkBlock({
  hunk,
  mode,
  setRef,
  hunkLabel,
  onJumpToLine
}: {
  readonly hunk: DiffHunk
  readonly mode: 'inline' | 'split'
  setRef(el: HTMLDivElement | null): void
  readonly hunkLabel: string
  onJumpToLine(line: number): void
}) {
  const inlineWords = useMemo(
    () => (mode === 'inline' ? pairInlineWordDiffs(hunk.lines) : null),
    [hunk.lines, mode]
  )
  const splitRows = useMemo(
    () => (mode === 'split' ? buildSplitRows(hunk.lines) : []),
    [hunk.lines, mode]
  )

  return (
    <div>
      <div
        ref={setRef}
        className="flex items-center justify-between gap-2 border-y border-border/70 bg-brand-soft/60 px-2.5 py-1 text-[11px] text-brand-text"
      >
        <span className="truncate">{hunk.header}</span>
        <span className="shrink-0 font-sans text-[10.5px] opacity-80">{hunkLabel}</span>
      </div>

      {mode === 'inline' ? (
        <div className="min-w-max">
          {hunk.lines.map((line, idx) => {
            const targetLine = line.newLine ?? line.oldLine
            const segs = inlineWords?.get(idx)
            return (
              <div
                key={idx}
                className={cn(
                  'flex min-h-[20px]',
                  line.kind === 'add' && 'bg-emerald-500/10 text-emerald-950 dark:text-emerald-100',
                  line.kind === 'del' && 'bg-rose-500/10 text-rose-950 dark:text-rose-100'
                )}
              >
                <button
                  type="button"
                  disabled={targetLine == null}
                  onClick={() => targetLine != null && onJumpToLine(targetLine)}
                  className="w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground hover:text-foreground"
                >
                  {line.oldLine ?? ''}
                </button>
                <button
                  type="button"
                  disabled={targetLine == null}
                  onClick={() => targetLine != null && onJumpToLine(targetLine)}
                  className="w-9 shrink-0 select-none border-r border-border/50 pr-1.5 text-right text-[10.5px] text-muted-foreground hover:text-foreground"
                >
                  {line.newLine ?? ''}
                </button>
                <span
                  className={cn(
                    'w-4 shrink-0 select-none text-center font-semibold',
                    line.kind === 'add' && 'text-emerald-600 dark:text-emerald-400',
                    line.kind === 'del' && 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '}
                </span>
                <span className="select-text whitespace-pre pr-3">
                  {segs
                    ? renderWordSegments(
                        segs,
                        line.kind === 'add'
                          ? 'rounded-xs bg-emerald-500/25'
                          : 'rounded-xs bg-rose-500/25'
                      )
                    : line.content || ' '}
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-border">
          {splitRows.map((row, idx) => {
            const pair =
              row.left?.kind === 'del' && row.right?.kind === 'add'
                ? computeWordDiffPair(row.left.content, row.right.content)
                : null
            return (
              <GitDiffSplitRow
                key={idx}
                left={row.left}
                right={row.right}
                pair={pair}
                onJumpToLine={onJumpToLine}
              />
            )
          })}
        </div>
      )}
    </div>
  )
})
