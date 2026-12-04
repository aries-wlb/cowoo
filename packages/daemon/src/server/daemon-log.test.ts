import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DAEMON_LOG_DIRECTORY, DAEMON_LOG_WINDOW_MS } from '@cowoo/shared'
import { expect, it, vi } from 'vitest'
import { createDaemonLog } from './daemon-log.js'

it('appends across restarts and replaces expired logs after six hours even while idle', () => {
  const root = mkdtempSync(join(tmpdir(), 'cowoo-daemon-log-'))
  const directory = join(root, DAEMON_LOG_DIRECTORY)
  const startedAt = Date.UTC(2026, 0, 1)
  const firstName = `daemon-${startedAt}.log`
  vi.useFakeTimers()
  vi.setSystemTime(startedAt)
  const first = createDaemonLog(root)
  const restarted = createDaemonLog(root)

  try {
    first.write({ event: 'starting' })
    first.close()
    writeFileSync(join(directory, 'notes.log'), 'Leave this alone')
    vi.advanceTimersByTime(DAEMON_LOG_WINDOW_MS - 1)
    restarted.write({ event: 'listening', port: 3000 })

    const events = readFileSync(join(directory, firstName), 'utf8').trim().split('\n')
    expect(events.map((line) => JSON.parse(line).event)).toEqual(['starting', 'listening'])
    if (process.platform !== 'win32') {
      expect(statSync(join(directory, firstName)).mode & 0o777).toBe(0o600)
    }
    vi.advanceTimersByTime(1)
    const nextName = `daemon-${startedAt + DAEMON_LOG_WINDOW_MS}.log`
    expect(readdirSync(directory).toSorted()).toEqual([nextName, 'notes.log'])
    expect(JSON.parse(readFileSync(join(directory, nextName), 'utf8')).event).toBe('log_rotated')
  } finally {
    first.close()
    restarted.close()
    vi.useRealTimers()
    rmSync(root, { force: true, recursive: true })
  }
})
