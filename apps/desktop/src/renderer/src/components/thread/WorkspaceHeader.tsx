import type { Agent } from '@cowoo/shared'
import { Settings2, ChevronRight, FileDiff, PanelLeft, PanelRightOpen, Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AgentContactPopover } from './AgentContactPopover'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'
import { WorktreeControlPopover } from './WorktreeControlPopover'

interface WorkspaceHeaderProps {
  readonly projectId: string | null
  readonly directAgent?: Agent
  readonly threadId: string | null
}

export function WorkspaceHeader({ projectId, threadId, directAgent }: WorkspaceHeaderProps) {
  const { t } = useTranslation()
  const sidebarOpen = useUiShellStore((s) => s.sidebarOpen)
  const setSidebarOpen = useUiShellStore((s) => s.setSidebarOpen)
  const rightOpen = useUiShellStore((s) => s.rightSidebarOpen)
  const toggleRight = useUiShellStore((s) => s.toggleRightSidebar)
  const rightLabel = t(rightOpen ? 'sidebar.collapseRight' : 'sidebar.expandRight')
  const diffDrawerOpen = useUiShellStore((s) => s.activeToolTab === `changes/${threadId}`)
  const openTool = useUiShellStore((s) => s.openTool)
  const updateThread = useWorkspaceStore((s) => s.updateThread)

  const project = useWorkspaceStore(
    (s) => (projectId ? s.projects.find((p) => p.id === projectId) : undefined) ?? null
  )
  const thread = useWorkspaceStore((s) => {
    if (!projectId || !threadId) {
      return null
    }
    const list = s.threadsByProject[projectId] ?? EMPTY_THREADS
    return list.find((item) => item.id === threadId) ?? null
  })

  return (
    <header className="titlebar-drag flex shrink-0 items-center justify-between gap-2 border-b border-border px-3">
      <div className="flex min-w-0 items-center gap-2">
        {!sidebarOpen && (
          <>
            <div className="traffic-light-pad" />
            <span className="titlebar-no-drag text-[13px] font-semibold tracking-tight text-foreground">
              {t('app.name', 'Cowoo')}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSidebarOpen(true)}
                  className="titlebar-no-drag"
                >
                  <PanelLeft className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t('sidebar.expand', 'Expand Sidebar')}</TooltipContent>
            </Tooltip>
            <Separator orientation="vertical" className="h-3.5" />
          </>
        )}

        <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <span className="truncate font-medium text-foreground">
            {project?.name ?? t('workspace.welcomeTitle', 'Cowoo Workspace')}
          </span>
          {directAgent ? (
            <>
              <ChevronRight className="size-3.5" />
              <AgentContactPopover agent={directAgent}>
                <button type="button" className="titlebar-no-drag" aria-label={directAgent.name}>
                  <AgentAvatar agent={directAgent} size="sm" className="size-6" />
                </button>
              </AgentContactPopover>
              <span className="font-medium">{directAgent.name}</span>
              <span className="text-xs text-muted-foreground">{t('agent.directChat')}</span>
            </>
          ) : (
            thread && (
              <>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate text-muted-foreground">{thread.title}</span>
              </>
            )
          )}
        </div>
      </div>

      <div className="titlebar-no-drag flex shrink-0 items-center gap-2 whitespace-nowrap">
        {directAgent && directAgent.archivedAt == null && projectId && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('agent.configureNamed', { name: directAgent.name })}
            title={t('agent.configureNamed', { name: directAgent.name })}
            onClick={() =>
              useUiShellStore.getState().inspectAgent({ projectId, agentId: directAgent.id })
            }
          >
            <Settings2 className="size-4" />
          </Button>
        )}
        {thread && (
          <>
            {!directAgent && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => void updateThread(thread.id, { autoRelay: !thread.autoRelay })}
                    className={cn(
                      'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition',
                      thread.autoRelay
                        ? 'border-border bg-secondary text-foreground hover:bg-accent'
                        : 'border-border/60 bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
                    )}
                  >
                    <Repeat className="size-3" />
                    <span>
                      {thread.autoRelay
                        ? t('handoff.autoRelayOn', 'Auto-relay')
                        : t('handoff.autoRelayOff', 'Manual relay')}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t(
                    'handoff.autoRelayTooltip',
                    'Toggle automatic async handoff dispatch between agents in this thread.'
                  )}
                </TooltipContent>
              </Tooltip>
            )}

            <WorktreeControlPopover project={project} thread={thread} />

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() =>
                    openTool({ kind: 'changes', projectId: thread.projectId, threadId: thread.id })
                  }
                  className={cn(
                    'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition',
                    rightOpen && diffDrawerOpen
                      ? 'border-brand/30 bg-brand-soft text-brand hover:bg-brand-soft/80'
                      : 'border-border bg-secondary text-foreground hover:bg-accent'
                  )}
                >
                  <FileDiff className="size-3" />
                  <span>{t('diff.toggleButton', 'Diff')}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {t('diff.toggleTooltip', 'Open changes for this conversation')}
              </TooltipContent>
            </Tooltip>
          </>
        )}
        {!rightOpen && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-controls="workspace-right-sidebar"
            aria-expanded={rightOpen}
            aria-label={rightLabel}
            title={rightLabel}
            onClick={toggleRight}
          >
            <PanelRightOpen />
          </Button>
        )}
      </div>
    </header>
  )
}
