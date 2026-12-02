import { describe, expect, it } from 'vitest'
import { formatMessageTimestamp } from './message-timestamp'

describe('formatMessageTimestamp', () => {
  // Thursday, Dec 3, 2026 14:30 local time
  const now = new Date(2026, 11, 3, 14, 30).getTime()

  it('shows only hour and minute for today', () => {
    const sameDay = new Date(2026, 11, 3, 9, 5).getTime()
    expect(formatMessageTimestamp(sameDay, 'en-US', now)).toBe('09:05')
    expect(formatMessageTimestamp(sameDay, 'zh-CN', now)).toBe('09:05')
  })

  it('shows weekday + hour and minute for earlier this week', () => {
    const monday = new Date(2026, 10, 30, 18, 45).getTime()
    const formattedEn = formatMessageTimestamp(monday, 'en-US', now)
    expect(formattedEn).toContain('Mon')
    expect(formattedEn).toContain('18:45')

    const formattedZh = formatMessageTimestamp(monday, 'zh-CN', now)
    expect(formattedZh).toContain('18:45')
    expect(formattedZh).not.toContain('2026')
  })

  it('shows month, day, hour and minute for earlier this year', () => {
    const earlierInYear = new Date(2026, 9, 12, 8, 15).getTime()
    const formattedEn = formatMessageTimestamp(earlierInYear, 'en-US', now)
    expect(formattedEn).toContain('Oct')
    expect(formattedEn).toContain('12')
    expect(formattedEn).toContain('08:15')
    expect(formattedEn).not.toContain('2026')
  })

  it('shows year, month, day, hour and minute for other years', () => {
    const lastYear = new Date(2025, 10, 20, 21, 10).getTime()
    const formattedEn = formatMessageTimestamp(lastYear, 'en-US', now)
    expect(formattedEn).toContain('2025')
    expect(formattedEn).toContain('Nov')
    expect(formattedEn).toContain('20')
    expect(formattedEn).toContain('21:10')
  })
})
