import type { AgentPermissionMode } from '@cowoo/shared'
import { Hand, Settings, ShieldAlert, SquarePen, SquareTerminal } from 'lucide-react'
import { cn } from '@/lib/class-names'

const icons = {
  '': Settings,
  ask: Hand,
  'accept-edits': SquarePen,
  auto: SquareTerminal,
  'full-access': ShieldAlert
}

export function PermissionOptionLabel({
  mode,
  label
}: {
  mode: AgentPermissionMode | ''
  label: string
}) {
  const Icon = icons[mode]
  return (
    <span
      className={cn(
        'flex items-center gap-2',
        mode === 'full-access' && 'text-amber-700 dark:text-amber-400'
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </span>
  )
}
