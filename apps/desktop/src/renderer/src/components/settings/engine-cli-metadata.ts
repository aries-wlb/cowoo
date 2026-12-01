import type { EngineKind } from '@cowoo/shared'

export interface EngineCliMeta {
  readonly label: string
  readonly defaultCommand: string
  readonly summary: string
}

export const ENGINE_CLI_METADATA: Record<EngineKind, EngineCliMeta> = {
  claude: {
    label: 'Claude Code',
    defaultCommand: 'claude',
    summary: 'Anthropic Claude Code CLI over native Agent SDK transport.'
  },
  codex: {
    label: 'Codex',
    defaultCommand: 'codex',
    summary: 'OpenAI Codex CLI over JSON-RPC app-server stdio transport.'
  },
  antigravity: {
    label: 'Antigravity',
    defaultCommand: 'agy',
    summary: 'Google Antigravity CLI over Agent Client Protocol (ACP).'
  },
  acp_custom: {
    label: 'Custom ACP Agent',
    defaultCommand: 'custom-acp',
    summary: 'Any third-party CLI implementing ACP JSON-RPC 2.0 over stdio.'
  }
}

export function formatEnvLines(env: Readonly<Record<string, string>>): string {
  return Object.entries(env)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
}

export function parseEnvLines(text: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) {
      continue
    }
    const key = trimmed.slice(0, eqIndex).trim()
    const value = trimmed.slice(eqIndex + 1).trim()
    if (key) {
      result[key] = value
    }
  }
  return result
}
