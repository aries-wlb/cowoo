import type { EngineProbeStatus, ThemePreference, UiLanguage } from '@cowoo/shared'
import { ArrowLeft, Cpu, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type SettingsSection = 'general' | 'engines'

interface SettingsPageProps {
  readonly theme: ThemePreference
  readonly language: UiLanguage
  readonly engines: readonly EngineProbeStatus[]
  onBack(): void
  onChangeTheme(theme: ThemePreference): void
  onChangeLanguage(language: UiLanguage): void
}

const THEME_OPTIONS: readonly ThemePreference[] = ['system', 'light', 'dark']

export function SettingsPage({
  theme,
  language,
  engines,
  onBack,
  onChangeTheme,
  onChangeLanguage
}: SettingsPageProps) {
  const { t } = useTranslation()
  const [activeSection, setActiveSection] = useState<SettingsSection>('general')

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
      {/* Left Settings Sidebar */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
        <div className="titlebar-drag flex items-center pr-2">
          <div className="traffic-light-pad" />
          <button
            type="button"
            onClick={onBack}
            className="titlebar-no-drag inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('settings.back', 'Back')}</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-2.5 py-3">
          <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('settings.title', 'Settings')}
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('general')}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition ${
              activeSection === 'general'
                ? 'bg-brand-soft font-medium text-brand-text'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{t('settings.general', 'General')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('engines')}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition ${
              activeSection === 'engines'
                ? 'bg-brand-soft font-medium text-brand-text'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0" />
            <span>{t('settings.enginesNav', 'Engines')}</span>
          </button>
        </nav>
      </aside>

      {/* Full-Window Settings Content */}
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
              <section className="space-y-2.5">
                <h2 className="text-[15px] font-semibold text-foreground">
                  {t('settings.general', 'General')}
                </h2>
                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  {/* Appearance Row */}
                  <div className="flex min-h-[56px] items-center justify-between gap-6 px-5 py-3">
                    <div>
                      <div className="text-[13px] font-medium text-foreground">
                        {t('settings.appearance', 'Appearance')}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(
                          'settings.appearanceHelp',
                          'Choose how Cowoo adapts to your desktop color scheme.'
                        )}
                      </div>
                    </div>
                    <div className="inline-flex shrink-0 rounded-lg border border-border bg-muted p-0.5">
                      {THEME_OPTIONS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => onChangeTheme(option)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                            theme === option
                              ? 'bg-primary text-primary-foreground shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {option === 'system'
                            ? t('settings.themeSystem', 'System')
                            : option === 'light'
                              ? t('settings.themeLight', 'Light')
                              : t('settings.themeDark', 'Dark')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Language Row */}
                  <div className="flex min-h-[56px] items-center justify-between gap-6 px-5 py-3">
                    <div>
                      <div className="text-[13px] font-medium text-foreground">
                        {t('settings.language', 'Language')}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(
                          'settings.languageHelp',
                          'Interface language across menus and workspace views.'
                        )}
                      </div>
                    </div>
                    <select
                      value={language}
                      onChange={(event) => onChangeLanguage(event.target.value as UiLanguage)}
                      className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="system">
                        {t('settings.languageSystem', 'System Default (English)')}
                      </option>
                      <option value="en">{t('settings.languageEnglish', 'English')}</option>
                    </select>
                  </div>
                </div>
              </section>
            ) : (
              <section className="space-y-2.5">
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">
                    {t('settings.engines', 'Detected Coding Engines')}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t(
                      'settings.enginesHelp',
                      'Cowoo uses your locally installed CLIs directly without storing third-party API keys.'
                    )}
                  </p>
                </div>

                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  {engines.map((engine) => (
                    <div
                      key={engine.engine}
                      className="flex min-h-[52px] items-center justify-between gap-4 px-5 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            engine.available ? 'bg-status-ready' : 'bg-muted-foreground/40'
                          }`}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium capitalize text-foreground">
                              {engine.engine}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {engine.transport}
                            </span>
                          </div>
                          {engine.executablePath && (
                            <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                              {engine.executablePath}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">
                        {engine.available
                          ? engine.version ?? 'Available'
                          : t('workspace.notInstalled', 'Not installed')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
