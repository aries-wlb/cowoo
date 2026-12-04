import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { DaemonRuntimeInfoSchema, type DaemonRuntimeInfo } from '@cowoo/shared'
import { app } from 'electron'
import { resolveMacDaemonEnvironment } from './mac-daemon-environment'

const DAEMON_START_TIMEOUT_MS = 10_000

export function resolveCowooHome(): string {
  return resolve(process.env['COWOO_HOME'] ?? join(homedir(), '.cowoo'))
}

function resolveRuntimeFilePath(): string {
  return join(resolveCowooHome(), 'daemon.json')
}

function readRuntimeInfo(filePath: string): DaemonRuntimeInfo | null {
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

async function isDaemonHealthy(info: DaemonRuntimeInfo): Promise<boolean> {
  try {
    const res = await fetch(`http://${info.host}:${info.port}/health`, {
      headers: { Authorization: `Bearer ${info.token}` },
      signal: AbortSignal.timeout(1_500)
    })
    return res.ok
  } catch {
    return false
  }
}

function resolveDaemonEntryScript(): string {
  if (process.env['COWOO_DAEMON_ENTRY']) {
    return resolve(process.env['COWOO_DAEMON_ENTRY'])
  }
  if (app.isPackaged) {
    return join(process.resourcesPath, 'daemon', 'dist', 'index.js')
  }
  return resolve(__dirname, '../../../../packages/daemon/dist/index.js')
}

export class DaemonSupervisor {
  private spawnedChild: ChildProcess | null = null
  private currentInfo: DaemonRuntimeInfo | null = null

  async ensureRunning(): Promise<DaemonRuntimeInfo> {
    const runtimeFile = resolveRuntimeFilePath()
    const existing = readRuntimeInfo(runtimeFile)
    if (existing && (await isDaemonHealthy(existing))) {
      this.currentInfo = existing
      return existing
    }

    const entryScript = resolveDaemonEntryScript()
    if (!existsSync(entryScript)) {
      throw new Error(
        `cowoo-daemon build output not found at ${entryScript}. Run "pnpm build" first.`
      )
    }

    // Launch cowoo-daemon as a pure Node process using Electron's bundled Node 24+ runtime.
    const child = spawn(process.execPath, [entryScript], {
      env: {
        ...process.env,
        ...(app.isPackaged && process.platform === 'darwin'
          ? await resolveMacDaemonEnvironment()
          : {}),
        ELECTRON_RUN_AS_NODE: '1'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    this.spawnedChild = child

    child.stdout?.on('data', (chunk: Buffer) => {
      process.stdout.write(`[daemon] ${chunk.toString()}`)
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      process.stderr.write(`[daemon] ${chunk.toString()}`)
    })

    const deadline = Date.now() + DAEMON_START_TIMEOUT_MS
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`cowoo-daemon exited prematurely with code ${child.exitCode}`)
      }
      const candidate = readRuntimeInfo(runtimeFile)
      if (candidate && candidate.pid === child.pid && (await isDaemonHealthy(candidate))) {
        this.currentInfo = candidate
        return candidate
      }
      await new Promise((r) => setTimeout(r, 150))
    }

    throw new Error('Timed out waiting for cowoo-daemon to become healthy')
  }

  getConnectionInfo(): DaemonRuntimeInfo | null {
    return this.currentInfo
  }

  stopOwnedDaemon(): void {
    if (this.spawnedChild && this.spawnedChild.exitCode === null) {
      this.spawnedChild.kill('SIGTERM')
      this.spawnedChild = null
    }
  }
}
