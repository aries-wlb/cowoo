export interface InspectedAgentRef {
  projectId: string
  agentId: string
}

export type WorkspaceFileTab = {
  kind: 'file'
  projectId: string
  threadId: string | null
  path: string
  line?: number
  workspacePath?: string | null
  dirty?: boolean
  pinned?: true
}

export type WorkspaceToolTab =
  | WorkspaceFileTab
  | { kind: 'changes'; projectId: string; threadId: string }
  | { kind: 'profile'; projectId: string; agentId?: string }

export function toolTabId(tab: WorkspaceToolTab): string {
  if (tab.kind === 'file') return JSON.stringify(['file', tab.projectId, tab.threadId, tab.path])
  return tab.kind === 'changes'
    ? `changes/${tab.threadId}`
    : `profile/${tab.projectId}/${tab.agentId ?? 'new'}`
}

export interface WorkspaceTabs {
  toolTabs: WorkspaceToolTab[]
  activeToolTab: string
}

export function openToolTab(state: WorkspaceTabs, tab: WorkspaceToolTab): WorkspaceTabs {
  const id = toolTabId(tab)
  const existing = state.toolTabs.find((item) => toolTabId(item) === id)
  if (existing) {
    const next = existing.kind === 'file' && tab.kind === 'file' ? { ...existing, ...tab } : tab
    return {
      activeToolTab: id,
      toolTabs: state.toolTabs.map((item) => (item === existing ? next : item))
    }
  }
  const preview =
    tab.kind === 'file' && !tab.pinned
      ? state.toolTabs.find((item) => item.kind === 'file' && !item.pinned && !item.dirty)
      : undefined
  return {
    activeToolTab: id,
    toolTabs: preview
      ? state.toolTabs.map((item) => (item === preview ? tab : item))
      : [...state.toolTabs, tab]
  }
}

export function closeToolTab(state: WorkspaceTabs, id: string): WorkspaceTabs {
  const index = state.toolTabs.findIndex((item) => toolTabId(item) === id)
  const toolTabs = state.toolTabs.filter((item) => toolTabId(item) !== id)
  const next = toolTabs[index] ?? toolTabs[index - 1]
  return {
    toolTabs,
    activeToolTab:
      state.activeToolTab === id ? (next ? toolTabId(next) : 'home') : state.activeToolTab
  }
}
