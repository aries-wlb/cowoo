import type { Agent } from '@cowoo/shared'
import { Children, type ReactNode } from 'react'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function openAgentInspector(agent: Agent): void {
  const projectId = agent.projectId ?? useWorkspaceStore.getState().activeProjectId
  useUiShellStore.getState().inspectAgent({ projectId, agentId: agent.id })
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
      onClick={() => openAgentInspector(agent)}
      className="inline cursor-pointer font-medium text-brand-text underline-offset-2 transition hover:underline"
    >
      {label ?? `@${agent.name}`}
    </button>
  )
}

export function renderTextWithMentions(
  text: string,
  agentsByLowerName: ReadonlyMap<string, Agent>
): ReactNode {
  const parts = text.split(/(@[A-Za-z0-9_-]+)/g)
  if (parts.length === 1) {
    return text
  }
  return parts.map((part, index) => {
    if (part.startsWith('@')) {
      const matched = agentsByLowerName.get(part.slice(1).toLowerCase())
      if (matched) {
        return <AgentMentionLink key={index} agent={matched} label={part} />
      }
    }
    return part
  })
}

export function decorateChildrenWithMentions(
  children: ReactNode,
  agentsByLowerName: ReadonlyMap<string, Agent>
): ReactNode {
  return Children.map(children, (child) =>
    typeof child === 'string' ? renderTextWithMentions(child, agentsByLowerName) : child
  )
}
