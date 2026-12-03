import type { BrowserUrlOpenTarget } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserClearDataDialog } from '@/components/browser/BrowserClearDataDialog'
import { BrowserHistoryDialog } from '@/components/browser/BrowserHistoryDialog'
import { ChromeCookieImportDialog } from '@/components/browser/ChromeCookieImportDialog'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useBrowserStore } from '@/state/browser-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { BrowserSitePermissionsCard } from './BrowserSitePermissionsCard'
import { SettingsGroup, SettingsRow, SettingsSection } from './SettingsGroup'

export function BrowserSettingsSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const settings = useBrowserStore((s) => s.settings)
  const updateSettings = useBrowserStore((s) => s.updateSettings)
  const [defaultDownloadDir, setDefaultDownloadDir] = useState('')
  const [activeDialog, setActiveDialog] = useState<'history' | 'clearData' | 'cookies' | null>(null)
  const dialogOpenChange = (dialog: 'history' | 'clearData' | 'cookies') => (open: boolean) =>
    setActiveDialog(open ? dialog : null)

  useEffect(() => {
    void window.cowooDesktop?.browser
      ?.getDefaultDownloadDir?.()
      .then((dir) => setDefaultDownloadDir(dir))
      .catch(() => undefined)
  }, [])

  function patchSettings(patch: Parameters<typeof updateSettings>[1]) {
    if (!daemon) return
    void updateSettings(daemon, patch)
  }

  async function handlePickDownloadDir() {
    if (!daemon) return
    const selected = await window.cowooDesktop?.browser?.pickDownloadDir?.()
    if (selected) {
      await updateSettings(daemon, { downloadDir: selected })
    }
  }

  const effectiveDownloadDir = settings.downloadDir ?? defaultDownloadDir

  return (
    <SettingsSection title={t('settings.browserNav', 'Browser')}>
      <SettingsGroup title={t('browserSettings.generalGroup', 'General')}>
        <SettingsRow
          label={t('browserSettings.agentMcpEnabled', 'Allow agents to control embedded browser')}
          description={t(
            'browserSettings.agentMcpEnabledHint',
            'Exposes the dedicated cowoo_browser MCP server so agents can open pages, inspect elements, read console logs, and capture screenshots.'
          )}
          control={
            <Switch
              checked={settings.agentMcpEnabled}
              onCheckedChange={(checked) => patchSettings({ agentMcpEnabled: checked })}
            />
          }
        />
        <SettingsRow
          label={t('browserSettings.webUrlOpenTarget', 'Open web URLs in')}
          description={t('browserSettings.shiftOpenHint')}
          control={
            <Select
              value={settings.webUrlOpenTarget}
              onValueChange={(value) =>
                patchSettings({ webUrlOpenTarget: value as BrowserUrlOpenTarget })
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cowoo">Cowoo</SelectItem>
                <SelectItem value="system">
                  {t('browserSettings.defaultBrowser', 'Default browser')}
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsRow
          label={t('browserSettings.localUrlOpenTarget', 'Open local URLs in')}
          description={t(
            'browserSettings.localUrlOpenTargetHint',
            'Applies to localhost, 127.0.0.1, and .local addresses.'
          )}
          control={
            <Select
              value={settings.localUrlOpenTarget}
              onValueChange={(value) =>
                patchSettings({ localUrlOpenTarget: value as BrowserUrlOpenTarget })
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cowoo">Cowoo</SelectItem>
                <SelectItem value="system">
                  {t('browserSettings.defaultBrowser', 'Default browser')}
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />
        <SettingsRow
          label={t('browserSettings.viewHistory', 'View history')}
          control={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveDialog('history')}
            >
              {t('browserSettings.viewHistoryAction', 'View')}
            </Button>
          }
        />
        <SettingsRow
          label={t('browser.clearData', 'Clear browsing data')}
          control={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveDialog('clearData')}
            >
              {t('browser.clearConfirm', 'Clear data')}
            </Button>
          }
        />
      </SettingsGroup>

      <SettingsGroup title={t('browserSettings.passwordsGroup', 'Passwords')}>
        <SettingsRow
          label={t('browserSettings.importChromeCookies', 'Import Chrome cookies')}
          description={t(
            'browserSettings.importChromeCookiesHint',
            'Choose a local Chrome profile to import sign-in cookies. Passwords are not imported.'
          )}
          control={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveDialog('cookies')}
            >
              {t('browserSettings.importAction', 'Import...')}
            </Button>
          }
        />
        <SettingsRow
          label={t('browserSettings.passkeySupport', 'macOS Passkey')}
          description={t(
            'browserSettings.passkeySupportHint',
            'Supports Touch ID (Secure Enclave), USB security keys, and phone QR passkeys.'
          )}
          control={
            <span className="text-xs font-medium text-muted-foreground">
              {t('browserSettings.enabledLabel', 'Enabled')}
            </span>
          }
        />
      </SettingsGroup>

      <SettingsGroup title={t('browserSettings.downloadsGroup', 'Downloads')}>
        <SettingsRow
          label={t('browserSettings.downloadLocation', 'Download location')}
          description={effectiveDownloadDir || undefined}
          control={
            <div className="flex items-center gap-1.5">
              {settings.downloadDir && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => patchSettings({ downloadDir: null })}
                >
                  {t('browserSettings.resetLocation', 'Reset')}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handlePickDownloadDir()}
              >
                {t('browserSettings.changeLocation', 'Change')}
              </Button>
            </div>
          }
        />
        <SettingsRow
          label={t('browserSettings.askBeforeDownload', 'Ask where to save before downloading')}
          control={
            <Switch
              checked={settings.askBeforeDownload}
              onCheckedChange={(checked) => patchSettings({ askBeforeDownload: checked })}
            />
          }
        />
      </SettingsGroup>

      <BrowserSitePermissionsCard />

      <BrowserHistoryDialog
        open={activeDialog === 'history'}
        onOpenChange={dialogOpenChange('history')}
      />
      <BrowserClearDataDialog
        open={activeDialog === 'clearData'}
        onOpenChange={dialogOpenChange('clearData')}
      />
      <ChromeCookieImportDialog
        open={activeDialog === 'cookies'}
        onOpenChange={dialogOpenChange('cookies')}
      />
    </SettingsSection>
  )
}
