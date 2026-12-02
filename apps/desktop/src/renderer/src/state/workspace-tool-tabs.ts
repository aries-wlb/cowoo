export interface InspectedAgentRef {
  projectId: string
  agentId: string
  excerpt?: string
}

export type WorkspaceToolTab =
  | { kind: 'changes'; projectId: string; threadId: string }
  | { kind: 'profile'; projectId: string; agentId?: string; excerpt?: string }

export function toolTabId(tab: WorkspaceToolTab): string {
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
  const exists = state.toolTabs.some((item) => toolTabId(item) === id)
  return {
    activeToolTab: id,
    toolTabs: exists
      ? state.toolTabs.map((item) => (toolTabId(item) === id ? tab : item))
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
