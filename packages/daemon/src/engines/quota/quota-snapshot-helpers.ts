import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { promisify } from 'node:util'
import type {
  EngineQuotaBucket,
  EngineQuotaErrorCode,
  EngineQuotaSnapshot,
  EngineQuotaStatus,
  EngineQuotaWindow,
  QuotaSupportedEngine
} from '@cowoo/shared'

const execFileAsync = promisify(execFile)

export const SESSION_WINDOW_MINUTES = 300
export const WEEKLY_WINDOW_MINUTES = 10_080

export interface EngineQuotaFetchContext {
  readonly executableOverride?: string
  readonly env?: Record<string, string>
  readonly signal?: AbortSignal
  readonly now?: () => number
}

export function clampQuotaPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.round(value)))
}

export function makeQuotaSnapshot(
  engine: QuotaSupportedEngine,
  status: EngineQuotaStatus,
  fields: Partial<Omit<EngineQuotaSnapshot, 'engine' | 'status'>> = {}
): EngineQuotaSnapshot {
  return {
    engine,
    status,
    session: fields.session ?? null,
    weekly: fields.weekly ?? null,
    buckets: fields.buckets ?? [],
    accountLabel: fields.accountLabel ?? null,
    planLabel: fields.planLabel ?? null,
    errorCode: fields.errorCode ?? null,
    errorMessage: fields.errorMessage ?? null,
    updatedAt: fields.updatedAt ?? null,
    retryAt: fields.retryAt ?? null
  }
}

export function makeQuotaError(
  engine: QuotaSupportedEngine,
  errorCode: EngineQuotaErrorCode,
  errorMessage: string,
  now: number,
  extra: Partial<Omit<EngineQuotaSnapshot, 'engine' | 'status' | 'errorCode' | 'errorMessage'>> = {}
): EngineQuotaSnapshot {
  return makeQuotaSnapshot(engine, 'error', {
    errorCode,
    errorMessage,
    updatedAt: now,
    ...extra
  })
}

export function parseRetryAfterMs(header: string | null | undefined, now: number): number | null {
  if (!header) return null
  const trimmed = header.trim()
  if (!trimmed) return null
  const seconds = Number(trimmed)
  if (Number.isFinite(seconds) && seconds >= 0) {
    return now + Math.ceil(seconds) * 1000
  }
  const dateMs = Date.parse(trimmed)
  if (Number.isFinite(dateMs) && dateMs > now) {
    return dateMs
  }
  return null
}

export function deriveMostConstrainedWindow(
  buckets: readonly EngineQuotaBucket[],
  windowMinutes: number
): EngineQuotaWindow | null {
  let chosen: EngineQuotaBucket | null = null
  for (const bucket of buckets) {
    if (!chosen || bucket.usedPercent > chosen.usedPercent) {
      chosen = bucket
    }
  }
  if (!chosen) return null
  return {
    usedPercent: chosen.usedPercent,
    windowMinutes,
    resetsAt: chosen.resetsAt
  }
}

export async function resolveCliExecutable(
  defaultCommand: string,
  override?: string
): Promise<string | null> {
  const target = override?.trim() || defaultCommand
  if (target.includes('/') || target.includes('\\')) {
    return existsSync(target) ? target : null
  }
  const finder = process.platform === 'win32' ? 'where' : 'which'
  try {
    const { stdout } = await execFileAsync(finder, [target], { timeout: 3_000 })
    const first = stdout.trim().split(/\r?\n/)[0]?.trim()
    return first || null
  } catch {
    return null
  }
}
