import { startDaemonServer } from './server/daemon-http-server.js'

async function main(): Promise<void> {
  const portEnv = process.env['COWOO_DAEMON_PORT']
  const parsedPort = portEnv ? Number.parseInt(portEnv, 10) : 0
  const daemon = await startDaemonServer({
    port: Number.isFinite(parsedPort) && parsedPort >= 0 ? parsedPort : 0
  })

  console.log(`[cowoo-daemon] listening on http://${daemon.host}:${daemon.port}`)

  const shutdown = async () => {
    await daemon.close()
    process.exit(0)
  }

  process.once('SIGINT', () => void shutdown())
  process.once('SIGTERM', () => void shutdown())
}

void main().catch((error) => {
  console.error('[cowoo-daemon] fatal startup error:', error)
  process.exit(1)
})
