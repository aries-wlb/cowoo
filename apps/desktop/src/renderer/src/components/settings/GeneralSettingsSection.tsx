import type { ThemePreference, UiLanguage } from '@cowoo/shared'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SettingsGroup, SettingsRow } from './SettingsGroup'

interface GeneralSettingsSectionProps {
  readonly theme: ThemePreference
  readonly language: UiLanguage
  onChangeTheme(theme: ThemePreference): void
  onChangeLanguage(language: UiLanguage): void
}

const THEME_OPTIONS: readonly ThemePreference[] = ['system', 'light', 'dark']

export function GeneralSettingsSection({
  theme,
  language,
  onChangeTheme,
  onChangeLanguage
}: GeneralSettingsSectionProps) {
  const { t } = useTranslation()

  const themeLabel = (option: ThemePreference) => {
    switch (option) {
      case 'system':
        return t('settings.themeSystem', 'System')
      case 'light':
        return t('settings.themeLight', 'Light')
      case 'dark':
        return t('settings.themeDark', 'Dark')
    }
  }

  return (
    <SettingsGroup title={t('settings.general', 'General')}>
      <SettingsRow
        label={t('settings.appearance', 'Appearance')}
        description={t(
          'settings.appearanceHelp',
          'Choose how Cowoo adapts to your desktop color scheme.'
        )}
        control={
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
            {THEME_OPTIONS.map((option) => (
              <Button
                key={option}
                variant={theme === option ? 'default' : 'ghost'}
                size="xs"
                onClick={() => onChangeTheme(option)}
                className="px-2.5 text-xs"
              >
                {themeLabel(option)}
              </Button>
            ))}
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
          <Select value={language} onValueChange={(value) => onChangeLanguage(value as UiLanguage)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">
                {t('settings.languageSystem', 'System Default (English)')}
              </SelectItem>
              <SelectItem value="en">{t('settings.languageEnglish', 'English')}</SelectItem>
            </SelectContent>
          </Select>
        }
      />
    </SettingsGroup>
  )
}
