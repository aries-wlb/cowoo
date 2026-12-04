import type {
  DaemonRuntimeInfo,
  ExternalSessionAccessPolicy,
  ExternalSessionGroupKey,
  ExternalSessionSettingsResponse,
  ExternalSessionsListResponse,
  ExternalSessionSourceKind,
  SessionTranscriptPage,
  UpdateExternalSessionSettingsInput
} from '@cowoo/shared'
import { daemonFetch } from '@/lib/daemon-client'

export interface ActiveExternalSession {
  readonly source: ExternalSessionSourceKind
  readonly sessionId: string
  readonly title: string
}

export type ExternalSessionFilter = 'all' | ExternalSessionGroupKey

export interface ExternalSessionsState {
  externalSessions: ExternalSessionsListResponse | null
  externalLoading: boolean
  externalQuery: string
  selectedGroup: ExternalSessionFilter
  availableGroups: readonly ExternalSessionGroupKey[]
  activeExternalSession: ActiveExternalSession | null
  transcript: SessionTranscriptPage | null
  transcriptLoading: boolean
  loadingOlder: boolean
  transcriptError: string | null
  hasUnseenUpdate: boolean
  settingsResponse: ExternalSessionSettingsResponse | null
  settingsScanStatus: 'idle' | 'scanning' | 'failed'
  pendingAccessPolicy: ExternalSessionAccessPolicy | null
  settingsSaveFailed: boolean
  setSelectedGroup(group: ExternalSessionFilter): void
  setExternalQuery(query: string): void
  loadExternalSessions(
    daemon: DaemonRuntimeInfo,
    options?: {
      readonly group?: ExternalSessionFilter
      readonly query?: string
      readonly refresh?: boolean
      readonly reuse?: boolean
    }
  ): Promise<void>
  loadMoreExternalSessions(daemon: DaemonRuntimeInfo): Promise<void>
  openExternalSession(daemon: DaemonRuntimeInfo, target: ActiveExternalSession): Promise<void>
  closeExternalSession(daemon: DaemonRuntimeInfo | null): void
  refreshActiveTranscript(daemon: DaemonRuntimeInfo, silent?: boolean): Promise<void>
  loadOlderTurns(daemon: DaemonRuntimeInfo): Promise<void>
  markUpdateSeen(): void
  notifyExternalSessionUpdated(
    daemon: DaemonRuntimeInfo | null,
    source: ExternalSessionSourceKind,
    sessionId: string,
    atBottom: boolean
  ): void
  loadSettings(daemon: DaemonRuntimeInfo): Promise<void>
  updateSettings(
    daemon: DaemonRuntimeInfo,
    patch: UpdateExternalSessionSettingsInput
  ): Promise<boolean>
}

export function readBoolFlag(key: string, fallback = false): boolean {
  try {
    const raw = localStorage.getItem(key)
    if (raw === 'true') return true
    if (raw === 'false') return false
    return fallback
  } catch {
    return fallback
  }
}

export function writeBoolFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // Ignore storage quota errors.
  }
}

export function readBoolRecord(key: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const clean: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') clean[k] = v
    }
    return clean
  } catch {
    return {}
  }
}

export function writeBoolRecord(key: string, value: Record<string, boolean>): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors.
  }
}

export function mergeExternalSessionsPage(
  current: ExternalSessionsListResponse,
  incoming: ExternalSessionsListResponse
): ExternalSessionsListResponse {
  const seen = new Set(current.sessions.map((item) => item.sessionKey))
  const sessions = [
    ...current.sessions,
    ...incoming.sessions.filter((item) => !seen.has(item.sessionKey))
  ]
  return {
    ...current,
    total: incoming.total,
    hasMore: incoming.hasMore,
    sessions
  }
}

export function fetchExternalSessions(
  daemon: DaemonRuntimeInfo,
  options: {
    group?: ExternalSessionGroupKey
    query?: string
    limit?: number
    offset?: number
    refresh?: boolean
  }
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 20) })
  if (options.group) params.set('group', options.group)
  if (options.query?.trim()) params.set('q', options.query.trim())
  if (options.offset) params.set('offset', String(options.offset))
  if (options.refresh) params.set('refresh', '1')
  return daemonFetch<ExternalSessionsListResponse>(daemon, `/api/sessions/external?${params}`)
}

export function fetchExternalTranscript(
  daemon: DaemonRuntimeInfo,
  source: ExternalSessionSourceKind,
  sessionId: string,
  options: { beforeTurn?: number; limit?: number } = {}
) {
  const params = new URLSearchParams({ limit: String(options.limit ?? 30) })
  if (options.beforeTurn !== undefined) params.set('beforeTurn', String(options.beforeTurn))
  return daemonFetch<SessionTranscriptPage>(
    daemon,
    `/api/sessions/${encodeURIComponent(source)}/${encodeURIComponent(sessionId)}?${params}`
  )
}

export function setExternalSessionWatch(
  daemon: DaemonRuntimeInfo,
  source: ExternalSessionSourceKind,
  sessionId: string,
  active: boolean
): void {
  void daemonFetch(
    daemon,
    `/api/sessions/${encodeURIComponent(source)}/${encodeURIComponent(sessionId)}/watch`,
    { method: active ? 'POST' : 'DELETE' }
  ).catch(() => undefined)
}

let settingsRequest: Promise<unknown> = Promise.resolve()

export function enqueueExternalSessionSettingsRequest<T>(request: () => Promise<T>) {
  const next = settingsRequest.then(request, request)
  settingsRequest = next
  return next
}

export function fetchExternalSessionSettings(daemon: DaemonRuntimeInfo) {
  return daemonFetch<ExternalSessionSettingsResponse>(daemon, '/api/settings/external-sessions')
}

export function patchExternalSessionSettings(
  daemon: DaemonRuntimeInfo,
  patch: UpdateExternalSessionSettingsInput
) {
  const path = patch.enabledGroups
    ? '/api/settings/external-sessions'
    : '/api/settings/external-sessions?includeSources=false'
  return daemonFetch<
    Pick<ExternalSessionSettingsResponse, 'settings'> &
      Partial<Pick<ExternalSessionSettingsResponse, 'sources'>>
  >(daemon, path, {
    method: 'PATCH',
    body: JSON.stringify(patch)
  })
}
