import type { BrowserCommandRequest, BrowserCommandResult } from '@cowoo/shared'
import { sidebarKey } from './right-sidebar-session'
import { useUiShellStore } from './ui-shell-store'
import { toolTabId } from './workspace-tool-tabs'

export async function executeThreadBrowserCommand(
  projectId: string,
  threadId: string,
  command: BrowserCommandRequest
): Promise<BrowserCommandResult> {
  const api = window.cowooDesktop?.browser
  if (!api || !projectId || !threadId)
    return { ok: false, error: 'Browser workspace is unavailable.' }
  const key = sidebarKey(projectId, threadId)
  const shell = useUiShellStore.getState()
  const session = shell.sessions[key]
  const tabs = session?.toolTabs.filter((tab) => tab.kind === 'browser') ?? []
  if (command.action === 'list_tabs')
    return {
      ok: true,
      text: tabs.length
        ? tabs.map((t) => `- [${t.tabId}] ${t.title || t.url} (${t.url})`).join('\n')
        : 'No browser tabs are currently open.'
    }
  if (command.action === 'open' && !command.tabId)
    return api.executeCommand({ ...command, tabId: shell.openBrowserTab(command.url, key) })
  const tab = command.tabId
    ? tabs.find((t) => t.tabId === command.tabId)
    : (tabs.find((t) => toolTabId(t) === session?.activeToolTab) ?? tabs[0])
  if (!tab) return { ok: false, error: 'No matching browser tab in this thread.' }
  if (!(await api.ensureTab(tab.tabId, tab.url))) {
    return { ok: false, error: 'This browser tab is unavailable. Select it to reload the page.' }
  }
  return api.executeCommand({ ...command, tabId: tab.tabId })
}
