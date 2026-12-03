import { expect, it } from 'vitest'
import { readSchedule, writeSchedule } from './automation-schedule-draft'

it.each([
  ['*/15 * * * *', 'quarterHour'],
  ['0 * * * *', 'hourly'],
  ['0 9 * * *', 'daily'],
  ['45 17 * * 1-5', 'weekdays'],
  ['5 0 * * 0', 'weekly'],
  ['0 0 1 * *', 'custom'],
  ['@monthly', 'custom'],
  ['30 24 * * *', 'custom']
])('round-trips %s through the %s editor', (expression, frequency) => {
  const draft = readSchedule(expression!)
  expect(draft.frequency).toBe(frequency)
  expect(writeSchedule(draft)).toBe(expression)
})

it('keeps Sunday when changing a weekly run time', () => {
  expect(writeSchedule({ ...readSchedule('0 9 * * 7'), time: '23:59' })).toBe('59 23 * * 0')
})
