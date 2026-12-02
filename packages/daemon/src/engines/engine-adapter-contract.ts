import type {
  EngineKind,
  InteractionResponseInput,
  TransportKind,
  UnifiedAgentEvent
} from '@cowoo/shared'

export interface SessionHandle {
  readonly transport: TransportKind
  readonly engine: EngineKind
  readonly nativeSessionId: string
}

export interface CowooMcpEndpoint {
  readonly url: string
  readonly bearerToken: string
  readonly projectId: string
  readonly threadId: string
  readonly agentId: string
  readonly sourceMessageId: string
}

export interface AgentTurnInput {
  readonly engine: EngineKind
  readonly cwd: string
  readonly prompt: string
  readonly systemContext: string
  readonly resumeHandle?: SessionHandle
  readonly mcpServer?: CowooMcpEndpoint
  readonly env?: Record<string, string>
  readonly effort?: string
  readonly model?: string | null
  readonly executableOverride?: string
  readonly extraArgs?: readonly string[]
  readonly autoApprovePermissions?: boolean
  readonly signal: AbortSignal
}

export interface AgentEngineAdapter {
  readonly transport: TransportKind
  runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent>
  respondInteraction(requestId: string, response: InteractionResponseInput): Promise<void>
}
