import { displayWorkspacePath, mentionName, type WorkspaceMention } from '@cowoo/shared'
import { FileCode2, Folder, Globe, Sparkles } from 'lucide-react'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import type { BrowserWorkspace } from '@/components/files/use-workspace-file-request'
import { useUiShellStore } from '@/state/ui-shell-store'
import { toolTabId } from '@/state/workspace-tool-tabs'

const mentionIcons = {
  file: { icon: FileCode2, tone: 'text-brand-text' },
  folder: { icon: Folder, tone: 'text-status-working' },
  skill: { icon: Sparkles, tone: 'text-status-ready' },
  browser: { icon: Globe, tone: 'text-sky-500' }
}

export function MentionIcon({
  kind,
  className
}: {
  kind: WorkspaceMention['kind']
  className: string
}) {
  const { icon: Icon, tone } = mentionIcons[kind]
  return <Icon aria-hidden className={`${className} ${tone}`} />
}

export function ReferenceLabel({
  mention,
  workspace
}: {
  mention: WorkspaceMention
  workspace: BrowserWorkspace
}) {
  const mount = useSingleMountName(workspace)
  const matchedBrowserTab = useUiShellStore((s) =>
    mention.kind === 'browser'
      ? s.toolTabs.find(
          (tab) =>
            tab.kind === 'browser' &&
            ((mention.tabId && tab.tabId === mention.tabId) || tab.url === mention.path)
        )
      : undefined
  )
  const faviconUrl =
    mention.kind === 'browser'
      ? ((matchedBrowserTab?.kind === 'browser' ? matchedBrowserTab.faviconUrl : null) ??
        mention.faviconUrl ??
        null)
      : null

  const label = mentionName(mention)
  const title =
    mention.kind === 'skill'
      ? mention.description || label
      : mention.kind === 'browser'
        ? `${label} — ${mention.path}`
        : displayWorkspacePath(mention.path, mount)
  const className =
    'inline-flex max-w-full items-baseline gap-1 align-baseline font-medium text-brand-text'
  const body = (
    <>
      {faviconUrl ? (
        <img src={faviconUrl} alt="" className="size-[1em] shrink-0 self-center rounded-xs" />
      ) : (
        <MentionIcon kind={mention.kind} className="size-[1em] shrink-0 self-center" />
      )}
      {mention.kind === 'browser' ? (
        <span className="max-w-44 truncate align-bottom">{label}</span>
      ) : (
        label
      )}
    </>
  )

  if (mention.kind === 'file') {
    return (
      <button
        type="button"
        title={title}
        className={className}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() =>
          useUiShellStore.getState().openTool({ kind: 'file', ...workspace, path: mention.path })
        }
      >
        {body}
      </button>
    )
  }

  if (mention.kind === 'browser') {
    return (
      <button
        type="button"
        title={title}
        className={className}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const shell = useUiShellStore.getState()
          if (matchedBrowserTab) {
            shell.selectToolTab(toolTabId(matchedBrowserTab))
            if (!shell.rightSidebarOpen) shell.toggleRightSidebar()
          } else {
            shell.openBrowserTab(mention.path)
          }
        }}
      >
        {body}
      </button>
    )
  }

  return (
    <span title={title} className={className}>
      {body}
    </span>
  )
}
