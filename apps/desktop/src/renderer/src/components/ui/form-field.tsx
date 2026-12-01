import type { ReactNode } from 'react'
import { cn } from '@/lib/class-names'

interface FormFieldProps {
  readonly label: ReactNode
  readonly htmlFor?: string
  readonly action?: ReactNode
  readonly className?: string
  readonly children: ReactNode
}

/** Standard vertical form field enforcing consistent 8px gap between block label and control. */
export function FormField({ label, htmlFor, action, className, children }: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-2">
        {htmlFor ? (
          <label
            htmlFor={htmlFor}
            className="block text-[13px] font-medium leading-none text-foreground"
          >
            {label}
          </label>
        ) : (
          <span className="block text-[13px] font-medium leading-none text-foreground">
            {label}
          </span>
        )}
        {action}
      </div>
      {children}
    </div>
  )
}
