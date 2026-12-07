import type { EditorView } from '@codemirror/view'
import { FileDiff, X } from 'lucide-react'
import { memo, useEffect, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { EMPTY_DIFF_REFS, useComposerDiffRefsStore } from '@/state/composer-diff-refs'
import { useUiShellStore } from '@/state/ui-shell-store'

export const ComposerDiffRefStrip = memo(function ComposerDiffRefStrip({
  projectId,
  threadId,
  draftKey,
  editor
}: {
  readonly projectId: string
  readonly threadId: string
  readonly draftKey: string
  readonly editor: RefObject<EditorView | null>
}) {
  const { t } = useTranslation()
  const refs = useComposerDiffRefsStore((s) => s.refsByDraft[draftKey] ?? EMPTY_DIFF_REFS)
  const focusTarget = useComposerDiffRefsStore((s) => s.focusTarget)

  useEffect(() => {
    if (focusTarget?.draftKey === draftKey) editor.current?.focus()
  }, [focusTarget, draftKey, editor])

  if (refs.length === 0) return null

  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 px-0.5">
      {refs.map((ref) => {
        const fileName = ref.path.split('/').pop() ?? ref.path
        const range =
          ref.startLine === ref.endLine ? `L${ref.startLine}` : `L${ref.startLine}-${ref.endLine}`
        return (
          <div
            key={ref.id}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-brand/35 bg-brand-soft px-2 py-0.5 text-[11px] text-brand-text"
          >
            <button
              type="button"
              title={`${ref.repoName}/${ref.path} ${range}`}
              onClick={() => {
                useUiShellStore.getState().openTool({
                  kind: 'git-diff',
                  projectId,
                  threadId: ref.originThreadId ?? threadId,
                  repoId: ref.repoId,
                  repoName: ref.repoName,
                  path: ref.path,
                  section: ref.section
                })
              }}
              className="inline-flex min-w-0 items-center gap-1 font-mono hover:underline"
            >
              <FileDiff className="size-3 shrink-0" />
              <span className="truncate">{fileName}</span>
              <span className="shrink-0 opacity-85">{range}</span>
              {ref.additions > 0 && (
                <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                  +{ref.additions}
                </span>
              )}
              {ref.deletions > 0 && (
                <span className="shrink-0 text-rose-600 dark:text-rose-400">-{ref.deletions}</span>
              )}
            </button>
            <button
              type="button"
              aria-label={t('diff.removeRef', 'Remove diff reference')}
              onClick={() => useComposerDiffRefsStore.getState().removeDiffRef(draftKey, ref.id)}
              className="ml-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded hover:bg-background/60"
            >
              <X className="size-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
})
