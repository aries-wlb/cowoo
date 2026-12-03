import {
  defaultAgentPermission,
  engineDisplayName,
  type Agent,
  type Project,
  type SendMessageInput,
  type Thread,
  type TurnReasoning,
  type Message
} from '@cowoo/shared'
import { openingRequestForTitle } from '../db/thread-title.js'
import { resolveTurnModel, validateTurnReasoning } from '../engines/turn-reasoning.js'
import { splitCliArgs } from '../engines/cli-arg-parser.js'
import type {
  AgentTurnImageAttachment,
  AgentTurnInput
} from '../engines/engine-adapter-contract.js'
import { existsSync, mkdirSync } from 'node:fs'
import { fileWorkspace } from '../workspace/thread-workspace.js'
import { provisionProjectWorkspace } from '../workspace/workspace-provisioner.js'
import { appendTurnSystemNotes, buildAgentSystemContext } from '../prompts/agent-system-context.js'
import type { ActiveTurnRecord } from './agent-turn-executor.js'
import { loadAgentSessionHandle } from './thread-message-store.js'
import type { ThreadTurnRunnerDeps } from './thread-turn-runner.js'
export interface ThreadTurnRequest {
  readonly project: Project
  readonly thread: Thread
  readonly teammates: readonly Agent[]
  readonly agent: Agent
  readonly forkSession?: boolean
  readonly prompt: string
  readonly appendThreadTitlePrompt?: boolean
  readonly otherMentionedAgents?: readonly string[]
  readonly images?: readonly AgentTurnImageAttachment[]
  readonly reasoning?: TurnReasoning
  readonly agentMessage: Message
}
export function currentAgentPermission(deps: ThreadTurnRunnerDeps, agent: Agent) {
  return (
    agent.permissionMode ??
    defaultAgentPermission(
      agent.engine,
      deps.engineSettingsStore?.get(agent.engine).autoApprove ?? true
    )
  )
}
function currentAgentTurnModel(
  deps: ThreadTurnRunnerDeps,
  agent: Agent,
  reasoning?: TurnReasoning
) {
  const settings = deps.engineSettingsStore?.get(agent.engine)
  return resolveTurnModel(
    agent.engine,
    agent.model ?? settings?.defaultModel ?? null,
    reasoning,
    agent.reasoning,
    settings?.defaultReasoning
  )
}

export function matchesActiveTurnSettings(
  deps: ThreadTurnRunnerDeps,
  active: ActiveTurnRecord,
  agent: Agent,
  reasoning?: TurnReasoning
): boolean {
  if (
    agent.engine !== active.engine ||
    currentAgentPermission(deps, agent) !== active.permissionMode
  ) {
    return false
  }
  const selection = currentAgentTurnModel(deps, agent, reasoning)
  return selection.model === active.model && selection.effort === active.effort
}

export function resolveMessageReasoning(
  deps: ThreadTurnRunnerDeps,
  recipients: readonly Agent[],
  input: SendMessageInput
): ReadonlyMap<string, TurnReasoning> {
  const reasoningByAgent = new Map<string, TurnReasoning>(
    Object.entries(input.reasoningByAgentId ?? {})
  )
  const onlyRecipient = recipients.length === 1 ? recipients[0] : undefined
  if (onlyRecipient && input.reasoning && !reasoningByAgent.has(onlyRecipient.id)) {
    reasoningByAgent.set(onlyRecipient.id, input.reasoning)
  }
  for (const [id, preference] of reasoningByAgent) {
    const agent = recipients.find((recipient) => recipient.id === id)
    if (!agent) throw new Error('Reasoning preferences must target a message recipient.')
    validateTurnReasoning(
      agent.engine,
      agent.model ?? deps.engineSettingsStore?.get(agent.engine).defaultModel ?? null,
      preference
    )
  }
  return reasoningByAgent
}

export async function enrichTurnInputWithSessionContext(
  deps: ThreadTurnRunnerDeps,
  threadId: string,
  rawPrompt: string,
  input: AgentTurnInput
): Promise<AgentTurnInput> {
  if (!deps.sessionContextService) return input
  const ctx = await deps.sessionContextService.buildPromptContextForMessage(threadId, rawPrompt)
  return ctx ? { ...input, prompt: `${input.prompt}\n\n${ctx}` } : input
}
export function buildThreadTurnInput(
  deps: ThreadTurnRunnerDeps,
  params: ThreadTurnRequest,
  signal: AbortSignal
): AgentTurnInput {
  const { project, thread, teammates, agent } = params
  const { root, mounts } = fileWorkspace(deps.paths, project, thread)
  // In worktree mode, direct chats always run inside workspace-0 with symlinked repos (even for 1 repo).
  const isWorktreeDirectChat =
    project.defaultWorkspaceMode === 'worktree' && thread.workspaceMode === 'local'
  if (isWorktreeDirectChat && project.repos.length > 0 && !existsSync(root)) {
    provisionProjectWorkspace(deps.paths, project.id, project.repos)
  }
  const singleMount = !isWorktreeDirectChat && mounts.length === 1 ? mounts[0] : undefined
  const cwd = singleMount?.path ?? root
  if (!mounts.length || !singleMount) mkdirSync(root, { recursive: true })

  const openingRequest = openingRequestForTitle(deps.db, thread.id, agent.id)
  const prompt = appendTurnSystemNotes(params.prompt, {
    agentName: agent.name,
    includeThreadTitle: Boolean(params.appendThreadTitlePrompt && openingRequest),
    otherMentionedAgents: params.otherMentionedAgents
  })

  const systemContext = buildAgentSystemContext(
    deps.memoryStore,
    project,
    agent,
    teammates,
    { cwd, mounts },
    Boolean(thread.directAgentId)
  )
  const resumeHandle = loadAgentSessionHandle(deps.db, thread.id, agent)
  const engineCli = deps.engineSettingsStore?.get(agent.engine)
  const extraEnv = engineCli && Object.keys(engineCli.env).length > 0 ? engineCli.env : undefined
  const extraArgs = engineCli?.extraArgs ? splitCliArgs(engineCli.extraArgs) : undefined

  if (engineCli && !engineCli.enabled) {
    throw new Error(
      `Engine "${engineDisplayName(agent.engine)}" is disabled in Settings > Agent Engines.`
    )
  }

  return {
    turnKey: `${thread.id}:${agent.id}:${params.agentMessage.id}`,
    engine: agent.engine,
    cwd,
    workspaceMountPaths: mounts.map((mount) => mount.path),
    singleMountName: singleMount?.name,
    prompt,
    ...(params.images?.length ? { images: params.images } : {}),
    systemContext,
    resumeHandle,
    forkSession: params.forkSession,
    ...currentAgentTurnModel(deps, agent, params.reasoning),
    executableOverride: engineCli?.executableOverride,
    extraArgs,
    env: extraEnv,
    permissionMode: currentAgentPermission(deps, agent),
    mcpServer: {
      url: deps.getDaemonUrl(),
      bearerToken: deps.daemonToken,
      projectId: project.id,
      threadId: thread.id,
      agentId: agent.id,
      sourceMessageId: params.agentMessage.id,
      browserMcpEnabled: deps.browserStore?.getSettings().agentMcpEnabled ?? true
    },
    signal
  }
}
