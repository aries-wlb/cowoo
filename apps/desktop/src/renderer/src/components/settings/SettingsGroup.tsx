import type { ReactNode } from 'react'

interface SettingsGroupProps {
  readonly title: string
  readonly description?: string
  readonly children: ReactNode
}

export function SettingsGroup({ title, description, children }: SettingsGroupProps) {
  return (
    <section className="space-y-2.5">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {children}
      </div>
    </section>
  )
}

interface SettingsRowProps {
  readonly label: string
  readonly description?: string
  readonly control: ReactNode
}

export function SettingsRow({ label, description, control }: SettingsRowProps) {
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-6 px-5 py-3">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-foreground">{label}</div>
        {description && <div className="text-xs text-muted-foreground">{description}</div>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  )
}
