import type { MessageStep } from '@cowoo/shared'
import { Check, ChevronDown, ChevronRight, Loader2, Terminal, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface ExecutionTraceFoldProps {
  readonly steps: readonly MessageStep[]
  readonly streaming: boolean
}

export function ExecutionTraceFold({ steps, streaming }: ExecutionTraceFoldProps) {
  const { t } = useTranslation()
  // Live turns start expanded so users see progress; completed turns auto-collapse into 1 line.
  const [expanded, setExpanded] = useState(streaming)

  useEffect(() => {
    setExpanded(streaming)
  }, [streaming])

  if (steps.length === 0) {
    return null
  }

  const toolSteps = steps.filter((step) => step.kind === 'tool')
  const summaryLabel =
    toolSteps.length > 0
      ? t('workspace.toolCallsSummary', '{{count}} tool calls', { count: toolSteps.length })
      : t('workspace.stepsSummary', '{{count}} steps', { count: steps.length })

  return (
    <div className="my-1.5 rounded-lg border border-border bg-muted/40 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-muted-foreground transition hover:text-foreground"
      >
        {expanded ? (
          <ChevronDown className="size-3.5 shrink-0" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0" />
        )}
        {streaming && <Loader2 className="size-3 shrink-0 animate-spin text-status-working" />}
        <span className="font-medium">
          {streaming ? t('workspace.running', 'Working...') : summaryLabel}
        </span>
      </button>

      {expanded && (
        <div className="space-y-1.5 border-t border-border px-3 py-2">
          {steps.map((step, index) => {
            if (step.kind === 'thinking') {
              return (
                <div
                  key={`think-${index}`}
                  className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-muted-foreground"
                >
                  {step.text}
                </div>
              )
            }

            return (
              <div
                key={step.toolCallId}
                className="flex items-start justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-foreground">
                    <Terminal className="size-3 shrink-0 text-muted-foreground" />
                    <span className="truncate">{step.name}</span>
                  </div>
                  {step.output && (
                    <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-muted-foreground">
                      {step.output.slice(0, 600)}
                    </pre>
                  )}
                </div>
                <span className="mt-0.5 shrink-0">
                  {step.status === 'running' ? (
                    <Loader2 className="size-3.5 animate-spin text-status-working" />
                  ) : step.status === 'ok' ? (
                    <Check className="size-3.5 text-status-ready" />
                  ) : (
                    <XCircle className="size-3.5 text-destructive" />
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
