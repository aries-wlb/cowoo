import type { ComponentProps } from 'react'
import { cn } from '@/lib/class-names'

export function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        'flex h-7.5 w-full rounded-md border border-input bg-muted/45 px-2.5 py-0.5 text-[13px] text-foreground transition placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}
