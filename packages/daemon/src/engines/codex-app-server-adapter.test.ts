import { describe, expect, it, vi } from 'vitest'
import { CodexAppServerAdapter } from './codex-app-server-adapter.js'

type Handlers = {
  onNotification(method: string, params: unknown): void
  onRequest(method: string, params: unknown): Promise<unknown>
}
const { request, onTurn } = vi.hoisted(() => ({
  request: vi.fn(),
  onTurn: vi.fn<(handlers: Handlers) => Promise<void>>()
}))
vi.mock('./jsonrpc-stdio-client.js', () => ({
  JsonRpcStdioClient: class {
    constructor(
      _command: string,
      _args: string[],
      _options: unknown,
      private handlers: Handlers
    ) {}
    async request(method: string, params: unknown) {
      request(method, params)
      if (method === 'turn/start') {
        await onTurn(this.handlers)
        this.handlers.onNotification('turn/completed', {
          threadId: 'session',
          turn: { status: 'completed' }
        })
      }
      return { thread: { id: 'session' } }
    }
    notify() {}
    close() {}
  }
}))

const turnInput = {
  engine: 'codex' as const,
  cwd: '/workspace',
  prompt: 'Review',
  systemContext: '',
  signal: new AbortController().signal
}

it('keeps the parent turn open and excludes child notifications after spawnAgent', async () => {
  onTurn.mockImplementationOnce(async ({ onNotification: notify }) => {
    notify('item/started', {
      threadId: 'session',
      item: { id: 'spawn', type: 'collabAgentToolCall', tool: 'spawnAgent' }
    })
    notify('item/agentMessage/delta', { threadId: 'child', delta: 'child text' })
    notify('item/reasoning/textDelta', { threadId: 'child', delta: 'child reasoning' })
    notify('thread/tokenUsage/updated', {
      threadId: 'child',
      tokenUsage: { last: { totalTokens: 99 } }
    })
    notify('turn/completed', { threadId: 'child', turn: { status: 'completed' } })
    notify('item/agentMessage/delta', { threadId: 'session', delta: 'parent summary' })
  })
  const events = await Array.fromAsync(new CodexAppServerAdapter().runTurn(turnInput))
  expect(events).toEqual([
    { type: 'session_init', nativeSessionId: 'session' },
    { type: 'tool_start', name: 'spawnAgent', toolCallId: 'spawn', input: undefined },
    { type: 'message_delta', text: 'parent summary' },
    { type: 'turn_complete' }
  ])
})

describe('Codex workspace permissions', () => {
  it.each([false, true])('applies the current writable mounts on resume=%s', async (resume) => {
    request.mockClear()
    const events = await Array.fromAsync(
      new CodexAppServerAdapter().runTurn({
        engine: 'codex',
        cwd: '/workspace',
        workspaceMountPaths: ['/repos/frontend', '/repos/backend'],
        prompt: 'Edit a project file',
        systemContext: 'Current workspace',
        signal: new AbortController().signal,
        autoApprovePermissions: !resume,
        ...(resume && {
          resumeHandle: {
            engine: 'codex',
            transport: 'codex-app-server',
            nativeSessionId: 'session'
          }
        })
      })
    )
    expect(events.at(-1)).toEqual({ type: 'turn_complete' })
    expect(request).toHaveBeenCalledWith(
      resume ? 'thread/resume' : 'thread/start',
      expect.objectContaining({
        cwd: '/workspace',
        sandbox: 'workspace-write',
        approvalPolicy: resume ? 'on-request' : 'never',
        config: { 'sandbox_workspace_write.writable_roots': ['/repos/frontend', '/repos/backend'] }
      })
    )
  })
})
