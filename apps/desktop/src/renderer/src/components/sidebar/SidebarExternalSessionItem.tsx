import type { ExternalSessionSourceKind, SessionSummary } from '@cowoo/shared'
import { memo, useRef } from 'react'
import { DashedSessionIcon, sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { cn } from '@/lib/class-names'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { beginSessionPointerDrag } from '@/state/session-drag-data'
import { useWorkspaceStore } from '@/state/workspace-store'

interface SidebarExternalSessionItemProps {
  readonly projectId: string
  readonly session: SessionSummary
  readonly active: boolean
}

export const SidebarExternalSessionItem = memo(function SidebarExternalSessionItem({
  projectId,
  session,
  active
}: SidebarExternalSessionItemProps) {
  const draggingRef = useRef(false)
  const source = session.source as ExternalSessionSourceKind
  const updatedLabel = session.updatedAt ? new Date(session.updatedAt).toLocaleString() : ''
  const tooltip = [
    session.title,
    `${sessionGroupLabel(session.group)} · ${session.sessionId}`,
    session.cwd,
    updatedLabel
  ]
    .filter(Boolean)
    .join('\n')

  return (
    <li>
      <button
        type="button"
        title={tooltip}
        onPointerDown={(event) => {
          beginSessionPointerDrag(
            event,
            { source, sessionId: session.sessionId, title: session.title },
            (dragging) => {
              draggingRef.current = dragging
            }
          )
        }}
        onClick={() => {
          if (draggingRef.current) return
          const daemon = useWorkspaceStore.getState().daemon
          if (!daemon) return
          useWorkspaceStore.setState({ activeProjectId: projectId })
          void useExternalSessionsStore.getState().openExternalSession(daemon, {
            projectId,
            source,
            sessionId: session.sessionId,
            title: session.title
          })
        }}
        className={cn(
          'flex min-h-8 w-full items-center gap-2 rounded-lg py-1.5 pr-2 pl-5 text-left text-[13px] transition',
          active
            ? 'bg-brand-soft font-semibold text-brand-text'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
        )}
      >
        <DashedSessionIcon className="opacity-75" />
        <span className="truncate">{session.title}</span>
      </button>
    </li>
  )
})
