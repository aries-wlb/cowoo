import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CowooMcpEndpoint } from '../engines/engine-adapter-contract.js'
import { BROWSER_MCP_SERVER_NAME } from './browser-mcp-tools.js'

export interface CowooMcpStdioSpec {
  readonly name: 'cowoo' | typeof BROWSER_MCP_SERVER_NAME
  readonly command: string
  readonly args: readonly string[]
  readonly env: Record<string, string>
}

export function resolveCowooMcpShimPath(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  return resolve(currentDir, 'cowoo-mcp-stdio-shim.js')
}

function buildStdioSpec(
  endpoint: CowooMcpEndpoint,
  name: CowooMcpStdioSpec['name']
): CowooMcpStdioSpec {
  return {
    name,
    command: process.execPath,
    args: [resolveCowooMcpShimPath()],
    env: {
      ELECTRON_RUN_AS_NODE: '1',
      COWOO_MCP_SERVER: name,
      COWOO_DAEMON_URL: endpoint.url,
      COWOO_DAEMON_TOKEN: endpoint.bearerToken,
      COWOO_PROJECT_ID: endpoint.projectId,
      COWOO_THREAD_ID: endpoint.threadId,
      COWOO_AGENT_ID: endpoint.agentId,
      COWOO_MESSAGE_ID: endpoint.sourceMessageId
    }
  }
}

export function buildCowooMcpStdioSpec(endpoint: CowooMcpEndpoint): CowooMcpStdioSpec {
  return buildStdioSpec(endpoint, 'cowoo')
}

export function buildCowooMcpStdioSpecs(endpoint: CowooMcpEndpoint): CowooMcpStdioSpec[] {
  const specs: CowooMcpStdioSpec[] = [buildStdioSpec(endpoint, 'cowoo')]
  if (endpoint.browserMcpEnabled) {
    specs.push(buildStdioSpec(endpoint, BROWSER_MCP_SERVER_NAME))
  }
  return specs
}
