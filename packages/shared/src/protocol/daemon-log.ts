export const DAEMON_LOG_DIRECTORY = 'logs'
export const DAEMON_LOG_WINDOW_MS = 6 * 60 * 60 * 1000
export const DAEMON_LOG_FILENAME = /^daemon-(\d{1,16})\.log$/u

export type DaemonLogExportResult = 'saved' | 'missing' | 'cancelled'

type DiagnosticFields = Readonly<Record<string, unknown>>

function formatDiagnosticValue(value: unknown): string {
  try {
    const json = JSON.stringify(value)
    if (json === undefined) return '[unserializable]'
    const text = typeof value === 'string' ? json.slice(1, -1) : json
    return text.replace(
      /[|\u0085\u2028\u2029]/gu,
      (character) => `\\u${character.codePointAt(0)!.toString(16).padStart(4, '0')}`
    )
  } catch {
    return '[unserializable]'
  }
}

export function formatDiagnosticLine(
  scope: string,
  event: string,
  fields: DiagnosticFields = {},
  now = Date.now()
): string {
  const parts = [
    new Date(now).toISOString(),
    formatDiagnosticValue(scope),
    formatDiagnosticValue(event)
  ]
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined)
      parts.push(`${formatDiagnosticValue(key)}=${formatDiagnosticValue(value)}`)
  }
  return parts.join(' | ')
}

export function writeDiagnosticLog(
  write: (line: string) => void,
  scope: string,
  event: string,
  fields?: DiagnosticFields
): void {
  write(formatDiagnosticLine(scope, event, fields))
}

const DIAGNOSTIC_ERROR_CODES = new Set([
  'EACCES',
  'EADDRINUSE',
  'EAGAIN',
  'EBADF',
  'EBUSY',
  'ECONNREFUSED',
  'ECONNRESET',
  'EEXIST',
  'EHOSTUNREACH',
  'EIO',
  'EISDIR',
  'ELOOP',
  'EMFILE',
  'ENOENT',
  'ENOSPC',
  'ENOTDIR',
  'EPERM',
  'EPIPE',
  'EROFS',
  'ETIMEDOUT',
  'ERR_SQLITE_ERROR',
  'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND',
  'ERR_UPDATER_INVALID_UPDATE_INFO',
  'ERR_UPDATER_INVALID_SIGNATURE',
  'ERR_UPDATER_NO_CHECKSUM'
])

export function diagnosticErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Error) || !('code' in error)) return undefined
  const { code } = error
  return typeof code === 'string' && DIAGNOSTIC_ERROR_CODES.has(code) ? code : undefined
}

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
