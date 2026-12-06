import { toolTabId, type WorkspaceToolTab, type WorkspaceTabs } from './workspace-tool-tabs'

type RightSidebar = WorkspaceTabs & { rightSidebarOpen: boolean }
const storageKey = 'cowoo.rightSidebar'

function isToolTab(value: unknown): value is WorkspaceToolTab {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false
  if (value.kind === 'browser') {
    return (
      'tabId' in value &&
      typeof value.tabId === 'string' &&
      value.tabId.length > 0 &&
      'url' in value &&
      typeof value.url === 'string' &&
      (!('title' in value) || typeof value.title === 'string') &&
      (!('faviconUrl' in value) ||
        value.faviconUrl === null ||
        typeof value.faviconUrl === 'string')
    )
  }
  if (!('projectId' in value) || typeof value.projectId !== 'string' || !('threadId' in value))
    return false
  if (value.kind === 'changes') return typeof value.threadId === 'string'
  if (value.kind === 'git-diff') {
    return (
      typeof value.threadId === 'string' &&
      'repoId' in value &&
      typeof value.repoId === 'string' &&
      'repoName' in value &&
      typeof value.repoName === 'string' &&
      'path' in value &&
      typeof value.path === 'string' &&
      'section' in value &&
      (value.section === 'staged' || value.section === 'unstaged') &&
      (!('pinned' in value) || value.pinned === true)
    )
  }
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
      key === 'dirty' || key === 'lineRequest' ? undefined : value
    )
  )
}
