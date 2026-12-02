import type { Agent, WorkspaceMention } from '@cowoo/shared'
import { useMemo } from 'react'
import { useWorkspaceFileRequest } from '@/components/files/use-workspace-file-request'
import type { MentionOption } from './MentionPickerPopover'
export function useMentionOptions(
  agents: readonly Agent[],
  projectId: string,
  threadId: string,
  query: string,
  pickerOpen: boolean
) {
  const matches = useWorkspaceFileRequest<WorkspaceMention[]>(
    { projectId, threadId: threadId || null },
    'mentions',
    query,
    pickerOpen
  )
  return useMemo<MentionOption[]>(
    () => [
      ...agents
        .filter(
          (a) =>
            a.name.toLowerCase().includes(query) || a.scopeSummary.toLowerCase().includes(query)
        )
        .map((agent) => ({ kind: 'agent' as const, agent })),
      ...(matches?.data ?? [])
    ],
    [agents, query, matches]
  )
}
