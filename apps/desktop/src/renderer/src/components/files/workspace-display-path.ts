import { useWorkspaceStore } from '@/state/workspace-store'
import type { BrowserWorkspace } from './use-workspace-file-request'

export function useSingleMountName({ projectId, threadId }: BrowserWorkspace) {
  return useWorkspaceStore((state) => {
    const thread = state.threadsByProject[projectId]?.find((t) => t.id === threadId)
    if (thread?.workspaceMode === 'worktree' && thread.worktrees.length)
      return thread.worktrees.length === 1 ? thread.worktrees[0]?.repoName : undefined
    const repos = state.projects.find((p) => p.id === projectId)?.repos
    return repos?.length === 1 ? repos[0]?.name : undefined
  })
}
