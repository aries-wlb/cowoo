import { useTranslation } from 'react-i18next'
import { DaemonLogRow } from './DaemonLogRow'
import { SettingsGroup, SettingsSection } from './SettingsGroup'
import { UsageStatisticsRow, useUsageStatistics } from './UsageStatisticsRow'

export function PrivacySettingsSection() {
  const { t } = useTranslation()
  const usage = useUsageStatistics()
  return (
    <SettingsSection title={t('settings.privacyDiagnostics', 'Privacy & Diagnostics')}>
      <SettingsGroup title={t('settings.usageStatistics', 'Usage Statistics')}>
        <UsageStatisticsRow {...usage} />
      </SettingsGroup>
      <SettingsGroup title={t('settings.diagnostics', 'Diagnostics')}>
        <DaemonLogRow />
      </SettingsGroup>
    </SettingsSection>
  )
}
