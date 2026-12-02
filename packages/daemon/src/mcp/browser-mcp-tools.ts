import {
  formatBrowserDisplayHost,
  normalizeBrowserUrl,
  resolveBrowserSitePermission,
  type BrowserCommandRequest,
  type BrowserCommandResult
} from '@cowoo/shared'
import { z } from 'zod'
import type { BrowserStore } from '../settings/browser-store.js'
import type { CowooMcpCallerContext } from './cowoo-mcp-tool-executor.js'

export const BROWSER_MCP_SERVER_NAME = 'cowoo_browser' as const

export const BROWSER_MCP_TOOL_NAMES = {
  open: 'browser_open',
  listTabs: 'browser_list_tabs',
  readPage: 'browser_read_page',
  click: 'browser_click',
  fill: 'browser_fill',
  screenshot: 'browser_screenshot',
  consoleLogs: 'browser_console_logs'
} as const

export type BrowserMcpContentItem =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'image'; readonly data: string; readonly mimeType: string }

export interface BrowserMcpCallResult {
  readonly isError?: boolean
  readonly content: BrowserMcpContentItem[]
}

const OpenInputSchema = z.object({
  url: z.string().trim().min(1),
  tab_id: z.string().trim().min(1).optional()
})

const OptionalTabSchema = z.object({
  tab_id: z.string().trim().min(1).optional()
})

const ClickInputSchema = z.object({
  selector: z.string().trim().min(1),
  tab_id: z.string().trim().min(1).optional()
})

const FillInputSchema = z.object({
  selector: z.string().trim().min(1),
  value: z.string(),
  tab_id: z.string().trim().min(1).optional()
})

export function listBrowserMcpTools() {
  return [
    {
      name: BROWSER_MCP_TOOL_NAMES.open,
      description:
        'Open or navigate to an http/https URL in Cowoo embedded browser (reuses imported cookies and local dev sessions).',
      inputSchema: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'URL to open (http:// or https://).' },
          tab_id: { type: 'string', description: 'Optional existing browser tab ID to reuse.' }
        },
        required: ['url']
      }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.listTabs,
      description: 'List currently open tabs in Cowoo embedded browser.',
      inputSchema: { type: 'object', properties: {} }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.readPage,
      description:
        'Read the current page title, URL, visible text excerpt, and interactive elements with CSS selectors.',
      inputSchema: {
        type: 'object',
        properties: {
          tab_id: { type: 'string', description: 'Optional tab ID; defaults to the active tab.' }
        }
      }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.click,
      description: 'Click an element matching a CSS selector in the embedded browser.',
      inputSchema: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector of the element to click.' },
          tab_id: { type: 'string', description: 'Optional tab ID; defaults to the active tab.' }
        },
        required: ['selector']
      }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.fill,
      description: 'Fill text into an input or textarea matching a CSS selector.',
      inputSchema: {
        type: 'object',
        properties: {
          selector: { type: 'string', description: 'CSS selector of the input element.' },
          value: { type: 'string', description: 'Text value to set.' },
          tab_id: { type: 'string', description: 'Optional tab ID; defaults to the active tab.' }
        },
        required: ['selector', 'value']
      }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.screenshot,
      description: 'Capture a PNG screenshot of the current embedded browser viewport.',
      inputSchema: {
        type: 'object',
        properties: {
          tab_id: { type: 'string', description: 'Optional tab ID; defaults to the active tab.' }
        }
      }
    },
    {
      name: BROWSER_MCP_TOOL_NAMES.consoleLogs,
      description: 'Read recent console messages and errors recorded in the embedded browser tab.',
      inputSchema: {
        type: 'object',
        properties: {
          tab_id: { type: 'string', description: 'Optional tab ID; defaults to the active tab.' }
        }
      }
    }
  ]
}

export interface BrowserMcpExecutorDeps {
  readonly browserStore: BrowserStore
  readonly dispatchCommand: (command: BrowserCommandRequest) => Promise<BrowserCommandResult>
  readonly requestBrowseApproval: (
    caller: CowooMcpCallerContext,
    url: string
  ) => Promise<'allow_once' | 'allow_always' | 'deny'>
}

function textError(text: string): BrowserMcpCallResult {
  return { isError: true, content: [{ type: 'text', text }] }
}

export async function executeBrowserMcpTool(
  deps: BrowserMcpExecutorDeps,
  caller: CowooMcpCallerContext,
  toolName: string,
  rawArgs: unknown
): Promise<BrowserMcpCallResult> {
  if (!deps.browserStore.getSettings().agentMcpEnabled) {
    return textError('Cowoo embedded browser MCP is disabled in Settings > Integrations > Browser.')
  }

  let command: BrowserCommandRequest
  switch (toolName) {
    case BROWSER_MCP_TOOL_NAMES.open: {
      const parsed = OpenInputSchema.safeParse(rawArgs)
      if (!parsed.success) return textError('Invalid arguments: url is required.')
      const normalized = normalizeBrowserUrl(parsed.data.url)
      if (!normalized) return textError('Only valid http:// and https:// URLs are supported.')

      const rules = deps.browserStore.listSitePermissions()
      const decision = resolveBrowserSitePermission(normalized, 'browse', rules)
      if (decision === 'deny') {
        return textError(`Browsing ${normalized} is blocked by Cowoo browser site permissions.`)
      }
      if (decision === 'ask') {
        const approval = await deps.requestBrowseApproval(caller, normalized)
        if (approval === 'deny') {
          return textError(`User denied browsing ${normalized}.`)
        }
        if (approval === 'allow_always') {
          const host = formatBrowserDisplayHost(normalized).host
          deps.browserStore.upsertSitePermission({
            pattern: host,
            permissions: { browse: 'allow' }
          })
        }
      }
      command = { action: 'open', url: normalized, tabId: parsed.data.tab_id }
      break
    }
    case BROWSER_MCP_TOOL_NAMES.listTabs:
      command = { action: 'list_tabs' }
      break
    case BROWSER_MCP_TOOL_NAMES.readPage: {
      const parsed = OptionalTabSchema.safeParse(rawArgs ?? {})
      command = { action: 'read_page', tabId: parsed.success ? parsed.data.tab_id : undefined }
      break
    }
    case BROWSER_MCP_TOOL_NAMES.click: {
      const parsed = ClickInputSchema.safeParse(rawArgs)
      if (!parsed.success) return textError('Invalid arguments: selector is required.')
      command = { action: 'click', selector: parsed.data.selector, tabId: parsed.data.tab_id }
      break
    }
    case BROWSER_MCP_TOOL_NAMES.fill: {
      const parsed = FillInputSchema.safeParse(rawArgs)
      if (!parsed.success) return textError('Invalid arguments: selector and value are required.')
      command = {
        action: 'fill',
        selector: parsed.data.selector,
        value: parsed.data.value,
        tabId: parsed.data.tab_id
      }
      break
    }
    case BROWSER_MCP_TOOL_NAMES.screenshot: {
      const parsed = OptionalTabSchema.safeParse(rawArgs ?? {})
      command = { action: 'screenshot', tabId: parsed.success ? parsed.data.tab_id : undefined }
      break
    }
    case BROWSER_MCP_TOOL_NAMES.consoleLogs: {
      const parsed = OptionalTabSchema.safeParse(rawArgs ?? {})
      command = { action: 'console_logs', tabId: parsed.success ? parsed.data.tab_id : undefined }
      break
    }
    default:
      return textError(`Unknown browser MCP tool: ${toolName}`)
  }

  const result = await deps.dispatchCommand(command)
  if (!result.ok) {
    return textError(result.error || 'Browser command failed.')
  }

  const content: BrowserMcpContentItem[] = []
  if (result.imageBase64) {
    content.push({
      type: 'image',
      data: result.imageBase64,
      mimeType: result.imageMimeType ?? 'image/png'
    })
  }
  const summaryParts = [
    result.tabId ? `tab_id: ${result.tabId}` : null,
    result.url ? `url: ${result.url}` : null,
    result.title ? `title: ${result.title}` : null,
    result.text ?? null
  ].filter(Boolean)
  content.push({ type: 'text', text: summaryParts.join('\n') || 'OK' })
  return { content }
}
