import {
  sessionSourceToGroup,
  type ExternalSessionGroupKey,
  type SessionGroupKey,
  type SessionSourceKind
} from '@cowoo/shared'
import { MessageSquare } from 'lucide-react'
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

/** Monochrome brand marks (currentColor, zero decorative color fills) per Option A icon spec. */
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
  if (group === 'codex') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
      </svg>
    )
  }
  if (group === 'cursor') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" />
        <path d="M12 22V12" />
        <path d="M21 7l-9 5L3 7" />
      </svg>
    )
  }
  if (group === 'antigravity') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <path d="M12 3l8 16-8-4-8 4 8-16z" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
    >
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
    </svg>
  )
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
