import type { ThemePreference } from '@cowoo/shared'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EnginesSettingsSection } from './EnginesSettingsSection'
import { GeneralSettingsSection } from './GeneralSettingsSection'
import { SettingsSidebar, type SettingsSectionId } from './SettingsSidebar'

interface SettingsPageProps {
  readonly theme: ThemePreference
  onChangeTheme(theme: ThemePreference): void
}

export function SettingsPage({ theme, onChangeTheme }: SettingsPageProps) {
  const { t } = useTranslation()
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

  const sectionTitle =
    activeSection === 'general'
      ? t('settings.general', 'General')
      : t('settings.agentsClisNav', 'Agents & CLIs')

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150">
      <SettingsSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onBack={closeSettings}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="titlebar-drag flex h-12 shrink-0 items-center justify-between border-b border-border px-6 text-sm">
          <nav className="titlebar-no-drag flex items-center gap-2">
            <span className="text-muted-foreground">{t('settings.title', 'Settings')}</span>
            <span aria-hidden="true" className="text-muted-foreground/60">
              /
            </span>
            <span className="font-medium text-foreground">{sectionTitle}</span>
          </nav>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={closeSettings}
            aria-label={t('settings.close', 'Close')}
            className="titlebar-no-drag"
          >
            <X className="size-4" />
          </Button>
        </header>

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
