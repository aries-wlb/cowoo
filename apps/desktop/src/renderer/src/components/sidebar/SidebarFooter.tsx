import { Settings } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function SidebarFooter() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const connectionError = useWorkspaceStore((s) => s.connectionError)
  const openSettings = useUiShellStore((s) => s.openSettings)

  return (
    <footer className="flex items-center justify-between border-t border-border px-2.5 py-2 text-[11px] text-muted-foreground">
      {daemon ? (
        <span className="inline-flex items-center gap-1.5 pl-1">
          <span className="size-1.5 rounded-full bg-status-ready" />
          {t('sidebar.daemonConnected', 'daemon :{{port}}', { port: daemon.port })}
        </span>
      ) : connectionError ? (
        <span className="truncate pl-1 text-destructive">{connectionError}</span>
      ) : (
        <span className="pl-1">{t('sidebar.connecting', 'Connecting...')}</span>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost-sidebar" size="icon-sm" onClick={openSettings}>
            <Settings className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{t('sidebar.settings', 'Settings')}</TooltipContent>
      </Tooltip>
    </footer>
  )
}
