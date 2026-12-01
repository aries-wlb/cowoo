import { AppLoadingScreen } from '@/app-shell/AppLoadingScreen'
import { AgentInspectorDialog } from '@/components/agents/AgentInspectorDialog'
import { CreateAgentDialog } from '@/components/agents/CreateAgentDialog'
import { ProjectEditorDialog } from '@/components/projects/ProjectEditorDialog'
import { WorkspaceSidebar } from '@/components/sidebar/WorkspaceSidebar'
import { ThreadWorkspace } from '@/components/thread/ThreadWorkspace'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function WorkspacePage() {
  const bootstrapped = useWorkspaceStore((s) => s.bootstrapped)
  const sidebarOpen = useUiShellStore((s) => s.sidebarOpen)

  if (!bootstrapped) {
    return <AppLoadingScreen />
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <WorkspaceSidebar open={sidebarOpen} />
      <ThreadWorkspace />
      <ProjectEditorDialog />
      <CreateAgentDialog />
      <AgentInspectorDialog />
    </div>
  )
}
