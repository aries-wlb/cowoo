import type { UsageSettings } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Switch } from '@/components/ui/switch'
import { SettingsRow } from './SettingsGroup'

export function useUsageStatistics() {
  const [settings, setSettings] = useState<UsageSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    void window.cowooDesktop?.getUsageSettings().then(setSettings, () => setError(true))
  }, [])

  async function setEnabled(enabled: boolean) {
    const desktop = window.cowooDesktop
    if (!desktop) return
    setBusy(true)
    setError(false)
    try {
      setSettings(await desktop.setUsageEnabled(enabled))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return { settings, busy, error, setEnabled }
}

export function UsageStatisticsRow({
  settings,
  busy,
  error,
  setEnabled
}: ReturnType<typeof useUsageStatistics>) {
  const { t } = useTranslation()
  const label = t('settings.sendUsageStatistics', 'Send Usage Statistics')
  return (
    <>
      <SettingsRow
        label={label}
        description={
          settings?.available === false
            ? t('settings.usageUnavailable', 'Usage statistics are unavailable in this build.')
            : t(
                'settings.usageStatisticsHint',
                'Share how you use Cowoo to help us improve it. Usage statistics exclude your chats, code, and file paths.'
              )
        }
        control={
          <Switch
            aria-label={label}
            checked={settings?.enabled ?? false}
            disabled={!settings?.available || busy}
            onCheckedChange={(enabled) => void setEnabled(enabled)}
          />
        }
      />
      {error && (
        <p role="alert" className="pb-2 text-xs text-destructive">
          {t(
            'settings.usageSettingsError',
            'Could not load or save your usage statistics setting.'
          )}
        </p>
      )}
    </>
  )
}
