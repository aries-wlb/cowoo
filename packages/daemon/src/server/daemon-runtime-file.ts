import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { DaemonRuntimeInfoSchema, type DaemonRuntimeInfo } from '@cowoo/shared'

export function generateDaemonToken(): string {
  return randomBytes(32).toString('hex')
}

export function writeDaemonRuntimeFile(filePath: string, info: DaemonRuntimeInfo): void {
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(info, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  chmodSync(filePath, 0o600)
}

export function readDaemonRuntimeFile(filePath: string): DaemonRuntimeInfo | null {
  if (!existsSync(filePath)) {
    return null
  }
  try {
    const parsed = DaemonRuntimeInfoSchema.safeParse(JSON.parse(readFileSync(filePath, 'utf8')))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function removeDaemonRuntimeFileIfOwned(filePath: string, expectedPid: number): void {
  const current = readDaemonRuntimeFile(filePath)
  if (current && current.pid === expectedPid) {
    rmSync(filePath, { force: true })
  }
}
