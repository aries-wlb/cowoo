import { engineMentionInput } from './engine-mention-input.js'
import { buildAcpPromptBlocks } from './engine-image-blocks.js'
import { randomUUID } from 'node:crypto'
import {
  ENGINE_DISPLAY_NAMES,
  ENGINE_PRESETS,
  type InteractionResponseInput,
  type TokenUsage,
  type UnifiedAgentEvent
} from '@cowoo/shared'
import { buildCowooMcpStdioSpecs } from '../mcp/cowoo-mcp-launcher.js'
import { normalizeAcpSessionUpdate, parseAcpUsageUpdate } from './acp-event-normalizer.js'
import { AsyncEventChannel } from './async-event-channel.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
import {
  InteractionWaiterMap,
  parseAcpApprovalOptions,
  selectAcpPermissionResponse
} from './engine-interaction-normalizer.js'
import { JsonRpcStdioClient } from './jsonrpc-stdio-client.js'

export class AcpEngineAdapter implements AgentEngineAdapter {
  readonly transport = 'acp' as const
  private readonly pendingInteractions = new InteractionWaiterMap()

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const channel = new AsyncEventChannel<UnifiedAgentEvent>()
    const push = (event: UnifiedAgentEvent) => channel.push(event)
    let activeSessionId: string | undefined
    let lastUsage: TokenUsage | null = null

    const preset = ENGINE_PRESETS[input.engine]
    const command = input.executableOverride?.trim() || preset.command
    if (!command)
      throw new Error(
        `Configure an executable for ${ENGINE_DISPLAY_NAMES[input.engine]} in Settings > Agent Engines.`
      )
    const client = new JsonRpcStdioClient(
      command,
      [...preset.args, ...(input.extraArgs ?? [])],
      {
        cwd: input.cwd,
        env:
          input.engine === 'antigravity'
            ? { AGY_CLI_DISABLE_AUTO_UPDATE: 'true', ...input.env }
            : input.env
      },
      {
        onNotification: (method, params) => {
          if (
            activeSessionId &&
            method === 'session/update' &&
            (params as { sessionId?: string } | null)?.sessionId === activeSessionId
          ) {
            lastUsage = parseAcpUsageUpdate(params) ?? lastUsage
            for (const evt of normalizeAcpSessionUpdate(params)) {
              push(evt)
            }
          }
        },
        onRequest: async (method, params) => {
          if (method !== 'session/request_permission') {
            return {}
          }
          if (input.autoApprovePermissions) {
            return selectAcpPermissionResponse(params, {
              kind: 'approval',
              decision: 'allow_once'
            })
          }
          const requestId = randomUUID()
          const detail =
            typeof params === 'object' && params !== null
              ? ((params as Record<string, unknown>)['toolCall'] ?? params)
              : params
          const title =
            typeof detail === 'object' &&
            detail !== null &&
            typeof (detail as Record<string, unknown>)['title'] === 'string'
              ? ((detail as Record<string, unknown>)['title'] as string)
              : 'Tool permission'

          push({
            type: 'permission_request',
            requestId,
            action: title,
            title,
            detail,
            options: parseAcpApprovalOptions(params)
          })
          const response = await this.pendingInteractions.wait(requestId, input.signal, {
            kind: 'approval',
            decision: 'deny'
          })
          return selectAcpPermissionResponse(params, response)
        }
      }
    )

    const onAbort = () => client.close()
    input.signal.addEventListener('abort', onAbort, { once: true })

    const runProtocol = (async () => {
      try {
        const initRes = (await client.request(
          'initialize',
          {
            protocolVersion: 1,
            clientInfo: { name: 'cowoo', version: '0.0.1' },
            clientCapabilities: {
              fs: { readTextFile: false, writeTextFile: false },
              ...(input.engine === 'opencode' && {
                _meta: { 'opencode/child-session-updates': true }
              })
            }
          },
          input.signal
        )) as {
          agentCapabilities?: { sessionCapabilities?: { resume?: object }; loadSession?: boolean }
        }

        const mcpServers = input.mcpServer
          ? buildCowooMcpStdioSpecs(input.mcpServer).map((spec) => ({
              name: spec.name,
              command: spec.command,
              args: [...spec.args],
              env: Object.entries(spec.env).map(([name, value]) => ({ name, value }))
            }))
          : []

        let sessionId = input.resumeHandle?.nativeSessionId ?? ''
        let loaded = false
        const caps = initRes?.agentCapabilities
        const resumeMethod = caps?.sessionCapabilities?.resume
          ? 'session/resume'
          : caps?.loadSession
            ? 'session/load'
            : null
        if (sessionId && resumeMethod) {
          try {
            await client.request(
              resumeMethod,
              { sessionId, cwd: input.cwd, mcpServers },
              input.signal
            )
            loaded = true
          } catch {
            loaded = false
          }
        }

        if (!loaded) {
          const created = (await client.request(
            'session/new',
            { cwd: input.cwd, mcpServers },
            input.signal
          )) as { sessionId?: string }
          if (!created?.sessionId) {
            throw new Error(
              `ACP agent "${ENGINE_DISPLAY_NAMES[input.engine]}" did not return sessionId from session/new.`
            )
          }
          sessionId = created.sessionId
        }

        push({ type: 'session_init', nativeSessionId: sessionId })

        if (input.model) {
          await client
            .request('session/set_model', { sessionId, modelId: input.model }, input.signal)
            .catch(() => undefined)
        }

        const userText = engineMentionInput(input.prompt, input.cwd, input.singleMountName).text
        const promptText =
          input.systemContext.trim().length > 0
            ? `${input.systemContext.trim()}\n\n---\n\n${userText}`
            : userText

        const promptBlocks = await buildAcpPromptBlocks(promptText, input.images)
        activeSessionId = sessionId
        await client.request(
          'session/prompt',
          {
            sessionId,
            prompt: promptBlocks
          },
          input.signal
        )

        push(lastUsage ? { type: 'turn_complete', usage: lastUsage } : { type: 'turn_complete' })
      } catch (error) {
        if (!input.signal.aborted) {
          push({
            type: 'error',
            message: error instanceof Error ? error.message : String(error),
            recoverable: false
          })
        }
      } finally {
        input.signal.removeEventListener('abort', onAbort)
        client.close()
        channel.close()
      }
    })()

    for await (const event of channel) {
      yield event
    }
    await runProtocol
  }

  async respondInteraction(requestId: string, response: InteractionResponseInput): Promise<void> {
    this.pendingInteractions.resolve(requestId, response)
  }
}
