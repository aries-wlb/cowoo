import type { Project } from '@cowoo/shared'
import { ChevronRight, MessageSquarePlus, Pencil } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { SidebarExternalSessionSection } from './SidebarExternalSessionSection'
import { SidebarThreadItem } from './SidebarThreadItem'
import { ProjectContextMenu } from './ProjectContextMenu'
import { ProjectAgentList } from './ProjectAgentList'

interface SidebarProjectItemProps {
  readonly project: Project
}

export const SidebarProjectItem = memo(function SidebarProjectItem({
  project
}: SidebarProjectItemProps) {
  const { t } = useTranslation()

  // Scope subscriptions strictly to this project so sibling branches never re-render.
  const isChatView = useUiShellStore((s) => s.workspaceView === 'chat')
  const expanded = useWorkspaceStore((s) => s.expandedProjectIds.has(project.id))
  const isActiveProject = useWorkspaceStore((s) => s.activeProjectId === project.id)
  const activeThreadId = useWorkspaceStore((s) =>
    s.activeProjectId === project.id ? s.activeThreadId : null
  )
  const hasActiveExternal = useExternalSessionsStore((s) => s.activeExternalSession !== null)
  const projectThreads = useWorkspaceStore((s) => s.threadsByProject[project.id] ?? EMPTY_THREADS)
  const projectAgents = useWorkspaceStore((s) => s.agentsByProject[project.id] ?? EMPTY_AGENTS)
  const agentsById = useMemo(
    () => new Map(projectAgents.map((agent) => [agent.id, agent])),
    [projectAgents]
  )
  const toggleProject = useWorkspaceStore((s) => s.toggleProject)
  const createThread = useWorkspaceStore((s) => s.createThread)
  const openEditProject = useUiShellStore((s) => s.openEditProject)
  const pendingDirectAgentId = useWorkspaceStore((s) =>
    s.activeProjectId === project.id ? s.pendingDirectAgentId : null
  )
  const taskThreads = useMemo(
    () =>
      projectThreads
        .filter((thread) => !thread.directAgentId)
        .toSorted((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt),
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
      <ProjectContextMenu project={project}>
        <div className="group flex h-7 items-center gap-1 px-2">
          <button
            type="button"
            onClick={() => void toggleProject(project.id)}
            className={cn(
              'flex min-w-0 flex-1 items-center py-0.5 text-left transition-colors',
              isActiveProject
                ? 'font-semibold text-foreground'
                : 'font-medium text-sidebar-foreground hover:text-foreground'
            )}
          >
            <span className="truncate">{project.name}</span>
          </button>

          <div className="flex shrink-0 items-center gap-0.5">
            <div className="flex items-center opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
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
            </div>

            <Button
              variant="ghost-sidebar"
              size="icon-sm"
              aria-expanded={expanded}
              aria-label={project.name}
              onClick={() => void toggleProject(project.id)}
              className="text-muted-foreground hover:text-foreground"
            >
              <ChevronRight
                className={cn(
                  'size-3.5 shrink-0 transition-transform duration-200 ease-out',
                  expanded && 'rotate-90'
                )}
              />
            </Button>
          </div>
        </div>
      </ProjectContextMenu>
      {/* Smooth CSS Grid accordion animation for collapsing/expanding project branches. */}
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className="space-y-2 py-1">
            <ProjectAgentList
              projectId={project.id}
              agents={projectAgents}
              activeId={isChatView && !hasActiveExternal ? activeDirectAgentId : null}
            />
            <div className="flex items-center justify-between px-2 pt-1 text-xs text-sidebar-foreground/80">
              <span>{t('agent.tasks')}</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost-sidebar"
                    size="icon-sm"
                    aria-label={t('sidebar.newThread', 'New Thread')}
                    onClick={() => void createThread(project.id)}
                  >
                    <MessageSquarePlus className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">{t('sidebar.newThread', 'New Thread')}</TooltipContent>
              </Tooltip>
            </div>
            {taskThreads.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                {t('sidebar.noThreads', 'No threads yet.')}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {taskThreads.map((thread) => (
                  <SidebarThreadItem
                    key={thread.id}
                    thread={thread}
                    agentsById={agentsById}
                    active={isChatView && !hasActiveExternal && thread.id === activeThreadId}
                  />
                ))}
              </ul>
            )}
            <SidebarExternalSessionSection projectId={project.id} />
          </div>
        </div>
      </div>
    </li>
  )
})
