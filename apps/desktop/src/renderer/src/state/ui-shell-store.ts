import { UiLanguageSchema, type UiLanguage } from '@cowoo/shared'
import { create } from 'zustand'
import { restoreRightSidebar, saveRightSidebar } from './right-sidebar-session'
import { setRendererUiLanguage } from '@/i18n/renderer-i18n'

import {
  closeToolTab,
  openToolTab,
  type WorkspaceBrowserTab,
  type WorkspaceTabs,
  type WorkspaceFileTab,
  toolTabId,
  type WorkspaceToolTab
} from './workspace-tool-tabs'

export type SettingsSectionId =
  | 'appearance'
  | 'privacy'
  | 'engines'
  | 'agentAccounts'
  | 'skills'
  | 'externalSessions'
  | 'archivedProjects'
  | 'archivedAgents'
  | 'browser'
  | 'about'

export type ProjectEditorTarget =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly projectId: string }

export interface AgentEditorTarget {
  projectId: string
  agentId?: string
}

export type WorkspaceView = 'chat' | 'automations'
export type SidebarTab = 'projects' | 'external'

interface UiShellState extends WorkspaceTabs {
  workspaceView: WorkspaceView
  setWorkspaceView(view: WorkspaceView): void
  sidebarTab: SidebarTab
  setSidebarTab(tab: SidebarTab): void
  sidebarOpen: boolean
  updateFileTab(
    id: string,
    patch: Pick<WorkspaceFileTab, 'workspacePath' | 'dirty' | 'pinned'>
  ): void
  openBrowserTab(url: string): string
  updateBrowserTab(
    tabId: string,
    patch: Partial<Pick<WorkspaceBrowserTab, 'url' | 'title' | 'faviconUrl'>>
  ): void
  rightSidebarOpen: boolean
  toggleRightSidebar(): void
  changesDrawerOpen: boolean | null
  setChangesDrawerOpen(open: boolean): void
  openChangesDrawer(): void
  pinGitDiffTab(id: string): void
  selectToolTab(id: string): void
  closeTool(id: string): void
  openTool(tab: WorkspaceToolTab): void
  welcomeOpen: boolean
  openWelcome(): void
  dismissWelcome(): void
  settingsSection: SettingsSectionId
  selectSettingsSection(section: SettingsSectionId): void
  settingsOpen: boolean
  language: UiLanguage
  projectEditor: ProjectEditorTarget | null

  setSidebarOpen(open: boolean): void
  toggleSidebar(): void
  openSettings(section?: SettingsSectionId): void
  closeSettings(): void
  setLanguage(next: UiLanguage): Promise<void>
  openCreateProject(): void
  openEditProject(projectId: string): void
  closeProjectEditor(): void
  openCreateAgent(projectId: string): void
  agentEditor: AgentEditorTarget | null
  inspectAgent(ref: Required<AgentEditorTarget>): void
  closeAgentEditor(): void
}

const LANGUAGE_STORAGE_KEY = 'cowoo.ui.language'

export const useUiShellStore = create<UiShellState>((set) => ({
  workspaceView: 'chat',
  setWorkspaceView: (workspaceView) => set({ workspaceView }),
  sidebarTab: 'projects',
  setSidebarTab: (sidebarTab) => set({ sidebarTab }),
  sidebarOpen: true,
  updateFileTab: (id, patch) =>
    set((s) => {
      const current = s.toolTabs.find((tab) => toolTabId(tab) === id)
      if (
        current?.kind !== 'file' ||
        Object.entries(patch).every(
          ([key, value]) => current[key as keyof WorkspaceFileTab] === value
        )
      )
        return s
      return {
        toolTabs: s.toolTabs.map((tab) =>
          tab === current
            ? { ...current, ...patch, ...(patch.dirty && { pinned: true as const }) }
            : tab
        )
      }
    }),
  ...restoreRightSidebar(localStorage),
  openBrowserTab: (url) => {
    const tabId = crypto.randomUUID()
    set((s) => ({
      ...openToolTab(s, { kind: 'browser', tabId, url }),
      rightSidebarOpen: true
    }))
    return tabId
  },
  updateBrowserTab: (tabId, patch) =>
    set((s) => {
      const current = s.toolTabs.find((tab) => tab.kind === 'browser' && tab.tabId === tabId)
      if (current?.kind !== 'browser') return s
      if (
        (patch.url === undefined || current.url === patch.url) &&
        (patch.title === undefined || current.title === patch.title) &&
        (patch.faviconUrl === undefined || current.faviconUrl === patch.faviconUrl)
      ) {
        return s
      }
      return {
        toolTabs: s.toolTabs.map((tab) => (tab === current ? { ...current, ...patch } : tab))
      }
    }),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
  changesDrawerOpen: localStorage.getItem('cowoo.changesDrawer.pinned') === 'true' ? true : null,
  setChangesDrawerOpen: (changesDrawerOpen) => set({ changesDrawerOpen }),
  openChangesDrawer: () => set({ rightSidebarOpen: true, changesDrawerOpen: true }),
  pinGitDiffTab: (id) =>
    set((s) => ({
      toolTabs: s.toolTabs.map((tab) =>
        toolTabId(tab) === id && tab.kind === 'git-diff' ? { ...tab, pinned: true as const } : tab
      )
    })),
  openTool: (tab) => set((s) => ({ ...openToolTab(s, tab), rightSidebarOpen: true })),
  closeTool: (id) =>
    set((s) => {
      const closing = s.toolTabs.find((tab) => toolTabId(tab) === id)
      if (closing?.kind === 'browser') {
        void window.cowooDesktop?.browser.closeTab(closing.tabId)
      }
      return closeToolTab(s, id)
    }),
  selectToolTab: (activeToolTab) => set({ activeToolTab }),
  welcomeOpen: localStorage.getItem('cowoo.welcome.seen') !== 'true',
  openWelcome: () => set({ welcomeOpen: true }),
  dismissWelcome: () => {
    localStorage.setItem('cowoo.welcome.seen', 'true')
    set({ welcomeOpen: false })
  },
  settingsSection: 'appearance',
  selectSettingsSection: (settingsSection) => set({ settingsSection }),
  settingsOpen: false,
  language: UiLanguageSchema.catch('system').parse(localStorage.getItem(LANGUAGE_STORAGE_KEY)),
  projectEditor: null,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  openSettings: (settingsSection = 'appearance') => set({ settingsOpen: true, settingsSection }),
  closeSettings: () => set({ settingsOpen: false }),
  async setLanguage(next) {
    set({ language: next })
    localStorage.setItem(LANGUAGE_STORAGE_KEY, next)
    await setRendererUiLanguage(next)
  },
  openCreateProject: () => set({ projectEditor: { mode: 'create' } }),
  openEditProject: (projectId) => set({ projectEditor: { mode: 'edit', projectId } }),
  closeProjectEditor: () => set({ projectEditor: null }),
  agentEditor: null,
  openCreateAgent: (projectId) => set({ agentEditor: { projectId } }),
  inspectAgent: (ref) => set({ agentEditor: ref }),
  closeAgentEditor: () => set({ agentEditor: null })
}))

useUiShellStore.subscribe((state, previous) => {
  if (
    state.rightSidebarOpen !== previous.rightSidebarOpen ||
    state.toolTabs !== previous.toolTabs ||
    state.activeToolTab !== previous.activeToolTab
  ) {
    saveRightSidebar(localStorage, state)
  }
})
