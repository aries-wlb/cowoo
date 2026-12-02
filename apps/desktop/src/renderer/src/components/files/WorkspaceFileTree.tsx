import { FoldContent } from '@/components/ui/fold-content'
import { ChevronRight, Folder } from 'lucide-react'
import type { WorkspaceDirectory, WorkspaceFileEntry } from '@cowoo/shared'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceFileRequest, type BrowserWorkspace } from './use-workspace-file-request'

interface TreeProps extends BrowserWorkspace {
  selected?: string
  path?: string
  expandRoot?: boolean
}

export function WorkspaceFileTree({
  selected,
  path = '',
  expandRoot = false,
  ...workspace
}: TreeProps) {
  const { t } = useTranslation()
  const result = useWorkspaceFileRequest<WorkspaceDirectory>(workspace, 'tree', path)
  if (!result || result.error || !result.data?.entries.length)
    return (
      <p className="px-2 py-1 text-xs text-muted-foreground" title={result?.error}>
        {t(!result ? 'files.loading' : result.error ? 'files.unavailable' : 'files.empty')}
      </p>
    )
  const entries = result.data.entries
  if (expandRoot && entries.length === 1 && entries[0]?.directory) {
    return <WorkspaceFileTree {...workspace} path={entries[0].path} selected={selected} />
  }
  const filesOnly = entries.every((entry) => !entry.directory)
  return (
    <ul>
      {entries.map((entry) => (
        <FileTreeRow
          key={entry.path}
          entry={entry}
          filesOnly={filesOnly}
          initiallyExpanded={expandRoot || !!selected?.startsWith(`${entry.path}/`)}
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
  filesOnly,
  initiallyExpanded,
  projectId,
  threadId,
  selected
}: {
  entry: WorkspaceFileEntry
  filesOnly: boolean
  initiallyExpanded: boolean
  projectId: string
  threadId: string | null
  selected?: string
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded)
  return (
    <li>
      <button
        type="button"
        aria-expanded={entry.directory ? expanded : undefined}
        aria-current={selected === entry.path || undefined}
        title={entry.name}
        className="grid h-7 w-full grid-cols-[0.75rem_0.875rem_minmax(0,1fr)] items-center gap-1 rounded-md px-1.5 text-left text-xs hover:bg-accent aria-current:bg-accent aria-current:font-medium"
        onClick={(event) =>
          entry.directory
            ? setExpanded(!expanded)
            : useUiShellStore.getState().openTool({
                kind: 'file',
                projectId,
                threadId,
                workspacePath: entry.path,
                path: entry.path,
                ...(event.detail >= 2 && { pinned: true })
              })
        }
      >
        {entry.directory && (
          <>
            <ChevronRight
              className={`size-3 shrink-0 motion-safe:transition-transform ${expanded ? 'rotate-90' : ''}`}
            />
            <Folder className="size-3.5 shrink-0" />
          </>
        )}
        <span className={cn('truncate', filesOnly ? 'col-span-2 col-start-2' : 'col-start-3')}>
          {entry.name}
        </span>
      </button>
      {entry.directory && (
        <FoldContent open={expanded}>
          <div className="ml-2 border-l border-border pl-1">
            <WorkspaceFileTree
              projectId={projectId}
              threadId={threadId}
              path={entry.path}
              selected={selected}
            />
          </div>
        </FoldContent>
      )}
    </li>
  )
})
