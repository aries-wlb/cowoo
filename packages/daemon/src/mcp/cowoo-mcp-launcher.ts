import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CowooMcpEndpoint } from '../engines/engine-adapter-contract.js'

export interface CowooMcpStdioSpec {
  readonly name: 'cowoo'
  readonly command: string
  readonly args: readonly string[]
  readonly env: Record<string, string>
}

export function resolveCowooMcpShimPath(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  return resolve(currentDir, 'cowoo-mcp-stdio-shim.js')
}

export function buildCowooMcpStdioSpec(endpoint: CowooMcpEndpoint): CowooMcpStdioSpec {
  return {
    name: 'cowoo',
    command: process.execPath,
    args: [resolveCowooMcpShimPath()],
    env: {
      ELECTRON_RUN_AS_NODE: '1',
      COWOO_DAEMON_URL: endpoint.url,
      COWOO_DAEMON_TOKEN: endpoint.bearerToken,
      COWOO_PROJECT_ID: endpoint.projectId,
      COWOO_THREAD_ID: endpoint.threadId,
      COWOO_AGENT_ID: endpoint.agentId,
      COWOO_MESSAGE_ID: endpoint.sourceMessageId
    }
  }
}
