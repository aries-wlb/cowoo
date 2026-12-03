const CRON_MACROS: Record<string, string> = {
  '@hourly': '0 * * * *',
  '@daily': '0 0 * * *',
  '@weekly': '0 0 * * 0',
  '@monthly': '0 0 1 * *'
}

export interface ParsedCronSchedule {
  readonly minutes: ReadonlySet<number>
  readonly hours: ReadonlySet<number>
  readonly daysOfMonth: ReadonlySet<number>
  readonly months: ReadonlySet<number>
  readonly daysOfWeek: ReadonlySet<number>
  readonly domWildcard: boolean
  readonly dowWildcard: boolean
}

function parseField(
  raw: string,
  min: number,
  max: number,
  normalizeValue?: (value: number) => number
): ReadonlySet<number> {
  const result = new Set<number>()
  for (const segment of raw.split(',')) {
    const trimmed = segment.trim()
    if (!trimmed) throw new Error(`Empty cron segment in "${raw}"`)
    const [rangePart, stepPart, ...extra] = trimmed.split('/')
    if (extra.length > 0 || !rangePart) {
      throw new Error(`Invalid cron field "${trimmed}"`)
    }
    const step = stepPart === undefined ? 1 : Number(stepPart)
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid cron step "${stepPart}"`)
    }

    let start = min
    let end = max
    if (rangePart !== '*') {
      const [loRaw, hiRaw, ...more] = rangePart.split('-')
      if (more.length > 0 || !loRaw) {
        throw new Error(`Invalid cron range "${rangePart}"`)
      }
      start = Number(loRaw)
      end = hiRaw === undefined ? start : Number(hiRaw)
      if (!Number.isInteger(start) || !Number.isInteger(end) || start > end) {
        throw new Error(`Invalid cron range "${rangePart}"`)
      }
      if (start < min || end > max) {
        throw new Error(`Cron value out of range [${min}, ${max}] in "${rangePart}"`)
      }
    }

    for (let v = start; v <= end; v += step) {
      result.add(normalizeValue ? normalizeValue(v) : v)
    }
  }
  if (result.size === 0) throw new Error(`Cron field "${raw}" matched no values`)
  return result
}

export function parseCronSchedule(expression: string): ParsedCronSchedule {
  const trimmed = expression.trim()
  const expanded = CRON_MACROS[trimmed.toLowerCase()] ?? trimmed
  const parts = expanded.split(/\s+/)
  if (parts.length !== 5) {
    throw new Error(
      `Invalid cron expression "${expression}". Expected 5 fields: minute hour day-of-month month day-of-week.`
    )
  }
  const [minRaw, hourRaw, domRaw, monRaw, dowRaw] = parts as [
    string,
    string,
    string,
    string,
    string
  ]
  return {
    minutes: parseField(minRaw, 0, 59),
    hours: parseField(hourRaw, 0, 23),
    daysOfMonth: parseField(domRaw, 1, 31),
    months: parseField(monRaw, 1, 12),
    daysOfWeek: parseField(dowRaw, 0, 7, (v) => (v === 7 ? 0 : v)),
    domWildcard: domRaw === '*',
    dowWildcard: dowRaw === '*'
  }
}

export function isValidCronSchedule(expression: string): boolean {
  try {
    parseCronSchedule(expression)
    return true
  } catch {
    return false
  }
}

export function computeNextCronRun(expression: string, afterMs: number = Date.now()): number {
  const parsed = parseCronSchedule(expression)
  const cursor = new Date(afterMs)
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  const maxYear = cursor.getFullYear() + 4
  while (cursor.getFullYear() <= maxYear) {
    const month = cursor.getMonth() + 1
    if (!parsed.months.has(month)) {
      cursor.setMonth(cursor.getMonth() + 1, 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }

    const domMatch = parsed.daysOfMonth.has(cursor.getDate())
    const dowMatch = parsed.daysOfWeek.has(cursor.getDay())
    const dayMatches =
      parsed.domWildcard && parsed.dowWildcard
        ? true
        : parsed.domWildcard
          ? dowMatch
          : parsed.dowWildcard
            ? domMatch
            : domMatch || dowMatch

    if (!dayMatches) {
      cursor.setDate(cursor.getDate() + 1)
      cursor.setHours(0, 0, 0, 0)
      continue
    }

    if (!parsed.hours.has(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0)
      continue
    }

    if (!parsed.minutes.has(cursor.getMinutes())) {
      cursor.setMinutes(cursor.getMinutes() + 1, 0, 0)
      continue
    }

    return cursor.getTime()
  }

  throw new Error(`Cron expression "${expression}" has no matching run within 4 years.`)
}
