import type { Agent } from '@cowoo/shared'
import { ChevronUp, Plus } from 'lucide-react'
import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentContactPopover } from '@/components/thread/AgentContactPopover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUiShellStore } from '@/state/ui-shell-store'
import { AgentAvatar } from './AgentAvatar'

const SLOT_SIZE_PX = 28
const SLOT_GAP_PX = 6

export const ProjectAgentList = memo(function ProjectAgentList({
  agents,
  projectId,
  activeId
}: {
  agents: readonly Agent[]
  projectId: string
  activeId?: string | null
}) {
  const { t } = useTranslation()
  const openCreate = useUiShellStore((s) => s.openCreateAgent)
  const roster = agents.filter((agent) => agent.archivedAt == null)
  const listId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [slots, setSlots] = useState(6)
  const [expanded, setExpanded] = useState(false)

  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return
    const measure = () => {
      const next = Math.max(
        2,
        Math.floor((element.clientWidth + SLOT_GAP_PX) / (SLOT_SIZE_PX + SLOT_GAP_PX))
      )
      setSlots(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Reserve one slot for the add button, and one extra slot for the overflow toggle when needed.
  const overflows = roster.length + 1 > slots
  const visibleLimit = overflows && !expanded ? Math.max(1, slots - 2) : roster.length
  const visibleAgents = roster.slice(0, visibleLimit)
  const hiddenCount = roster.length - visibleAgents.length
  const toggleLabel = t(expanded ? 'sidebar.collapseAgents' : 'sidebar.expandAgents')

  return (
    <div ref={containerRef} id={listId} className="flex flex-wrap items-center gap-1.5 px-1">
      {visibleAgents.map((agent) => (
        <AgentContactPopover key={agent.id} agent={agent} projectId={projectId} side="right">
          <button
            type="button"
            aria-label={agent.name}
            title={agent.name}
            aria-current={activeId === agent.id ? 'page' : undefined}
            className="inline-flex size-7 items-center justify-center rounded-[28%] hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring aria-current:ring-2 aria-current:ring-brand-text"
          >
            <AgentAvatar agent={agent} size="sm" className="size-6.5" />
          </button>
        </AgentContactPopover>
      ))}
      {overflows && (
        <button
          type="button"
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex h-7 min-w-7 items-center justify-center rounded-[28%] bg-muted/80 px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
        >
          {expanded ? <ChevronUp className="size-3.5" /> : `+${hiddenCount}`}
        </button>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={t('sidebar.addAgent')}
            onClick={() => openCreate(projectId)}
            className="inline-flex size-7 items-center justify-center rounded-[28%] border border-dashed border-border/80 text-muted-foreground transition hover:border-foreground/40 hover:bg-sidebar-accent hover:text-foreground"
          >
            <Plus className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{t('sidebar.addAgent')}</TooltipContent>
      </Tooltip>
    </div>
  )
})
