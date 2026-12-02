import { describe, expect, it, vi } from 'vitest'
import { AcpEngineAdapter } from './acp-engine-adapter.js'

const { launch, request } = vi.hoisted(() => ({ launch: vi.fn(), request: vi.fn() }))
vi.mock('./jsonrpc-stdio-client.js', () => ({
  JsonRpcStdioClient: class {
    constructor(command: string, args: string[]) {
      launch(command, args)
    }
    request = request
    close() {}
  }
}))

describe('ACP engine presets', () => {
  it.each([
    ['pi', 'pi-acp', []],
    ['opencode', 'opencode', ['acp']],
    ['cursor', 'agent', ['acp']],
    ['deepseek_harness', 'dsh', ['--profile', 'acp']],
    ['codebuddy', 'codebuddy', ['--acp']]
  ] as const)('launches %s and reconnects its native session', async (engine, command, args) => {
    request
      .mockReset()
      .mockImplementation(async (method) =>
        method === 'initialize'
          ? { agentCapabilities: { sessionCapabilities: { resume: {} } } }
          : {}
      )
    const events = await Array.fromAsync(
      new AcpEngineAdapter().runTurn({
        engine,
        cwd: process.cwd(),
        prompt: 'Hello',
        systemContext: '',
        resumeHandle: { transport: 'acp', engine, nativeSessionId: 'previous' },
        extraArgs: ['--extra'],
        signal: new AbortController().signal
      })
    )
    expect(launch).toHaveBeenLastCalledWith(command, [...args, '--extra'])
    expect(request.mock.calls.map(([method]) => method)).toEqual([
      'initialize',
      'session/resume',
      'session/prompt'
    ])
    expect(events.at(-1)?.type).toBe('turn_complete')
  })
})
