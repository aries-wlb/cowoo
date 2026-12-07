import { randomUUID } from 'node:crypto'
import type { BrowserCommandRequest, BrowserCommandResult, DaemonWsEvent } from '@cowoo/shared'
import type { DaemonLogWriter } from '../server/daemon-log.js'

interface PendingBrowserCommand {
  readonly action: BrowserCommandRequest['action']
  readonly resolve: (result: BrowserCommandResult) => void
  readonly timer: ReturnType<typeof setTimeout>
}

export class BrowserCommandBridge {
  private readonly pending = new Map<string, PendingBrowserCommand>()

  constructor(
    private readonly broadcast: (event: DaemonWsEvent) => void,
    private readonly log?: DaemonLogWriter
  ) {}

  dispatch(
    command: BrowserCommandRequest,
    caller: { projectId: string; threadId: string },
    timeoutMs = 20_000
  ): Promise<BrowserCommandResult> {
    const requestId = randomUUID()
    return new Promise<BrowserCommandResult>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        this.log?.({
          event: 'browser_command_failed',
          requestId,
          action: command.action,
          reason: 'timeout'
        })
        resolve({
          ok: false,
          error:
            'Cowoo desktop embedded browser did not respond in time. Ensure the Cowoo desktop window is open.'
        })
      }, timeoutMs)

      this.pending.set(requestId, { action: command.action, resolve, timer })
      this.broadcast({
        kind: 'browser_command',
        projectId: caller.projectId,
        threadId: caller.threadId,
        requestId,
        command
      })
    })
  }

  complete(requestId: string, result: BrowserCommandResult): boolean {
    const entry = this.pending.get(requestId)
    if (!entry) return false
    clearTimeout(entry.timer)
    this.pending.delete(requestId)
    if (!result.ok) {
      this.log?.({
        event: 'browser_command_failed',
        requestId,
        action: entry.action,
        reason: 'command_error'
      })
    }
    entry.resolve(result)
    return true
  }

  dispose(): void {
    for (const [requestId, entry] of this.pending.entries()) {
      clearTimeout(entry.timer)
      this.pending.delete(requestId)
      entry.resolve({ ok: false, error: 'Daemon shutting down.' })
    }
  }
}
