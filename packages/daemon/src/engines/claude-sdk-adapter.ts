import { engineMentionInput } from './engine-mention-input.js'
import { buildClaudeIsolationEnv, buildClaudePromptInput } from './engine-image-blocks.js'
export { buildClaudeIsolationEnv }
import { randomUUID } from 'node:crypto'
import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type { InteractionResponseInput, UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpecs } from '../mcp/cowoo-mcp-launcher.js'
import { AsyncEventChannel } from './async-event-channel.js'
import {
  createClaudeNormalizerState,
  normalizeClaudeSdkMessage
} from './claude-event-normalizer.js'
export {
  createClaudeNormalizerState,
  normalizeClaudeSdkMessage
} from './claude-event-normalizer.js'
import { sessionFailureReason, sessionResumeError } from './session-resume-error.js'
import { toSdkExtraArgsRecord } from './cli-arg-parser.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
import { probeInstalledEngines } from './engine-cli-probe.js'
import {
  InteractionWaiterMap,
  STANDARD_APPROVAL_OPTIONS,
  buildClaudeAskUserAnswers,
  formatClaudeApprovalTitle,
  parseClaudeAskUserQuestions
} from './engine-interaction-normalizer.js'

export class ClaudeSdkAdapter implements AgentEngineAdapter {
  readonly transport = 'claude-sdk' as const
  private readonly pendingInteractions = new InteractionWaiterMap()
  private cachedExecutablePath: string | null = null

  private async resolveClaudeExecutable(overridePath?: string): Promise<string> {
    const trimmed = overridePath?.trim()
    if (trimmed) return trimmed
    if (this.cachedExecutablePath) return this.cachedExecutablePath
    const probes = await probeInstalledEngines()
    const claude = probes.find((probe) => probe.engine === 'claude')
    if (!claude?.available || !claude.executablePath) {
      throw new Error('Claude CLI executable ("claude") was not found in PATH.')
    }
    this.cachedExecutablePath = claude.executablePath
    return claude.executablePath
  }

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const executablePath = await this.resolveClaudeExecutable(input.executableOverride)
    const { query, getSessionInfo } = await import('@anthropic-ai/claude-agent-sdk')
    const channel = new AsyncEventChannel<UnifiedAgentEvent>()

    const abortController = new AbortController()
    const onAbort = () => abortController.abort(input.signal.reason)
    if (input.signal.aborted) abortController.abort(input.signal.reason)
    else input.signal.addEventListener('abort', onAbort, { once: true })

    const mcpServers: Options['mcpServers'] = input.mcpServer
      ? Object.fromEntries(
          buildCowooMcpStdioSpecs(input.mcpServer).map((spec) => [
            spec.name,
            {
              type: 'stdio' as const,
              command: spec.command,
              args: [...spec.args],
              env: spec.env
            }
          ])
        )
      : undefined

    const extraArgsRecord = input.extraArgs ? toSdkExtraArgsRecord(input.extraArgs) : {}

    let lockReported = false
    const options: Options = {
      ...(input.workspaceMountPaths?.length && {
        additionalDirectories: [...input.workspaceMountPaths]
      }),
      stderr: (text) => {
        if (sessionFailureReason(text) === 'busy') lockReported = true
      },
      pathToClaudeCodeExecutable: executablePath,
      cwd: input.cwd,
      env: buildClaudeIsolationEnv(process.env, input.env),
      includePartialMessages: true,
      abortController,
      mcpServersDelivery: 'argv',
      settingSources: ['user', 'project', 'local'],
      permissionMode:
        input.permissionMode === 'auto'
          ? 'auto'
          : input.permissionMode === 'accept-edits'
            ? 'acceptEdits'
            : input.permissionMode === 'full-access'
              ? 'bypassPermissions'
              : 'default',
      allowDangerouslySkipPermissions: input.permissionMode === 'full-access',
      ...(Object.keys(extraArgsRecord).length > 0 ? { extraArgs: extraArgsRecord } : {}),
      ...(input.model ? { model: input.model } : {}),
      ...(input.resumeHandle?.nativeSessionId
        ? {
            resume: input.resumeHandle.nativeSessionId,
            ...(input.forkSession && { forkSession: true })
          }
        : {}),
      ...(input.systemContext.trim().length > 0
        ? {
            systemPrompt: {
              type: 'preset' as const,
              preset: 'claude_code' as const,
              append: input.systemContext,
              snapshot: false
            }
          }
        : {}),
      ...(mcpServers ? { mcpServers } : {}),
      canUseTool: async (toolName, toolInput, context) => {
        if (toolName === 'AskUserQuestion') {
          const questions = parseClaudeAskUserQuestions(toolInput)
          if (questions.length === 0) {
            return { behavior: 'allow', updatedInput: toolInput }
          }
          const requestId = randomUUID()
          channel.push({ type: 'ask_user_request', requestId, questions })
          const response = await this.pendingInteractions.wait(requestId, input.signal, {
            kind: 'ask_user',
            cancelled: true,
            answers: {}
          })
          if (response.kind !== 'ask_user' || response.cancelled) {
            return { behavior: 'deny', message: 'User dismissed the question.' }
          }
          const answers = buildClaudeAskUserAnswers(questions, response)
          return { behavior: 'allow', updatedInput: { ...toolInput, answers } }
        }

        const rules = context.suggestions
          ?.filter((update) => update.type === 'addRules' && update.behavior === 'allow')
          .map((update) => ({ ...update, destination: 'session' as const }))

        const requestId = randomUUID()
        channel.push({
          type: 'permission_request',
          requestId,
          action: toolName,
          title: formatClaudeApprovalTitle(toolName, toolInput),
          detail: toolInput,
          options: STANDARD_APPROVAL_OPTIONS.filter(
            (option) => option.kind !== 'allow_session' || Boolean(rules?.length)
          )
        })
        const response = await this.pendingInteractions.wait(requestId, input.signal, {
          kind: 'approval',
          decision: 'deny'
        })
        if (response.kind === 'approval' && response.decision === 'allow_session') {
          return { behavior: 'allow', updatedInput: toolInput, updatedPermissions: rules }
        }
        if (response.kind === 'approval' && response.decision === 'allow_once') {
          return { behavior: 'allow', updatedInput: toolInput }
        }
        return { behavior: 'deny', message: 'User denied tool execution.' }
      }
    }

    const textPrompt = engineMentionInput(input.prompt, input.cwd, input.singleMountName).text
    const state = createClaudeNormalizerState()
    const sourceId = input.resumeHandle?.nativeSessionId
    const pump = (async () => {
      let sdkStream: ReturnType<typeof query> | undefined
      let sessionId: string | undefined
      let producedOutput = false
      try {
        sdkStream = query({
          prompt: await buildClaudePromptInput(textPrompt, input.images, sourceId ?? ''),
          options
        })
        for await (const sdkMsg of sdkStream) {
          for (const evt of normalizeClaudeSdkMessage(sdkMsg, state)) {
            if (evt.type === 'session_init') {
              if (
                sourceId &&
                (input.forkSession
                  ? evt.nativeSessionId === sourceId
                  : evt.nativeSessionId !== sourceId)
              )
                throw new Error('Claude returned an unexpected session ID.')
              sessionId = evt.nativeSessionId
            }
            if (
              evt.type === 'error' &&
              sourceId &&
              !producedOutput &&
              (!sessionId || lockReported || sessionFailureReason(evt.message) === 'busy')
            ) {
              channel.push(sessionResumeError(evt.message, true, lockReported))
              return
            }
            if (evt.type !== 'session_init' && evt.type !== 'session_title') producedOutput = true
            channel.push(evt)
          }
        }
        if (sessionId && !input.signal.aborted) {
          const info = await getSessionInfo(sessionId, { dir: input.cwd }).catch(() => undefined)
          const title =
            info?.customTitle || (info?.summary !== info?.firstPrompt ? info?.summary : undefined)
          if (title?.trim()) channel.push({ type: 'session_title', title })
        }
      } catch (error) {
        if (!input.signal.aborted) {
          const message = error instanceof Error ? error.message : String(error)
          channel.push(
            sourceId &&
              !producedOutput &&
              (!sessionId || lockReported || sessionFailureReason(message) === 'busy')
              ? sessionResumeError(message, true, lockReported)
              : { type: 'error', message, recoverable: false }
          )
        }
      } finally {
        input.signal.removeEventListener('abort', onAbort)
        sdkStream?.close()
        channel.close()
      }
    })()

    for await (const event of channel) {
      yield event
    }
    await pump
  }

  async respondInteraction(requestId: string, response: InteractionResponseInput): Promise<void> {
    this.pendingInteractions.resolve(requestId, response)
  }
}
