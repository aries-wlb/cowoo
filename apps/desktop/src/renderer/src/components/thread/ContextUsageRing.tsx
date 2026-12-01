import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/class-names'
import { EMPTY_MESSAGES, useThreadMessagesStore } from '@/state/thread-messages-store'

const RING_SIZE = 20
const RING_STROKE = 2.25
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const DEFAULT_CONTEXT_WINDOW = 200_000

function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(tokens >= 100_000 ? 0 : 1)}k`
  }
  return String(tokens)
}

interface ContextUsageRingProps {
  readonly threadId: string
  readonly agentId: string | null
  readonly contextWindow?: number
}

export const ContextUsageRing = memo(function ContextUsageRing({
  threadId,
  agentId,
  contextWindow = DEFAULT_CONTEXT_WINDOW
}: ContextUsageRingProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  // Return a serialized primitive so streaming text deltas never re-render the ring.
  const usageKey = useThreadMessagesStore((state) => {
    if (!agentId) {
      return '0:0:0'
    }
    const list = state.messagesByThread[threadId] ?? EMPTY_MESSAGES
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const msg = list[i]
      if (msg && msg.senderAgentId === agentId && msg.usage) {
        const input = msg.usage.inputTokens ?? 0
        const cacheRead = msg.usage.cacheReadTokens ?? 0
        const output = msg.usage.outputTokens ?? 0
        return `${input}:${cacheRead}:${output}`
      }
    }
    return '0:0:0'
  })

  const [inputTokens, cacheReadTokens, outputTokens] = usageKey.split(':').map(Number) as [
    number,
    number,
    number
  ]
  const usedTokens = inputTokens + cacheReadTokens
  const maxTokens = contextWindow > 0 ? contextWindow : DEFAULT_CONTEXT_WINDOW
  const rawPercent = maxTokens > 0 ? (usedTokens / maxTokens) * 100 : 0
  const percent = Math.min(100, Math.max(0, Math.round(rawPercent)))
  const strokeFraction = Math.min(1, Math.max(0, rawPercent / 100))
  const isWarning = percent >= 70 && percent < 85
  const isCritical = percent >= 85
  const readout = `${formatTokenCount(usedTokens)} / ${formatTokenCount(maxTokens)}`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('workspace.contextUsageLabel', 'Context window {{readout}}', {
            readout: `${readout} (${percent}%)`
          })}
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            'flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground',
            isWarning && 'text-status-working',
            isCritical && 'text-destructive'
          )}
        >
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            aria-hidden="true"
            className="-rotate-90"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={RING_STROKE}
              className="opacity-25"
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - strokeFraction)}
            />
          </svg>
        </button>
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="end"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="font-semibold text-foreground">
              {t('workspace.contextWindow', 'Context Window')}
            </span>
            <span className="tabular-nums text-muted-foreground">{readout}</span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                'h-full rounded-full bg-primary transition-all',
                isWarning && 'bg-status-working',
                isCritical && 'bg-destructive'
              )}
              style={{ width: `${Math.min(100, rawPercent)}%` }}
            />
          </div>

          <ul className="space-y-1.5 text-xs">
            <li className="flex items-center justify-between text-muted-foreground">
              <span>{t('workspace.contextUsedPercent', 'Used')}</span>
              <span className="tabular-nums font-medium text-foreground">{percent}%</span>
            </li>
            <li className="flex items-center justify-between text-muted-foreground">
              <span>{t('workspace.contextInputTokens', 'Input tokens')}</span>
              <span className="tabular-nums">{formatTokenCount(inputTokens)}</span>
            </li>
            <li className="flex items-center justify-between text-muted-foreground">
              <span>{t('workspace.contextCacheTokens', 'Cache read')}</span>
              <span className="tabular-nums">{formatTokenCount(cacheReadTokens)}</span>
            </li>
            <li className="flex items-center justify-between text-muted-foreground">
              <span>{t('workspace.contextOutputTokens', 'Last output')}</span>
              <span className="tabular-nums">{formatTokenCount(outputTokens)}</span>
            </li>
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
})
