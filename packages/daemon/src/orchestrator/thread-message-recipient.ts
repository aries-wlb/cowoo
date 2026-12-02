import type { Agent, Thread } from '@cowoo/shared'

export function resolveMessageRecipient(
  thread: Thread,
  roster: readonly Agent[],
  targetId: string
): Agent {
  if (thread.directAgentId && thread.directAgentId !== targetId) {
    throw new Error('Direct messages can only be sent to the selected agent.')
  }
  if (thread.directAgentId && thread.workspaceMode === 'worktree' && !thread.worktrees.length) {
    throw new Error('Configure the direct chat worktrees before sending a message.')
  }
  const recipient = roster.find((agent) => agent.id === targetId)
  if (!recipient) throw new Error(`Target agent not found in project: ${targetId}`)
  return recipient
}
