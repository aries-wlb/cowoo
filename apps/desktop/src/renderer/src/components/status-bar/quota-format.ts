import type { EngineQuotaSnapshot } from '@cowoo/shared'
import type { QuotaDisplayMode } from '@/state/engine-quota-store'

export type QuotaHealthTone = 'normal' | 'warning' | 'danger'

export function displayQuotaPercent(usedPercent: number, mode: QuotaDisplayMode): number {
  const clamped = Math.min(100, Math.max(0, Math.round(usedPercent)))
  return mode === 'remaining' ? 100 - clamped : clamped
}

export function quotaHealthTone(usedPercent: number): QuotaHealthTone {
  if (usedPercent >= 95) return 'danger'
  if (usedPercent >= 80) return 'warning'
  return 'normal'
}

export function quotaTextClass(tone: QuotaHealthTone): string {
  if (tone === 'danger') return 'text-destructive'
  if (tone === 'warning') return 'text-amber-500 dark:text-amber-400'
  return 'text-foreground'
}

export function quotaBarClass(tone: QuotaHealthTone): string {
  if (tone === 'danger') return 'bg-destructive'
  if (tone === 'warning') return 'bg-amber-500'
  return 'bg-emerald-500/85'
}

export function formatRemainingDuration(resetsAt: number, now: number): string {
  const diffMs = resetsAt - now
  if (diffMs <= 0) return '0m'
  const totalMinutes = Math.ceil(diffMs / 60_000)
  if (totalMinutes < 60) return `${totalMinutes}m`
  const totalHours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (totalHours < 24) {
    return mins > 0 ? `${totalHours}h${mins}m` : `${totalHours}h`
  }
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return hours > 0 ? `${days}d${hours}h` : `${days}d`
}

export function formatResetClockTime(resetsAt: number, locale?: string): string {
  const date = new Date(resetsAt)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const timeText = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
  if (date.toDateString() === now.toDateString()) {
    return timeText
  }
  const weekdayText = date.toLocaleDateString(locale, { weekday: 'short' })
  return `${weekdayText} ${timeText}`
}

export function latestQuotaUpdateAt(quotas: readonly EngineQuotaSnapshot[]): number | null {
  let latest: number | null = null
  for (const q of quotas) {
    if (q.updatedAt !== null && (latest === null || q.updatedAt > latest)) {
      latest = q.updatedAt
    }
  }
  return latest
}
