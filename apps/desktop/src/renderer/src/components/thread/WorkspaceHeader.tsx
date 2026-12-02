import { ChevronRight, GitBranch, PanelLeft, Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_THREADS, useWorkspaceStore } from '@/state/workspace-store'

interface WorkspaceHeaderProps {
  readonly projectId: string | null
  readonly threadId: string | null
}

export function WorkspaceHeader({ projectId, threadId }: WorkspaceHeaderProps) {
  const { t } = useTranslation()
  const sidebarOpen = useUiShellStore((s) => s.sidebarOpen)
  const setSidebarOpen = useUiShellStore((s) => s.setSidebarOpen)
  const updateThread = useWorkspaceStore((s) => s.updateThread)

  const projectName = useWorkspaceStore(
    (s) => (projectId ? s.projects.find((p) => p.id === projectId)?.name : undefined) ?? null
  )
  const thread = useWorkspaceStore((s) => {
    if (!projectId || !threadId) {
      return null
    }
    const list = s.threadsByProject[projectId] ?? EMPTY_THREADS
    return list.find((item) => item.id === threadId) ?? null
  })

  return (
    <header className="titlebar-drag flex shrink-0 items-center justify-between border-b border-border px-3">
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
            {projectName ?? t('workspace.welcomeTitle', 'Cowoo Workspace')}
          </span>
          {thread && (
            <>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate text-muted-foreground">{thread.title}</span>
            </>
          )}
        </div>
      </div>

      <div className="titlebar-no-drag flex items-center gap-2">
        {thread && (
          <>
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

            <Badge variant="brand">
              <GitBranch className="size-3" />
              {thread.workspaceMode}
            </Badge>
          </>
        )}
      </div>
    </header>
  )
}
