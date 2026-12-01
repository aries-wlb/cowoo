import type { Agent, DaemonRuntimeInfo, Project, Thread } from '@cowoo/shared'
import { SidebarFooter } from './SidebarFooter'
import { SidebarHeader } from './SidebarHeader'
import { SidebarProjectTree } from './SidebarProjectTree'

interface WorkspaceSidebarProps {
  readonly width: number
  readonly projects: readonly Project[]
  readonly activeProjectId: string | null
  readonly expandedProjectIds: ReadonlySet<string>
  readonly threadsByProject: Readonly<Record<string, readonly Thread[]>>
  readonly agentsByProject: Readonly<Record<string, readonly Agent[]>>
  readonly activeThreadId: string | null
  readonly daemon: DaemonRuntimeInfo | null
  readonly connectionError: string | null
  onCollapse(): void
  onStartResize(): void
  onToggleProject(projectId: string): void
  onCreateProject(): void
  onSelectThread(projectId: string, threadId: string): void
  onCreateThread(projectId: string): void
  onSelectAgent?(agent: Agent): void
  onCreateAgent?(projectId: string): void
  onOpenSettings(): void
}

export function WorkspaceSidebar({
  width,
  projects,
  activeProjectId,
  expandedProjectIds,
  threadsByProject,
  agentsByProject,
  activeThreadId,
  daemon,
  connectionError,
  onCollapse,
  onStartResize,
  onToggleProject,
  onCreateProject,
  onSelectThread,
  onCreateThread,
  onSelectAgent,
  onCreateAgent,
  onOpenSettings
}: WorkspaceSidebarProps) {
  return (
    <aside
      style={{ width }}
      className="relative flex shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground"
    >
      <SidebarHeader onCollapse={onCollapse} />

      <div className="flex-1 overflow-y-auto px-2 py-2">
        <SidebarProjectTree
          projects={projects}
          activeProjectId={activeProjectId}
          expandedProjectIds={expandedProjectIds}
          threadsByProject={threadsByProject}
          agentsByProject={agentsByProject}
          activeThreadId={activeThreadId}
          onToggleProject={onToggleProject}
          onCreateProject={onCreateProject}
          onSelectThread={onSelectThread}
          onCreateThread={onCreateThread}
          onSelectAgent={onSelectAgent}
          onCreateAgent={onCreateAgent}
        />
      </div>

      <SidebarFooter
        daemon={daemon}
        connectionError={connectionError}
        onOpenSettings={onOpenSettings}
      />

      <div
        onMouseDown={onStartResize}
        className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize"
        role="separator"
        aria-orientation="vertical"
      />
    </aside>
  )
}
