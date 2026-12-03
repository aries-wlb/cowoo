import { MAX_SESSION_MENTIONS_PER_MESSAGE, mentionToken, workspaceMentions } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import { buildSessionDropInsertion } from './composer-session-drop'

describe('buildSessionDropInsertion and session mention tokens', () => {
  it('inserts a formatted session mention token at the caret with clean spacing', () => {
    const res = buildSessionDropInsertion({
      draft: '@FE check this',
      caret: 14,
      threadId: 'thread-active',
      payload: { source: 'codex', sessionId: 'cx-42', title: 'Auth Refactor' }
    })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const parsed = [...workspaceMentions(res.nextText)]
    expect(parsed).toHaveLength(1)
    expect(parsed[0]?.mention).toEqual({
      kind: 'session',
      path: 'codex:cx-42',
      name: 'Auth Refactor',
      source: 'codex'
    })
  })

  it('rejects self-drops, duplicates, and messages exceeding the 5-session limit', () => {
    const selfRes = buildSessionDropInsertion({
      draft: '',
      caret: 0,
      threadId: 'thread-active',
      payload: { source: 'cowoo', sessionId: 'thread-active', title: 'Current' }
    })
    expect(selfRes).toEqual({ ok: false, reason: 'self' })

    const existing = mentionToken({ kind: 'session', path: 'cursor:c-1', name: 'Bug' })
    const dupRes = buildSessionDropInsertion({
      draft: `Look at ${existing}`,
      caret: 0,
      threadId: 'thread-active',
      payload: { source: 'cursor', sessionId: 'c-1', title: 'Bug' }
    })
    expect(dupRes).toEqual({ ok: false, reason: 'duplicate' })

    const fiveTokens = Array.from({ length: MAX_SESSION_MENTIONS_PER_MESSAGE }, (_, i) =>
      mentionToken({ kind: 'session', path: `codex:id-${i}`, name: `S${i}` })
    ).join(' ')
    const limitRes = buildSessionDropInsertion({
      draft: fiveTokens,
      caret: fiveTokens.length,
      threadId: 'thread-active',
      payload: { source: 'claude', sessionId: 'cl-6', title: 'Sixth' }
    })
    expect(limitRes).toEqual({ ok: false, reason: 'limit' })
  })
})
