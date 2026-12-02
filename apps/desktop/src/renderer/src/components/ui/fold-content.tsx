import { Collapsible } from 'radix-ui'
import type { ReactNode } from 'react'

export function FoldContent({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <Collapsible.Root open={open}>
      <Collapsible.Content inert={!open} className="fold-content">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
