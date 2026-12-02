import { displayWorkspacePath } from '@cowoo/shared'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import { mentionName, type WorkspaceMention } from '@cowoo/shared'
import { FileCode2, Folder, Sparkles } from 'lucide-react'
import { useUiShellStore } from '@/state/ui-shell-store'
import type { BrowserWorkspace } from '@/components/files/use-workspace-file-request'

const mentionIcons = {
  file: { icon: FileCode2, tone: 'text-brand-text' },
  folder: { icon: Folder, tone: 'text-status-working' },
  skill: { icon: Sparkles, tone: 'text-status-ready' }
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
  const title =
    mention.kind === 'skill'
      ? mention.description || mentionName(mention)
      : displayWorkspacePath(mention.path, mount)
  const className =
    'inline-flex items-baseline gap-1 align-baseline font-medium text-brand-text'
  const body = (
    <>
      <MentionIcon kind={mention.kind} className="size-[1em] self-center" />
      {mentionName(mention)}
    </>
  )
  return mention.kind === 'file' ? (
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
  ) : (
    <span title={title} className={className}>
      {body}
    </span>
  )
}
