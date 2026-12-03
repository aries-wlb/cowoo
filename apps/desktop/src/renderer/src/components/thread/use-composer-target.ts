import type { Agent } from '@cowoo/shared'
import { useMemo } from 'react'
import { useWorkspaceStore } from '@/state/workspace-store'
import { useThreadMessagesStore, EMPTY_MESSAGES, EMPTY_QUEUE } from '@/state/thread-messages-store'
import {
  findMentionedAgents,
  insertAgentMention,
  lastAddressedAgent
} from './composer-mention-parser'

import { useThreadHandoffsStore, EMPTY_HANDOFFS } from '@/state/thread-handoffs-store'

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

export function useDefaultComposerAgent(
  projectId: string,
  threadId: string,
  agents: readonly Agent[],
  direct?: Agent
) {
  const managerId = useWorkspaceStore(
    (s) => s.projects.find((p) => p.id === projectId)?.managerAgentId
  )
  const handoffs = useThreadHandoffsStore((s) => s.handoffsByThread[threadId] ?? EMPTY_HANDOFFS)
  const recent = useThreadMessagesStore(
    (s) =>
      direct ??
      lastAddressedAgent(
        agents,
        s.messagesByThread[threadId] ?? EMPTY_MESSAGES,
        s.queueByThread[threadId] ?? EMPTY_QUEUE,
        handoffs
      )
  )
  const agent = recent ?? agents.find((a) => a.id === managerId)
  const mention =
    !direct && agent
      ? insertAgentMention('', agent.name, { start: 0, end: 0 }, agents).nextText
      : ''
  return { agent, mention }
}
