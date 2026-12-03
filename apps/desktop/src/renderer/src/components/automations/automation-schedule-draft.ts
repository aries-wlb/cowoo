export const frequencies = [
  'quarterHour',
  'hourly',
  'daily',
  'weekdays',
  'weekly',
  'custom'
] as const
export type Frequency = (typeof frequencies)[number]

export function readSchedule(expression: string) {
  const draft = {
    frequency: 'custom' as Frequency,
    time: '09:00',
    weekday: '1',
    custom: expression
  }
  const cron = expression.trim().replace(/\s+/g, ' ')
  if (cron === '*/15 * * * *') return { ...draft, frequency: 'quarterHour' as const }
  if (cron === '0 * * * *') return { ...draft, frequency: 'hourly' as const }
  const match = /^(\d{1,2}) (\d{1,2}) \* \* (\*|1-5|[0-7])$/.exec(cron)
  if (!match || Number(match[1]) > 59 || Number(match[2]) > 23) return draft
  const weekday = match[3]!
  const frequency: Frequency = weekday === '*' ? 'daily' : weekday === '1-5' ? 'weekdays' : 'weekly'
  return {
    ...draft,
    frequency,
    time: `${match[2]!.padStart(2, '0')}:${match[1]!.padStart(2, '0')}`,
    weekday: frequency === 'weekly' ? String(Number(weekday) % 7) : '1'
  }
}

export function writeSchedule({
  frequency,
  time,
  weekday,
  custom
}: ReturnType<typeof readSchedule>): string {
  if (frequency === 'custom') return custom
  if (frequency === 'hourly') return '0 * * * *'
  if (frequency === 'quarterHour') return '*/15 * * * *'
  if (!time) return ''
  const [hour, minute] = time.split(':').map(Number)
  return `${minute} ${hour} * * ${frequency === 'weekly' ? weekday : frequency === 'weekdays' ? '1-5' : '*'}`
}
