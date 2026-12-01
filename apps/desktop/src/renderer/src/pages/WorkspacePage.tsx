import { AgentInspectorDialog } from '@/components/agents/AgentInspectorDialog'
import { CreateAgentDialog } from '@/components/agents/CreateAgentDialog'
import { WorkspaceSidebar } from '@/components/sidebar/WorkspaceSidebar'
import { ThreadWorkspace } from '@/components/thread/ThreadWorkspace'
import { useUiShellStore } from '@/state/ui-shell-store'

export function WorkspacePage() {
  const sidebarOpen = useUiShellStore((s) => s.sidebarOpen)

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {sidebarOpen && <WorkspaceSidebar />}
      <ThreadWorkspace />
      <CreateAgentDialog />
      <AgentInspectorDialog />
    </div>
  )
}
