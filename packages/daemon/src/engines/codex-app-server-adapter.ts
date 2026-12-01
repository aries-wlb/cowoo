import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { UnifiedAgentEvent } from '@cowoo/shared'
import { buildCowooMcpStdioSpec, type CowooMcpStdioSpec } from '../mcp/cowoo-mcp-launcher.js'
import { AsyncEventChannel } from './async-event-channel.js'
import { normalizeCodexNotification } from './codex-event-normalizer.js'
import type { AgentEngineAdapter, AgentTurnInput } from './engine-adapter-contract.js'
import { JsonRpcStdioClient } from './jsonrpc-stdio-client.js'

function formatTomlString(value: string): string {
  return JSON.stringify(value)
}

export function buildCodexLaunchArgs(options: {
  readonly skipGitRepoCheck: boolean
  readonly mcpSpec?: CowooMcpStdioSpec
  readonly extraArgs?: readonly string[]
}): string[] {
  // Isolate Codex native memories via CLI override without modifying user's global config.toml.
  const args = ['app-server', '-c', 'features.memories=false']
  if (options.skipGitRepoCheck) {
    args.push('--skip-git-repo-check')
  }
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs)
  }
  if (options.mcpSpec) {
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

  async *runTurn(input: AgentTurnInput): AsyncIterable<UnifiedAgentEvent> {
    const channel = new AsyncEventChannel<UnifiedAgentEvent>()
    const mcpSpec = input.mcpServer ? buildCowooMcpStdioSpec(input.mcpServer) : undefined
    const skipGitRepoCheck = !existsSync(join(input.cwd, '.git'))
    const args = buildCodexLaunchArgs({
      skipGitRepoCheck,
      mcpSpec,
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
        onRequest: async (method) => {
          if (method.includes('Approval') || method.includes('approval')) {
            return { decision: input.autoApprovePermissions ? 'accept' : 'decline' }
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
        let resumed = false
        if (threadId) {
          try {
            const res = (await client.request('thread/resume', { threadId }, input.signal)) as {
              thread?: { id?: string }
            }
            if (res?.thread?.id) {
              threadId = res.thread.id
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
              ...(input.model ? { model: input.model } : {}),
              ...(input.systemContext.trim().length > 0
                ? { developerInstructions: input.systemContext }
                : {})
            },
            input.signal
          )) as { thread?: { id?: string } }
          if (!started?.thread?.id) {
            throw new Error('Codex app-server did not return thread.id from thread/start.')
          }
          threadId = started.thread.id
        }

        channel.push({ type: 'session_init', nativeSessionId: threadId })

        await client.request(
          'turn/start',
          {
            threadId,
            input: [{ type: 'text', text: input.prompt }]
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

  async respondPermission(_requestId: string, _approved: boolean): Promise<void> {
    return
  }
}
