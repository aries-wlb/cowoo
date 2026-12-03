import { engineMentionInput } from './engine-mention-input.js'
import { buildClaudeIsolationEnv, buildClaudePromptInput } from './engine-image-blocks.js'
export { buildClaudeIsolationEnv }
import { randomUUID } from 'node:crypto'
import type { Options, SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import type { InteractionResponseInput, UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpecs } from '../mcp/cowoo-mcp-launcher.js'
import { AsyncEventChannel } from './async-event-channel.js'
import { claudeTurnUsage } from './claude-turn-usage.js'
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

export interface ClaudeNormalizerState {
  streamMessageId?: string
  sawStreamTextDelta: boolean
  seenToolUseIds: Set<string>
  // Usage of the latest top-level model call; result.usage sums every call in the turn.
  lastCallUsage?: Record<string, unknown>
}

export function createClaudeNormalizerState(): ClaudeNormalizerState {
  return {
    sawStreamTextDelta: false,
    seenToolUseIds: new Set<string>()
  }
}

export function normalizeClaudeSdkMessage(
  msg: SDKMessage,
  state: ClaudeNormalizerState
): UnifiedAgentEvent[] {
  const events: UnifiedAgentEvent[] = []
  const raw = msg as Record<string, unknown>

  if (raw['parent_tool_use_id'] != null) return events

  if (
    raw['type'] === 'system' &&
    raw['subtype'] === 'init' &&
    typeof raw['session_id'] === 'string'
  ) {
    events.push({ type: 'session_init', nativeSessionId: raw['session_id'] })
    return events
  }

  if (raw['type'] === 'stream_event' && typeof raw['event'] === 'object' && raw['event'] !== null) {
    const inner = raw['event'] as Record<string, unknown>
    if (inner['type'] === 'message_start') {
      const message = inner['message'] as { id?: string } | undefined
      state.streamMessageId = message?.id
    }
    if (
      inner['type'] === 'content_block_delta' &&
      typeof inner['delta'] === 'object' &&
      inner['delta'] !== null
    ) {
      const delta = inner['delta'] as Record<string, unknown>
      if (
        delta['type'] === 'thinking_delta' &&
        typeof delta['thinking'] === 'string' &&
        delta['thinking'].length > 0
      ) {
        events.push({ type: 'thinking_delta', text: delta['thinking'] })
      } else if (
        delta['type'] === 'text_delta' &&
        typeof delta['text'] === 'string' &&
        delta['text'].length > 0
      ) {
        state.sawStreamTextDelta = true
        events.push({
          type: 'message_delta',
          text: delta['text'],
          ...(state.streamMessageId && { itemId: state.streamMessageId })
        })
      }
    }
    return events
  }

  if (
    raw['type'] === 'assistant' &&
    typeof raw['message'] === 'object' &&
    raw['message'] !== null
  ) {
    const message = raw['message'] as Record<string, unknown>
    // Subagent calls run in their own context window.
    if (typeof message['usage'] === 'object' && message['usage'] !== null) {
      state.lastCallUsage = message['usage'] as Record<string, unknown>
    }
    const content = Array.isArray(message['content'])
      ? (message['content'] as Array<Record<string, unknown>>)
      : []
    for (const block of content) {
      if (
        block['type'] === 'tool_use' &&
        typeof block['id'] === 'string' &&
        typeof block['name'] === 'string'
      ) {
        if (!state.seenToolUseIds.has(block['id'])) {
          state.seenToolUseIds.add(block['id'])
          events.push({
            type: 'tool_start',
            toolCallId: block['id'],
            name: block['name'],
            input: block['input']
          })
        }
      } else if (
        block['type'] === 'text' &&
        typeof block['text'] === 'string' &&
        block['text'].length > 0 &&
        !state.sawStreamTextDelta
      ) {
        events.push({
          type: 'message_delta',
          text: block['text'],
          ...(typeof message['id'] === 'string' && { itemId: message['id'] })
        })
      }
    }
    state.sawStreamTextDelta = false
    return events
  }

  if (raw['type'] === 'user' && typeof raw['message'] === 'object' && raw['message'] !== null) {
    const message = raw['message'] as Record<string, unknown>
    const content = Array.isArray(message['content'])
      ? (message['content'] as Array<Record<string, unknown>>)
      : []
    for (const block of content) {
      if (block['type'] === 'tool_result' && typeof block['tool_use_id'] === 'string') {
        const isError = block['is_error'] === true
        const output =
          typeof block['content'] === 'string'
            ? block['content']
            : Array.isArray(block['content'])
              ? block['content']
                  .map((item) =>
                    typeof item === 'object' && item !== null && 'text' in item
                      ? String((item as { text: unknown }).text)
                      : ''
                  )
                  .filter(Boolean)
                  .join('\n')
              : undefined
        events.push({
          type: 'tool_end',
          toolCallId: block['tool_use_id'],
          status: isError ? 'error' : 'ok',
          output
        })
      }
    }
    return events
  }

  if (raw['type'] === 'result') {
    if (typeof raw['session_id'] === 'string') {
      events.push({ type: 'session_init', nativeSessionId: raw['session_id'] })
    }
    if (raw['is_error'] === true) {
      const errorText =
        typeof raw['result'] === 'string'
          ? raw['result']
          : Array.isArray(raw['errors'])
            ? raw['errors'].map(String).join('; ')
            : 'Claude turn failed'
      events.push({ type: 'error', message: errorText, recoverable: false })
      return events
    }
    const usage =
      state.lastCallUsage ??
      (typeof raw['usage'] === 'object' && raw['usage'] !== null
        ? (raw['usage'] as Record<string, unknown>)
        : undefined)
    events.push({ type: 'turn_complete', usage: claudeTurnUsage(usage, raw['total_cost_usd']) })
  }

  return events
}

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

    const options: Options = {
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
        ? { resume: input.resumeHandle.nativeSessionId }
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
    const sdkStream = query({
      prompt: await buildClaudePromptInput(
        textPrompt,
        input.images,
        input.resumeHandle?.nativeSessionId ?? ''
      ),
      options
    })
    const state = createClaudeNormalizerState()

    const pump = (async () => {
      try {
        let sessionId: string | undefined
        for await (const sdkMsg of sdkStream) {
          for (const evt of normalizeClaudeSdkMessage(sdkMsg, state)) {
            if (evt.type === 'session_init') sessionId = evt.nativeSessionId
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
          channel.push({
            type: 'error',
            message: error instanceof Error ? error.message : String(error),
            recoverable: false
          })
        }
      } finally {
        input.signal.removeEventListener('abort', onAbort)
        sdkStream.close()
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
