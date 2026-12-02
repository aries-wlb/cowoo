import type { Agent } from '@cowoo/shared'
import { useMemo } from 'react'
import { findMentionedAgents } from './composer-mention-parser'

export function useComposerTarget(
  agents: readonly Agent[],
  directAgent: Agent | undefined,
  draft: string,
  fallbackAgentId: string | null
) {
  const pickerAgents = useMemo(
    () => (directAgent ? [directAgent] : findMentionedAgents(draft, agents)),
    [directAgent, draft, agents]
  )
  const mentionedAgent = pickerAgents[0]
  const activeTarget = useMemo(
    () =>
      directAgent ??
      mentionedAgent ??
      agents.find((agent) => agent.id === fallbackAgentId) ??
      agents.find((agent) => agent.scope !== 'builtin') ??
      agents[0] ??
      null,
    [directAgent, mentionedAgent, fallbackAgentId, agents]
  )

  return { pickerAgents, activeTarget }
}
