import type { ThemePreference, UiLanguage } from '@cowoo/shared'
import {
  Bot,
  ChevronRight,
  FolderPlus,
  GitBranch,
  MessageSquarePlus,
  PanelLeft,
  PanelLeftClose,
  Send,
  Settings
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SettingsDialog } from './components/settings-dialog.js'
import { setRendererUiLanguage } from './i18n/renderer-i18n.js'
import { useWorkspaceStore } from './state/workspace-store.js'

const MIN_SIDEBAR_WIDTH = 216
const MAX_SIDEBAR_WIDTH = 360
const DEFAULT_SIDEBAR_WIDTH = 256
const THEME_STORAGE_KEY = 'cowoo.theme'

function readSavedTheme(): ThemePreference {
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
}

export function App() {
  const { t } = useTranslation()
  const {
    daemon,
    connectionError,
    engines,
    projects,
    activeProjectId,
    agents,
    threads,
    activeThreadId,
    bootstrap,
    selectProject,
    selectThread,
    createProject,
    createThread
  } = useWorkspaceStore()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setTheme] = useState<ThemePreference>(readSavedTheme)
  const [language, setLanguage] = useState<UiLanguage>('system')
  const [draft, setDraft] = useState('')
  const resizingRef = useRef(false)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  // Sync light/dark class on <html> with explicit preference or OS scheme.
  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const useDark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', useDark)
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  // Subscribe to native application menu accelerators (Cmd+, for Settings, Cmd+B for Sidebar).
  useEffect(() => {
    const bridge = window.cowooDesktop
    if (!bridge) {
      return
    }
    const offSettings = bridge.onOpenSettings(() => setSettingsOpen(true))
    const offSidebar = bridge.onToggleSidebar(() => setSidebarOpen((open) => !open))
    return () => {
      offSettings()
      offSidebar()
    }
  }, [])

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!resizingRef.current) {
        return
      }
      const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, event.clientX))
      setSidebarWidth(clamped)
    }

    const handleMouseUp = () => {
      if (resizingRef.current) {
        resizingRef.current = false
        document.body.style.cursor = ''
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  const startResize = () => {
    resizingRef.current = true
    document.body.style.cursor = 'col-resize'
  }

  const handleLanguageChange = async (next: UiLanguage) => {
    setLanguage(next)
    await setRendererUiLanguage(next)
  }

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null
  const activeThread = threads.find((thread) => thread.id === activeThreadId) ?? null

  const handleCreateProject = async () => {
    const folders = (await window.cowooDesktop?.pickFolders()) ?? []
    if (folders.length === 0) {
      return
    }
    const inferredName = folders[0]?.split('/').filter(Boolean).at(-1) ?? 'Untitled Project'
    await createProject(inferredName, folders)
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* Left Sidebar: unified chrome with Cowoo title + collapse control right of macOS traffic lights */}
      {sidebarOpen && (
        <aside
          style={{ width: sidebarWidth }}
          className="relative flex shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground"
        >
          <div className="titlebar-drag flex items-center justify-between pr-2">
            <div className="flex min-w-0 items-center">
              <div className="traffic-light-pad" />
              <div className="titlebar-no-drag flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[4px] bg-primary" />
                <span className="text-[13px] font-semibold tracking-tight text-foreground">
                  {t('app.name', 'Cowoo')}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="titlebar-no-drag inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
              title={t('sidebar.collapse', 'Collapse Sidebar')}
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
            {/* Projects */}
            <section>
              <div className="mb-1 flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('sidebar.projects', 'Projects')}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCreateProject()}
                  className="text-[11px] font-medium text-brand-text transition hover:opacity-80"
                >
                  {t('sidebar.newProject', '+ New')}
                </button>
              </div>
              {projects.length === 0 ? (
                <button
                  type="button"
                  onClick={() => void handleCreateProject()}
                  className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-2 text-left text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-sidebar-accent hover:text-foreground"
                >
                  <FolderPlus className="h-3.5 w-3.5 shrink-0 text-brand-text" />
                  <span>{t('sidebar.openFolders', 'Open 1..N folders as Project')}</span>
                </button>
              ) : (
                <ul className="space-y-0.5">
                  {projects.map((project) => (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => void selectProject(project.id)}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition ${
                          project.id === activeProjectId
                            ? 'bg-brand-soft font-medium text-brand-text'
                            : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                        }`}
                      >
                        <span className="truncate">{project.name}</span>
                        <span className="ml-2 shrink-0 text-[11px] opacity-75">
                          {project.repos.length}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Threads */}
            {activeProject && (
              <section>
                <div className="mb-1 flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('sidebar.threads', 'Threads')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void createThread()}
                    className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
                    title={t('sidebar.newThread', 'New Thread')}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {threads.length === 0 ? (
                  <p className="px-2 py-1 text-xs text-muted-foreground">
                    {t('sidebar.noThreads', 'No threads yet.')}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {threads.map((thread) => (
                      <li key={thread.id}>
                        <button
                          type="button"
                          onClick={() => selectThread(thread.id)}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition ${
                            thread.id === activeThreadId
                              ? 'bg-sidebar-accent font-medium text-foreground'
                              : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                          }`}
                        >
                          <span className="truncate">{thread.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Agents */}
            {activeProject && (
              <section>
                <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('sidebar.agents', 'Agents')}
                </div>
                <ul className="space-y-0.5">
                  {agents.map((agent) => (
                    <li
                      key={agent.id}
                      className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] text-sidebar-foreground transition hover:bg-sidebar-accent/70"
                    >
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Bot className="h-3.5 w-3.5 shrink-0 text-brand-text" />
                        <span className="truncate">@{agent.name}</span>
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {agent.engine}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-border px-2.5 py-2 text-[11px] text-muted-foreground">
            {daemon ? (
              <span className="inline-flex items-center gap-1.5 pl-1">
                <span className="h-1.5 w-1.5 rounded-full bg-status-ready" />
                {t('sidebar.daemonConnected', 'daemon :{{port}}', { port: daemon.port })}
              </span>
            ) : connectionError ? (
              <span className="truncate pl-1 text-destructive">{connectionError}</span>
            ) : (
              <span className="pl-1">{t('sidebar.connecting', 'Connecting...')}</span>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
              title={t('sidebar.settings', 'Settings')}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </footer>

          <div
            onMouseDown={startResize}
            className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize"
            role="separator"
            aria-orientation="vertical"
          />
        </aside>
      )}

      {/* Main Workspace Canvas */}
      <main className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="titlebar-drag flex shrink-0 items-center justify-between border-b border-border px-3">
          <div className="flex min-w-0 items-center gap-2">
            {!sidebarOpen && (
              <>
                <div className="traffic-light-pad" />
                <div className="titlebar-no-drag flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[4px] bg-primary" />
                  <span className="text-[13px] font-semibold tracking-tight text-foreground">
                    {t('app.name', 'Cowoo')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="titlebar-no-drag inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  title={t('sidebar.expand', 'Expand Sidebar')}
                >
                  <PanelLeft className="h-3.5 w-3.5" />
                </button>
                <span className="h-3.5 w-px bg-border" />
              </>
            )}

            <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="truncate font-medium text-foreground">
                {activeProject ? activeProject.name : t('workspace.welcomeTitle', 'Cowoo Workspace')}
              </span>
              {activeThread && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate text-muted-foreground">{activeThread.title}</span>
                </>
              )}
            </div>
          </div>

          <div className="titlebar-no-drag flex items-center gap-2">
            {activeThread && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text">
                <GitBranch className="h-3 w-3" />
                {activeThread.workspaceMode}
              </span>
            )}
          </div>
        </header>

        {/* Thread Content Area */}
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-2xl space-y-6">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                {activeThread
                  ? activeThread.title
                  : activeProject
                    ? activeProject.name
                    : t('workspace.welcomeTitle', 'Cowoo Workspace')}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  'app.tagline',
                  'A local multi-agents collaborative development environment for AI-native developers.'
                )}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t('workspace.localEngines', 'Local Engine Probes')}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {engines.map((probe) => (
                  <div
                    key={probe.engine}
                    className="rounded-lg border border-border bg-background px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium capitalize text-foreground">
                        {probe.engine}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          probe.available ? 'bg-status-ready' : 'bg-muted-foreground/40'
                        }`}
                      />
                    </div>
                    <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      {probe.available
                        ? probe.version ?? probe.transport
                        : t('workspace.notInstalled', 'Not installed')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Group-Chat Composer */}
        <div className="shrink-0 px-6 pb-5 pt-2">
          <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-xs transition focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring">
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t(
                'workspace.composerPlaceholder',
                'Mention @Agent to route a turn, or run /learn to train a role...'
              )}
              className="w-full bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              type="button"
              disabled={!draft.trim()}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground transition hover:opacity-90 disabled:opacity-35"
              title={t('workspace.send', 'Send')}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen}
        theme={theme}
        language={language}
        engines={engines}
        onClose={() => setSettingsOpen(false)}
        onChangeTheme={setTheme}
        onChangeLanguage={(next) => void handleLanguageChange(next)}
      />
    </div>
  )
}
