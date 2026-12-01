import type { EngineProbeStatus, Project, Thread } from '@cowoo/shared'
import { useTranslation } from 'react-i18next'
import { EngineProbeCard } from './EngineProbeCard'
import { ThreadComposer } from './ThreadComposer'
import { WorkspaceHeader } from './WorkspaceHeader'

interface ThreadWorkspaceProps {
  readonly sidebarOpen: boolean
  readonly activeProject: Project | null
  readonly activeThread: Thread | null
  readonly engines: readonly EngineProbeStatus[]
  onExpandSidebar(): void
}

export function ThreadWorkspace({
  sidebarOpen,
  activeProject,
  activeThread,
  engines,
  onExpandSidebar
}: ThreadWorkspaceProps) {
  const { t } = useTranslation()

  const heading = activeThread
    ? activeThread.title
    : activeProject
      ? activeProject.name
      : t('workspace.welcomeTitle', 'Cowoo Workspace')

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-background">
      <WorkspaceHeader
        sidebarOpen={sidebarOpen}
        activeProject={activeProject}
        activeThread={activeThread}
        onExpandSidebar={onExpandSidebar}
      />

      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-2xl space-y-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">{heading}</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {t(
                'app.tagline',
                'A local multi-agents collaborative development environment for AI-native developers.'
              )}
            </p>
          </div>
          <EngineProbeCard engines={engines} />
        </div>
      </div>

      <ThreadComposer />
    </main>
  )
}
