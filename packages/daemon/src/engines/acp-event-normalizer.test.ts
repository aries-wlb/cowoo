import { describe, expect, it } from 'vitest'
import { normalizeAcpSessionUpdate } from './acp-event-normalizer.js'

describe('normalizeAcpSessionUpdate', () => {
  it('receives native session names and ignores metadata-only updates', () => {
    const update = { sessionUpdate: 'session_info_update', title: 'Fix startup' }
    expect(normalizeAcpSessionUpdate({ update })).toEqual([
      { type: 'session_title', title: 'Fix startup' }
    ])
    expect(normalizeAcpSessionUpdate({ update: { sessionUpdate: 'session_info_update' } })).toEqual(
      []
    )
  })

  it('normalizes thought chunks, message chunks, tool starts, and tool completions', () => {
    expect(
      normalizeAcpSessionUpdate({
        sessionId: 's1',
        update: {
          sessionUpdate: 'agent_thought_chunk',
          content: { type: 'text', text: 'Planning' }
        }
      })
    ).toEqual([{ type: 'thinking_delta', text: 'Planning' }])

    expect(
      normalizeAcpSessionUpdate({
        sessionId: 's1',
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'Done!' } }
      })
    ).toEqual([{ type: 'message_delta', text: 'Done!' }])

    expect(
      normalizeAcpSessionUpdate({
        sessionId: 's1',
        update: {
          sessionUpdate: 'tool_call',
          toolCallId: 'tc-1',
          title: 'read_file',
          rawInput: { path: 'README.md' }
        }
      })
    ).toEqual([
      {
        type: 'tool_start',
        toolCallId: 'tc-1',
        name: 'read_file',
        input: { path: 'README.md' }
      }
    ])

    expect(
      normalizeAcpSessionUpdate({
        sessionId: 's1',
        update: {
          sessionUpdate: 'tool_call_update',
          toolCallId: 'tc-1',
          status: 'completed',
          content: [{ type: 'text', text: 'file contents' }]
        }
      })
    ).toEqual([
      {
        type: 'tool_end',
        toolCallId: 'tc-1',
        status: 'ok',
        output: 'file contents'
      }
    ])
  })
})
