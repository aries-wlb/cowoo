import { useTranslation } from 'react-i18next'
import {
  CODE_THEMES,
  type CodeTheme,
  type DocumentAppearance,
  validFontSize
} from '@/app-shell/use-document-theme'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { SettingsRow } from './SettingsGroup'

export function TypographySettings({ appearance }: { appearance: DocumentAppearance }) {
  const { t } = useTranslation()
  const sizes = [
    ['fontSize', appearance.fontSize, appearance.setFontSize],
    ['contentFontSize', appearance.contentSize, appearance.setContentSize],
    ['codeFontSize', appearance.codeSize, appearance.setCodeSize]
  ] as const
  return (
    <>
      {(
        [
          ['fontFamily', appearance.font, appearance.setFont],
          ['codeFontFamily', appearance.codeFont, appearance.setCodeFont]
        ] as const
      ).map(([key, value, setValue]) => (
        <SettingsRow
          key={key}
          label={t(`settings.${key}`)}
          description={t('settings.fontFamilyHint')}
          control={
            <Input
              type="text"
              aria-label={t(`settings.${key}`)}
              placeholder={t('settings.font_system')}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              spellCheck={false}
              className="w-52"
            />
          }
        />
      ))}
      <SettingsRow
        label={t('settings.codeTheme')}
        control={
          <Select
            value={appearance.codeTheme}
            onValueChange={(value) => appearance.setCodeTheme(value as CodeTheme)}
          >
            <SelectTrigger className="w-52" aria-label={t('settings.codeTheme')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CODE_THEMES.map((theme) => (
                <SelectItem key={theme} value={theme}>
                  {t(`settings.codeTheme_${theme}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      {sizes.map(([key, value, setValue]) => (
        <SettingsRow
          key={key}
          label={t(`settings.${key}`)}
          description={t(`settings.${key}Hint`)}
          control={
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Input
                type="number"
                min={10}
                max={32}
                step={1}
                aria-label={t(`settings.${key}`)}
                defaultValue={value}
                className="w-16 tabular-nums text-foreground"
                onChange={(event) => {
                  const next = event.currentTarget.valueAsNumber
                  if (validFontSize(next)) setValue(next)
                }}
                onBlur={(event) => {
                  event.currentTarget.value = String(value)
                }}
              />
              px
            </label>
          }
        />
      ))}
    </>
  )
}
