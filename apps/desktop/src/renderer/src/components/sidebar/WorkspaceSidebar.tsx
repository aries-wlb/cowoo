import type { Agent, DaemonRuntimeInfo, Project, Thread } from '@cowoo/shared'
import { SidebarAgentList } from './SidebarAgentList'
import { SidebarFooter } from './SidebarFooter'
import { SidebarHeader } from './SidebarHeader'
import { SidebarProjectList } from './SidebarProjectList'
import { SidebarThreadList } from './SidebarThreadList'

interface WorkspaceSidebarProps {
  readonly width: number
  readonly projects: readonly Project[]
  readonly activeProjectId: string | null
  readonly threads: readonly Thread[]
  readonly activeThreadId: string | null
  readonly agents: readonly Agent[]
  readonly daemon: DaemonRuntimeInfo | null
  readonly connectionError: string | null
  onCollapse(): void
  onStartResize(): void
  onSelectProject(projectId: string): void
  onCreateProject(): void
  onSelectThread(threadId: string): void
  onCreateThread(): void
  onOpenSettings(): void
}

export function WorkspaceSidebar({
  width,
  projects,
  activeProjectId,
  threads,
  activeThreadId,
  agents,
  daemon,
  connectionError,
  onCollapse,
  onStartResize,
  onSelectProject,
  onCreateProject,
  onSelectThread,
  onCreateThread,
  onOpenSettings
}: WorkspaceSidebarProps) {
  return (
    <aside
      style={{ width }}
      className="relative flex shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground"
    >
      <SidebarHeader onCollapse={onCollapse} />

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
        <SidebarProjectList
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={onSelectProject}
          onCreateProject={onCreateProject}
        />

        {activeProjectId && (
          <>
            <SidebarThreadList
              threads={threads}
              activeThreadId={activeThreadId}
              onSelectThread={onSelectThread}
              onCreateThread={onCreateThread}
            />
            <SidebarAgentList agents={agents} />
          </>
        )}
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
