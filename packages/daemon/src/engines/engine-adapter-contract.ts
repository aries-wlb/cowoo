import type {
  AgentPermissionMode,
  EngineKind,
  InteractionResponseInput,
  MessageImageMimeType,
  TransportKind,
  UnifiedAgentEvent
} from '@cowoo/shared'

export interface AgentTurnImageAttachment {
  readonly name: string
  readonly mimeType: MessageImageMimeType
  readonly path: string
}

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
  readonly browserMcpEnabled?: boolean
}

export interface AgentTurnInput {
  readonly turnKey?: string
  readonly engine: EngineKind
  readonly workspaceMountPaths?: readonly string[]
  readonly singleMountName?: string
  readonly cwd: string
  readonly forkSession?: boolean
  readonly prompt: string
  readonly images?: readonly AgentTurnImageAttachment[]
  readonly systemContext: string
  readonly resumeHandle?: SessionHandle
  readonly mcpServer?: CowooMcpEndpoint
  readonly env?: Record<string, string>
  readonly effort?: string
  readonly model?: string | null
  readonly executableOverride?: string
  readonly extraArgs?: readonly string[]
  readonly permissionMode?: AgentPermissionMode
  readonly signal: AbortSignal
}

export interface AgentEngineAdapter {
  readonly transport: TransportKind
  runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent>
  respondInteraction(requestId: string, response: InteractionResponseInput): Promise<void>
  steerTurn?(
    turnKey: string,
    prompt: string,
    cwd: string,
    images?: readonly AgentTurnImageAttachment[]
  ): Promise<boolean>
}
