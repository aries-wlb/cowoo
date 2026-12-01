import type { Agent, EngineKind, UiLanguage } from '@cowoo/shared'
import { useCallback, useEffect, useState } from 'react'
import { useDaemonWebSocket } from '@/app-shell/use-daemon-websocket'
import { useDesktopMenuEvents } from '@/app-shell/use-desktop-menu-events'
import { useDocumentTheme } from '@/app-shell/use-document-theme'
import { useSidebarResize } from '@/app-shell/use-sidebar-resize'
import { AgentInspectorDialog } from '@/components/agents/AgentInspectorDialog'
import { CreateAgentDialog } from '@/components/agents/CreateAgentDialog'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { WorkspaceSidebar } from '@/components/sidebar/WorkspaceSidebar'
import { ThreadWorkspace } from '@/components/thread/ThreadWorkspace'
import { TooltipProvider } from '@/components/ui/tooltip'
import { setRendererUiLanguage } from '@/i18n/renderer-i18n'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'

export function App() {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const connectionError = useWorkspaceStore((s) => s.connectionError)
  const engines = useWorkspaceStore((s) => s.engines)
  const projects = useWorkspaceStore((s) => s.projects)
  const expandedProjectIds = useWorkspaceStore((s) => s.expandedProjectIds)
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId)
  const agentsByProject = useWorkspaceStore((s) => s.agentsByProject)
  const threadsByProject = useWorkspaceStore((s) => s.threadsByProject)
  const activeThreadId = useWorkspaceStore((s) => s.activeThreadId)
  const bootstrap = useWorkspaceStore((s) => s.bootstrap)
  const toggleProject = useWorkspaceStore((s) => s.toggleProject)
  const selectThread = useWorkspaceStore((s) => s.selectThread)
  const createProject = useWorkspaceStore((s) => s.createProject)
  const createThread = useWorkspaceStore((s) => s.createThread)
  const createAgent = useWorkspaceStore((s) => s.createAgent)
  const loadProjectChildren = useWorkspaceStore((s) => s.loadProjectChildren)

  const applyDaemonEventsBatch = useThreadMessagesStore((s) => s.applyDaemonEventsBatch)
  const sendMessage = useThreadMessagesStore((s) => s.sendMessage)

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [createAgentProjectId, setCreateAgentProjectId] = useState<string | null>(null)
  const [inspectedAgent, setInspectedAgent] = useState<Agent | null>(null)
  const [theme, setTheme] = useDocumentTheme()
  const [language, setLanguage] = useState<UiLanguage>('system')
  const { width: sidebarWidth, startResize } = useSidebarResize()

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useDaemonWebSocket(daemon, applyDaemonEventsBatch)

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

  const runLearnForAgent = useCallback(
    async (projectId: string, agent: Agent, focusPrompt: string) => {
      if (!daemon) {
        return
      }
      const existingThreads = threadsByProject[projectId] ?? EMPTY_THREADS
      const targetThreadId =
        activeProjectId === projectId && activeThreadId
          ? activeThreadId
          : (existingThreads[0]?.id ?? (await createThread(projectId, 'General'))?.id ?? null)
      if (!targetThreadId) {
        return
      }
      selectThread(projectId, targetThreadId)
      const command = focusPrompt ? `/learn ${focusPrompt}` : '/learn'
      await sendMessage(daemon, targetThreadId, agent.id, command)
    },
    [daemon, threadsByProject, activeProjectId, activeThreadId, createThread, selectThread, sendMessage]
  )

  const handleCreateAgentSubmit = async (input: {
    name: string
    engine: EngineKind
    learnPrompt: string
  }) => {
    if (!createAgentProjectId) {
      return
    }
    const created = await createAgent(createAgentProjectId, {
      name: input.name,
      engine: input.engine
    })
    if (created && input.learnPrompt) {
      await runLearnForAgent(createAgentProjectId, created, input.learnPrompt)
    }
  }

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null
  const activeThreads = activeProjectId ? (threadsByProject[activeProjectId] ?? EMPTY_THREADS) : EMPTY_THREADS
  const activeAgents = activeProjectId ? (agentsByProject[activeProjectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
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
              onSelectAgent={setInspectedAgent}
              onCreateAgent={setCreateAgentProjectId}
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

          <CreateAgentDialog
            open={createAgentProjectId !== null}
            engines={engines}
            onOpenChange={(open) => !open && setCreateAgentProjectId(null)}
            onSubmit={handleCreateAgentSubmit}
          />

          <AgentInspectorDialog
            agent={inspectedAgent}
            daemon={daemon}
            onClose={() => setInspectedAgent(null)}
            onSaved={(projectId) => void loadProjectChildren(projectId)}
            onRunLearn={(agent, focus) => {
              const targetProjectId = agent.projectId ?? activeProjectId
              if (targetProjectId) {
                void runLearnForAgent(targetProjectId, agent, focus)
              }
            }}
          />
        </div>
      )}
    </TooltipProvider>
  )
}
