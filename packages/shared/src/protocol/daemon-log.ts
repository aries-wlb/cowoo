export const DAEMON_LOG_DIRECTORY = 'logs'
export const DAEMON_LOG_WINDOW_MS = 6 * 60 * 60 * 1000
export const DAEMON_LOG_FILENAME = /^daemon-(\d{1,16})\.log$/u

export type DaemonLogExportResult = 'saved' | 'missing' | 'cancelled'

export function activeDaemonLog(names: readonly string[], now: number) {
  let active: { name: string; startedAt: number } | undefined
  for (const name of names) {
    const match = DAEMON_LOG_FILENAME.exec(name)
    if (!match) continue
    const startedAt = Number(match[1])
    if (
      startedAt <= now &&
      now - startedAt < DAEMON_LOG_WINDOW_MS &&
      (!active || startedAt > active.startedAt)
    ) {
      active = { name, startedAt }
    }
  }
  return active
}
