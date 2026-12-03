import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { promisify } from 'node:util'
import {
  enginePreset,
  createDefaultEngineCliSettings,
  type EngineKind,
  type AllEngineCliSettings,
  type EngineProbeStatus
} from '@cowoo/shared'

const execFileAsync = promisify(execFile)

async function locateExecutable(command: string): Promise<string | null> {
  if (command.includes('/') || command.includes('\\')) {
    return existsSync(command) ? command : null
  }
  const finder = process.platform === 'win32' ? 'where' : 'which'
  try {
    const { stdout } = await execFileAsync(finder, [command], { timeout: 3_000 })
    const firstLine = stdout.trim().split(/\r?\n/)[0]?.trim()
    return firstLine || null
  } catch {
    return null
  }
}

async function readVersion(
  executablePath: string,
  args: readonly string[]
): Promise<string | null> {
  try {
    const { stdout, stderr } = await execFileAsync(executablePath, [...args], { timeout: 3_000 })
    const output = (stdout || stderr).trim().split(/\r?\n/)[0]?.trim()
    return output || null
  } catch {
    return null
  }
}

export async function probeInstalledEngines(
  settings: AllEngineCliSettings = createDefaultEngineCliSettings()
): Promise<EngineProbeStatus[]> {
  return Promise.all(
    (Object.keys(settings) as EngineKind[])
      .filter((id) => id !== 'acp_custom' || settings[id].executableOverride.trim())
      .map(async (engine) => {
        const { command, transport } = enginePreset(engine)
        const override = settings?.[engine]?.executableOverride?.trim() || ''
        const targetCommand = override || command
        const executablePath = targetCommand ? await locateExecutable(targetCommand) : null
        const version = executablePath ? await readVersion(executablePath, ['--version']) : null
        return {
          engine,
          transport,
          available: executablePath !== null,
          executablePath,
          version
        }
      })
  )
}
