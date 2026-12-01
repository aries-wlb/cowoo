import {
  SUPPORTED_UI_LOCALES,
  type SupportedUiLocale,
  type ThemePreference,
  type UiLanguage
} from '@cowoo/shared'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/class-names'
import { SettingsGroup, SettingsRow, SettingsSection } from './SettingsGroup'

interface GeneralSettingsSectionProps {
  readonly theme: ThemePreference
  readonly language: UiLanguage
  onChangeTheme(theme: ThemePreference): void
  onChangeLanguage(language: UiLanguage): void
}

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference
  icon: typeof Sun
  fallback: string
  i18nKey: string
}> = [
  { value: 'system', icon: Monitor, i18nKey: 'settings.themeSystem', fallback: 'System' },
  { value: 'light', icon: Sun, i18nKey: 'settings.themeLight', fallback: 'Light' },
  { value: 'dark', icon: Moon, i18nKey: 'settings.themeDark', fallback: 'Dark' }
]

const LANGUAGE_LABELS = {
  en: { key: 'settings.languageEnglish', fallback: 'English' },
  'zh-CN': { key: 'settings.languageChinese', fallback: 'Simplified Chinese' },
  'zh-TW': { key: 'settings.languageTraditionalChinese', fallback: 'Traditional Chinese' }
} satisfies Record<SupportedUiLocale, { key: string; fallback: string }>

export function GeneralSettingsSection({
  theme,
  language,
  onChangeTheme,
  onChangeLanguage
}: GeneralSettingsSectionProps) {
  const { t } = useTranslation()

  return (
    <SettingsSection
      title={t('settings.general', 'General')}
      description={t(
        'settings.generalDesc',
        'Configure appearance, display language, and workspace defaults.'
      )}
    >
      <SettingsGroup
        title={t('settings.appearance', 'Appearance')}
        description={t(
          'settings.appearanceHelp',
          'Choose how Cowoo adapts to your desktop color scheme.'
        )}
      >
        <SettingsRow
          label={t('settings.themeLabel', 'Theme')}
          description={t('settings.themeDesc', 'Sync with macOS or lock light or dark mode.')}
          control={
            <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
              {THEME_OPTIONS.map(({ value, icon: Icon, i18nKey, fallback }) => {
                const active = theme === value
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onChangeTheme(value)}
                    className={cn(
                      'inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition',
                      active
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{t(i18nKey, fallback)}</span>
                  </button>
                )
              })}
            </div>
          }
        />

        <SettingsRow
          label={t('settings.language', 'Language')}
          description={t(
            'settings.languageHelp',
            'Interface language across menus and workspace views.'
          )}
          control={
            <Select
              value={language}
              onValueChange={(value) => onChangeLanguage(value as UiLanguage)}
            >
              <SelectTrigger className="w-[210px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system">
                  {t('settings.languageSystem', 'System Default')}
                </SelectItem>
                {SUPPORTED_UI_LOCALES.map((locale) => {
                  const { key, fallback } = LANGUAGE_LABELS[locale]
                  return (
                    <SelectItem key={locale} value={locale}>
                      {t(key, fallback)}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          }
        />
      </SettingsGroup>
    </SettingsSection>
  )
}
