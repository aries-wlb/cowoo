import type { Project, Thread } from '@cowoo/shared'
import { ChevronRight, GitBranch, PanelLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface WorkspaceHeaderProps {
  readonly sidebarOpen: boolean
  readonly activeProject: Project | null
  readonly activeThread: Thread | null
  onExpandSidebar(): void
}

export function WorkspaceHeader({
  sidebarOpen,
  activeProject,
  activeThread,
  onExpandSidebar
}: WorkspaceHeaderProps) {
  const { t } = useTranslation()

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
                  onClick={onExpandSidebar}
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
            {activeProject ? activeProject.name : t('workspace.welcomeTitle', 'Cowoo Workspace')}
          </span>
          {activeThread && (
            <>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate text-muted-foreground">{activeThread.title}</span>
            </>
          )}
        </div>
      </div>

      <div className="titlebar-no-drag flex items-center gap-2">
        {activeThread && (
          <Badge variant="brand">
            <GitBranch className="size-3" />
            {activeThread.workspaceMode}
          </Badge>
        )}
      </div>
    </header>
  )
}
