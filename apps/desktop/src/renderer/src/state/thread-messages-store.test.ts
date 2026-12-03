import type { DaemonRuntimeInfo, Message, QueuedTurnItem } from '@cowoo/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useThreadMessagesStore } from './thread-messages-store'
import { useTraceFoldStore } from './trace-fold-state'

const DAEMON: DaemonRuntimeInfo = {
  pid: 1,
  host: '127.0.0.1',
  port: 43123,
  token: 'test-token-1234567890',
  startedAt: 1_000
}

function makeMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg-1',
    threadId: 'thread-a',
    senderType: 'agent',
    senderAgentId: 'agent-1',
    targetAgentId: null,
    content: '',
    steps: [],
    status: 'streaming',
    usage: null,
    createdAt: 1_000,
    completedAt: null,
    ...overrides
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}

beforeEach(() => {
  useThreadMessagesStore.setState({
    messagesByThread: {},
    queueByThread: {},
    loadingByThread: {},
    sendingByThread: {},
    abortingByThread: {},
    errorByThread: {}
  })
  useTraceFoldStore.setState({
    expandedTraces: new Set(),
    expandedToolOutputs: new Set()
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useThreadMessagesStore', () => {
  it('preserves live streaming content and steps when reloading a thread with an empty DB streaming row', async () => {
    const userMsg = makeMessage({
      id: 'user-1',
      senderType: 'user',
      senderAgentId: null,
      targetAgentId: 'agent-1',
      content: 'Question in A',
      status: 'done',
      completedAt: 1_000
    })
    const blankAgent = makeMessage({ id: 'agent-1', createdAt: 1_001 })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ messages: [userMsg, blankAgent] }))
    )

    await useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')
    useThreadMessagesStore.getState().applyDaemonEventsBatch([
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'agent-1',
        agentId: 'agent-1',
        event: {
          type: 'tool_start',
          toolCallId: 'tool-1',
          name: 'Read',
          input: { file_path: 'a.ts' }
        }
      },
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'agent-1',
        agentId: 'agent-1',
        event: { type: 'tool_end', toolCallId: 'tool-1', status: 'ok' }
      },
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'agent-1',
        agentId: 'agent-1',
        event: { type: 'message_delta', text: 'Live partial answer' }
      }
    ])

    // Simulate returning to Thread A or remounting ThreadWorkspace while daemon DB still holds blankAgent.
    await useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')

    const list = useThreadMessagesStore.getState().messagesByThread['thread-a']!
    expect(list).toHaveLength(2)
    expect(list[1]?.content).toBe('Live partial answer')
    expect(list[1]?.steps).toHaveLength(2)
    expect(list[1]?.steps[0]).toMatchObject({ kind: 'tool', toolCallId: 'tool-1', status: 'ok' })
  })

  it('does not overwrite a newer message_updated completion with an in-flight stale GET snapshot', async () => {
    const userMsg = makeMessage({
      id: 'user-1',
      senderType: 'user',
      senderAgentId: null,
      targetAgentId: 'agent-1',
      content: 'Hi',
      status: 'done',
      completedAt: 1_000
    })
    const blankAgent = makeMessage({ id: 'agent-1', createdAt: 1_001 })
    const completedAgent = makeMessage({
      id: 'agent-1',
      createdAt: 1_001,
      content: 'Final reply',
      steps: [{ kind: 'text', text: 'Final reply' }],
      status: 'done',
      completedAt: 2_000
    })

    const pendingFetch = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => pendingFetch.promise)
    )

    const loadPromise = useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')
    useThreadMessagesStore
      .getState()
      .applyDaemonEventsBatch([{ kind: 'message_updated', message: completedAgent }])

    pendingFetch.resolve(jsonResponse({ messages: [userMsg, blankAgent] }))
    await loadPromise

    const list = useThreadMessagesStore.getState().messagesByThread['thread-a']!
    expect(list.map((m) => m.id)).toEqual(['user-1', 'agent-1'])
    expect(list[1]?.status).toBe('done')
    expect(list[1]?.content).toBe('Final reply')
  })

  it('discards out-of-order older loadMessages responses for the same thread', async () => {
    const first = deferred<Response>()
    const second = deferred<Response>()
    const fetchMock = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    vi.stubGlobal('fetch', fetchMock)

    const p1 = useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')
    const p2 = useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')

    second.resolve(
      jsonResponse({
        messages: [makeMessage({ id: 'newer', content: 'v2', status: 'done', completedAt: 2_000 })]
      })
    )
    await p2

    first.resolve(
      jsonResponse({
        messages: [makeMessage({ id: 'older', content: 'v1', status: 'done', completedAt: 1_500 })]
      })
    )
    await p1

    const list = useThreadMessagesStore.getState().messagesByThread['thread-a']!
    expect(list.map((m) => m.id)).toEqual(['newer'])
  })

  it('merges background WS messages with historical messages and replays unmatched in-flight agent_events', async () => {
    const history = makeMessage({
      id: 'hist-1',
      content: 'Earlier reply',
      status: 'done',
      completedAt: 500
    })
    const active = makeMessage({ id: 'agent-2', createdAt: 1_500 })

    // Simulate background creation + streaming before Thread A was ever opened.
    useThreadMessagesStore.getState().applyDaemonEventsBatch([
      { kind: 'message_created', message: active },
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'agent-2',
        agentId: 'agent-1',
        event: { type: 'message_delta', text: 'Background stream' }
      }
    ])

    const pendingLoad = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => pendingLoad.promise)
    )
    const loadPromise = useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')

    // An agent_event for a third message not yet in local state arrives while loadMessages is in flight.
    const third = makeMessage({ id: 'agent-3', createdAt: 1_800 })
    useThreadMessagesStore.getState().applyDaemonEventsBatch([
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'agent-3',
        agentId: 'agent-1',
        event: { type: 'message_delta', text: 'Buffered delta' }
      }
    ])

    pendingLoad.resolve(jsonResponse({ messages: [history, active, third] }))
    await loadPromise

    const list = useThreadMessagesStore.getState().messagesByThread['thread-a']!
    expect(list.map((m) => m.id)).toEqual(['hist-1', 'agent-2', 'agent-3'])
    expect(list[1]?.content).toBe('Background stream')
    expect(list[2]?.content).toBe('Buffered delta')
  })

  it('clears persisted trace fold on retry message_updated and prevents stale fetch from reverting retry', async () => {
    const failed = makeMessage({
      id: 'agent-1',
      status: 'error',
      resumeFailure: 'failed',
      content: 'Resume error',
      steps: [
        {
          kind: 'tool',
          toolCallId: 't1',
          name: 'Read',
          status: 'ok',
          startedAt: 1_000,
          finishedAt: 1_100
        }
      ],
      completedAt: 1_200
    })
    const retried = makeMessage({ id: 'agent-1', status: 'streaming', content: '', steps: [] })

    useThreadMessagesStore.setState({ messagesByThread: { 'thread-a': [failed] } })
    useTraceFoldStore.getState().toggleTrace('agent-1')
    expect(useTraceFoldStore.getState().expandedTraces.has('agent-1')).toBe(true)

    const pendingLoad = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => pendingLoad.promise)
    )
    const loadPromise = useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')

    useThreadMessagesStore
      .getState()
      .applyDaemonEventsBatch([{ kind: 'message_updated', message: retried }])
    expect(useTraceFoldStore.getState().expandedTraces.has('agent-1')).toBe(false)

    pendingLoad.resolve(jsonResponse({ messages: [failed] }))
    await loadPromise

    expect(useThreadMessagesStore.getState().messagesByThread['thread-a']?.[0]?.status).toBe(
      'streaming'
    )
  })

  it('preserves early WS streaming deltas when sendMessage POST resolves afterwards', async () => {
    const userMsg = makeMessage({
      id: 'u-1',
      senderType: 'user',
      senderAgentId: null,
      targetAgentId: 'agent-1',
      content: 'Hello',
      status: 'done',
      completedAt: 1_000
    })
    const blankAgent = makeMessage({ id: 'a-1', createdAt: 1_001 })

    const postDeferred = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => postDeferred.promise)
    )

    const sendPromise = useThreadMessagesStore
      .getState()
      .sendMessage(DAEMON, 'thread-a', 'agent-1', 'Hello')

    useThreadMessagesStore.getState().applyDaemonEventsBatch([
      { kind: 'message_created', message: userMsg },
      { kind: 'message_created', message: blankAgent },
      {
        kind: 'agent_event',
        threadId: 'thread-a',
        messageId: 'a-1',
        agentId: 'agent-1',
        event: { type: 'message_delta', text: 'Already streamed' }
      }
    ])

    postDeferred.resolve(
      jsonResponse({ userMessage: userMsg, agentMessage: blankAgent, agentMessages: [blankAgent] })
    )
    await sendPromise

    const list = useThreadMessagesStore.getState().messagesByThread['thread-a']!
    expect(list[1]?.content).toBe('Already streamed')
  })

  it('preserves partial content when daemon reconciles an orphaned streaming turn as empty aborted', async () => {
    const live = makeMessage({
      id: 'agent-1',
      content: 'Partial answer',
      steps: [{ kind: 'text', text: 'Partial answer' }],
      status: 'streaming'
    })
    const orphanedAborted = makeMessage({
      id: 'agent-1',
      content: '',
      steps: [],
      status: 'aborted',
      completedAt: 2_000
    })

    useThreadMessagesStore.setState({ messagesByThread: { 'thread-a': [live] } })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ messages: [orphanedAborted] }))
    )

    await useThreadMessagesStore.getState().loadMessages(DAEMON, 'thread-a')
    const msg = useThreadMessagesStore.getState().messagesByThread['thread-a']?.[0]
    expect(msg?.status).toBe('aborted')
    expect(msg?.content).toBe('Partial answer')
    expect(msg?.steps).toHaveLength(1)
  })

  it('ignores stale loadQueue responses after thread_queue_updated arrives', async () => {
    const staleItem: QueuedTurnItem = {
      id: 'q-1',
      threadId: 'thread-a',
      targetAgentId: 'agent-1',
      content: 'Queued 1',
      createdAt: 1_000
    }
    const queueFetch = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => queueFetch.promise)
    )

    const p = useThreadMessagesStore.getState().loadQueue(DAEMON, 'thread-a')
    useThreadMessagesStore
      .getState()
      .applyDaemonEventsBatch([{ kind: 'thread_queue_updated', threadId: 'thread-a', queue: [] }])

    queueFetch.resolve(jsonResponse({ queue: [staleItem] }))
    await p

    expect(useThreadMessagesStore.getState().queueByThread['thread-a']).toEqual([])
  })
})
