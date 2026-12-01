import type { EngineProbeStatus, ThemePreference, UiLanguage } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EnginesSettingsSection } from './EnginesSettingsSection'
import { GeneralSettingsSection } from './GeneralSettingsSection'
import { SettingsSidebar, type SettingsSectionId } from './SettingsSidebar'

interface SettingsPageProps {
  readonly theme: ThemePreference
  readonly language: UiLanguage
  readonly engines: readonly EngineProbeStatus[]
  onBack(): void
  onChangeTheme(theme: ThemePreference): void
  onChangeLanguage(language: UiLanguage): void
}

export function SettingsPage({
  theme,
  language,
  engines,
  onBack,
  onChangeTheme,
  onChangeLanguage
}: SettingsPageProps) {
  const { t } = useTranslation()
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('general')

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onBack()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onBack])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <SettingsSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onBack={onBack}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="titlebar-drag flex shrink-0 items-center border-b border-border px-8">
          <span className="text-[13px] font-medium text-foreground">
            {activeSection === 'general'
              ? t('settings.general', 'General')
              : t('settings.enginesNav', 'Engines')}
          </span>
        </header>

        <div className="flex-1 overflow-y-auto px-8 py-8">
          <div className="mx-auto max-w-[720px] space-y-6">
            {activeSection === 'general' ? (
              <GeneralSettingsSection
                theme={theme}
                language={language}
                onChangeTheme={onChangeTheme}
                onChangeLanguage={onChangeLanguage}
              />
            ) : (
              <EnginesSettingsSection engines={engines} />
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
