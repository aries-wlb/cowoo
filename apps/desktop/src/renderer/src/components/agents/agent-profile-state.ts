import {
  readAvatarAppearance,
  type Agent,
  type AvatarAppearance,
  type EngineKind,
  type TurnReasoning
} from '@cowoo/shared'

export interface ProfileMemory {
  agent: Agent
  identityMd: string
  memoryIndexMd: string
  topics: string[]
}

export interface AgentProfileState {
  readonly assignManager: boolean
  readonly name: string
  readonly avatar: AvatarAppearance
  readonly engine: EngineKind | undefined
  readonly model: string | null
  readonly reasoning: TurnReasoning | null
  readonly identity: string
  readonly memory: string
  readonly topics: string[]
  readonly scope: string
  readonly ready: boolean
  readonly saving: boolean
  readonly archiveError: 'busy' | 'failed' | null
  readonly error: string
}

export type AgentProfileAction =
  | { type: 'loaded'; data: ProfileMemory }
  | { type: 'load_error'; error: string }
  | { type: 'patch'; patch: Partial<AgentProfileState> }
  | { type: 'submit_start' }
  | { type: 'submit_done'; topics?: string[] }
  | { type: 'submit_error'; error?: string; archiveError?: 'busy' | 'failed' | null }

export function createInitialAgentProfileState(
  original: Agent | undefined,
  isNew: boolean
): AgentProfileState {
  return {
    assignManager: false,
    name: original?.name ?? '',
    avatar: readAvatarAppearance(original?.config.avatar),
    engine: original?.engine,
    model: original?.model ?? null,
    reasoning: original?.reasoning ?? null,
    identity: '',
    memory: '',
    topics: [],
    scope: '',
    ready: isNew,
    saving: false,
    archiveError: null,
    error: ''
  }
}

export function agentProfileReducer(
  state: AgentProfileState,
  action: AgentProfileAction
): AgentProfileState {
  switch (action.type) {
    case 'loaded':
      return {
        ...state,
        name: action.data.agent.name,
        avatar: readAvatarAppearance(action.data.agent.config.avatar),
        engine: action.data.agent.engine,
        model: action.data.agent.model,
        reasoning: action.data.agent.reasoning ?? null,
        identity: action.data.identityMd,
        memory: action.data.memoryIndexMd,
        topics: action.data.topics,
        scope: action.data.agent.scopeSummary,
        ready: true,
        error: ''
      }
    case 'load_error':
      return { ...state, error: action.error }
    case 'patch':
      return { ...state, ...action.patch }
    case 'submit_start':
      return { ...state, saving: true, error: '', archiveError: null }
    case 'submit_done':
      return { ...state, saving: false, ...(action.topics ? { topics: action.topics } : {}) }
    case 'submit_error':
      return {
        ...state,
        saving: false,
        ...(action.error !== undefined ? { error: action.error } : {}),
        ...(action.archiveError !== undefined ? { archiveError: action.archiveError } : {})
      }
  }
}
