import { randomUUID } from 'node:crypto'
import type { UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpec } from '../mcp/cowoo-mcp-launcher.js'
import { normalizeAcpSessionUpdate } from './acp-event-normalizer.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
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

interface PendingPermission {
  resolve(approved: boolean): void
}

function selectAcpPermissionOption(params: unknown, approved: boolean): Record<string, unknown> {
  const options =
    typeof params === 'object' && params !== null && Array.isArray((params as Record<string, unknown>)['options'])
      ? ((params as Record<string, unknown>)['options'] as Array<Record<string, unknown>>)
      : []

  const preferredKinds = approved ? ['allow_once', 'allow_always'] : ['reject_once', 'reject_always']
  const chosen = options.find(
    (opt) => typeof opt['kind'] === 'string' && preferredKinds.includes(opt['kind'])
  )
  if (chosen && typeof chosen['optionId'] === 'string') {
    return { outcome: { outcome: 'selected', optionId: chosen['optionId'] } }
  }
  return { outcome: { outcome: 'cancelled' } }
}

export class AcpEngineAdapter implements AgentEngineAdapter {
  readonly transport = 'acp' as const
  private readonly pendingPermissions = new Map<string, PendingPermission>()

  constructor(readonly dialect: AcpDialectSpec = ANTIGRAVITY_ACP_DIALECT) {}

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const queue: UnifiedAgentEvent[] = []
    let wake: (() => void) | null = null
    let done = false

    const notifyWake = () => {
      const fn = wake
      wake = null
      fn?.()
    }

    const push = (event: UnifiedAgentEvent) => {
      queue.push(event)
      notifyWake()
    }

    const client = new JsonRpcStdioClient(
      this.dialect.command,
      this.dialect.args,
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
            return selectAcpPermissionOption(params, true)
          }
          const requestId = randomUUID()
          const detail =
            typeof params === 'object' && params !== null
              ? ((params as Record<string, unknown>)['toolCall'] ?? params)
              : params
          const action =
            typeof detail === 'object' &&
            detail !== null &&
            typeof (detail as Record<string, unknown>)['title'] === 'string'
              ? ((detail as Record<string, unknown>)['title'] as string)
              : 'Tool permission'

          push({ type: 'permission_request', requestId, action, detail })
          const approved = await new Promise<boolean>((resolveDecision) => {
            this.pendingPermissions.set(requestId, { resolve: resolveDecision })
            input.signal.addEventListener(
              'abort',
              () => {
                this.pendingPermissions.delete(requestId)
                resolveDecision(false)
              },
              { once: true }
            )
          })
          return selectAcpPermissionOption(params, approved)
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
        done = true
        notifyWake()
        input.signal.removeEventListener('abort', onAbort)
        client.close()
      }
    })()

    while (!done || queue.length > 0) {
      if (queue.length > 0) {
        yield queue.shift()!
        continue
      }
      await new Promise<void>((resolveWake) => {
        wake = resolveWake
      })
    }
    await runProtocol
  }

  async respondPermission(requestId: string, approved: boolean): Promise<void> {
    const pending = this.pendingPermissions.get(requestId)
    if (pending) {
      this.pendingPermissions.delete(requestId)
      pending.resolve(approved)
    }
  }
}
