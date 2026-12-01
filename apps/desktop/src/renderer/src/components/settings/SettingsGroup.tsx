import type { ReactNode } from 'react'
import { cn } from '@/lib/class-names'

interface SettingsSectionProps {
  readonly title: string
  readonly description: string
  readonly headerAction?: ReactNode
  readonly children: ReactNode
}

/** Orca-style page-level Settings section header with large title and bottom divider. */
export function SettingsSection({
  title,
  description,
  headerAction,
  children
}: SettingsSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
        <div className="min-w-0 space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        {headerAction && <div className="shrink-0 pt-0.5">{headerAction}</div>}
      </div>
      <div className="space-y-6">{children}</div>
    </div>
  )
}

interface SettingsGroupProps {
  readonly title?: string
  readonly description?: string
  readonly action?: ReactNode
  readonly children: ReactNode
  readonly className?: string
}

/** Orca-style card group: heading sits outside the rounded card with hairline internal dividers. */
export function SettingsGroup({
  title,
  description,
  action,
  children,
  className
}: SettingsGroupProps) {
  return (
    <section className={cn('space-y-2.5', className)}>
      {title && (
        <div className="flex items-end justify-between gap-3 px-0.5">
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-[15px] font-semibold leading-tight text-foreground">{title}</h3>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card px-4 shadow-xs">
        {children}
      </div>
    </section>
  )
}

interface SettingsRowProps {
  readonly label: ReactNode
  readonly description?: ReactNode
  readonly control: ReactNode
  readonly className?: string
}

export function SettingsRow({ label, description, control, className }: SettingsRowProps) {
  return (
    <div className={cn('flex items-center justify-between gap-5 py-2.5', className)}>
      <div className="min-w-0 space-y-0.5">
        <div className="text-[13.5px] font-medium text-foreground">{label}</div>
        {description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  )
}
