import { ExternalLink, Loader2, RefreshCw, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useAppUpdateStore } from '@/state/app-update-store'
import { SettingsRow } from './SettingsGroup'

export function AppUpdateRow() {
  const { t } = useTranslation()
  const update = useAppUpdateStore((s) => s.update)
  const checkForUpdates = useAppUpdateStore((s) => s.checkForUpdates)
  const setAutoUpdate = useAppUpdateStore((s) => s.setAutoUpdate)
  const [preferenceError, setPreferenceError] = useState(false)
  const installUpdate = useAppUpdateStore((s) => s.installUpdate)
  const openDownloadsPage = useAppUpdateStore((s) => s.openDownloadsPage)

  const description = (() => {
    switch (update.phase) {
      case 'checking':
        return t('updates.checking', 'Checking for updates…')
      case 'available':
        return t('updates.available', {
          version: update.availableVersion ?? '',
          defaultValue: 'Version v{{version}} is available.'
        })
      case 'downloading':
        return t('updates.downloading', {
          version: update.availableVersion ?? '',
          percent: update.downloadPercent ?? 0,
          defaultValue: 'Downloading v{{version}} ({{percent}}%)…'
        })
      case 'downloaded':
        return t('updates.downloaded', {
          version: update.availableVersion ?? '',
          defaultValue: 'Version v{{version}} is downloaded and ready to install.'
        })
      case 'up_to_date':
        return t('updates.upToDate', {
          version: update.currentVersion,
          defaultValue: 'Cowoo v{{version}} is up to date.'
        })
      case 'unsupported':
        return t('updates.devMode', {
          version: update.currentVersion,
          defaultValue:
            'Running Cowoo v{{version}} in development mode. Auto-updates apply to packaged builds.'
        })
      case 'error':
        return update.errorMessage ?? t('updates.error', 'Unable to check for updates right now.')
      default:
        return t('updates.currentVersion', {
          version: update.currentVersion,
          defaultValue: 'Current version: v{{version}}'
        })
    }
  })()

  return (
    <>
      <div className="py-0.5">
        <SettingsRow
          label={t('updates.title', 'Software Update')}
          description={description}
          control={
            <div className="flex items-center gap-2">
              {update.phase === 'error' && (
                <Button variant="ghost" size="sm" onClick={() => void openDownloadsPage()}>
                  <ExternalLink className="size-3.5" />
                  {t('updates.openDownloads', 'Downloads')}
                </Button>
              )}
              {update.phase === 'downloaded' ? (
                <Button size="sm" onClick={() => void installUpdate()}>
                  <RotateCw className="size-3.5" />
                  {t('updates.restartAndInstall', 'Restart & Update')}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={update.phase === 'checking' || update.phase === 'downloading'}
                  onClick={() => void checkForUpdates()}
                >
                  {update.phase === 'checking' || update.phase === 'downloading' ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                  {update.phase === 'available' && !update.autoUpdate
                    ? t('updates.viewUpdate', 'View Update')
                    : t('updates.checkButton', 'Check for Updates')}
                </Button>
              )}
            </div>
          }
        />

        {update.phase === 'downloading' && (
          <div className="pb-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${update.downloadPercent ?? 0}%` }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="py-0.5">
        <SettingsRow
          label={t('updates.autoUpdate', 'Download and Install Updates Automatically')}
          description={t(
            'updates.autoUpdateDescription',
            'Download updates in the background and install them when Cowoo quits.'
          )}
          control={
            <Switch
              aria-label={t('updates.autoUpdate', 'Download and Install Updates Automatically')}
              checked={update.autoUpdate}
              disabled={update.phase === 'unsupported'}
              onCheckedChange={async (enabled) => {
                setPreferenceError(false)
                try {
                  await setAutoUpdate(enabled)
                } catch {
                  setPreferenceError(true)
                }
              }}
            />
          }
        />
        {preferenceError && (
          <p role="alert" className="text-sm text-destructive">
            {t('updates.preferenceError', 'Could not save the update preference.')}
          </p>
        )}
      </div>
    </>
  )
}
