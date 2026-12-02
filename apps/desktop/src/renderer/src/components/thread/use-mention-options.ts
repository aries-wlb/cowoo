import {
  formatBrowserDisplayHost,
  type Agent,
  type WorkspaceDirectory,
  type WorkspaceMention
} from '@cowoo/shared'
import { useMemo } from 'react'
import { useWorkspaceFileRequest } from '@/components/files/use-workspace-file-request'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import { useUiShellStore } from '@/state/ui-shell-store'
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
  const toolTabs = useUiShellStore((s) => s.toolTabs)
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
    const browserTabs = toolTabs
      .filter((tab) => tab.kind === 'browser')
      .map((tab) => ({
        kind: 'browser' as const,
        path: tab.url,
        name: tab.title || formatBrowserDisplayHost(tab.url).host,
        tabId: tab.tabId,
        faviconUrl: tab.faviconUrl ?? null
      }))
      .filter(
        (tab) =>
          !query || tab.name.toLowerCase().includes(query) || tab.path.toLowerCase().includes(query)
      )
    options.push(...browserTabs)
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
  }, [agents, query, matches, filtering, root, toolTabs])
}
