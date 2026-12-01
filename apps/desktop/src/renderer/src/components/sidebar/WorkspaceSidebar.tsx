import { useSidebarResize } from '@/app-shell/use-sidebar-resize'
import { useUiShellStore } from '@/state/ui-shell-store'
import { SidebarFooter } from './SidebarFooter'
import { SidebarHeader } from './SidebarHeader'
import { SidebarProjectTree } from './SidebarProjectTree'

export function WorkspaceSidebar() {
  const { width, startResize } = useSidebarResize()
  const setSidebarOpen = useUiShellStore((s) => s.setSidebarOpen)

  return (
    <aside
      style={{ width }}
      className="relative flex shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground"
    >
      <SidebarHeader onCollapse={() => setSidebarOpen(false)} />

      <div className="flex-1 overflow-y-auto px-2 py-2">
        <SidebarProjectTree />
      </div>

      <SidebarFooter />

      <div
        onMouseDown={startResize}
        className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize"
        role="separator"
        aria-orientation="vertical"
      />
    </aside>
  )
}
