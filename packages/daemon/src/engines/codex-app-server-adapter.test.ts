import { describe, expect, it, vi } from 'vitest'
import { CodexAppServerAdapter } from './codex-app-server-adapter.js'

const { request } = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('./jsonrpc-stdio-client.js', () => ({
  JsonRpcStdioClient: class {
    constructor(
      _command: string,
      _args: string[],
      _options: unknown,
      private handlers: { onNotification(method: string, params: unknown): void }
    ) {}
    async request(method: string, params: unknown) {
      request(method, params)
      if (method === 'turn/start')
        this.handlers.onNotification('turn/completed', { turn: { status: 'completed' } })
      return { thread: { id: 'session' } }
    }
    notify() {}
    close() {}
  }
}))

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
