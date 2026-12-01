import type { EngineProbeStatus, ThemePreference, UiLanguage } from '@cowoo/shared'
import { X } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

interface SettingsDialogProps {
  readonly open: boolean
  readonly theme: ThemePreference
  readonly language: UiLanguage
  readonly engines: readonly EngineProbeStatus[]
  onClose(): void
  onChangeTheme(theme: ThemePreference): void
  onChangeLanguage(language: UiLanguage): void
}

const THEME_OPTIONS: readonly ThemePreference[] = ['system', 'light', 'dark']

export function SettingsDialog({
  open,
  theme,
  language,
  engines,
  onClose,
  onChangeTheme,
  onChangeLanguage
}: SettingsDialogProps) {
  const { t } = useTranslation()

  useEffect(() => {
    if (!open) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) {
    return null
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('settings.title', 'Settings')}
        className="w-full max-w-lg rounded-xl border border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold">{t('settings.title', 'Settings')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground"
            title={t('settings.close', 'Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Appearance */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium">{t('settings.appearance', 'Appearance')}</div>
              <div className="text-xs text-muted-foreground">
                {t('settings.appearanceHelp', 'Choose how Cowoo adapts to your desktop color scheme.')}
              </div>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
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

          {/* Language */}
          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div>
              <div className="text-[13px] font-medium">{t('settings.language', 'Language')}</div>
              <div className="text-xs text-muted-foreground">
                {t('settings.languageHelp', 'Interface language across menus and workspace views.')}
              </div>
            </div>
            <select
              value={language}
              onChange={(event) => onChangeLanguage(event.target.value as UiLanguage)}
              className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="system">{t('settings.languageSystem', 'System Default (English)')}</option>
              <option value="en">{t('settings.languageEnglish', 'English')}</option>
            </select>
          </div>

          {/* Local Engines */}
          <div className="border-t border-border pt-4">
            <div className="text-[13px] font-medium">
              {t('settings.engines', 'Detected Coding Engines')}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {t(
                'settings.enginesHelp',
                'Cowoo uses your locally installed CLIs directly without storing third-party API keys.'
              )}
            </div>
            <ul className="mt-3 space-y-1.5">
              {engines.map((engine) => (
                <li
                  key={engine.engine}
                  className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        engine.available ? 'bg-status-ready' : 'bg-muted-foreground/40'
                      }`}
                    />
                    <span className="font-medium capitalize">{engine.engine}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {engine.transport}
                    </span>
                  </div>
                  <span className="max-w-[200px] truncate font-mono text-[11px] text-muted-foreground">
                    {engine.available ? engine.version ?? engine.executablePath : t('workspace.notInstalled', 'Not installed')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
