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
  DAEMON_LOG_WINDOW_MS,
  formatDiagnosticLine,
  writeDiagnosticLog,
  type EngineKind,
  type MessageStatus,
  type TransportKind
} from '@cowoo/shared'
import type { DaemonOperationalEvent } from './daemon-operational-events.js'

type EngineLogContext = {
  turnKey?: string
  transport: TransportKind
  engine: Exclude<EngineKind, `custom:${string}`> | 'custom'
}

export type EngineDiagnosticStage =
  | 'launch'
  | 'resolve_cli'
  | 'cli_resolved'
  | 'load_sdk'
  | 'process_spawned'
  | 'initialize'
  | 'session_open'
  | 'session_configure'
  | 'session_ready'
  | 'prompt'
  | 'stream'

export type EngineFailureReason =
  | 'oauth_refresh_failed'
  | 'authentication_failed'
  | 'session_busy'
  | 'executable_not_found'
  | 'permission_denied'
  | 'cli_exit'
  | 'rpc_error'
  | 'unknown'

export type DaemonLogEvent =
  | DaemonOperationalEvent
  | { event: 'starting' | 'log_rotated' }
  | { event: 'listening'; port: number }
  | { event: 'startup_failed' | 'process_failed'; code?: string }
  | { event: 'stopping'; signal: 'SIGINT' | 'SIGTERM' }
  | { event: 'request_failed'; status: number; route: string; code?: string }
  | {
      event: 'turn_started'
      turnKey: string
      source: 'thread' | 'automation'
      transport?: TransportKind
    }
  | {
      event: 'turn_finished'
      turnKey: string
      status: MessageStatus
      elapsedMs: number
      failureKind?: 'turn_setup_failed' | 'engine_error' | 'resume_failed' | 'human_input_required'
    }
  | (EngineLogContext & {
      event: 'engine_launch'
      executableSource: 'override' | 'default'
      profileSource?: 'default' | 'inherited' | 'engine_settings'
      sessionMode: 'new' | 'resume' | 'fork'
    })
  | (EngineLogContext & { event: 'engine_stage'; stage: EngineDiagnosticStage; version?: string })
  | (EngineLogContext & {
      event: 'engine_failed'
      stage: EngineDiagnosticStage
      reason: EngineFailureReason
      stderrSeen: boolean
      exitCode?: number | null
      signal?: NodeJS.Signals | null
      rpcCode?: number
    })

export type DaemonLogWriter = (event: DaemonLogEvent) => void

export function createDaemonLog(rootDir: string) {
  const directory = join(rootDir, DAEMON_LOG_DIRECTORY)
  let active: ReturnType<typeof activeDaemonLog>
  let timer: ReturnType<typeof setTimeout> | undefined
  let reportedFailure = false

  function write({ event, ...fields }: DaemonLogEvent) {
    const now = Date.now()
    const entry = `${formatDiagnosticLine('daemon', event, fields, now)}\n`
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
      if (!reportedFailure) writeDiagnosticLog(console.warn, 'daemon', 'log_write_failed')
      reportedFailure = true
    }
  }

  return { write, close: () => clearTimeout(timer) }
}
