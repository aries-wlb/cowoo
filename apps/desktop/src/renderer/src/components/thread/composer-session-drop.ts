import { MAX_SESSION_MENTIONS_PER_MESSAGE, mentionToken, workspaceMentions } from '@cowoo/shared'

export function countSessionMentionsInDraft(draft: string): {
  readonly keys: Set<string>
  readonly count: number
} {
  const keys = new Set<string>()
  for (const { mention } of workspaceMentions(draft)) {
    if (mention.kind === 'session') keys.add(mention.path)
  }
  return { keys, count: keys.size }
}

export function buildSessionDropInsertion(params: {
  readonly draft: string
  readonly caret: number
  readonly threadId: string
  readonly payload: { readonly source: string; readonly sessionId: string; readonly title: string }
}):
  | { readonly ok: true; readonly nextText: string; readonly nextCaret: number }
  | { readonly ok: false; readonly reason: 'self' | 'duplicate' | 'limit' } {
  const { draft, caret, threadId, payload } = params
  const sessionKey = `${payload.source}:${payload.sessionId}`
  if (payload.source === 'cowoo' && payload.sessionId === threadId) {
    return { ok: false, reason: 'self' }
  }
  const existing = countSessionMentionsInDraft(draft)
  if (existing.keys.has(sessionKey)) {
    return { ok: false, reason: 'duplicate' }
  }
  if (existing.count >= MAX_SESSION_MENTIONS_PER_MESSAGE) {
    return { ok: false, reason: 'limit' }
  }

  const token = mentionToken({
    kind: 'session',
    path: sessionKey,
    name: payload.title
  })
  const safeCaret = Math.max(0, Math.min(caret, draft.length))
  const prefix = draft.slice(0, safeCaret)
  const suffix = draft.slice(safeCaret)
  const needsLeading = prefix.length > 0 && !/[\s(\uff08]$/.test(prefix)
  const needsTrailing = suffix.length === 0 || !/^\s/.test(suffix)
  const insertion = `${needsLeading ? ' ' : ''}${token}${needsTrailing ? ' ' : ''}`
  return {
    ok: true,
    nextText: `${prefix}${insertion}${suffix}`,
    nextCaret: prefix.length + insertion.length
  }
}
