import type { DaemonRuntimeInfo, DaemonWsEvent } from '@cowoo/shared'
import { useEffect } from 'react'

export function useDaemonWebSocket(
  daemon: DaemonRuntimeInfo | null,
  onEvent: (event: DaemonWsEvent) => void
): void {
  useEffect(() => {
    if (!daemon) {
      return
    }
    let disposed = false
    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const connect = () => {
      if (disposed) {
        return
      }
      const ws = new WebSocket(
        `ws://${daemon.host}:${daemon.port}/ws?token=${encodeURIComponent(daemon.token)}`
      )
      socket = ws

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as DaemonWsEvent
          onEvent(parsed)
        } catch {
          // Ignore malformed frame.
        }
      }

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 1_500)
        }
      }
    }

    connect()
    return () => {
      disposed = true
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
      }
      socket?.close()
    }
  }, [daemon, onEvent])
}
