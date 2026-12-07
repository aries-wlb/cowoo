import type { DaemonRuntimeInfo } from '@cowoo/shared'
import { useThreadMessagesStore } from './thread-messages-store'

let liveDaemon: DaemonRuntimeInfo | null = null
const requests = new WeakMap<DaemonRuntimeInfo, Map<string, Promise<boolean>>>()

export function setHistoryConnection(daemon: DaemonRuntimeInfo, connected: boolean) {
  requests.delete(daemon)
  liveDaemon = connected ? daemon : null
}

export function ensureThreadHistory(daemon: DaemonRuntimeInfo, threadId: string) {
  let cache = requests.get(daemon)
  if (!cache) {
    cache = new Map()
    requests.set(daemon, cache)
  }
  const pending = cache.get(threadId)
  if (pending) return pending
  const request = useThreadMessagesStore
    .getState()
    .loadMessages(daemon, threadId)
    .then((loaded) => {
      // Only a complete snapshot followed by uninterrupted events is safe to reuse.
      if (!loaded || liveDaemon !== daemon) cache.delete(threadId)
      return loaded
    })
  cache.set(threadId, request)
  return request
}
