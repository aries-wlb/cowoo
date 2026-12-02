import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react'
import type { WorkspaceDirectory, WorkspaceFileEntry } from '@cowoo/shared'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceFileRequest, type BrowserWorkspace } from './use-workspace-file-request'

interface TreeProps extends BrowserWorkspace {
  selected?: string
  path?: string
}

export function WorkspaceFileTree({ selected, path = '', ...workspace }: TreeProps) {
  const { t } = useTranslation()
  const result = useWorkspaceFileRequest<WorkspaceDirectory>(workspace, 'tree', path)
  if (!result || result.error || !result.data?.entries.length)
    return (
      <p className="px-2 py-1 text-xs text-muted-foreground" title={result?.error}>
        {t(!result ? 'files.loading' : result.error ? 'files.unavailable' : 'files.empty')}
      </p>
    )
  return (
    <ul>
      {result.data.entries.map((entry) => (
        <FileTreeRow
          key={entry.path}
          entry={entry}
          projectId={workspace.projectId}
          threadId={workspace.threadId}
          selected={
            selected === entry.path || selected?.startsWith(`${entry.path}/`) ? selected : undefined
          }
        />
      ))}
    </ul>
  )
}

const FileTreeRow = memo(function FileTreeRow({
  entry,
  projectId,
  threadId,
  selected
}: {
  entry: WorkspaceFileEntry
  projectId: string
  threadId: string | null
  selected?: string
}) {
  const [expanded, setExpanded] = useState(() => selected?.startsWith(`${entry.path}/`) ?? false)
  const Chevron = expanded ? ChevronDown : ChevronRight
  return (
    <li>
      <button
        type="button"
        aria-expanded={entry.directory ? expanded : undefined}
        aria-current={selected === entry.path || undefined}
        title={entry.name}
        className="flex h-7 w-full items-center gap-1 rounded-md px-1.5 text-left text-xs hover:bg-accent aria-current:bg-accent aria-current:font-medium"
        onClick={() =>
          entry.directory
            ? setExpanded(!expanded)
            : useUiShellStore.getState().openTool({
                kind: 'file',
                projectId,
                threadId,
                workspacePath: entry.path,
                path: entry.path
              })
        }
      >
        {entry.directory ? (
          <>
            <Chevron className="size-3 shrink-0" />
            <Folder className="size-3.5 shrink-0" />
          </>
        ) : (
          <FileText className="ml-4 size-3.5 shrink-0" />
        )}
        <span className="truncate">{entry.name}</span>
      </button>
      {entry.directory && expanded && (
        <div className="ml-2 border-l border-border pl-1">
          <WorkspaceFileTree
            projectId={projectId}
            threadId={threadId}
            path={entry.path}
            selected={selected}
          />
        </div>
      )}
    </li>
  )
})
