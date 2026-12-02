export function agentMentionPattern(names: Iterable<string>): RegExp | null {
  const alternatives = [...names]
    .toSorted((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!alternatives.length) return null
  return new RegExp(`(?<![^\\s(（])@(${alternatives.join('|')})(?=\\s|$|[.,!?;:)。，！？）])`, 'gi')
}

export function containsAgentMention(text: string, agentName: string): boolean {
  const pattern = agentMentionPattern([agentName])
  return pattern ? pattern.test(text) : false
}
