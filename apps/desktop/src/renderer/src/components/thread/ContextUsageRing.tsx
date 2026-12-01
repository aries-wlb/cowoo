import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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

  // Return a primitive token count so streaming text deltas never re-render the ring or composer.
  const usedTokens = useThreadMessagesStore((state) => {
    if (!agentId) {
      return 0
    }
    const list = state.messagesByThread[threadId] ?? EMPTY_MESSAGES
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const msg = list[i]
      if (msg && msg.senderAgentId === agentId && msg.usage) {
        return (msg.usage.inputTokens ?? 0) + (msg.usage.cacheReadTokens ?? 0)
      }
    }
    return 0
  })

  const maxTokens = contextWindow > 0 ? contextWindow : DEFAULT_CONTEXT_WINDOW
  const rawPercent = maxTokens > 0 ? (usedTokens / maxTokens) * 100 : 0
  const percent = Math.min(100, Math.max(0, Math.round(rawPercent)))
  const strokeFraction = Math.min(1, Math.max(0, rawPercent / 100))
  const isWarning = percent >= 70 && percent < 85
  const isCritical = percent >= 85

  const readout = `${formatTokenCount(usedTokens)} / ${formatTokenCount(maxTokens)} (${percent}%)`

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t('workspace.contextUsageLabel', 'Context window {{readout}}', { readout })}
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
      </TooltipTrigger>
      <TooltipContent side="top" className="tabular-nums">
        <div className="space-y-0.5">
          <div className="font-medium">{t('workspace.contextWindow', 'Context Window')}</div>
          <div className="opacity-85">{readout}</div>
        </div>
      </TooltipContent>
    </Tooltip>
  )
})
