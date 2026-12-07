import {
  displayWorkspacePath,
  mentionName,
  parseSessionRefKey,
  type ExternalSessionSourceKind,
  type WorkspaceMention
} from '@cowoo/shared'
import { FileCode2, Folder, Globe, Sparkles } from 'lucide-react'
import type { BrowserWorkspace } from '@/components/files/use-workspace-file-request'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useSidebarKey } from '@/state/sidebar-context'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { toolTabId } from '@/state/workspace-tool-tabs'
import { SessionSourceIcon } from './SessionSourceIcon'

const mentionIcons = {
  file: { icon: FileCode2, tone: 'text-brand-text' },
  folder: { icon: Folder, tone: 'text-status-working' },
  skill: { icon: Sparkles, tone: 'text-status-ready' },
  browser: { icon: Globe, tone: 'text-sky-500' }
} as const

export function MentionIcon({
  kind,
  className
}: {
  kind: Exclude<WorkspaceMention['kind'], 'session'>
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
  const scope = useSidebarKey()
  const matchedBrowserTab = useUiShellStore((s) =>
    mention.kind === 'browser'
      ? s.sessions[scope]?.toolTabs.find(
          (tab) =>
            tab.kind === 'browser' &&
            ((mention.tabId && tab.tabId === mention.tabId) || tab.url === mention.path)
        )
      : undefined
  )
  const label = mentionName(mention)

  if (mention.kind === 'session') {
    const parsed = parseSessionRefKey(mention.path)
    const source = mention.source ?? parsed?.source ?? 'cowoo'

    const handleOpenSession = () => {
      if (!parsed) return
      const wsStore = useWorkspaceStore.getState()
      if (parsed.source === 'cowoo') {
        useExternalSessionsStore.getState().closeExternalSession(wsStore.daemon)
        const targetProject =
          Object.entries(wsStore.threadsByProject).find(([, threads]) =>
            threads.some((t) => t.id === parsed.sessionId)
          )?.[0] ?? workspace.projectId
        wsStore.selectThread(targetProject, parsed.sessionId)
        return
      }
      if (!wsStore.daemon) return
      void useExternalSessionsStore.getState().openExternalSession(wsStore.daemon, {
        source: parsed.source as ExternalSessionSourceKind,
        sessionId: parsed.sessionId,
        title: label
      })
    }

    return (
      <button
        type="button"
        title={label}
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpenSession}
        className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 align-baseline text-[12px] font-medium text-foreground transition hover:bg-accent"
      >
        <SessionSourceIcon source={source} className="size-3 text-muted-foreground" />
        <span className="max-w-[200px] truncate">{label}</span>
      </button>
    )
  }

  const faviconUrl =
    mention.kind === 'browser'
      ? ((matchedBrowserTab?.kind === 'browser' ? matchedBrowserTab.faviconUrl : null) ??
        mention.faviconUrl ??
        null)
      : null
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
