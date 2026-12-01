import type { Agent, Project, Thread } from '@cowoo/shared'
import { ChevronDown, ChevronRight, FolderPlus, MessageSquare, MessageSquarePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { AgentAvatarStack } from './AgentAvatarStack'

interface SidebarProjectTreeProps {
  readonly projects: readonly Project[]
  readonly activeProjectId: string | null
  readonly expandedProjectIds: ReadonlySet<string>
  readonly threadsByProject: Readonly<Record<string, readonly Thread[]>>
  readonly agentsByProject: Readonly<Record<string, readonly Agent[]>>
  readonly activeThreadId: string | null
  onToggleProject(projectId: string): void
  onCreateProject(): void
  onSelectThread(projectId: string, threadId: string): void
  onCreateThread(projectId: string): void
  onSelectAgent?(agent: Agent): void
  onCreateAgent?(projectId: string): void
}

export function SidebarProjectTree({
  projects,
  activeProjectId,
  expandedProjectIds,
  threadsByProject,
  agentsByProject,
  activeThreadId,
  onToggleProject,
  onCreateProject,
  onSelectThread,
  onCreateThread,
  onSelectAgent,
  onCreateAgent
}: SidebarProjectTreeProps) {
  const { t } = useTranslation()

  return (
    <section className="space-y-1">
      <div className="mb-1 flex items-center justify-between px-2">
        <SectionLabel>{t('sidebar.projects', 'Projects')}</SectionLabel>
        <Button variant="link" size="xs" onClick={onCreateProject} className="h-auto px-0 py-0">
          {t('sidebar.newProject', '+ New')}
        </Button>
      </div>

      {projects.length === 0 ? (
        <button
          type="button"
          onClick={onCreateProject}
          className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-2 text-left text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-sidebar-accent hover:text-foreground"
        >
          <FolderPlus className="size-3.5 shrink-0 text-brand-text" />
          <span>{t('sidebar.openFolders', 'Open 1..N folders as Project')}</span>
        </button>
      ) : (
        <ul className="space-y-2">
          {projects.map((project) => {
            const expanded = expandedProjectIds.has(project.id)
            const isActiveProject = project.id === activeProjectId
            const projectThreads = threadsByProject[project.id] ?? []
            const projectAgents = agentsByProject[project.id] ?? []

            return (
              <li key={project.id} className="space-y-1.5">
                {/* Project Row (leading chevron per Orca fold-arrow convention) */}
                <div className="group flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleProject(project.id)}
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
                        onClick={() => onCreateThread(project.id)}
                        className="opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <MessageSquarePlus className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {t('sidebar.newThread', 'New Thread')}
                    </TooltipContent>
                  </Tooltip>
                </div>

                {/* Nested Project Branch: Stacked Agent Avatars + Threads */}
                {expanded && (
                  <div className="ml-3.5 space-y-2.5 border-l border-border/80 py-1 pl-3">
                    <AgentAvatarStack
                      agents={projectAgents}
                      onSelectAgent={onSelectAgent}
                      onCreateAgent={onCreateAgent ? () => onCreateAgent(project.id) : undefined}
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
                                onClick={() => onSelectThread(project.id, thread.id)}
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
          })}
        </ul>
      )}
    </section>
  )
}
