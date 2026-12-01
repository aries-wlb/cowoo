import type { UnifiedAgentEvent } from '@cowoo/shared'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'

export function buildClaudeIsolationEnv(extraEnv?: Record<string, string>): Record<string, string> {
  return {
    ...extraEnv,
    // Disable Claude native auto-memory per subprocess so project agents never overwrite each other.
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1'
  }
}

export class ClaudeSdkAdapter implements AgentEngineAdapter {
  readonly transport = 'claude-sdk' as const

  async *runTurn(_input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    yield {
      type: 'error',
      message: 'ClaudeSdkAdapter.runTurn is not wired yet (Phase 1 skeleton)',
      recoverable: false
    }
  }

  async respondPermission(_requestId: string, _approved: boolean): Promise<void> {
    return
  }
}
