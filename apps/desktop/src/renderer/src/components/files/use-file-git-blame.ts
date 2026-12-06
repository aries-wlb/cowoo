import type { FileGitBlameResponse } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { daemonFetch } from '@/lib/daemon-client'
import { useWorkspaceStore } from '@/state/workspace-store'

export function useFileGitBlame(
  projectId: string,
  threadId: string | null | undefined,
  filePath: string,
  revision: string
): FileGitBlameResponse | null {
  const daemon = useWorkspaceStore((state) => state.daemon)
  const requestKey = `${projectId}:${threadId ?? ''}:${filePath}:${revision}`
  const [entry, setEntry] = useState<{
    key: string
    data: FileGitBlameResponse | null
  } | null>(null)

  useEffect(() => {
    if (!daemon || !projectId || !filePath) return
    const controller = new AbortController()
    const params = new URLSearchParams({ path: filePath })
    if (threadId) params.set('threadId', threadId)

    void daemonFetch<FileGitBlameResponse>(
      daemon,
      `/api/projects/${encodeURIComponent(projectId)}/files/blame?${params}`,
      { signal: controller.signal }
    )
      .then((data) => {
        if (!controller.signal.aborted) setEntry({ key: requestKey, data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setEntry({ key: requestKey, data: null })
      })

    return () => controller.abort()
  }, [daemon, projectId, threadId, filePath, requestKey])

  return entry?.key === requestKey ? entry.data : null
}
