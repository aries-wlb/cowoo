import type { Agent } from '@cowoo/shared'

export interface ActiveMentionRange {
  readonly start: number
  readonly end: number
  readonly query: string
}

/** Detects an active "@query" token immediately before the caret anywhere in the input. */
export function detectActiveMentionQuery(text: string, caret: number): ActiveMentionRange | null {
  const safeCaret = Math.max(0, Math.min(caret, text.length))
  const beforeCaret = text.slice(0, safeCaret)
  const match = beforeCaret.match(/(?:^|[\s(\uff08])@([A-Za-z0-9_-]*)$/)
  if (!match) {
    return null
  }
  const query = match[1] ?? ''
  const atIndex = safeCaret - query.length - 1
  if (atIndex < 0 || text[atIndex] !== '@') {
    return null
  }
  return { start: atIndex, end: safeCaret, query }
}

/** Finds the first valid @Agent mention anywhere in the draft text. */
export function findMentionedAgent(text: string, agents: readonly Agent[]): Agent | null {
  if (!text || agents.length === 0) {
    return null
  }
  const byLowerName = new Map(agents.map((agent) => [agent.name.toLowerCase(), agent]))
  const regex = /(?:^|[\s(\uff08])@([A-Za-z0-9_-]+)(?=\s|$|[.,!?;:)\u3002\uff0c\uff01\uff1f\uff09])/g
  let match: RegExpExecArray | null = regex.exec(text)
  while (match) {
    const candidate = match[1]?.toLowerCase()
    if (candidate) {
      const found = byLowerName.get(candidate)
      if (found) {
        return found
      }
    }
    match = regex.exec(text)
  }
  return null
}

/** Replaces the active @query span (or inserts at caret) with "@AgentName ". */
export function insertAgentMention(
  text: string,
  agentName: string,
  range: { readonly start: number; readonly end: number }
): { readonly nextText: string; readonly nextCaret: number } {
  const prefix = text.slice(0, range.start)
  const suffix = text.slice(range.end)
  const needsLeadingSpace = prefix.length > 0 && !/[\s(\uff08]$/.test(prefix)
  const needsTrailingSpace = suffix.length === 0 || !/^\s/.test(suffix)
  const insertion = `${needsLeadingSpace ? ' ' : ''}@${agentName}${needsTrailingSpace ? ' ' : ''}`
  const nextText = `${prefix}${insertion}${suffix}`
  const nextCaret = prefix.length + insertion.length
  return { nextText, nextCaret }
}
