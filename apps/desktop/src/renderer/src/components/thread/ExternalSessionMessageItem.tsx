import type { ExternalSessionSourceKind, SessionTurn } from '@cowoo/shared'
import { ChevronRight } from 'lucide-react'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileMarkdown } from '@/components/files/FileMarkdown'
import { cn } from '@/lib/class-names'
import { SessionSourceIcon, sessionGroupLabel } from './SessionSourceIcon'
import { sessionSourceToGroup } from '@cowoo/shared'

interface ExternalSessionMessageItemProps {
  readonly projectId: string
  readonly source: ExternalSessionSourceKind
  readonly turn: SessionTurn
  readonly workspaceCwd: string | null
}

export const ExternalSessionMessageItem = memo(function ExternalSessionMessageItem({
  projectId,
  source,
  turn,
  workspaceCwd
}: ExternalSessionMessageItemProps) {
  const { t } = useTranslation()
  const [stepsExpanded, setStepsExpanded] = useState(false)
  const timeText = turn.timestamp
    ? new Date(turn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  if (turn.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] select-text rounded-2xl bg-muted px-4 py-2.5 text-[13.5px] leading-relaxed text-foreground">
          <div className="whitespace-pre-wrap break-words">{turn.content}</div>
          {timeText && (
            <div className="mt-1 text-right text-[11px] text-muted-foreground">{timeText}</div>
          )}
        </div>
      </div>
    )
  }

  const groupLabel = sessionGroupLabel(sessionSourceToGroup(source))

  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted/60 text-muted-foreground">
        <SessionSourceIcon source={source} className="size-3.5" />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">{groupLabel}</span>
          {timeText && <span className="text-muted-foreground">{timeText}</span>}
        </div>

        {turn.steps.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setStepsExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <ChevronRight
                className={cn(
                  'size-3.5 transition-transform duration-150',
                  stepsExpanded && 'rotate-90'
                )}
              />
              <span>
                {t('externalSessions.stepsSummary', '{{count}} steps', {
                  count: turn.steps.length
                })}
              </span>
            </button>
            {stepsExpanded && (
              <ul className="mt-1.5 space-y-1 rounded-lg border border-border/70 bg-muted/25 p-2.5 text-xs text-muted-foreground">
                {turn.steps.map((step, idx) => (
                  <li key={`${step.name}-${idx}`} className="flex items-baseline gap-2">
                    <span className="shrink-0 font-mono text-[11px] font-medium text-foreground">
                      {step.name}
                    </span>
                    {step.summary && <span className="truncate">{step.summary}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {turn.content && (
          <div className="select-text text-[13.5px] leading-relaxed text-foreground">
            <FileMarkdown
              text={turn.content}
              path={workspaceCwd ?? ''}
              projectId={projectId}
              threadId={null}
            />
          </div>
        )}
      </div>
    </div>
  )
})
