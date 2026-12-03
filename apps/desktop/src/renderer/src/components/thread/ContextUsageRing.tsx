import type { Agent, TokenUsage } from '@cowoo/shared'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { EMPTY_MESSAGES, useThreadMessagesStore } from '@/state/thread-messages-store'

const RING_SIZE = 18
const RING_STROKE = 2.25
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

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
  readonly agent: Agent
}

export const ContextUsageRing = memo(function ContextUsageRing({
  threadId,
  agent
}: ContextUsageRingProps) {
  const { t } = useTranslation()
  const catalogWindow = useEngineSettingsStore((state) => {
    const catalog = state.modelCatalogs[agent.engine]
    const model =
      agent.model ?? state.engineSettings[agent.engine]?.defaultModel ?? catalog?.defaultModel
    return catalog?.models.find((entry) => entry.id === model)?.contextWindow
  })

  // Return a serialized primitive so streaming text deltas never re-render the ring.
  const usageKey = useThreadMessagesStore((state) => {
    const list = state.messagesByThread[threadId] ?? EMPTY_MESSAGES
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const msg = list[i]
      if (msg && msg.senderAgentId === agent.id && msg.usage) return JSON.stringify(msg.usage)
    }
    return null
  })

  const usage: TokenUsage | null = usageKey ? JSON.parse(usageKey) : null
  const { inputTokens, cacheReadTokens, outputTokens } = usage ?? {}
  const usedTokens = usage?.contextTokens ?? (inputTokens ?? 0) + (cacheReadTokens ?? 0)
  const contextWindow = usage?.contextWindow ?? catalogWindow
  const hasUsage = usage !== null
  const fraction = contextWindow ? Math.min(1, usedTokens / contextWindow) : 0
  const percent = Math.round(fraction * 100)
  const isWarning = percent >= 70 && percent < 85
  const isCritical = percent >= 85
  const used = formatTokenCount(usedTokens)
  const readout = contextWindow ? `${used} / ${formatTokenCount(contextWindow)}` : used

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t('workspace.contextWindow', 'Context Window')}
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground',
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
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - fraction)}
            />
          </svg>
        </button>
      </TooltipTrigger>

      <TooltipContent
        side="right"
        collisionPadding={8}
        className="w-64 rounded-lg border border-border bg-popover p-3 text-popover-foreground"
      >
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="font-semibold text-foreground">
              {t('workspace.contextWindow', 'Context Window')}
            </span>
            {hasUsage && <span className="tabular-nums text-muted-foreground">{readout}</span>}
          </div>

          {!hasUsage ? (
            <p className="text-xs text-muted-foreground">
              {t('workspace.contextUsageUnavailable', 'No context usage reported yet.')}
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {contextWindow && (
                <li className="flex items-center justify-between text-muted-foreground">
                  <span>{t('workspace.contextUsedPercent', 'Used')}</span>
                  <span className="tabular-nums font-medium text-foreground">{percent}%</span>
                </li>
              )}
              {inputTokens !== undefined && (
                <li className="flex items-center justify-between text-muted-foreground">
                  <span>{t('workspace.contextInputTokens', 'Input tokens')}</span>
                  <span className="tabular-nums">{formatTokenCount(inputTokens)}</span>
                </li>
              )}
              {cacheReadTokens !== undefined && (
                <li className="flex items-center justify-between text-muted-foreground">
                  <span>{t('workspace.contextCacheTokens', 'Cache read')}</span>
                  <span className="tabular-nums">{formatTokenCount(cacheReadTokens)}</span>
                </li>
              )}
              {outputTokens !== undefined && (
                <li className="flex items-center justify-between text-muted-foreground">
                  <span>{t('workspace.contextOutputTokens', 'Last output')}</span>
                  <span className="tabular-nums">{formatTokenCount(outputTokens)}</span>
                </li>
              )}
            </ul>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  )
})
