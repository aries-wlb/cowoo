import type { UnifiedAgentEvent } from '@cowoo/shared'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'

export function buildCodexLaunchArgs(skipGitRepoCheck: boolean): string[] {
  // Isolate Codex native memories via CLI override without modifying user's global config.toml.
  const args = ['app-server', '-c', 'features.memories=false']
  if (skipGitRepoCheck) {
    args.push('--skip-git-repo-check')
  }
  return args
}

export class CodexAppServerAdapter implements AgentEngineAdapter {
  readonly transport = 'codex-app-server' as const

  async *runTurn(_input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    yield {
      type: 'error',
      message: 'CodexAppServerAdapter.runTurn is not wired yet (Phase 1 skeleton)',
      recoverable: false
    }
  }

  async respondPermission(_requestId: string, _approved: boolean): Promise<void> {
    return
  }
}
