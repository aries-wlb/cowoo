import type { Project } from '@cowoo/shared'
import { ChevronRight, MessageSquare, MessageSquarePlus, Pencil } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { ProjectAgentList } from './ProjectAgentList'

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
  const projectThreads = useWorkspaceStore((s) => s.threadsByProject[project.id] ?? EMPTY_THREADS)
  const projectAgents = useWorkspaceStore((s) => s.agentsByProject[project.id] ?? EMPTY_AGENTS)
  const toggleProject = useWorkspaceStore((s) => s.toggleProject)
  const selectThread = useWorkspaceStore((s) => s.selectThread)
  const createThread = useWorkspaceStore((s) => s.createThread)
  const openEditProject = useUiShellStore((s) => s.openEditProject)
  const pendingDirectAgentId = useWorkspaceStore((s) =>
    s.activeProjectId === project.id ? s.pendingDirectAgentId : null
  )
  const taskThreads = useMemo(
    () => projectThreads.filter((thread) => !thread.directAgentId),
    [projectThreads]
  )
  const activeDirectAgentId = useMemo(
    () =>
      pendingDirectAgentId ??
      projectThreads.find((thread) => thread.id === activeThreadId)?.directAgentId ??
      null,
    [pendingDirectAgentId, projectThreads, activeThreadId]
  )

  return (
    <li className="space-y-1">
      <div className="group flex h-7 items-center gap-0.5 px-1">
        <button
          type="button"
          onClick={() => void toggleProject(project.id)}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1.5 py-0.5 text-left text-[13px] transition-colors',
            isActiveProject
              ? 'font-semibold text-foreground'
              : 'font-medium text-sidebar-foreground/80 hover:text-foreground'
          )}
        >
          <ChevronRight
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out',
              expanded && 'rotate-90'
            )}
          />
          <span className="truncate">{project.name}</span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost-sidebar"
                size="icon-sm"
                onClick={() => openEditProject(project.id)}
                className="size-6"
              >
                <Pencil className="size-3" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {t('sidebar.editProject', 'Edit Project & Folders')}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost-sidebar"
                size="icon-sm"
                onClick={() => void createThread(project.id)}
                className="size-6"
              >
                <MessageSquarePlus className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{t('sidebar.newThread', 'New Thread')}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Smooth CSS Grid accordion animation for collapsing/expanding project branches. */}
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-2 py-1 pl-4">
            <ProjectAgentList
              projectId={project.id}
              agents={projectAgents}
              activeId={activeDirectAgentId}
            />
            <div className="px-2 pt-1 text-xs text-muted-foreground">{t('agent.tasks')}</div>
            {taskThreads.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                {t('sidebar.noThreads', 'No threads yet.')}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {taskThreads.map((thread) => {
                  const isCurrent = thread.id === activeThreadId
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => selectThread(project.id, thread.id)}
                        className={cn(
                          'flex min-h-8 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition',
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
        </div>
      </div>
    </li>
  )
})
