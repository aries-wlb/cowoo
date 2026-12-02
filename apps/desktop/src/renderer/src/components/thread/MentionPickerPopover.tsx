import type { Agent } from '@cowoo/shared'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/class-names'

interface MentionPickerPopoverProps {
  readonly agents: readonly Agent[]
  readonly activeIndex: number
  onSelect(agent: Agent): void
  onHover(index: number): void
}

export const MentionPickerPopover = memo(function MentionPickerPopover({
  agents,
  activeIndex,
  onSelect,
  onHover
}: MentionPickerPopoverProps) {
  const { t } = useTranslation()

  if (agents.length === 0) {
    return null
  }

  return (
    <div
      role="listbox"
      className="absolute right-0 bottom-full left-0 z-30 mb-2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground">
        <span>{t('workspace.mentionHeader', 'Select an agent to mention')}</span>
        <span className="font-mono text-[10px]">↑↓ · Enter · Esc</span>
      </div>
      <ul className="max-h-60 overflow-y-auto p-1.5">
        {agents.map((agent, index) => {
          const isActive = index === activeIndex
          return (
            <li key={agent.id} role="option" aria-selected={isActive}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => onHover(index)}
                onClick={() => onSelect(agent)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition',
                  isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <AgentAvatar agent={agent} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-foreground">
                      {agent.name}
                    </span>
                    {agent.scopeSummary && (
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {agent.scopeSummary}
                      </span>
                    )}
                  </span>
                </span>
                <Badge variant="neutral" className="shrink-0">
                  {t(`engineNames.${agent.engine}`)}
                </Badge>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
})
