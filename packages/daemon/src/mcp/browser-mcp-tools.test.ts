import { afterEach, describe, expect, it, vi } from 'vitest'
import { CowooDatabase } from '../db/cowoo-database.js'
import { BrowserStore } from '../settings/browser-store.js'
import { BROWSER_MCP_TOOL_NAMES, executeBrowserMcpTool } from './browser-mcp-tools.js'

const CALLER = {
  projectId: 'proj-1',
  threadId: 'thread-1',
  agentId: 'agent-1',
  sourceMessageId: 'msg-1'
}

describe('executeBrowserMcpTool', () => {
  const databases: CowooDatabase[] = []

  afterEach(() => {
    while (databases.length > 0) {
      databases.pop()?.close()
    }
  })

  function setup() {
    const database = new CowooDatabase(':memory:')
    databases.push(database)
    const browserStore = new BrowserStore(database.db)
    const dispatchCommand = vi.fn(async () => ({
      ok: true,
      tabId: 'tab-1',
      url: 'https://github.com/',
      title: 'GitHub'
    }))
    const requestBrowseApproval = vi.fn(async () => 'allow_once' as const)
    return { browserStore, dispatchCommand, requestBrowseApproval }
  }

  it('rejects all browser tool calls when agentMcpEnabled is false', async () => {
    const deps = setup()
    deps.browserStore.updateSettings({ agentMcpEnabled: false })

    const res = await executeBrowserMcpTool(deps, CALLER, BROWSER_MCP_TOOL_NAMES.open, {
      url: 'https://github.com'
    })
    expect(res.isError).toBe(true)
    expect(deps.dispatchCommand).not.toHaveBeenCalled()
  })

  it('enforces browse site permissions and persists allow_always approvals', async () => {
    const deps = setup()
    deps.browserStore.upsertSitePermission({
      pattern: 'blocked.example.com',
      permissions: { browse: 'deny' }
    })

    const denied = await executeBrowserMcpTool(deps, CALLER, BROWSER_MCP_TOOL_NAMES.open, {
      url: 'https://blocked.example.com'
    })
    expect(denied.isError).toBe(true)
    expect(deps.requestBrowseApproval).not.toHaveBeenCalled()

    deps.requestBrowseApproval.mockResolvedValueOnce('allow_always')
    const allowed = await executeBrowserMcpTool(deps, CALLER, BROWSER_MCP_TOOL_NAMES.open, {
      url: 'https://github.com/jas0ncn/cowoo'
    })
    expect(allowed.isError).toBeUndefined()
    expect(deps.requestBrowseApproval).toHaveBeenCalledTimes(1)
    expect(deps.dispatchCommand).toHaveBeenCalledTimes(1)

    // Subsequent navigation to github.com should bypass approval because allow_always was persisted.
    await executeBrowserMcpTool(deps, CALLER, BROWSER_MCP_TOOL_NAMES.open, {
      url: 'https://github.com/settings'
    })
    expect(deps.requestBrowseApproval).toHaveBeenCalledTimes(1)
    expect(deps.dispatchCommand).toHaveBeenCalledTimes(2)
  })
})
