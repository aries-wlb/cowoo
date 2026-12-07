import type { GitDiffLineAttribution } from '@cowoo/shared'
import { Fragment, memo, useMemo } from 'react'
import {
  buildSplitRows,
  computeWordDiffPair,
  type DiffHunk,
  type DiffLine,
  type WordSegment
} from './diff-patch-parser'
import { findLineAttribution, resolveHunkPrimaryAttribution } from './diff-selection-routing'
import { GitDiffHunkHeader } from './GitDiffHunkHeader'
import { GitDiffInlineRow } from './GitDiffInlineRow'
import { GitDiffSplitRow } from './GitDiffSplitRow'
import type { AskedLineMarker } from './use-diff-line-selection'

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

export const GitDiffHunkBlock = memo(function GitDiffHunkBlock({
  projectId,
  hunkIdx,
  hunk,
  lineAttributions,
  mode,
  selection,
  askedMarkers,
  renderSelectionAction,
  setRef,
  hunkLabel,
  onJumpToLine,
  onLinePointerDown,
  onLinePointerEnter,
  onTextSelectionMouseUp
}: {
  readonly projectId: string
  readonly hunkIdx: number
  readonly hunk: DiffHunk
  readonly lineAttributions: readonly GitDiffLineAttribution[] | undefined
  readonly mode: 'inline' | 'split'
  readonly selection: { side: 'inline' | 'old' | 'new'; startIdx: number; endIdx: number } | null
  readonly askedMarkers: Record<string, AskedLineMarker>
  renderSelectionAction(): React.ReactNode
  setRef(el: HTMLDivElement | null): void
  readonly hunkLabel: string
  onJumpToLine(line: number): void
  onLinePointerDown(
    hunkIndex: number,
    side: 'inline' | 'old' | 'new',
    lineIdx: number,
    shiftKey: boolean
  ): void
  onLinePointerEnter(hunkIndex: number, side: 'inline' | 'old' | 'new', lineIdx: number): void
  onTextSelectionMouseUp(hunkIndex: number, side: 'inline' | 'old' | 'new'): void
}) {
  const inlineWords = useMemo(
    () => (mode === 'inline' ? pairInlineWordDiffs(hunk.lines) : null),
    [hunk.lines, mode]
  )
  const splitRows = useMemo(
    () => (mode === 'split' ? buildSplitRows(hunk.lines) : []),
    [hunk.lines, mode]
  )
  const lineIndexMap = useMemo(() => new Map(hunk.lines.map((l, i) => [l, i])), [hunk.lines])
  const hunkAttr = useMemo(
    () => resolveHunkPrimaryAttribution(hunk, lineAttributions),
    [hunk, lineAttributions]
  )

  const selFrom = selection ? Math.min(selection.startIdx, selection.endIdx) : -1
  const selTo = selection ? Math.max(selection.startIdx, selection.endIdx) : -1

  return (
    <div>
      <GitDiffHunkHeader
        projectId={projectId}
        header={hunk.header}
        hunkLabel={hunkLabel}
        attribution={hunkAttr}
        setRef={setRef}
      />

      {mode === 'inline' ? (
        <div className="min-w-max" onMouseUp={() => onTextSelectionMouseUp(hunkIdx, 'inline')}>
          {hunk.lines.map((line, idx) => {
            const selected = selection?.side === 'inline' && idx >= selFrom && idx <= selTo
            return (
              <Fragment key={idx}>
                <GitDiffInlineRow
                  projectId={projectId}
                  hunkIdx={hunkIdx}
                  idx={idx}
                  line={line}
                  segs={inlineWords?.get(idx)}
                  selected={selected}
                  attr={findLineAttribution(line, lineAttributions)}
                  marker={askedMarkers[`${hunkIdx}:${idx}`]}
                  onJumpToLine={onJumpToLine}
                  onLinePointerDown={onLinePointerDown}
                  onLinePointerEnter={onLinePointerEnter}
                />
                {selected && idx === selTo && renderSelectionAction()}
              </Fragment>
            )
          })}
        </div>
      ) : (
        <div
          className="grid grid-cols-2 divide-x divide-border"
          onMouseUp={(e) => {
            const side = (e.target as HTMLElement | null)
              ?.closest('[data-diff-side]')
              ?.getAttribute('data-diff-side')
            if (side === 'old' || side === 'new') onTextSelectionMouseUp(hunkIdx, side)
          }}
        >
          {splitRows.map((row, idx) => {
            const leftIdx = row.left ? (lineIndexMap.get(row.left) ?? null) : null
            const rightIdx = row.right ? (lineIndexMap.get(row.right) ?? null) : null
            const leftSel =
              selection?.side === 'old' && leftIdx != null && leftIdx >= selFrom && leftIdx <= selTo
            const rightSel =
              selection?.side === 'new' &&
              rightIdx != null &&
              rightIdx >= selFrom &&
              rightIdx <= selTo
            const pair =
              row.left?.kind === 'del' && row.right?.kind === 'add'
                ? computeWordDiffPair(row.left.content, row.right.content)
                : null
            return (
              <Fragment key={idx}>
                <GitDiffSplitRow
                  hunkIndex={hunkIdx}
                  left={row.left}
                  leftIdx={leftIdx}
                  leftSelected={leftSel}
                  leftAttr={row.left ? findLineAttribution(row.left, lineAttributions) : null}
                  right={row.right}
                  rightIdx={rightIdx}
                  rightSelected={rightSel}
                  rightAttr={row.right ? findLineAttribution(row.right, lineAttributions) : null}
                  pair={pair}
                  onJumpToLine={onJumpToLine}
                  onLinePointerDown={onLinePointerDown}
                  onLinePointerEnter={onLinePointerEnter}
                />
                {((leftSel && leftIdx === selTo) || (rightSel && rightIdx === selTo)) && (
                  <div className="col-span-2 border-y border-border/50 bg-background">
                    {renderSelectionAction()}
                  </div>
                )}
              </Fragment>
            )
          })}
        </div>
      )}
    </div>
  )
})
