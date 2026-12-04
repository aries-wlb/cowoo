import {
  sessionSourceToGroup,
  type ExternalSessionGroupKey,
  type SessionGroupKey,
  type SessionSourceKind
} from '@cowoo/shared'
import { MessageSquare } from 'lucide-react'
import { EngineIcon } from '@/components/agents/EngineLabel'
import { cn } from '@/lib/class-names'

/** Dashed speech-bubble icon matching Lucide MessageSquare for read-only external sidebar rows. */
export function DashedSessionIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-3.5 shrink-0', className)}
    >
      <path d="M10 17H7l-4 4V5a2 2 0 0 1 2-2h2" />
      <path d="M11 3h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 11v2" />
      <path d="M21 15a2 2 0 0 1-2 2h-2" />
      <path d="M14 17h-1" />
    </svg>
  )
}

/** Renders the official AI agent logo via @lobehub/icons-static-svg (EngineIcon) or Cowoo bubble. */
export function SessionSourceIcon({
  source,
  className
}: {
  readonly source: SessionSourceKind | SessionGroupKey
  readonly className?: string
}) {
  const group: SessionGroupKey =
    source === 'antigravity' ? 'antigravity' : sessionSourceToGroup(source)
  const cls = cn('size-3.5 shrink-0', className)

  if (group === 'cowoo') {
    return <MessageSquare aria-hidden="true" className={cls} />
  }
  return <EngineIcon engine={group} className={cls} />
}

export function sessionGroupLabel(group: SessionGroupKey | ExternalSessionGroupKey): string {
  switch (group) {
    case 'cowoo':
      return 'Cowoo'
    case 'codex':
      return 'Codex'
    case 'cursor':
      return 'Cursor'
    case 'antigravity':
      return 'Antigravity'
    case 'claude':
      return 'Claude Code'
  }
}

export function formatRelativeSessionTime(timestampMs: number): string {
  if (!timestampMs) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000))
  if (diffSec < 60) return 'now'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`
  if (diffSec < 86_400) return `${Math.floor(diffSec / 3600)}h`
  return `${Math.floor(diffSec / 86_400)}d`
}
