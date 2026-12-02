import { agentMentionPattern, type Agent } from '@cowoo/shared'
import { Children, type ReactNode } from 'react'
import { useWorkspaceStore } from '@/state/workspace-store'

export function openAgentChat(agent: Agent): void {
  const projectId = agent.projectId ?? useWorkspaceStore.getState().activeProjectId
  if (projectId) useWorkspaceStore.getState().openDirectChat(projectId, agent.id)
}

export function AgentMentionLink({
  agent,
  label
}: {
  readonly agent: Agent
  readonly label?: string
}) {
  return (
    <button
      type="button"
      onClick={() => openAgentChat(agent)}
      className="inline cursor-pointer font-medium text-brand-text underline-offset-2 transition hover:underline"
    >
      {label ?? `@${agent.name}`}
    </button>
  )
}

export function renderTextWithMentions(
  text: string,
  agentsByLowerName: ReadonlyMap<string, Agent>,
  precompiledPattern?: RegExp | null
): ReactNode {
  const pattern =
    precompiledPattern !== undefined
      ? precompiledPattern
      : agentMentionPattern(agentsByLowerName.keys())
  if (!pattern) return text
  const parts: ReactNode[] = []
  let end = 0
  for (const match of text.matchAll(pattern)) {
    const agent = agentsByLowerName.get(match[1]!.toLowerCase())!
    parts.push(text.slice(end, match.index), <AgentMentionLink key={match.index} agent={agent} label={match[0]} />)
    end = match.index + match[0].length
  }
  return parts.length ? [...parts, text.slice(end)] : text
}

export function decorateChildrenWithMentions(
  children: ReactNode,
  agentsByLowerName: ReadonlyMap<string, Agent>,
  precompiledPattern?: RegExp | null
): ReactNode {
  return Children.map(children, (child) =>
    typeof child === 'string'
      ? renderTextWithMentions(child, agentsByLowerName, precompiledPattern)
      : child
  )
}
