import { WelcomeGuide } from '@/components/welcome/WelcomeGuide'
import { Activity } from 'react'
import { DaemonSyncBridge } from '@/app-shell/DaemonSyncBridge'
import { useDesktopMenuEvents } from '@/app-shell/use-desktop-menu-events'
import { useDocumentTheme } from '@/app-shell/use-document-theme'
import { AppUpdateDialog } from '@/components/settings/AppUpdateDialog'
import { SettingsPage } from '@/components/settings/SettingsPage'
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
      <Activity mode={settingsOpen ? 'hidden' : 'visible'}>
        <WorkspacePage />
      </Activity>
      <Activity mode={settingsOpen ? 'visible' : 'hidden'}>
        <SettingsPage appearance={appearance} />
      </Activity>
    </TooltipProvider>
  )
}
