import { writeDiagnosticLog } from '@cowoo/shared'
import type { DaemonRuntimeInfo, DaemonWsEvent } from '@cowoo/shared'
import { useEffect } from 'react'

export function useDaemonWebSocket(
  daemon: DaemonRuntimeInfo | null,
  onBatch: (events: readonly DaemonWsEvent[]) => void
): void {
  useEffect(() => {
    if (!daemon) {
      return
    }
    let disconnected = false
    let disposed = false
    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let rafId: number | null = null
    let pendingEvents: DaemonWsEvent[] = []

    const flush = () => {
      rafId = null
      if (pendingEvents.length === 0) {
        return
      }
      const batch = pendingEvents
      pendingEvents = []
      onBatch(batch)
    }

    const enqueue = (event: DaemonWsEvent) => {
      pendingEvents.push(event)
      // Coalesce burst streaming deltas to at most one React store commit per display frame.
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush)
      }
    }

    const connect = () => {
      if (disposed) {
        return
      }
      const ws = new WebSocket(
        `ws://${daemon.host}:${daemon.port}/ws?token=${encodeURIComponent(daemon.token)}`
      )
      socket = ws
      let malformedFrameReported = false

      ws.addEventListener('open', () => {
        if (disconnected) writeDiagnosticLog(console.info, 'renderer', 'daemon_connection_restored')
        disconnected = false
      })

      ws.addEventListener('message', (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as DaemonWsEvent
          enqueue(parsed)
        } catch {
          if (!malformedFrameReported)
            writeDiagnosticLog(console.warn, 'renderer', 'malformed_daemon_event')
          malformedFrameReported = true
        }
      })

      ws.addEventListener('close', ({ code, wasClean }) => {
        if (!disposed) {
          if (!disconnected)
            writeDiagnosticLog(console.warn, 'renderer', 'daemon_connection_closed', {
              code,
              wasClean
            })
          disconnected = true
          reconnectTimer = setTimeout(connect, 1_500)
        }
      })
    }

    connect()
    return () => {
      disposed = true
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      socket?.close()
    }
  }, [daemon, onBatch])
}
