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

export function resolveMessageRecipients(
  thread: Thread,
  roster: readonly Agent[],
  targetId: string,
  targetIds?: readonly string[]
): Agent[] {
  if (thread.directAgentId) {
    return [resolveMessageRecipient(thread, roster, targetId)]
  }
  const rawIds = targetIds && targetIds.length > 0 ? targetIds : [targetId]
  const seen = new Set<string>()
  const recipients: Agent[] = []
  for (const id of rawIds) {
    if (seen.has(id)) continue
    seen.add(id)
    recipients.push(resolveMessageRecipient(thread, roster, id))
  }
  return recipients
}
