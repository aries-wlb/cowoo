import { useEffect } from 'react'

interface DesktopMenuEventHandlers {
  onOpenSettings(): void
  onToggleSidebar(): void
}

export function useDesktopMenuEvents(handlers: DesktopMenuEventHandlers): void {
  const { onOpenSettings, onToggleSidebar } = handlers

  useEffect(() => {
    const bridge = window.cowooDesktop
    if (!bridge) {
      return
    }
    const offSettings = bridge.onOpenSettings(onOpenSettings)
    const offSidebar = bridge.onToggleSidebar(onToggleSidebar)
    return () => {
      offSettings()
      offSidebar()
    }
  }, [onOpenSettings, onToggleSidebar])
}
