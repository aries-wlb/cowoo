import type { ReactNode } from 'react'
import { defaultUrlTransform } from 'react-markdown'
import { useBrowserStore } from '@/state/browser-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { messageLinkTarget } from './message-link-target'
import type { BrowserWorkspace } from './use-workspace-file-request'

export function markdownLinkUrl(url: string, key: string) {
  return key === 'href' && messageLinkTarget(url) ? url : defaultUrlTransform(url)
}

export function WorkspaceLink({
  href,
  workspace,
  sourceFile,
  children
}: {
  href?: string
  workspace: BrowserWorkspace
  sourceFile?: string
  children: ReactNode
}) {
  const target = messageLinkTarget(href ?? '', sourceFile)
  if (!target) return <>{children}</>
  const open = () => {
    if (target.kind === 'web') useBrowserStore.getState().openUrl(target.url)
    else useUiShellStore.getState().openTool({ ...workspace, ...target })
  }
  return (
    <a
      href={href}
      className="text-brand-text underline decoration-current/50 underline-offset-2 hover:decoration-current"
      onClick={(e) => {
        e.preventDefault()
        open()
      }}
      onAuxClick={(e) => {
        if (e.button === 1) {
          e.preventDefault()
          open()
        }
      }}
    >
      {children}
    </a>
  )
}

// Plain prose supports unambiguous paths; Markdown links also allow spaces and extensionless filenames.
const plainLink =
  /\[([^\]\n]+)\]\(([^)\n]+)\)|((?:https?:\/\/|file:\/\/)[^\s<>`]+|(?<![\w@/])(?:[A-Za-z]:[\\/]|(?:~|\.{1,2})?\/|[\w.-]+\/)[^\s<>`[\]()，。；！？]+\.[\w-]+(?:#L\d+(?:-L?\d+)?|:\d+(?::\d+)?)?)/gi

export function linkMessageText(
  text: string,
  workspace: BrowserWorkspace,
  renderText: (part: string) => ReactNode,
  resolveHref: (href: string) => string = (href) => href
): ReactNode {
  const parts: ReactNode[] = []
  let end = 0
  for (const match of text.matchAll(plainLink)) {
    const href = match[2] ?? match[3]!.replace(/[.,;!?，。；！？)]+$/, '')
    parts.push(
      renderText(text.slice(end, match.index)),
      <WorkspaceLink key={match.index} href={resolveHref(href)} workspace={workspace}>
        {match[1] ?? href}
      </WorkspaceLink>
    )
    end = match.index + (match[2] ? match[0].length : href.length)
  }
  return parts.length ? [...parts, renderText(text.slice(end))] : renderText(text)
}
