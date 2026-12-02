import { useEffect } from 'react'

import type { SettingsSectionId } from '@/state/ui-shell-store'

interface DesktopMenuEventHandlers {
  onOpenSettings(section?: SettingsSectionId): void
  onToggleSidebar(): void
}

export function useDesktopMenuEvents(handlers: DesktopMenuEventHandlers): void {
  const { onOpenSettings, onToggleSidebar } = handlers

  useEffect(() => {
    const bridge = window.cowooDesktop
    if (!bridge) {
      return
    }
    const offSettings = bridge.onOpenSettings((section) =>
      onOpenSettings(section as SettingsSectionId | undefined)
    )
    const offSidebar = bridge.onToggleSidebar(onToggleSidebar)
    return () => {
      offSettings()
      offSidebar()
    }
  }, [onOpenSettings, onToggleSidebar])
}
