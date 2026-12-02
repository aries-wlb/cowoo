import { useEffect, useState } from 'react'
import { daemonFetch } from '@/lib/daemon-client'
import { useWorkspaceStore } from '@/state/workspace-store'

export interface BrowserWorkspace {
  projectId: string
  threadId: string | null
}

export function useCurrentFileWorkspace(workspace?: BrowserWorkspace) {
  return useWorkspaceStore((s) => {
    if (!workspace) return true
    if (s.activeProjectId !== workspace.projectId) return false
    const worktree = (threadId: string | null) =>
      s.threadsByProject[workspace.projectId]?.find(
        (thread) =>
          thread.id === threadId && thread.workspaceMode === 'worktree' && thread.worktrees.length
      )?.id
    return worktree(s.activeThreadId) === worktree(workspace.threadId)
  })
}

export function useWorkspaceFileRequest<T>(
  workspace: BrowserWorkspace,
  operation: 'tree' | 'preview' | 'mentions',
  path: string,
  enabled = true
) {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const params = new URLSearchParams({ path })
  if (workspace.threadId) params.set('threadId', workspace.threadId)
  const url = `/api/projects/${encodeURIComponent(workspace.projectId)}/files/${operation}?${params}`
  const [result, setResult] = useState<{ url: string; data?: T; error?: string }>()
  useEffect(() => {
    if (!daemon || !enabled) return
    const abort = new AbortController()
    const fetchResult = () =>
      void daemonFetch<T>(daemon, url, { signal: abort.signal }).then(
        (data) => {
          if (!abort.signal.aborted) setResult({ url, data })
        },
        (error: unknown) => {
          if (!abort.signal.aborted) setResult({ url, error: String(error) })
        }
      )
    const timer = operation === 'mentions' ? setTimeout(fetchResult, 90) : undefined
    if (timer === undefined) fetchResult()
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [daemon, url, enabled, operation])
  return result?.url === url ? result : undefined
}
