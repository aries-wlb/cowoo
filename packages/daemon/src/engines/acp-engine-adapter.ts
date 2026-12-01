import type { UnifiedAgentEvent } from '@cowoo/shared'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'

export interface AcpDialectSpec {
  readonly id: string
  readonly command: string
  readonly args: readonly string[]
  readonly env?: Record<string, string>
}

export const ANTIGRAVITY_ACP_DIALECT: AcpDialectSpec = {
  id: 'antigravity',
  command: 'agy',
  args: ['acp'],
  env: {
    AGY_CLI_DISABLE_AUTO_UPDATE: 'true'
  }
}

export class AcpEngineAdapter implements AgentEngineAdapter {
  readonly transport = 'acp' as const

  constructor(readonly dialect: AcpDialectSpec = ANTIGRAVITY_ACP_DIALECT) {}

  async *runTurn(_input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    yield {
      type: 'error',
      message: `AcpEngineAdapter(${this.dialect.id}).runTurn is not wired yet (Phase 1 skeleton)`,
      recoverable: false
    }
  }

  async respondPermission(_requestId: string, _approved: boolean): Promise<void> {
    return
  }
}
