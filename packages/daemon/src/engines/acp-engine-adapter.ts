import { randomUUID } from 'node:crypto'
import type { InteractionResponseInput, UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpec } from '../mcp/cowoo-mcp-launcher.js'
import { normalizeAcpSessionUpdate } from './acp-event-normalizer.js'
import { AsyncEventChannel } from './async-event-channel.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
import {
  parseAcpApprovalOptions,
  selectAcpPermissionResponse
} from './engine-interaction-normalizer.js'
import { JsonRpcStdioClient } from './jsonrpc-stdio-client.js'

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

interface PendingInteractionWaiter {
  resolve(response: InteractionResponseInput): void
}

export class AcpEngineAdapter implements AgentEngineAdapter {
  readonly transport = 'acp' as const
  private readonly pendingInteractions = new Map<string, PendingInteractionWaiter>()

  constructor(readonly dialect: AcpDialectSpec = ANTIGRAVITY_ACP_DIALECT) {}

  private waitForInteraction(
    requestId: string,
    signal: AbortSignal,
    fallback: InteractionResponseInput
  ): Promise<InteractionResponseInput> {
    return new Promise<InteractionResponseInput>((resolveDecision) => {
      const onAbort = () => {
        this.pendingInteractions.delete(requestId)
        resolveDecision(fallback)
      }
      this.pendingInteractions.set(requestId, {
        resolve: (res) => {
          signal.removeEventListener('abort', onAbort)
          resolveDecision(res)
        }
      })
      if (signal.aborted) {
        onAbort()
      } else {
        signal.addEventListener('abort', onAbort, { once: true })
      }
    })
  }

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const channel = new AsyncEventChannel<UnifiedAgentEvent>()
    const push = (event: UnifiedAgentEvent) => channel.push(event)

    const client = new JsonRpcStdioClient(
      input.executableOverride?.trim() || this.dialect.command,
      [...this.dialect.args, ...(input.extraArgs ?? [])],
      {
        cwd: input.cwd,
        env: { ...this.dialect.env, ...input.env }
      },
      {
        onNotification: (method, params) => {
          if (method === 'session/update') {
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
          const response = await this.waitForInteraction(requestId, input.signal, {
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
            clientCapabilities: { fs: { readTextFile: false, writeTextFile: false } }
          },
          input.signal
        )) as { agentCapabilities?: { loadSession?: boolean } }

        const mcpServers = input.mcpServer
          ? (() => {
              const spec = buildCowooMcpStdioSpec(input.mcpServer)
              return [
                {
                  name: spec.name,
                  command: spec.command,
                  args: [...spec.args],
                  env: Object.entries(spec.env).map(([name, value]) => ({ name, value }))
                }
              ]
            })()
          : []

        let sessionId = input.resumeHandle?.nativeSessionId ?? ''
        let loaded = false
        if (sessionId && initRes?.agentCapabilities?.loadSession) {
          try {
            await client.request(
              'session/load',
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
            throw new Error(`ACP agent "${this.dialect.id}" did not return sessionId from session/new.`)
          }
          sessionId = created.sessionId
        }

        push({ type: 'session_init', nativeSessionId: sessionId })

        if (input.model) {
          await client
            .request('session/set_model', { sessionId, modelId: input.model }, input.signal)
            .catch(() => undefined)
        }

        const promptText =
          !loaded && input.systemContext.trim().length > 0
            ? `${input.systemContext.trim()}\n\n---\n\n${input.prompt}`
            : input.prompt

        await client.request(
          'session/prompt',
          {
            sessionId,
            prompt: [{ type: 'text', text: promptText }]
          },
          input.signal
        )

        push({ type: 'turn_complete' })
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
    const pending = this.pendingInteractions.get(requestId)
    if (pending) {
      this.pendingInteractions.delete(requestId)
      pending.resolve(response)
    }
  }
}
