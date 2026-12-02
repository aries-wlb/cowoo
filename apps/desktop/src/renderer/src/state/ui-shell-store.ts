import { UiLanguageSchema, type UiLanguage } from '@cowoo/shared'
import { create } from 'zustand'
import { setRendererUiLanguage } from '@/i18n/renderer-i18n'

export interface InspectedAgentRef {
  readonly projectId: string | null
  readonly agentId: string
}

export type ProjectEditorTarget =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly projectId: string }

interface UiShellState {
  sidebarOpen: boolean
  diffDrawerOpen: boolean
  settingsOpen: boolean
  language: UiLanguage
  projectEditor: ProjectEditorTarget | null
  createAgentProjectId: string | null
  inspectedAgentRef: InspectedAgentRef | null

  setSidebarOpen(open: boolean): void
  toggleSidebar(): void
  setDiffDrawerOpen(open: boolean): void
  toggleDiffDrawer(): void
  openSettings(): void
  closeSettings(): void
  setLanguage(next: UiLanguage): Promise<void>
  openCreateProject(): void
  openEditProject(projectId: string): void
  closeProjectEditor(): void
  openCreateAgent(projectId: string): void
  closeCreateAgent(): void
  inspectAgent(ref: InspectedAgentRef): void
  closeAgentInspector(): void
}

const LANGUAGE_STORAGE_KEY = 'cowoo.ui.language'

export const useUiShellStore = create<UiShellState>((set) => ({
  sidebarOpen: true,
  diffDrawerOpen: false,
  settingsOpen: false,
  language: UiLanguageSchema.catch('system').parse(localStorage.getItem(LANGUAGE_STORAGE_KEY)),
  projectEditor: null,
  createAgentProjectId: null,
  inspectedAgentRef: null,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setDiffDrawerOpen: (open) => set({ diffDrawerOpen: open }),
  toggleDiffDrawer: () => set((state) => ({ diffDrawerOpen: !state.diffDrawerOpen })),
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  async setLanguage(next) {
    set({ language: next })
    localStorage.setItem(LANGUAGE_STORAGE_KEY, next)
    await setRendererUiLanguage(next)
  },
  openCreateProject: () => set({ projectEditor: { mode: 'create' } }),
  openEditProject: (projectId) => set({ projectEditor: { mode: 'edit', projectId } }),
  closeProjectEditor: () => set({ projectEditor: null }),
  openCreateAgent: (projectId) => set({ createAgentProjectId: projectId }),
  closeCreateAgent: () => set({ createAgentProjectId: null }),
  inspectAgent: (ref) => set({ inspectedAgentRef: ref }),
  closeAgentInspector: () => set({ inspectedAgentRef: null })
}))
