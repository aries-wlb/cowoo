import { engineMentionInput } from './engine-mention-input.js'
import { randomUUID } from 'node:crypto'
import type { InteractionResponseInput, UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpec, type CowooMcpStdioSpec } from '../mcp/cowoo-mcp-launcher.js'
import { COWOO_MCP_TOOL_NAMES } from '../mcp/cowoo-mcp-contract.js'
import { AsyncEventChannel } from './async-event-channel.js'
import { normalizeCodexNotification } from './codex-event-normalizer.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
import {
  InteractionWaiterMap,
  STANDARD_APPROVAL_OPTIONS,
  buildCodexUserInputResponse,
  formatCodexApprovalTitle,
  mapCodexApprovalDecision,
  parseCodexUserInputQuestions
} from './engine-interaction-normalizer.js'
import { JsonRpcStdioClient } from './jsonrpc-stdio-client.js'

function formatTomlString(value: string): string {
  return JSON.stringify(value)
}

export function buildCodexLaunchArgs(options: {
  readonly autoApprovePermissions?: boolean
  readonly mcpSpec?: CowooMcpStdioSpec
  readonly extraArgs?: readonly string[]
}): string[] {
  // Isolate Codex native memories via CLI override without modifying user's global config.toml.
  const args = ['app-server', '-c', 'features.memories=false']
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs)
  }
  if (options.mcpSpec) {
    if (options.autoApprovePermissions) {
      // With approvalPolicy=never, Codex rejects MCP calls that would prompt before invoking Cowoo.
      for (const tool of Object.values(COWOO_MCP_TOOL_NAMES)) {
        args.push('-c', `mcp_servers.cowoo.tools.${tool}.approval_mode="approve"`)
      }
    }
    const { command, args: mcpArgs, env } = options.mcpSpec
    args.push('-c', `mcp_servers.cowoo.command=${formatTomlString(command)}`)
    args.push(
      '-c',
      `mcp_servers.cowoo.args=[${mcpArgs.map((arg) => formatTomlString(arg)).join(', ')}]`
    )
    const envPairs = Object.entries(env)
      .map(([k, v]) => `${formatTomlString(k)} = ${formatTomlString(v)}`)
      .join(', ')
    args.push('-c', `mcp_servers.cowoo.env={ ${envPairs} }`)
  }
  return args
}

export class CodexAppServerAdapter implements AgentEngineAdapter {
  readonly transport = 'codex-app-server' as const
  private readonly pendingInteractions = new InteractionWaiterMap()

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const channel = new AsyncEventChannel<UnifiedAgentEvent>()
    const mcpSpec = input.mcpServer ? buildCowooMcpStdioSpec(input.mcpServer) : undefined
    const args = buildCodexLaunchArgs({
      mcpSpec,
      autoApprovePermissions: input.autoApprovePermissions,
      extraArgs: input.extraArgs
    })

    let resolveTurnFinished: (() => void) | null = null
    const turnFinished = new Promise<void>((resolve) => {
      resolveTurnFinished = resolve
    })

    const client = new JsonRpcStdioClient(
      input.executableOverride?.trim() || 'codex',
      args,
      { cwd: input.cwd, env: input.env },
      {
        onNotification: (method, params) => {
          for (const evt of normalizeCodexNotification(method, params)) {
            channel.push(evt)
            if (evt.type === 'turn_complete' || (evt.type === 'error' && !evt.recoverable)) {
              resolveTurnFinished?.()
            }
          }
        },
        onRequest: async (method, params) => {
          if (method === 'item/tool/requestUserInput') {
            const questions = parseCodexUserInputQuestions(params)
            if (questions.length === 0) {
              return { answers: {} }
            }
            const requestId = randomUUID()
            channel.push({ type: 'ask_user_request', requestId, questions })
            const response = await this.pendingInteractions.wait(requestId, input.signal, {
              kind: 'ask_user',
              cancelled: true,
              answers: {}
            })
            return buildCodexUserInputResponse(questions, response)
          }

          if (method.includes('Approval') || method.includes('approval')) {
            if (input.autoApprovePermissions) {
              return { decision: 'accept' }
            }
            const requestId = randomUUID()
            channel.push({
              type: 'permission_request',
              requestId,
              action: method,
              title: formatCodexApprovalTitle(method, params),
              detail: params,
              options: [...STANDARD_APPROVAL_OPTIONS]
            })
            const response = await this.pendingInteractions.wait(requestId, input.signal, {
              kind: 'approval',
              decision: 'deny'
            })
            return { decision: mapCodexApprovalDecision(response) }
          }

          return {}
        }
      }
    )

    const onAbort = () => {
      resolveTurnFinished?.()
      client.close()
    }
    input.signal.addEventListener('abort', onAbort, { once: true })

    const runProtocol = (async () => {
      try {
        await client.request(
          'initialize',
          {
            clientInfo: { name: 'cowoo', title: 'Cowoo', version: '0.0.1' },
            capabilities: { experimentalApi: true }
          },
          input.signal
        )
        client.notify('initialized')

        let threadId = input.resumeHandle?.nativeSessionId ?? ''
        let nativeTitle: string | null | undefined
        let resumed = false
        if (threadId) {
          try {
            const res = (await client.request(
              'thread/resume',
              {
                threadId,
                approvalPolicy: input.autoApprovePermissions ? 'never' : 'on-request',
                ...(input.systemContext.trim()
                  ? { developerInstructions: input.systemContext }
                  : {})
              },
              input.signal
            )) as {
              thread?: { id?: string; name?: string | null }
            }
            if (res?.thread?.id) {
              threadId = res.thread.id
              nativeTitle = res.thread.name
              resumed = true
            }
          } catch {
            resumed = false
          }
        }

        if (!resumed) {
          const started = (await client.request(
            'thread/start',
            {
              cwd: input.cwd,
              approvalPolicy: input.autoApprovePermissions ? 'never' : 'on-request',
              ...(input.model ? { model: input.model } : {}),
              ...(input.systemContext.trim().length > 0
                ? { developerInstructions: input.systemContext }
                : {})
            },
            input.signal
          )) as { thread?: { id?: string; name?: string | null } }
          if (!started?.thread?.id) {
            throw new Error('Codex app-server did not return thread.id from thread/start.')
          }
          nativeTitle = started.thread.name
          threadId = started.thread.id
        }

        channel.push({ type: 'session_init', nativeSessionId: threadId })
        if (nativeTitle?.trim()) channel.push({ type: 'session_title', title: nativeTitle })

        await client.request(
          'turn/start',
          {
            threadId,
            ...(input.model ? { model: input.model } : {}),
            ...(input.effort ? { effort: input.effort } : {}),
            input: [
              ...engineMentionInput(input.prompt, input.cwd).codex,
              ...(input.images ?? []).map((image) => ({
                type: 'localImage' as const,
                path: image.path
              }))
            ]
          },
          input.signal
        )

        await turnFinished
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
