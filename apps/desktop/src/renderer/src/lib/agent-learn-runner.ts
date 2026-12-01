import type { Agent } from '@cowoo/shared'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'

/** Imperative helper so dialogs never subscribe to threadsByProject or activeThreadId. */
export async function triggerAgentLearn(
  projectId: string,
  agent: Agent,
  focusPrompt: string
): Promise<void> {
  const workspace = useWorkspaceStore.getState()
  if (!workspace.daemon) {
    return
  }
  const existingThreads = workspace.threadsByProject[projectId] ?? EMPTY_THREADS
  const targetThreadId =
    workspace.activeProjectId === projectId && workspace.activeThreadId
      ? workspace.activeThreadId
      : (existingThreads[0]?.id ?? (await workspace.createThread(projectId, 'General'))?.id ?? null)

  if (!targetThreadId) {
    return
  }
  workspace.selectThread(projectId, targetThreadId)
  const command = focusPrompt.trim() ? `/learn ${focusPrompt.trim()}` : '/learn'
  await useThreadMessagesStore
    .getState()
    .sendMessage(workspace.daemon, targetThreadId, agent.id, command)
}
