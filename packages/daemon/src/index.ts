import { startDaemonServer } from './server/daemon-http-server.js'
import { resolveCowooPaths } from './paths/cowoo-paths.js'
import { createDaemonLog } from './server/daemon-log.js'

const log = createDaemonLog(resolveCowooPaths().rootDir)

function safeErrorCode(error: unknown) {
  const code = error instanceof Error && (error as NodeJS.ErrnoException).code
  return code && /^[A-Z][A-Z0-9_]{1,30}$/u.test(code) ? code : undefined
}

async function main(): Promise<void> {
  const portEnv = process.env['COWOO_DAEMON_PORT']
  const parsedPort = portEnv ? Number.parseInt(portEnv, 10) : 0
  log.write({ event: 'starting' })
  const daemon = await startDaemonServer({
    port: Number.isFinite(parsedPort) && parsedPort >= 0 ? parsedPort : 0,
    log: log.write
  })

  log.write({ event: 'listening', port: daemon.port })

  console.log(`[cowoo-daemon] listening on http://${daemon.host}:${daemon.port}`)

  const shutdown = async (signal: 'SIGINT' | 'SIGTERM') => {
    log.write({ event: 'stopping', signal })
    await daemon.close()
    log.close()
    process.exit(0)
  }

  process.once('SIGINT', () => void shutdown('SIGINT'))
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
}

process.on('uncaughtExceptionMonitor', (error) => {
  log.write({ event: 'process_failed', code: safeErrorCode(error) })
})

void main().catch((error) => {
  log.write({ event: 'startup_failed', code: safeErrorCode(error) })
  log.close()
  console.error('[cowoo-daemon] fatal startup error:', error)
  process.exit(1)
})
