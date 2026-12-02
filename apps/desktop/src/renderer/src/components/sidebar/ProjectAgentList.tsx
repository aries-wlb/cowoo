import type { Agent } from '@cowoo/shared'
import { Plus, Settings2 } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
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
  const openChat = useWorkspaceStore((s) => s.openDirectChat)
  const openCreate = useUiShellStore((s) => s.openCreateAgent)
  const configure = useUiShellStore((s) => s.inspectAgent)
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
        <span>{t('sidebar.agents')}</span>
        <Button
          variant="ghost-sidebar"
          size="icon-sm"
          aria-label={t('sidebar.addAgent')}
          onClick={() => openCreate(projectId)}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
      {agents
        .filter((agent) => agent.archivedAt == null)
        .map((agent) => (
          <div
            key={agent.id}
            className={cn(
              'group flex items-center rounded-lg pr-2',
              activeId === agent.id
                ? 'bg-brand-soft font-semibold text-brand-text'
                : 'hover:bg-sidebar-accent'
            )}
          >
            <button
              type="button"
              aria-current={activeId === agent.id ? 'page' : undefined}
              className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left text-[13px]"
              onClick={() => openChat(projectId, agent.id)}
            >
              <AgentAvatar agent={agent} size="sm" className="size-7" />
              <span className="truncate">{agent.name}</span>
            </button>
            <Button
              variant="ghost-sidebar"
              size="icon-sm"
              className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              aria-label={t('agent.configureNamed', { name: agent.name })}
              title={t('agent.configureNamed', { name: agent.name })}
              onClick={() => configure({ projectId, agentId: agent.id })}
            >
              <Settings2 className="size-3.5" />
            </Button>
          </div>
        ))}
    </div>
  )
})
