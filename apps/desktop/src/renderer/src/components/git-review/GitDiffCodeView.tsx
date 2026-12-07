import type { GitChangeSection, GitDiffLineAttribution } from '@cowoo/shared'
import { Check } from 'lucide-react'
import { memo, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { DiffHunk } from './diff-patch-parser'
import { GitDiffFloatingBar } from './GitDiffFloatingBar'
import { GitDiffHunkBlock } from './GitDiffHunkBlock'
import { GitDiffInlineAskCard } from './GitDiffInlineAskCard'
import { useDiffLineSelection } from './use-diff-line-selection'

interface GitDiffCodeViewProps {
  readonly projectId: string
  readonly threadId: string
  readonly repoId: string
  readonly repoName: string
  readonly path: string
  readonly section: GitChangeSection
  readonly hunks: readonly DiffHunk[]
  readonly lineAttributions: readonly GitDiffLineAttribution[] | undefined
  readonly mode: 'inline' | 'split'
  readonly hunkRefs: RefObject<(HTMLDivElement | null)[]>
  onJumpToLine(line: number): void
}

export const GitDiffCodeView = memo(function GitDiffCodeView({
  projectId,
  threadId,
  repoId,
  repoName,
  path,
  section,
  hunks,
  lineAttributions,
  mode,
  hunkRefs,
  onJumpToLine
}: GitDiffCodeViewProps) {
  const { t } = useTranslation()
  const sel = useDiffLineSelection({
    projectId,
    threadId,
    repoId,
    repoName,
    path,
    section,
    hunks,
    lineAttributions
  })

  const fileName = path.split('/').pop() ?? path
  const rangeLabel = sel.activeQuote
    ? sel.activeQuote.startLine === sel.activeQuote.endLine
      ? `L${sel.activeQuote.startLine}`
      : `L${sel.activeQuote.startLine}-${sel.activeQuote.endLine}`
    : ''
  const authorCount = sel.routingOptions.filter((o) => o.isAuthorMatch).length

  const renderSelectionAction = () => {
    if (!sel.selection || !sel.activeQuote) return null
    if (!sel.inlineAskOpen) {
      return (
        <GitDiffFloatingBar
          rangeLabel={rangeLabel}
          primaryRoute={sel.activeOption}
          authorCount={authorCount}
          onOpenInlineAsk={() => sel.setInlineAskOpen(true)}
          onAddToComposer={sel.handleAddToComposer}
        />
      )
    }
    return (
      <GitDiffInlineAskCard
        fileName={fileName}
        rangeLabel={rangeLabel}
        additions={sel.activeQuote.additions}
        deletions={sel.activeQuote.deletions}
        options={sel.routingOptions}
        selectedOptionKey={sel.activeOption?.key ?? ''}
        submitting={sel.submitting}
        onSelectOption={sel.setSelectedOptionKey}
        onCancel={sel.clearSelection}
        onSubmit={sel.handleSubmitInlineAsk}
      />
    )
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-auto bg-background font-mono text-[11.5px] leading-[1.55]">
      {sel.addedToast && (
        <div className="pointer-events-none sticky top-2 z-20 mx-3 mb-1 flex justify-end">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-popover px-2.5 py-1 font-sans text-[11px] font-medium text-emerald-600 shadow-sm dark:text-emerald-400">
            <Check className="size-3" />
            <span>
              {t('diff.addedToComposerToast', {
                target: sel.addedToast,
                defaultValue: 'Added to {{target}}'
              })}
            </span>
          </span>
        </div>
      )}

      {hunks.map((hunk, hunkIdx) => (
        <GitDiffHunkBlock
          key={`${hunk.index}-${hunk.header}`}
          projectId={projectId}
          hunkIdx={hunkIdx}
          hunk={hunk}
          lineAttributions={lineAttributions}
          mode={mode}
          selection={sel.selection?.hunkIndex === hunkIdx ? sel.selection : null}
          askedMarkers={sel.askedMarkers}
          renderSelectionAction={renderSelectionAction}
          setRef={(el) => {
            hunkRefs.current[hunkIdx] = el
          }}
          hunkLabel={t('diff.hunkProgress', {
            current: hunkIdx + 1,
            total: hunks.length,
            defaultValue: 'Hunk {{current}} / {{total}}'
          })}
          onJumpToLine={onJumpToLine}
          onLinePointerDown={sel.handleLinePointerDown}
          onLinePointerEnter={sel.handleLinePointerEnter}
          onTextSelectionMouseUp={sel.handleTextSelectionMouseUp}
        />
      ))}
    </div>
  )
})
