import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { EngineKind, EngineProbeStatus, TransportKind } from '@cowoo/shared'

const execFileAsync = promisify(execFile)

interface ProbeSpec {
  readonly engine: EngineKind
  readonly transport: TransportKind
  readonly command: string
  readonly versionArgs: readonly string[]
}

const DEFAULT_PROBES: readonly ProbeSpec[] = [
  { engine: 'claude', transport: 'claude-sdk', command: 'claude', versionArgs: ['--version'] },
  { engine: 'codex', transport: 'codex-app-server', command: 'codex', versionArgs: ['--version'] },
  { engine: 'antigravity', transport: 'acp', command: 'agy', versionArgs: ['--version'] }
]

async function locateExecutable(command: string): Promise<string | null> {
  const finder = process.platform === 'win32' ? 'where' : 'which'
  try {
    const { stdout } = await execFileAsync(finder, [command], { timeout: 3_000 })
    const firstLine = stdout.trim().split(/\r?\n/)[0]?.trim()
    return firstLine || null
  } catch {
    return null
  }
}

async function readVersion(executablePath: string, args: readonly string[]): Promise<string | null> {
  try {
    const { stdout, stderr } = await execFileAsync(executablePath, [...args], { timeout: 3_000 })
    const output = (stdout || stderr).trim().split(/\r?\n/)[0]?.trim()
    return output || null
  } catch {
    return null
  }
}

export async function probeInstalledEngines(): Promise<EngineProbeStatus[]> {
  return Promise.all(
    DEFAULT_PROBES.map(async (spec) => {
      const executablePath = await locateExecutable(spec.command)
      const version = executablePath ? await readVersion(executablePath, spec.versionArgs) : null
      return {
        engine: spec.engine,
        transport: spec.transport,
        available: executablePath !== null,
        executablePath,
        version
      }
    })
  )
}
