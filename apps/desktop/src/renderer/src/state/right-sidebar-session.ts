import { toolTabId, type WorkspaceToolTab, type WorkspaceTabs } from './workspace-tool-tabs'

type RightSidebar = WorkspaceTabs & { rightSidebarOpen: boolean }
const storageKey = 'cowoo.rightSidebar'

function isToolTab(value: unknown): value is WorkspaceToolTab {
  if (
    !value ||
    typeof value !== 'object' ||
    !('projectId' in value) ||
    typeof value.projectId !== 'string' ||
    !('kind' in value)
  )
    return false
  if (value.kind === 'profile') return !('agentId' in value) || typeof value.agentId === 'string'
  if (!('threadId' in value)) return false
  if (value.kind === 'changes') return typeof value.threadId === 'string'
  return (
    value.kind === 'file' &&
    (value.threadId === null || typeof value.threadId === 'string') &&
    'path' in value &&
    typeof value.path === 'string' &&
    (!('line' in value) || Number.isInteger(value.line)) &&
    (!('workspacePath' in value) ||
      value.workspacePath === null ||
      typeof value.workspacePath === 'string') &&
    (!('pinned' in value) || value.pinned === true) &&
    !('dirty' in value)
  )
}

export function restoreRightSidebar(storage: Storage): RightSidebar {
  const defaults = { rightSidebarOpen: true, activeToolTab: 'home', toolTabs: [] }
  try {
    const saved = JSON.parse(storage.getItem(storageKey) ?? 'null')
    if (!saved || !Array.isArray(saved.toolTabs)) return defaults
    const toolTabs: WorkspaceToolTab[] = saved.toolTabs.filter(isToolTab)
    return {
      rightSidebarOpen: saved.rightSidebarOpen !== false,
      activeToolTab: toolTabs.some((tab) => toolTabId(tab) === saved.activeToolTab)
        ? saved.activeToolTab
        : 'home',
      toolTabs
    }
  } catch {
    return defaults
  }
}

export function saveRightSidebar(
  storage: Storage,
  { rightSidebarOpen, activeToolTab, toolTabs }: RightSidebar
) {
  storage.setItem(
    storageKey,
    JSON.stringify({ rightSidebarOpen, activeToolTab, toolTabs }, (key, value) =>
      key === 'dirty' ? undefined : value
    )
  )
}
