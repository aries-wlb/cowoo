import { WelcomeGuide } from '@/components/welcome/WelcomeGuide'
import { Activity } from 'react'
import { DaemonSyncBridge } from '@/app-shell/DaemonSyncBridge'
import { useDesktopMenuEvents } from '@/app-shell/use-desktop-menu-events'
import { useDocumentTheme } from '@/app-shell/use-document-theme'
import { AppUpdateDialog } from '@/components/settings/AppUpdateDialog'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { AppStatusBar } from '@/components/status-bar/AppStatusBar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WorkspacePage } from '@/pages/WorkspacePage'
import { useUiShellStore } from '@/state/ui-shell-store'

export function App() {
  const settingsOpen = useUiShellStore((s) => s.settingsOpen)
  const openSettings = useUiShellStore((s) => s.openSettings)
  const toggleSidebar = useUiShellStore((s) => s.toggleSidebar)
  const appearance = useDocumentTheme()

  useDesktopMenuEvents({
    onOpenSettings: openSettings,
    onToggleSidebar: toggleSidebar
  })

  return (
    <TooltipProvider>
      <DaemonSyncBridge />
      <WelcomeGuide />
      <AppUpdateDialog />
      <div className="flex h-screen w-screen flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-hidden">
          <Activity mode={settingsOpen ? 'hidden' : 'visible'}>
            <WorkspacePage />
          </Activity>
          <Activity mode={settingsOpen ? 'visible' : 'hidden'}>
            <SettingsPage appearance={appearance} />
          </Activity>
        </div>
        <AppStatusBar />
      </div>
    </TooltipProvider>
  )
}
