import type { UiLanguage } from '@cowoo/shared'
import { useCallback, useEffect, useState } from 'react'
import { useDaemonWebSocket } from '@/app-shell/use-daemon-websocket'
import { useDesktopMenuEvents } from '@/app-shell/use-desktop-menu-events'
import { useDocumentTheme } from '@/app-shell/use-document-theme'
import { useSidebarResize } from '@/app-shell/use-sidebar-resize'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { WorkspaceSidebar } from '@/components/sidebar/WorkspaceSidebar'
import { ThreadWorkspace } from '@/components/thread/ThreadWorkspace'
import { TooltipProvider } from '@/components/ui/tooltip'
import { setRendererUiLanguage } from '@/i18n/renderer-i18n'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function App() {
  const {
    daemon,
    connectionError,
    engines,
    projects,
    expandedProjectIds,
    activeProjectId,
    agentsByProject,
    threadsByProject,
    activeThreadId,
    bootstrap,
    toggleProject,
    selectThread,
    createProject,
    createThread
  } = useWorkspaceStore()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setTheme] = useDocumentTheme()
  const [language, setLanguage] = useState<UiLanguage>('system')
  const { width: sidebarWidth, startResize } = useSidebarResize()
  const applyDaemonEvent = useThreadMessagesStore((state) => state.applyDaemonEvent)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useDaemonWebSocket(daemon, applyDaemonEvent)

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), [])
  const handleToggleSidebar = useCallback(() => setSidebarOpen((open) => !open), [])
  useDesktopMenuEvents({
    onOpenSettings: handleOpenSettings,
    onToggleSidebar: handleToggleSidebar
  })

  const handleLanguageChange = async (next: UiLanguage) => {
    setLanguage(next)
    await setRendererUiLanguage(next)
  }

  const handleCreateProject = async () => {
    const folders = (await window.cowooDesktop?.pickFolders()) ?? []
    if (folders.length === 0) {
      return
    }
    const inferredName = folders[0]?.split('/').filter(Boolean).at(-1) ?? 'Untitled Project'
    await createProject(inferredName, folders)
  }

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null
  const activeThreads = activeProjectId ? (threadsByProject[activeProjectId] ?? []) : []
  const activeAgents = activeProjectId ? (agentsByProject[activeProjectId] ?? []) : []
  const activeThread = activeThreads.find((thread) => thread.id === activeThreadId) ?? null

  return (
    <TooltipProvider>
      {settingsOpen ? (
        <SettingsPage
          theme={theme}
          language={language}
          engines={engines}
          onBack={() => setSettingsOpen(false)}
          onChangeTheme={setTheme}
          onChangeLanguage={(next) => void handleLanguageChange(next)}
        />
      ) : (
        <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
          {sidebarOpen && (
            <WorkspaceSidebar
              width={sidebarWidth}
              projects={projects}
              activeProjectId={activeProjectId}
              expandedProjectIds={expandedProjectIds}
              threadsByProject={threadsByProject}
              agentsByProject={agentsByProject}
              activeThreadId={activeThreadId}
              daemon={daemon}
              connectionError={connectionError}
              onCollapse={() => setSidebarOpen(false)}
              onStartResize={startResize}
              onToggleProject={(projectId) => void toggleProject(projectId)}
              onCreateProject={() => void handleCreateProject()}
              onSelectThread={selectThread}
              onCreateThread={(projectId) => void createThread(projectId)}
              onOpenSettings={handleOpenSettings}
            />
          )}

          <ThreadWorkspace
            sidebarOpen={sidebarOpen}
            daemon={daemon}
            activeProject={activeProject}
            activeThread={activeThread}
            agents={activeAgents}
            engines={engines}
            onExpandSidebar={() => setSidebarOpen(true)}
          />
        </div>
      )}
    </TooltipProvider>
  )
}
