import { LeftSidebarSeparator } from '@/app-shell/LeftSidebarSeparator'
import { useSidebarResize } from '@/app-shell/use-sidebar-resize'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { SidebarFooter } from './SidebarFooter'
import { SidebarHeader } from './SidebarHeader'
import { SidebarProjectTree } from './SidebarProjectTree'

interface WorkspaceSidebarProps {
  readonly open: boolean
}

export function WorkspaceSidebar({ open }: WorkspaceSidebarProps) {
  const sidebar = useSidebarResize()
  const { width, isResizing } = sidebar
  const setSidebarOpen = useUiShellStore((s) => s.setSidebarOpen)

  return (
    <aside
      aria-hidden={!open}
      style={{ width: open ? width : 0 }}
      className={cn(
        'workspace-sidebar window-sidebar relative flex shrink-0 flex-col overflow-hidden bg-sidebar text-sidebar-foreground',
        open ? 'border-r border-border opacity-100' : 'pointer-events-none border-r-0 opacity-0',
        !isResizing && 'transition-[width,opacity] duration-200 ease-out'
      )}
    >
      <div style={{ width }} className="flex h-full shrink-0 flex-col">
        <SidebarHeader onCollapse={() => setSidebarOpen(false)} />

        <div className="flex-1 overflow-y-auto px-2 py-2">
          <SidebarProjectTree />
        </div>

        <SidebarFooter />
      </div>

      {open && <LeftSidebarSeparator {...sidebar} />}
    </aside>
  )
}
