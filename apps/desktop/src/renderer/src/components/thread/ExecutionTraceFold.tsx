import type { MessageStep } from '@cowoo/shared'
import { Check, ChevronRight, Loader2, X } from 'lucide-react'
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { buildTraceSummary, formatDuration, formatToolStepLabel } from './step-summary-formatter'

interface ExecutionTraceFoldProps {
  readonly steps: readonly MessageStep[]
  readonly streaming: boolean
  readonly renderReply: (text: string) => ReactNode
  readonly startedAt: number
  readonly completedAt: number | null
}

type ToolStep = Extract<MessageStep, { kind: 'tool' }>

function ToolTraceRow({ step }: { readonly step: ToolStep }) {
  const [showOutput, setShowOutput] = useState(false)
  const { t } = useTranslation()
  const label = formatToolStepLabel(step, t)
  const hasOutput = Boolean(step.output?.trim())

  return (
    <li className="space-y-1">
      <div className="flex items-center gap-2 text-[12.5px] leading-snug text-muted-foreground">
        {step.status === 'running' ? (
          <Loader2 className="size-3 shrink-0 animate-spin text-status-working" />
        ) : step.status === 'ok' ? (
          <Check className="size-3 shrink-0 text-muted-foreground/70" />
        ) : (
          <X className="size-3 shrink-0 text-destructive" />
        )}
        {hasOutput ? (
          <button
            type="button"
            onClick={() => setShowOutput((prev) => !prev)}
            className="truncate text-left transition hover:text-foreground"
          >
            {label}
          </button>
        ) : (
          <span className="truncate">{label}</span>
        )}
      </div>

      {showOutput && step.output && (
        <pre className="ml-5 max-h-32 overflow-auto rounded-md bg-muted/60 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
          {step.output.slice(0, 800)}
        </pre>
      )}
    </li>
  )
}

function LiveTurnDuration({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  return (
    <span role="timer" className="tabular-nums">
      {formatDuration(now - startedAt)}
    </span>
  )
}

export const ExecutionTraceFold = memo(function ExecutionTraceFold({
  renderReply,
  steps,
  streaming,
  startedAt,
  completedAt
}: ExecutionTraceFoldProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)

  const trace = useMemo(() => {
    const latest = steps.findLastIndex((step) => step.kind === 'text')
    return steps.filter(
      (step, index) => step.kind === 'tool' || (step.kind === 'text' && index !== latest)
    )
  }, [steps])

  const summary = useMemo(() => buildTraceSummary(steps, streaming, t), [steps, streaming, t])

  const expandable = trace.length > 0
  if (!streaming && !summary && completedAt === null && !expandable) return null
  const Header = expandable ? 'button' : 'div'

  return (
    <div className="py-0.5">
      <Header
        {...(expandable && {
          type: 'button' as const,
          'aria-expanded': expanded,
          onClick: () => setExpanded((prev) => !prev)
        })}
        className="group inline-flex max-w-full items-center gap-1.5 text-left text-[13px] text-muted-foreground transition hover:text-foreground"
      >
        {streaming ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          expandable && (
            <ChevronRight
              className={cn(
                'size-3.5 shrink-0 text-muted-foreground/75 transition-transform duration-150',
                expanded && 'rotate-90'
              )}
            />
          )
        )}
        {summary && <span className="truncate">{summary}</span>}
        {summary && (streaming || completedAt !== null) && <span aria-hidden="true">·</span>}
        {streaming ? (
          <LiveTurnDuration startedAt={startedAt} />
        ) : (
          completedAt !== null && (
            <span className="tabular-nums">
              {t('trace.workDuration', { duration: formatDuration(completedAt - startedAt) })}
            </span>
          )
        )}
      </Header>

      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-150 ease-out',
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          {expanded && trace.length > 0 && (
            <ul className="mt-1.5 ml-1.5 space-y-1.5 border-l border-border pl-3">
              {trace.map((step, index) =>
                step.kind === 'tool' ? (
                  <ToolTraceRow key={step.toolCallId} step={step} />
                ) : (
                  step.kind === 'text' && (
                    <li
                      key={`text-${index}`}
                      className="prose-cowoo select-text break-words text-[13px] text-muted-foreground"
                    >
                      {renderReply(step.text)}
                    </li>
                  )
                )
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
})
