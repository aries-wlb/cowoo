import type { DaemonRuntimeInfo } from '@cowoo/shared'

export async function daemonResponse(
  daemon: DaemonRuntimeInfo,
  path: string,
  init?: RequestInit
): Promise<Response> {
  const response = await fetch(`http://${daemon.host}:${daemon.port}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${daemon.token}`,
      ...init?.headers
    }
  })
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Daemon ${response.status}: ${text}`)
  }
  return response
}

export async function daemonFetch<T>(
  daemon: DaemonRuntimeInfo,
  path: string,
  init?: RequestInit
): Promise<T> {
  const response = await daemonResponse(daemon, path, init)
  return (await response.json()) as T
}
