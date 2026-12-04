import { BROWSER_MCP_SERVER_NAME, BROWSER_MCP_TOOL_NAMES } from '../mcp/browser-mcp-tools.js'
import { COWOO_MCP_TOOL_NAMES } from '../mcp/cowoo-mcp-contract.js'
import type { CowooMcpStdioSpec } from '../mcp/cowoo-mcp-launcher.js'

function formatTomlString(value: string): string {
  return JSON.stringify(value)
}

export function buildCodexLaunchArgs(options: {
  readonly autoApprovePermissions?: boolean
  readonly mcpSpec?: CowooMcpStdioSpec
  readonly mcpSpecs?: readonly CowooMcpStdioSpec[]
  readonly extraArgs?: readonly string[]
}): string[] {
  // Isolate Codex native memories via CLI override without modifying user's global config.toml.
  const args = ['app-server', '-c', 'features.memories=false']
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs)
  }

  const specs = options.mcpSpecs ?? (options.mcpSpec ? [options.mcpSpec] : [])
  for (const spec of specs) {
    if (options.autoApprovePermissions) {
      const toolNames =
        spec.name === BROWSER_MCP_SERVER_NAME
          ? Object.values(BROWSER_MCP_TOOL_NAMES)
          : Object.values(COWOO_MCP_TOOL_NAMES)
      for (const tool of toolNames) {
        args.push('-c', `mcp_servers.${spec.name}.tools.${tool}.approval_mode="approve"`)
      }
    }

    const { command, args: mcpArgs, env } = spec
    args.push('-c', `mcp_servers.${spec.name}.command=${formatTomlString(command)}`)
    args.push(
      '-c',
      `mcp_servers.${spec.name}.args=[${mcpArgs.map((arg) => formatTomlString(arg)).join(', ')}]`
    )
    const envPairs = Object.entries(env)
      .map(([k, v]) => `${formatTomlString(k)} = ${formatTomlString(v)}`)
      .join(', ')
    args.push('-c', `mcp_servers.${spec.name}.env={ ${envPairs} }`)
  }

  return args
}
