const TEN_MINUTES = 10 * 60 * 1000

export class BrowserViewExpiry {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly expired = new Set<string>()

  constructor(private readonly releaseView: (tabId: string) => void) {}

  isExpired(tabId: string): boolean {
    return this.expired.has(tabId)
  }

  markInactive(tabId: string): void {
    if (this.timers.has(tabId)) return
    this.timers.set(
      tabId,
      setTimeout(() => {
        this.timers.delete(tabId)
        this.releaseView(tabId)
        this.expired.add(tabId)
      }, TEN_MINUTES)
    )
  }

  reset(tabId: string): void {
    clearTimeout(this.timers.get(tabId))
    this.timers.delete(tabId)
    this.expired.delete(tabId)
  }

  dispose(): void {
    for (const timer of this.timers.values()) clearTimeout(timer)
    this.timers.clear()
    this.expired.clear()
  }
}
