import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useUiShellStore } from '@/state/ui-shell-store'
import { AppUpdateRow } from './AppUpdateRow'
import { SettingsGroup, SettingsRow, SettingsSection } from './SettingsGroup'

export function AboutSettingsSection() {
  const { t } = useTranslation()
  return (
    <SettingsSection title={t('settings.about', 'About')}>
      <SettingsGroup title={t('updates.groupTitle', 'Updates')}>
        <AppUpdateRow />
      </SettingsGroup>
      <SettingsGroup title={t('welcome.help')}>
        <SettingsRow
          label={t('welcome.name')}
          control={
            <Button variant="outline" onClick={useUiShellStore.getState().openWelcome}>
              {t('welcome.replay')}
            </Button>
          }
        />
      </SettingsGroup>
    </SettingsSection>
  )
}
