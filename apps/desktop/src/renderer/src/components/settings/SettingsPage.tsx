import type { ThemePreference } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EnginesSettingsSection } from './EnginesSettingsSection'
import { GeneralSettingsSection } from './GeneralSettingsSection'
import { SettingsSidebar, type SettingsSectionId } from './SettingsSidebar'

interface SettingsPageProps {
  readonly theme: ThemePreference
  onChangeTheme(theme: ThemePreference): void
}

export function SettingsPage({ theme, onChangeTheme }: SettingsPageProps) {
  const closeSettings = useUiShellStore((s) => s.closeSettings)
  const language = useUiShellStore((s) => s.language)
  const setLanguage = useUiShellStore((s) => s.setLanguage)
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('general')

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeSettings()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [closeSettings])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150">
      <SettingsSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onBack={closeSettings}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-background">
        <div aria-hidden="true" className="titlebar-drag shrink-0" />

        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="mx-auto max-w-[740px]">
            {activeSection === 'general' ? (
              <GeneralSettingsSection
                theme={theme}
                language={language}
                onChangeTheme={onChangeTheme}
                onChangeLanguage={(next) => void setLanguage(next)}
              />
            ) : (
              <EnginesSettingsSection />
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
