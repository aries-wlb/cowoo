import {
  closeSync,
  constants,
  mkdirSync,
  openSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import {
  activeDaemonLog,
  DAEMON_LOG_DIRECTORY,
  DAEMON_LOG_FILENAME,
  DAEMON_LOG_WINDOW_MS
} from '@cowoo/shared'

export type DaemonLogEvent =
  | { event: 'starting' | 'log_rotated' | 'turn_failed' }
  | { event: 'listening'; port: number }
  | { event: 'startup_failed' | 'process_failed'; code?: string }
  | { event: 'stopping'; signal: 'SIGINT' | 'SIGTERM' }
  | { event: 'request_failed'; status: number; route: string }

export function createDaemonLog(rootDir: string) {
  const directory = join(rootDir, DAEMON_LOG_DIRECTORY)
  let active: ReturnType<typeof activeDaemonLog>
  let timer: ReturnType<typeof setTimeout> | undefined
  let reportedFailure = false

  function write(event: DaemonLogEvent) {
    const now = Date.now()
    const entry = `${JSON.stringify({ time: new Date(now).toISOString(), ...event })}\n`
    const append = (name: string) => {
      const file = openSync(
        join(directory, name),
        constants.O_APPEND |
          constants.O_CREAT |
          constants.O_WRONLY |
          constants.O_NOFOLLOW |
          constants.O_NONBLOCK,
        0o600
      )
      try {
        writeFileSync(file, entry)
      } finally {
        closeSync(file)
      }
    }

    try {
      if (active && now >= active.startedAt && now - active.startedAt < DAEMON_LOG_WINDOW_MS) {
        append(active.name)
        return
      }

      mkdirSync(directory, { recursive: true, mode: 0o700 })
      const names = readdirSync(directory)
      const next = activeDaemonLog(names, now) ?? { name: `daemon-${now}.log`, startedAt: now }
      append(next.name)
      for (const name of names) {
        if (name !== next.name && DAEMON_LOG_FILENAME.test(name))
          rmSync(join(directory, name), { force: true })
      }
      active = next
      clearTimeout(timer)
      timer = setTimeout(
        () => write({ event: 'log_rotated' }),
        next.startedAt + DAEMON_LOG_WINDOW_MS - now
      ).unref()
    } catch {
      if (!reportedFailure) console.warn('[cowoo-daemon] could not write local diagnostics')
      reportedFailure = true
    }
  }

  return { write, close: () => clearTimeout(timer) }
}
