import type { ResolvedWorkspacePath } from '@cowoo/shared'
import { ContextMenu } from 'radix-ui'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { daemonFetch } from '@/lib/daemon-client'
import { BrowserOcclusionGuard } from '@/state/browser-occlusion'
import { useWorkspaceStore } from '@/state/workspace-store'
import type { BrowserWorkspace } from './use-workspace-file-request'

async function resolveFileLinkPath(
  path: string,
  workspace: BrowserWorkspace,
  platform: string
): Promise<string | null> {
  const absolute =
    platform === 'win32' ? /^(?:[A-Za-z]:[\\/]|[\\/]{2})/.test(path) : path.startsWith('/')
  if (absolute) return path

  const { daemon } = useWorkspaceStore.getState()
  if (!daemon) return null
  const params = new URLSearchParams({ path })
  if (workspace.threadId) params.set('threadId', workspace.threadId)
  const projectId = encodeURIComponent(workspace.projectId)
  try {
    const result = await daemonFetch<ResolvedWorkspacePath>(
      daemon,
      `/api/projects/${projectId}/files/resolve?${params}`
    )
    return result.path
  } catch {
    return null
  }
}

export function WorkspaceFileLinkMenu({
  path,
  workspace,
  children
}: {
  path: string
  workspace: BrowserWorkspace
  children: ReactElement
}) {
  const { t } = useTranslation()
  const desktop = window.cowooDesktop
  if (!desktop) return children

  const platform = desktop.platform
  const label =
    platform === 'darwin'
      ? t('settings.skillsRevealMac', 'Reveal in Finder')
      : platform === 'win32'
        ? t('settings.skillsRevealWindows', 'Show in File Explorer')
        : t('settings.skillsRevealLinux', 'Show in File Manager')

  async function reveal() {
    const resolved = await resolveFileLinkPath(path, workspace, platform)
    await desktop?.revealInFileManager(resolved, true)
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          data-slot="file-link-menu"
          collisionPadding={8}
          className="z-50 min-w-40 rounded-xl border border-border bg-popover p-1.5 text-sm text-popover-foreground shadow-floating outline-none"
        >
          <BrowserOcclusionGuard />
          <ContextMenu.Item
            className="cursor-pointer select-none rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
            onSelect={() => void reveal()}
          >
            {label}
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
