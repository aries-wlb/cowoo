import type { Agent } from '@cowoo/shared'
import { ChevronDown, Plus } from 'lucide-react'
import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentContactPopover } from '@/components/thread/AgentContactPopover'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { AgentAvatar } from './AgentAvatar'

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
  const grid = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(1)
  const [expanded, setExpanded] = useState(false)
  useLayoutEffect(() => {
    const element = grid.current
    if (!element) return
    const measure = () =>
      setColumns(getComputedStyle(element).gridTemplateColumns.split(' ').length)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const hiddenCount = roster.length - columns
  const toggleLabel = t(expanded ? 'sidebar.collapseAgents' : 'sidebar.expandAgents')
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between px-2 text-xs text-sidebar-foreground/80">
        <span>{t('sidebar.agents')}</span>
        <div className="flex items-center gap-1">
          {hiddenCount > 0 && (
            <Button
              variant="ghost-sidebar"
              size="sm"
              className="h-7 gap-1 px-1.5 text-xs"
              aria-label={toggleLabel}
              title={toggleLabel}
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded(!expanded)}
            >
              {!expanded && <span>+{hiddenCount}</span>}
              <ChevronDown className={cn('size-3.5', expanded && 'rotate-180')} />
            </Button>
          )}
          <Button
            variant="ghost-sidebar"
            size="icon-sm"
            aria-label={t('sidebar.addAgent')}
            onClick={() => openCreate(projectId)}
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
      </div>
      <div ref={grid} id={listId} className="mx-2 grid grid-cols-[repeat(auto-fill,2rem)] gap-1.5">
        {(expanded ? roster : roster.slice(0, columns)).map((agent) => (
          <AgentContactPopover key={agent.id} agent={agent} projectId={projectId} side="right">
            <button
              type="button"
              aria-label={agent.name}
              title={agent.name}
              aria-current={activeId === agent.id ? 'page' : undefined}
              className="inline-flex size-8 items-center justify-center rounded-[28%] hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring aria-current:ring-2 aria-current:ring-brand-text"
            >
              <AgentAvatar agent={agent} size="sm" className="size-7" />
            </button>
          </AgentContactPopover>
        ))}
      </div>
    </div>
  )
})
