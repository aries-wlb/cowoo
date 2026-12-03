import { describe, expect, it } from 'vitest'
import { computeNextCronRun, isValidCronSchedule } from './cron-schedule.js'

describe('cron-schedule', () => {
  it('validates 5-field cron expressions and macros', () => {
    expect(isValidCronSchedule('*/15 * * * *')).toBe(true)
    expect(isValidCronSchedule('0 9 * * 1-5')).toBe(true)
    expect(isValidCronSchedule('@daily')).toBe(true)
    expect(isValidCronSchedule('0 0 * * 7')).toBe(true)
    expect(isValidCronSchedule('60 * * * *')).toBe(false)
    expect(isValidCronSchedule('* * *')).toBe(false)
    expect(isValidCronSchedule('*/0 * * * *')).toBe(false)
  })

  it('computes the next matching local run timestamp', () => {
    // Thursday, Dec 3, 2026 08:40 local time
    const base = new Date(2026, 11, 3, 8, 40, 12).getTime()

    const every15 = new Date(computeNextCronRun('*/15 * * * *', base))
    expect(every15.getHours()).toBe(8)
    expect(every15.getMinutes()).toBe(45)

    const daily9 = new Date(computeNextCronRun('0 9 * * *', base))
    expect(daily9.getDate()).toBe(3)
    expect(daily9.getHours()).toBe(9)
    expect(daily9.getMinutes()).toBe(0)

    // Friday 10:00 -> next weekday 09:00 is Monday Dec 7
    const fridayLate = new Date(2026, 11, 4, 10, 0).getTime()
    const nextWeekday = new Date(computeNextCronRun('0 9 * * 1-5', fridayLate))
    expect(nextWeekday.getDay()).toBe(1)
    expect(nextWeekday.getDate()).toBe(7)
    expect(nextWeekday.getHours()).toBe(9)
  })
})
