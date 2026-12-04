import { useEffect, useState } from 'react'

/** Ticks at minute boundaries while any reset timestamp is in the future. */
export function useResetCountdown(timestamps: readonly (number | null | undefined)[]): number {
  const [now, setNow] = useState(() => Date.now())
  const hasActiveReset = timestamps.some((ts) => typeof ts === 'number' && ts > 0)

  useEffect(() => {
    if (!hasActiveReset) return
    setNow(Date.now())
    let timer: ReturnType<typeof setTimeout> | null = null

    const scheduleNext = () => {
      const current = Date.now()
      const msUntilNextMinute = 60_000 - (current % 60_000) + 50
      timer = setTimeout(() => {
        setNow(Date.now())
        scheduleNext()
      }, msUntilNextMinute)
    }

    scheduleNext()
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [hasActiveReset])

  return now
}
