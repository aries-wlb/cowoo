import { Send, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { DiffRoutingOption } from './diff-selection-routing'

export function GitDiffInlineAskCard({
  fileName,
  rangeLabel,
  additions,
  deletions,
  options,
  selectedOptionKey,
  submitting,
  onSelectOption,
  onCancel,
  onSubmit
}: {
  readonly fileName: string
  readonly rangeLabel: string
  readonly additions: number
  readonly deletions: number
  readonly options: readonly DiffRoutingOption[]
  readonly selectedOptionKey: string
  readonly submitting: boolean
  onSelectOption(key: string): void
  onCancel(): void
  onSubmit(question: string): Promise<void>
}) {
  const { t } = useTranslation()
  const [question, setQuestion] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  const activeOption = options.find((o) => o.key === selectedOptionKey) ?? options[0]

  const submit = async () => {
    const trimmed = question.trim()
    if (!trimmed || submitting || !activeOption) return
    await onSubmit(trimmed)
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="my-2 ml-8 mr-4 overflow-hidden rounded-lg border border-brand/50 bg-popover font-sans shadow-lg ring-2 ring-brand-soft"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/45 px-2.5 py-1.5 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5 font-mono">
          <span className="truncate font-medium text-foreground">{fileName}</span>
          <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10.5px] text-brand-text">
            {rangeLabel}
          </span>
          {additions > 0 && (
            <span className="text-emerald-600 dark:text-emerald-400">+{additions}</span>
          )}
          {deletions > 0 && <span className="text-rose-600 dark:text-rose-400">-{deletions}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          {options.length > 0 && (
            <select
              aria-label={t('diff.routeTargetLabel', 'Target conversation and agent')}
              value={activeOption?.key ?? ''}
              onChange={(e) => onSelectOption(e.target.value)}
              disabled={submitting}
              className="max-w-[230px] truncate rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground outline-none focus:border-ring"
            >
              {options.map((opt) => {
                const origin = opt.isDirectThread
                  ? t('diff.originDirect', 'Direct chat')
                  : opt.threadTitle
                const matchSuffix =
                  opt.isAuthorMatch && opt.linesMatched > 0
                    ? ` · ${t('diff.authorLinesCount', { count: opt.linesMatched, defaultValue: '{{count}}L' })}`
                    : ''
                return (
                  <option key={opt.key} value={opt.key}>
                    {`${origin} · @${opt.agentName}${matchSuffix}`}
                  </option>
                )
              })}
            </select>
          )}
          <button
            type="button"
            title={t('common.cancel', 'Cancel')}
            aria-label={t('common.cancel', 'Cancel')}
            onClick={onCancel}
            className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2.5">
        <textarea
          ref={textareaRef}
          rows={2}
          value={question}
          disabled={submitting}
          placeholder={t(
            'diff.inlineAskPlaceholder',
            'Ask about these selected changes… (⌘↵ to send)'
          )}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              e.preventDefault()
              onCancel()
              return
            }
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              void submit()
            }
          }}
          className="block field-sizing-content max-h-36 min-h-[52px] w-full resize-none overflow-y-auto rounded-md border border-border bg-background px-2.5 py-1.5 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground outline-none focus:border-ring"
        />

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[10.5px] text-muted-foreground">
            {activeOption && !activeOption.isCurrentThread
              ? t('diff.willSwitchThread', {
                  title: activeOption.isDirectThread
                    ? `@${activeOption.agentName}`
                    : activeOption.threadTitle,
                  defaultValue: 'Will route to {{title}}'
                })
              : t('diff.inlineAskHint', 'Selected diff lines are attached automatically')}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="xs" variant="ghost" disabled={submitting} onClick={onCancel}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              size="xs"
              disabled={!question.trim() || submitting || !activeOption}
              onClick={() => void submit()}
              className="gap-1"
            >
              <Send className="size-3" />
              <span>{t('diff.askNow', 'Ask now')}</span>
              <kbd className="font-mono text-[9.5px] opacity-80">⌘↵</kbd>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
