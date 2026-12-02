import type { Agent, WorkspaceDirectory, WorkspaceMention } from '@cowoo/shared'
import { useMemo } from 'react'
import { useWorkspaceFileRequest } from '@/components/files/use-workspace-file-request'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import type { MentionOption } from './MentionPickerPopover'

export function useMentionOptions(
  agents: readonly Agent[],
  projectId: string,
  threadId: string,
  query: string,
  pickerOpen: boolean
) {
  const workspace = useMemo(
    () => ({ projectId, threadId: threadId || null }),
    [projectId, threadId]
  )
  const mount = useSingleMountName(workspace)
  const matches = useWorkspaceFileRequest<WorkspaceMention[]>(
    workspace,
    'mentions',
    query,
    pickerOpen
  )
  const filtering = Boolean(query.trim())
  const root = useWorkspaceFileRequest<WorkspaceDirectory>(
    workspace,
    'tree',
    mount ?? '',
    pickerOpen && !filtering
  )
  return useMemo<MentionOption[]>(() => {
    const items = matches?.data ?? []
    const options: MentionOption[] = agents
      .filter(
        (a) => a.name.toLowerCase().includes(query) || a.scopeSummary.toLowerCase().includes(query)
      )
      .map((agent) => ({ kind: 'agent', agent }))
    options.push(...items.filter((item) => item.kind === 'skill'))
    const paths = filtering
      ? items
      : (root?.data?.entries ?? [])
          .filter((entry) => entry.name !== '.git')
          .map((entry) => ({
            kind: entry.directory ? ('folder' as const) : ('file' as const),
            path: entry.path
          }))
    for (const kind of ['folder', 'file'] as const) {
      const group = paths.filter((item) => item.kind === kind)
      options.push(...(filtering ? group.slice(0, 20) : group))
    }
    return options
  }, [agents, query, matches, filtering, root])
}
