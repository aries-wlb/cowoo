function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function startOfIsoWeek(date: Date): number {
  const dayOffset = (date.getDay() + 6) % 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - dayOffset).getTime()
}

export function formatMessageTimestamp(
  timestampMs: number,
  locale: string,
  nowMs: number = Date.now()
): string {
  const target = new Date(timestampMs)
  const now = new Date(nowMs)
  const targetDay = startOfLocalDay(target)
  const today = startOfLocalDay(now)

  if (targetDay === today) {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(target)
  }

  const weekStart = startOfIsoWeek(now)
  const nextWeekStart = weekStart + 7 * 24 * 60 * 60 * 1000
  if (targetDay >= weekStart && targetDay < nextWeekStart) {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(target)
  }

  if (target.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(target)
  }

  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(target)
}

export function formatFullMessageTimestamp(timestampMs: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(new Date(timestampMs))
}
