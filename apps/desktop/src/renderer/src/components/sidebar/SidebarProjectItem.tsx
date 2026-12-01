import type { Project } from '@cowoo/shared'
import { ChevronDown, ChevronRight, MessageSquare, MessageSquarePlus } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { AgentAvatarStack } from './AgentAvatarStack'

interface SidebarProjectItemProps {
  readonly project: Project
}

export const SidebarProjectItem = memo(function SidebarProjectItem({
  project
}: SidebarProjectItemProps) {
  const { t } = useTranslation()

  // Scope subscriptions strictly to this project so sibling branches never re-render.
  const expanded = useWorkspaceStore((s) => s.expandedProjectIds.has(project.id))
  const isActiveProject = useWorkspaceStore((s) => s.activeProjectId === project.id)
  const activeThreadId = useWorkspaceStore((s) =>
    s.activeProjectId === project.id ? s.activeThreadId : null
  )
  const projectThreads = useWorkspaceStore(
    (s) => s.threadsByProject[project.id] ?? EMPTY_THREADS
  )
  const projectAgents = useWorkspaceStore(
    (s) => s.agentsByProject[project.id] ?? EMPTY_AGENTS
  )
  const toggleProject = useWorkspaceStore((s) => s.toggleProject)
  const selectThread = useWorkspaceStore((s) => s.selectThread)
  const createThread = useWorkspaceStore((s) => s.createThread)
  const openCreateAgent = useUiShellStore((s) => s.openCreateAgent)
  const inspectAgent = useUiShellStore((s) => s.inspectAgent)

  return (
    <li className="space-y-1.5">
      <div className="group flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => void toggleProject(project.id)}
          className={cn(
            'flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left text-[13.5px] transition',
            isActiveProject
              ? 'font-semibold text-foreground'
              : 'text-sidebar-foreground/85 hover:text-foreground',
            'hover:bg-sidebar-accent/70'
          )}
        >
          {expanded ? (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">{project.name}</span>
        </button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost-sidebar"
              size="icon-sm"
              onClick={() => void createThread(project.id)}
              className="opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
            >
              <MessageSquarePlus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">{t('sidebar.newThread', 'New Thread')}</TooltipContent>
        </Tooltip>
      </div>

      {expanded && (
        <div className="ml-3.5 space-y-2.5 border-l border-border/80 py-1 pl-3">
          <AgentAvatarStack
            agents={projectAgents}
            onSelectAgent={(agent) =>
              inspectAgent({ projectId: agent.projectId ?? project.id, agentId: agent.id })
            }
            onCreateAgent={() => openCreateAgent(project.id)}
          />

          {projectThreads.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {t('sidebar.noThreads', 'No threads yet.')}
            </p>
          ) : (
            <ul className="space-y-1">
              {projectThreads.map((thread) => {
                const isCurrent = thread.id === activeThreadId
                return (
                  <li key={thread.id}>
                    <button
                      type="button"
                      onClick={() => selectThread(project.id, thread.id)}
                      className={cn(
                        'flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition',
                        isCurrent
                          ? 'bg-brand-soft font-medium text-brand-text'
                          : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                      )}
                    >
                      <MessageSquare className="size-3.5 shrink-0 opacity-75" />
                      <span className="truncate">{thread.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  )
})
