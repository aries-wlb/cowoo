import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/class-names'

export interface GitChangeSectionAction {
  readonly label: string
  readonly icon: React.ReactNode
  readonly destructive?: boolean
  onClick(): void
}

export function GitChangeSectionBlock({
  title,
  count,
  open,
  onToggle,
  actionLabel,
  actionIcon,
  secondaryAction,
  disabled,
  onAction,
  children
}: {
  readonly title: string
  readonly count: number
  readonly open: boolean
  onToggle(): void
  readonly actionLabel: string
  readonly actionIcon: React.ReactNode
  readonly secondaryAction?: GitChangeSectionAction
  readonly disabled: boolean
  onAction(): void
  readonly children: React.ReactNode
}) {
  return (
    <div>
      <div className="group flex h-[22px] items-center justify-between px-1 text-[11.5px] font-semibold text-foreground">
        <button type="button" onClick={onToggle} className="flex min-w-0 items-center gap-1">
          <ChevronRight
            className={cn('size-3 text-muted-foreground transition-transform', open && 'rotate-90')}
          />
          <span className="truncate">{title}</span>
        </button>
        <span className="flex items-center gap-0.5">
          {secondaryAction && (
            <button
              type="button"
              disabled={disabled}
              title={secondaryAction.label}
              aria-label={secondaryAction.label}
              onClick={secondaryAction.onClick}
              className={cn(
                'hidden size-4 items-center justify-center rounded text-muted-foreground hover:bg-accent group-hover:inline-flex group-focus-within:inline-flex',
                secondaryAction.destructive ? 'hover:text-destructive' : 'hover:text-foreground'
              )}
            >
              {secondaryAction.icon}
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            title={actionLabel}
            aria-label={actionLabel}
            onClick={onAction}
            className="hidden size-4 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground group-hover:inline-flex group-focus-within:inline-flex"
          >
            {actionIcon}
          </button>
          <span className="ml-0.5 text-[11px] font-normal tabular-nums text-muted-foreground">
            {count}
          </span>
        </span>
      </div>
      {open && children}
    </div>
  )
}
