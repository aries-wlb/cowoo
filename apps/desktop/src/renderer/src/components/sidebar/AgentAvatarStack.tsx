import type { Agent } from '@cowoo/shared'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { AgentAvatar } from './AgentAvatar'

interface AgentAvatarStackProps {
  readonly agents: readonly Agent[]
  onSelectAgent?(agent: Agent): void
  onCreateAgent?(): void
}

export function AgentAvatarStack({
  agents,
  onSelectAgent,
  onCreateAgent
}: AgentAvatarStackProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center justify-between px-1 py-1.5">
      <div className="flex items-center -space-x-2">
        {agents.map((agent) => (
          <Tooltip key={agent.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onSelectAgent?.(agent)}
                aria-label={`@${agent.name}`}
                className="relative rounded-full ring-2 ring-sidebar transition-transform duration-150 hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-ring"
              >
                <AgentAvatar agent={agent} size="md" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              <div className="flex items-center gap-1.5 font-medium">
                <span>@{agent.name}</span>
                <span className="opacity-70">· {t(`engineNames.${agent.engine}`)}</span>
              </div>
              {agent.scopeSummary && (
                <div className="mt-0.5 max-w-[220px] truncate text-[11px] opacity-80">
                  {agent.scopeSummary}
                </div>
              )}
            </TooltipContent>
          </Tooltip>
        ))}

        {onCreateAgent && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onCreateAgent}
                aria-label={t('sidebar.addAgent', 'New Agent')}
                className="relative inline-flex size-8 items-center justify-center rounded-full border border-dashed border-border bg-sidebar text-muted-foreground ring-2 ring-sidebar transition hover:z-10 hover:border-primary/50 hover:bg-sidebar-accent hover:text-foreground"
              >
                <Plus className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              {t('sidebar.addAgent', 'New Agent')}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <span className="text-[11px] text-muted-foreground">
        {t('sidebar.agentCount', '{{count}} agents', { count: agents.length })}
      </span>
    </div>
  )
}
