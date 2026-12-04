import { expect, it, vi } from 'vitest'
import { ClaudeSdkAdapter } from './claude-sdk-adapter.js'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('@anthropic-ai/claude-agent-sdk', () => ({ query, getSessionInfo: async () => null }))

it.each(['locked', 'fork', 'wrong-id', 'stderr-lock'] as const)(
  'handles Claude session recovery: %s',
  async (scenario) => {
    query.mockReset().mockImplementation(({ options }) =>
      Object.assign(
        (async function* () {
          if (scenario === 'locked') {
            yield {
              type: 'result',
              session_id: 'unconfirmed',
              is_error: true,
              result: 'Session ID is already in use'
            }
            return
          }
          if (scenario === 'stderr-lock') {
            options.stderr('Session ID is already in use')
            throw new Error('Claude Code process exited with code 1')
          }
          const session_id = scenario === 'fork' ? 'copy' : 'old'
          yield { type: 'system', subtype: 'init', session_id }
          yield { type: 'result', is_error: false, session_id }
        })(),
        { close: vi.fn() }
      )
    )
    const forkSession = scenario === 'fork' || scenario === 'wrong-id'
    const events = await Array.fromAsync(
      new ClaudeSdkAdapter().runTurn({
        engine: 'claude',
        cwd: '/workspace',
        workspaceMountPaths: ['/repos/frontend'],
        prompt: 'continue',
        systemContext: '',
        executableOverride: 'claude',
        resumeHandle: { engine: 'claude', transport: 'claude-sdk', nativeSessionId: 'old' },
        forkSession,
        signal: new AbortController().signal
      })
    )
    expect(query.mock.calls[0]?.[0].options).toMatchObject({
      resume: 'old',
      additionalDirectories: ['/repos/frontend'],
      ...(forkSession && { forkSession: true })
    })
    if (scenario === 'fork') {
      expect(events[0]).toEqual({ type: 'session_init', nativeSessionId: 'copy' })
      expect(events.at(-1)?.type).toBe('turn_complete')
    } else
      expect(events).toMatchObject([
        { type: 'error', resumeFailure: scenario === 'wrong-id' ? 'failed' : 'busy', canFork: true }
      ])
  }
)
